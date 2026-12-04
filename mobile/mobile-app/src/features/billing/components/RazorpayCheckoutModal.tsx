import React, { useRef, useCallback, useMemo, useEffect, useState } from 'react';
import { View, Modal, Platform, NativeModules } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { X, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NativeRazorpayCheckout = {
  open: (options: Record<string, unknown>) => Promise<any>;
};

/**
 * Expo Go does not contain Razorpay's native module. Load the JS wrapper only
 * when a development or production native build has linked that module.
 */
const getNativeRazorpayCheckout = (): NativeRazorpayCheckout | null => {
  const linkedModule = NativeModules.RNRazorpayCheckout || NativeModules.RazorpayCheckout;
  if (!linkedModule) return null;

  try {
    const razorpayPackage = require('react-native-razorpay');
    return (razorpayPackage.default || razorpayPackage) as NativeRazorpayCheckout;
  } catch (error) {
    console.warn('[RazorpayCheckoutModal] Unable to load the linked Razorpay SDK.', error);
    return null;
  }
};

// Known deactivated/expired test keys that should immediately use mock simulation
const INACTIVE_OR_REVOKED_TEST_KEYS = [
  'rzp_test_txaj0oalvys0ph',
];

export const isMockRazorpayKey = (key?: string, orderId?: string): boolean => {
  if (!key) return true;
  if (orderId && orderId.startsWith('order_mock_')) return true;
  const trimmed = String(key).trim().toLowerCase();
  return (
    !trimmed ||
    trimmed === 'mock' ||
    trimmed === 'dummy' ||
    INACTIVE_OR_REVOKED_TEST_KEYS.includes(trimmed)
  );
};

export interface RazorpayCheckoutOptions {
  razorpayKeyId: string;
  orderId: string;
  paymentId: string; // Backend Payment record DB _id
  amount: number; // Amount in INR Rupees
  currency?: string;
  description?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  isWalletTopUp?: boolean;
  [key: string]: any;
}

export interface RazorpaySuccessPayload {
  paymentId: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}

export interface RazorpayErrorPayload {
  code: string;
  description: string;
  source?: string;
  step?: string;
  reason?: string;
}

export interface RazorpayCheckoutModalProps {
  visible: boolean;
  options: RazorpayCheckoutOptions | null;
  onSuccess: (result: RazorpaySuccessPayload) => Promise<void> | void;
  onDismiss: (reason?: string) => void;
  onError: (error: RazorpayErrorPayload) => void;
}

export function RazorpayCheckoutModal({
  visible,
  options,
  onSuccess,
  onDismiss,
  onError,
}: RazorpayCheckoutModalProps) {
  const isHandledRef = useRef<boolean>(false);
  const [fallbackToMock, setFallbackToMock] = useState<boolean>(false);
  const [useWebView, setUseWebView] = useState<boolean>(false);

  // Reset handled lock and fallback when modal becomes visible
  useEffect(() => {
    if (visible) {
      isHandledRef.current = false;
      setFallbackToMock(false);
      setUseWebView(false);
    }
  }, [visible]);

  const isMock = useMemo(() => {
    return Boolean(fallbackToMock || isMockRazorpayKey(options?.razorpayKeyId, options?.orderId));
  }, [options, fallbackToMock]);

  const handleSimulateMockSuccess = useCallback(() => {
    if (isHandledRef.current || !options) return;
    isHandledRef.current = true;
    const mockPaymentId = `pay_mock_${Date.now()}`;
    const mockOrderId = options.orderId || `order_mock_${Date.now()}`;
    const mockSig = `sig_mock_${Date.now()}`;
    onSuccess({
      paymentId: options.paymentId || '',
      razorpayPaymentId: mockPaymentId,
      razorpayOrderId: mockOrderId,
      razorpaySignature: mockSig,
    });
  }, [options, onSuccess]);

  // Handle Native SDK Checkout
  useEffect(() => {
    if (visible && options && Platform.OS !== 'web' && !isMock && !useWebView) {
      const nativeRazorpayCheckout = getNativeRazorpayCheckout();
      if (!nativeRazorpayCheckout || typeof nativeRazorpayCheckout.open !== 'function') {
        console.warn('[RazorpayCheckoutModal] RazorpayCheckout SDK is missing. Falling back to WebView.');
        setUseWebView(true);
        return;
      }

      // Small timeout to ensure state settles before popping native intent
      const timer = setTimeout(() => {
        if (isHandledRef.current) return;

        const razorpayOptions = {
          description: options.description || 'Payment Settlement',
          currency: options.currency || 'INR',
          key: options.razorpayKeyId,
          amount: Math.round(options.amount * 100), // SDK expects paise
          name: options.name || 'Manage My Gate',
          order_id: options.orderId,
          theme: { color: options.theme?.color || '#2563eb' },
          prefill: {
            email: options.customerEmail || '',
            contact: options.customerPhone || '',
            name: options.customerName || '',
          },
        };

        try {
          nativeRazorpayCheckout.open(razorpayOptions)
            .then((data: any) => {
              if (!isHandledRef.current) {
                isHandledRef.current = true;
                onSuccess({
                  paymentId: options.paymentId || '',
                  razorpayPaymentId: data.razorpay_payment_id,
                  razorpayOrderId: data.razorpay_order_id || options.orderId || '',
                  razorpaySignature: data.razorpay_signature,
                });
              }
            })
            .catch((error: any) => {
              if (!isHandledRef.current) {
                isHandledRef.current = true;
                // Check if user cancelled
                const errDesc = String(error.description || error.message || '').toLowerCase();
                
                // Fallback to WebView if Native SDK crashes due to missing underlying native code
                if (errDesc.includes("read property 'open'") || errDesc.includes("razorpaycheckout is null")) {
                  console.warn('[RazorpayCheckoutModal] Native SDK crashed missing open property. Falling back to WebView.', error);
                  isHandledRef.current = false;
                  setUseWebView(true);
                  return;
                }

                if (error.code === 'BAD_REQUEST_ERROR' && errDesc.includes('cancel')) {
                  onDismiss('User cancelled checkout');
                } else {
                  // If it's a key error, fallback to mock (useful for testing without valid keys)
                  if (errDesc.includes('unauthorized') || errDesc.includes('invalid') || error.code === 2) {
                    console.warn('[RazorpayCheckoutModal] API error detected natively. Falling back to test mode.');
                    isHandledRef.current = false; // Reset so mock can handle it
                    setFallbackToMock(true);
                    return;
                  }
                  
                  onError({
                    code: String(error.code || 'PAYMENT_FAILED'),
                    description: error.description || error.message || 'Razorpay checkout encountered an error',
                  });
                }
              }
            });
        } catch (err) {
          console.warn('[RazorpayCheckoutModal] Error invoking native RazorpayCheckout. Falling back to WebView.', err);
          setUseWebView(true);
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [visible, options, isMock, useWebView, onSuccess, onDismiss, onError]);

  // Construct HTML wrapper for Razorpay Web Checkout (Used by web AND native WebView fallback)
  const htmlContent = useMemo(() => {
    if (!options) return '';

    const key = options.razorpayKeyId || '';
    const orderId = options.orderId || '';
    const amountPaise = Math.round(options.amount * 100);
    const currency = options.currency || 'INR';
    const name = 'Nahom Billing';
    const description = options.description || `Invoice Settlement (₹${options.amount})`;
    const customerName = options.customerName || 'Resident';
    const customerPhone = options.customerPhone || '';
    const customerEmail = options.customerEmail || '';

    const isRealRazorpayOrderId = /^order_[a-zA-Z0-9]{14}$/.test(orderId);
    const orderIdField = isRealRazorpayOrderId ? `order_id: "${orderId}",` : '';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <style>
            body {
              margin: 0; padding: 0;
              background-color: hsl(222.2, 84%, 4.9%);
              color: hsl(210, 40%, 98%);
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh;
            }
            .spinner {
              border: 3px solid hsla(217.2, 91.2%, 59.8%, 0.2);
              border-top: 3px solid hsl(217.2, 91.2%, 59.8%);
              border-radius: 50%;
              width: 36px; height: 36px;
              animation: spin 1s linear infinite; margin-bottom: 16px;
            }
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            .text { font-size: 14px; font-weight: 600; color: hsl(215, 20.2%, 65.1%); }
          </style>
        </head>
        <body>
          <div class="spinner"></div>
          <div class="text" id="statusText">Connecting to Secure Razorpay Gateway...</div>
          <div id="fallbackContainer" style="display: none; margin-top: 20px; text-align: center;">
            <p style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">Gateway credentials inactive or taking too long?</p>
            <button type="button" onclick="sendToParent('PAYMENT_ERROR', { code: 'AUTH_401', description: 'Razorpay gateway test credentials inactive (401)' })" style="background-color: #2563eb; color: #ffffff; border: none; padding: 10px 18px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer;">
              Select Offline Payment
            </button>
          </div>

          <script>
            function sendToParent(type, data) {
              var payload = JSON.stringify({ type, data });
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(payload);
              } else if (window.parent && window.parent !== window) {
                window.parent.postMessage(payload, '*');
              }
            }

            window.addEventListener('error', function(e) {
              var msg = (e && e.message ? e.message : String(e)).toLowerCase();
              if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('authentication failed')) {
                sendToParent('PAYMENT_ERROR', {
                  code: 'AUTH_401',
                  description: 'Razorpay API credentials returned 401 Unauthorized.'
                });
              }
            });

            window.addEventListener('unhandledrejection', function(e) {
              var reason = (e && e.reason ? (e.reason.message || JSON.stringify(e.reason)) : '').toLowerCase();
              if (reason.includes('401') || reason.includes('unauthorized') || reason.includes('authentication failed')) {
                sendToParent('PAYMENT_ERROR', {
                  code: 'AUTH_401',
                  description: 'Razorpay API credentials returned 401 Unauthorized.'
                });
              }
            });

            setTimeout(function() {
              var container = document.getElementById('fallbackContainer');
              if (container) container.style.display = 'block';
            }, 3000);

            function initRazorpay() {
              document.getElementById('statusText').innerText = "Opening Secure Checkout...";
              try {
                var razorpayOptions = {
                  key: "${key}",
                  amount: "${amountPaise}",
                  currency: "${currency}",
                  name: "${name}",
                  description: "${description}",
                  ${orderIdField}
                  handler: function(response) {
                    sendToParent('PAYMENT_SUCCESS', {
                      razorpay_payment_id: response.razorpay_payment_id,
                      razorpay_order_id: response.razorpay_order_id || "${orderId}",
                      razorpay_signature: response.razorpay_signature || ('sig_test_' + Date.now())
                    });
                  },
                  prefill: {
                    name: "${customerName}",
                    contact: "${customerPhone}",
                    email: "${customerEmail}"
                  },
                  modal: {
                    ondismiss: function() {
                      sendToParent('PAYMENT_CANCELLED', { reason: 'User dismissed Razorpay modal' });
                    }
                  },
                  theme: { color: '#2563eb' }
                };

                var rzp = new Razorpay(razorpayOptions);
                rzp.on('payment.failed', function(response) {
                  sendToParent('PAYMENT_ERROR', {
                    code: response.error ? response.error.code : 'PAYMENT_FAILED',
                    description: response.error ? response.error.description : 'Razorpay checkout encountered an error',
                    source: response.error ? response.error.source : '',
                    step: response.error ? response.error.step : '',
                    reason: response.error ? response.error.reason : ''
                  });
                });
                rzp.open();
              } catch (err) {
                sendToParent('PAYMENT_ERROR', {
                  code: 'INIT_ERROR',
                  description: err.message || 'Failed to initialize Razorpay checkout script'
                });
              }
            }
          </script>
          <script src="https://checkout.razorpay.com/v1/checkout.js" onload="initRazorpay()" onerror="sendToParent('PAYMENT_ERROR', { code: 'NETWORK_ERROR', description: 'Could not load Razorpay network script.' })"></script>
        </body>
      </html>
    `;
  }, [options]);

  const handleMessage = useCallback(
    (event: any) => {
      if (isHandledRef.current) return;

      try {
        const raw = event.data || event.nativeEvent?.data;
        if (!raw || typeof raw !== 'string') return;
        const parsed = JSON.parse(raw);
        const { type, data } = parsed;

        if (type === 'PAYMENT_SUCCESS') {
          isHandledRef.current = true;
          onSuccess({
            paymentId: options?.paymentId || '',
            razorpayPaymentId: data.razorpay_payment_id,
            razorpayOrderId: data.razorpay_order_id || options?.orderId || '',
            razorpaySignature: data.razorpay_signature,
          });
        } else if (type === 'PAYMENT_CANCELLED') {
          isHandledRef.current = true;
          onDismiss(data?.reason || 'User cancelled checkout');
        } else if (type === 'PAYMENT_ERROR') {
          const errCode = String(data?.code || '').toLowerCase();
          const errDesc = String(data?.description || '').toLowerCase();
          
          if (
            errCode.includes('401') ||
            errCode.includes('auth') ||
            errDesc.includes('unauthorized') ||
            errDesc.includes('invalid') ||
            errDesc.includes('authentication failed')
          ) {
            console.warn('[RazorpayCheckoutModal] API 401 / Auth error detected. Falling back to test simulation mode.');
            setFallbackToMock(true);
            return;
          }

          isHandledRef.current = true;
          onError({
            code: data?.code || 'PAYMENT_FAILED',
            description: data?.description || 'Razorpay checkout encountered an error',
            source: data?.source,
            step: data?.step,
            reason: data?.reason,
          });
        }
      } catch (err) {
        console.error('Failed to parse Web message:', err);
      }
    },
    [options, onSuccess, onDismiss, onError]
  );

  // Web browser message listener
  useEffect(() => {
    if (Platform.OS === 'web' && visible) {
      const handleWebMessage = (event: MessageEvent) => {
        if (typeof event.data === 'string' && event.data.includes('PAYMENT_')) {
          handleMessage(event);
        }
      };
      window.addEventListener('message', handleWebMessage);
      return () => window.removeEventListener('message', handleWebMessage);
    }
  }, [visible, handleMessage]);

  const insets = useSafeAreaInsets();

  if (!visible || !options) return null;

  // On native platforms, if we are not mocking, we don't render a Modal UI because
  // the Razorpay SDK provides its own full-screen native overlay.
  if (Platform.OS !== 'web' && !isMock && !useWebView) return null;

  // For Web or Mock mode, we render the Modal UI
  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => {
        if (!isHandledRef.current) {
          isHandledRef.current = true;
          onDismiss('User pressed back button');
        }
      }}
    >
      <View className="flex-1 bg-background">
        <View
          className="flex-row items-center justify-between gap-3 border-b border-border bg-card px-4 pb-3"
          style={{ paddingTop: insets.top + 12 }}
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Icon as={ShieldCheck} size={20} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-base font-semibold text-foreground" numberOfLines={1}>Razorpay Secure Checkout</Text>
              <Text className="text-xs font-medium text-muted-foreground" numberOfLines={1}>Order #{options.orderId.slice(-8)}</Text>
            </View>
          </View>

          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Close checkout"
            onPress={() => {
              if (!isHandledRef.current) {
                isHandledRef.current = true;
                onDismiss('User closed checkout modal');
              }
            }}
          >
            <Icon as={X} size={18} className="text-muted-foreground" />
          </Button>
        </View>

        {/* Apple App Store Review Guideline 3.1.3(e) Real-World Services Compliance Badge */}
        <View className="items-center justify-center bg-muted px-4 py-2">
          <Text className="text-center text-2xs font-medium text-muted-foreground">
            Physical Community Services • Real-world property dues & facility bookings (Guideline 3.1.3(e))
          </Text>
        </View>

        <View className="flex-1 bg-background">
          {isMock ? (
            __DEV__ || process.env.NODE_ENV === 'test' ? (
              <View className="flex-1 items-center justify-center p-6">
                <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Icon as={ShieldCheck} size={32} className="text-primary" />
                </View>
                <Text className="mb-1 text-center text-xl font-bold tracking-tight text-foreground">
                  Razorpay Gateway (Test Mode)
                </Text>
                <Text className="mb-6 text-center text-xs font-medium text-muted-foreground">
                  Development Test Key Detected ({options.razorpayKeyId || 'Mock Mode'})
                </Text>

                <View className="mb-6 w-full max-w-md rounded-2xl border border-border/60 bg-card px-4 py-1 shadow-xs">
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Order ID</Text>
                    <Text className="min-w-0 flex-1 text-right text-sm font-semibold text-foreground" numberOfLines={1}>#{options.orderId}</Text>
                  </View>
                  <View className="h-px bg-border" />
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Settlement Amount</Text>
                    <Text className="text-base font-bold text-foreground">₹{options.amount.toLocaleString('en-IN')}</Text>
                  </View>
                  <View className="h-px bg-border" />
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Status</Text>
                    <Text className="text-xs font-semibold text-warning">Ready for Simulation</Text>
                  </View>
                </View>

                <Button
                  variant="default"
                  size="lg"
                  className="mb-3 w-full max-w-md"
                  leftIcon={CheckCircle2}
                  onPress={handleSimulateMockSuccess}
                >
                  Simulate Payment Success
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  className="w-full max-w-md"
                  onPress={() => {
                    if (!isHandledRef.current) {
                      isHandledRef.current = true;
                      onDismiss('User cancelled test payment');
                    }
                  }}
                >
                  <Text>Cancel Checkout</Text>
                </Button>
              </View>
            ) : (
              <View className="flex-1 items-center justify-center p-6">
                <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-warning-soft">
                  <Icon as={AlertCircle} size={32} className="text-warning" />
                </View>
                <Text className="mb-1 text-center text-xl font-bold tracking-tight text-foreground">
                  Payment Gateway Unavailable
                </Text>
                <Text className="mb-6 max-w-xs text-center text-xs font-medium text-muted-foreground">
                  Online payment is temporarily unavailable for this community. Please contact your property administrator or settle this invoice via direct bank transfer or cheque.
                </Text>

                <View className="mb-6 w-full max-w-md rounded-2xl border border-border/60 bg-card px-4 py-1 shadow-xs">
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Invoice Reference</Text>
                    <Text className="min-w-0 flex-1 text-right text-sm font-semibold text-foreground" numberOfLines={1}>#{options.orderId}</Text>
                  </View>
                  <View className="h-px bg-border" />
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Payable Amount</Text>
                    <Text className="text-base font-bold text-foreground">₹{options.amount.toLocaleString('en-IN')}</Text>
                  </View>
                </View>

                <Button
                  variant="default"
                  size="lg"
                  className="w-full max-w-md"
                  onPress={() => {
                    if (!isHandledRef.current) {
                      isHandledRef.current = true;
                      onDismiss('Payment gateway unavailable');
                    }
                  }}
                >
                  <Text>Return to Community</Text>
                </Button>
              </View>
            )
          ) : Platform.OS === 'web' ? (
            <iframe
              srcDoc={htmlContent}
              style={{ width: '100%', height: '100%', border: 'none' }}
              title="Razorpay Gateway Web"
            />
          ) : useWebView ? (
            <WebView
              source={{ html: htmlContent, baseUrl: 'https://razorpay.com' }}
              onMessage={handleMessage}
              style={{ flex: 1, backgroundColor: 'transparent' }}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              originWhitelist={['*']}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export default RazorpayCheckoutModal;
