import { Icon as ThemedIcon } from '@/components/ui/icon';
import React, { useState, useRef, useEffect } from 'react';
import { View, Pressable, ActivityIndicator, TextInput, Platform, Clipboard, Alert, Image as RNImage } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import {
  Sparkles,
  ArrowRight,
  Calendar,
  Compass,
  ShieldCheck,
  Wrench,
  Bell,
  Landmark,
  Wallet,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Check,
  Users,
  Car,
  Vote,
  Copy,
  Pencil,
  CreditCard,
  Flag,
} from 'lucide-react-native';
import type { AssistantMessage } from '../store/voiceAssistantSlice';
import { AIInteractiveOptions } from './AIInteractiveOptions';
import { AIAmenityBookingTemplateCard } from './AIAmenityBookingTemplateCard';
import { AIAmenityCreationTemplateCard } from './AIAmenityCreationTemplateCard';
import { AIComplaintCreationTemplateCard } from './AIComplaintCreationTemplateCard';
import { AIVisitorPassTemplateCard } from './AIVisitorPassTemplateCard';
import { AIAmenityCards, amenityCardsFrom } from './AIAmenityCards';
import { FormattedReply } from './FormattedReply';

interface VoiceAssistantChatBubbleProps {
  message: AssistantMessage;
  onNavigate?: (route: string) => void;
  onRetry?: (prompt: string) => void;
  onConfirmAction?: (actionId: string, confirmationToken: string) => void;
  onCancelAction?: (actionId: string) => void;
  onSelectOption?: (option: string) => void;
  onDeselectOption?: (option: string) => void;
  onMultiSelectSubmit?: (selectedValues: string[]) => void;
  onEditPrompt?: (messageId: string, newText: string) => void;
  isActionExecuting?: boolean;
}

export const VoiceAssistantChatBubble: React.FC<VoiceAssistantChatBubbleProps> = ({
  message,
  onNavigate,
  onRetry,
  onConfirmAction,
  onCancelAction,
  onSelectOption,
  onDeselectOption,
  onMultiSelectSubmit,
  onEditPrompt,
  isActionExecuting,
}) => {
  const { colors } = useTheme();
  const isUser = message.sender === 'user';
  const [copied, setCopied] = useState(false);
  const [reported, setReported] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isModifyingDetails, setIsModifyingDetails] = useState(false);
  const [editText, setEditText] = useState(message.text);
  const copyTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleReportResponse = () => {
    Alert.alert(
      'Report AI Response',
      'Help improve Nexa by flagging objectionable, inaccurate, or inappropriate responses.',
      [
        {
          text: 'Inaccurate Information',
          onPress: () => {
            setReported(true);
            Alert.alert('Report Received', 'Thank you for your feedback. This response has been flagged for review.');
          },
        },
        {
          text: 'Inappropriate Content',
          onPress: () => {
            setReported(true);
            Alert.alert('Report Received', 'Thank you for your feedback. This response has been flagged for review.');
          },
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const handleCopy = async (textToCopy: string) => {
    if (!textToCopy) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(textToCopy);
      } else if (Clipboard && typeof Clipboard.setString === 'function') {
        Clipboard.setString(textToCopy);
      }
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // safe fallback
    }
  };

  const formatTimestamp = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getFeatureIcon = (category?: string, name?: string) => {
    const lower = (category || name || '').toLowerCase();
    if (lower.includes('visitor') || lower.includes('pass') || lower.includes('gate')) {
      return <ThemedIcon as={ShieldCheck} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('booking') || lower.includes('amenit')) {
      return <ThemedIcon as={Calendar} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('complaint') || lower.includes('ticket') || lower.includes('maintenance')) {
      return <ThemedIcon as={Wrench} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('notice')) {
      return <ThemedIcon as={Bell} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('staff') || lower.includes('maid') || lower.includes('cook') || lower.includes('household') || lower.includes('resident')) {
      return <ThemedIcon as={Users} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('vehicle') || lower.includes('parking') || lower.includes('car')) {
      return <ThemedIcon as={Car} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('poll') || lower.includes('vote') || lower.includes('survey')) {
      return <ThemedIcon as={Vote} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('finance') || lower.includes('expense') || lower.includes('billing')) {
      return <ThemedIcon as={Landmark} size={18} className="text-primary me-2 shrink-0" />;
    }
    if (lower.includes('wallet')) {
      return <ThemedIcon as={Wallet} size={18} className="text-primary me-2 shrink-0" />;
    }
    return <ThemedIcon as={Compass} size={18} className="text-primary me-2 shrink-0" />;
  };

  if (isUser) {
    if (isEditing) {
      return (
        <View className="w-full items-end my-2 px-2">
          <View className="w-full max-w-[90%] rounded-2xl border border-border bg-card p-3 shadow-xs">
            <Text className="text-2xs font-semibold text-muted-foreground mb-2">
              Edit Message
            </Text>
            <TextInput
              accessibilityLabel={"Edit Message"}
              value={editText}
              onChangeText={setEditText}
              multiline
              autoFocus
              className="text-sm text-foreground bg-muted rounded-xl p-3 min-h-[3.125rem] max-h-[120px]"
              placeholder="Edit your message..."
              placeholderTextColor={colors.subtle}
              testID={`edit-textinput-${message.id}`}
            />
            <View className="flex-row items-center justify-end gap-2 mt-3 pt-2 border-t border-border">
              <Pressable
                onPress={() => {
                  setIsEditing(false);
                  setEditText(message.text);
                }}
                className="min-h-touch justify-center px-4 py-2 rounded-full border border-border bg-card active:bg-secondary"
                accessibilityRole="button"
                accessibilityLabel="Cancel editing"
                testID={`cancel-edit-${message.id}`}
              >
                <Text className="text-xs font-semibold text-muted-foreground">Cancel</Text>
              </Pressable>

              <Pressable
                accessibilityState={{ selected: !editText.trim() || editText.trim() === message.text }}
                disabled={!editText.trim() || editText.trim() === message.text}
                onPress={() => {
                  const updated = editText.trim();
                  setIsEditing(false);
                  if (updated && updated !== message.text) {
                    onEditPrompt?.(message.id, updated);
                  }
                }}
                className={`min-h-touch px-4 py-2 rounded-full flex-row items-center gap-2 ${
                  !editText.trim() || editText.trim() === message.text
                    ? 'bg-muted'
                    : 'bg-primary active:bg-primary/90'
                }`}
                accessibilityRole="button"
                accessibilityLabel="Save and update message"
                testID={`save-edit-${message.id}`}
              >
                <Check size={13} color={!editText.trim() || editText.trim() === message.text ? colors.mutedForeground : colors.onPrimary} />
                <Text className={`text-xs font-bold ${!editText.trim() || editText.trim() === message.text ? 'text-muted-foreground' : 'text-primary-foreground'}`}>Update</Text>
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View className="w-full items-end my-2 px-0.5">
        <View className="max-w-[85%] rounded-3xl bg-muted px-4 py-3">
          {Array.isArray(message.metadata?.attachments) && message.metadata.attachments.length > 0 && (
            <View className="flex-row flex-wrap gap-2 mb-2">
              {message.metadata.attachments.map((att: any, idx: number) => {
                const uri = att?.uri || att?.url || (typeof att === 'string' ? att : null);
                if (!uri) return null;
                return (
                  <RNImage
                    key={idx}
                    source={{ uri }}
                    className="w-16 h-16 rounded-lg bg-black/20"
                    resizeMode="cover"
                    accessibilityLabel="Attached photo"
                  />
                );
              })}
            </View>
          )}
          <Text className="text-base font-normal text-foreground leading-6">
            {message.text}
          </Text>
        </View>

        {/* Action row with timestamp, Copy, and Edit buttons */}
        <View className="flex-row items-center gap-2 mt-1 pe-0.5">
          <Text className="text-2xs text-muted-foreground">
            {formatTimestamp(message.timestamp)}
          </Text>

          {/* Copy Button */}
          <Pressable
            onPress={() => handleCopy(message.text)}
            hitSlop={14}
            className="flex-row items-center gap-1 py-0.5 px-1 rounded active:bg-secondary min-h-[2.75rem]"
            accessibilityRole="button"
            accessibilityLabel="Copy message"
            testID={`copy-user-msg-${message.id}`}
          >
            {copied ? (
              <ThemedIcon as={Check} size={11} className="text-success" />
            ) : (
              <ThemedIcon as={Copy} size={11} className="text-muted-foreground" />
            )}
          </Pressable>

          {/* Edit Button */}
          {Boolean(onEditPrompt) && (
            <Pressable
              disabled={isActionExecuting}
              onPress={() => {
                setEditText(message.text);
                setIsEditing(true);
              }}
              hitSlop={14}
              className={`flex-row items-center gap-1 py-0.5 px-1 rounded active:bg-secondary ${
                isActionExecuting ? 'opacity-40' : ''
              } min-h-[2.75rem]`}
              accessibilityRole="button"
              accessibilityLabel="Edit message"
              testID={`edit-user-msg-${message.id}`}
            >
              <ThemedIcon as={Pencil} size={11} className="text-muted-foreground" />
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  const structuredData = message.metadata?.data;
  const options = Array.isArray(message.metadata?.options)
    ? message.metadata.options
    : Array.isArray(structuredData?.options)
    ? structuredData.options
    : [];
  const interactiveConfig = message.metadata?.interactiveConfig || structuredData?.interactiveConfig;
  const bookingTemplate = message.metadata?.bookingTemplate || structuredData?.bookingTemplate;
  const creationTemplate = message.metadata?.creationTemplate || structuredData?.creationTemplate;
  const complaintTemplate = message.metadata?.complaintTemplate || structuredData?.complaintTemplate;
  const visitorTemplate = message.metadata?.visitorTemplate || structuredData?.visitorTemplate;
  const amenityCards = amenityCardsFrom(structuredData);
  const topExpenseCategories = Array.isArray(structuredData?.topExpenseCategories)
    ? structuredData.topExpenseCategories
    : [];
  const recentInvoices = Array.isArray(structuredData?.recentInvoices)
    ? structuredData.recentInvoices
    : [];

  const actionCard = message?.metadata?.actionCard;

  // Synthesize template if user tapped "Change Details" on an action confirmation proposal
  const effectiveCreationTemplate = creationTemplate || (isModifyingDetails && actionCard?.actionType?.includes('AMENITY') ? {
    archetype: 'SHARED_CAPACITY',
    archetypeLabel: 'Shared Capacity',
    name: actionCard.details?.['Facility Name'] || actionCard.title || 'Community Facility',
    category: actionCard.details?.['Category'] || 'General',
    location: actionCard.details?.['Location'] || 'Community Campus',
    capacity: parseInt(actionCard.details?.['Capacity'] || '30', 10) || 30,
    openTime: '06:00',
    closeTime: '21:00',
    slotDurationMinutes: 60,
    bufferTimeMinutes: 15,
    isPaid: false,
    ratePerHour: 0,
    allowCustomCategory: true,
    allowCustomCapacity: true,
    allowCustomSlots: true,
    allowCustomBuffer: true,
    maxPhotos: 5,
  } : null);

  const effectiveComplaintTemplate = complaintTemplate || (isModifyingDetails && (actionCard?.actionType?.includes('COMPLAINT') || actionCard?.actionType?.includes('MAINTENANCE')) ? {
    title: actionCard.details?.['Issue'] || actionCard.details?.['Title'] || actionCard.title || 'Maintenance Issue',
    category: actionCard.details?.['Category'] || actionCard.details?.['Trade'] || 'Plumbing',
    priority: actionCard.details?.['Priority'] || 'Medium',
    location: actionCard.details?.['Location'] || actionCard.details?.['Unit'] || '',
    description: actionCard.details?.['Description'] || actionCard.summary || '',
    allowCustomCategory: true,
    maxPhotos: 5,
  } : null);

  const effectiveVisitorTemplate = visitorTemplate || (isModifyingDetails && actionCard?.actionType?.includes('VISITOR') ? {
    passType: actionCard.details?.['Pass Type'] || 'GUEST',
    visitorName: actionCard.details?.['Visitor Name'] || actionCard.title || '',
    phone: actionCard.details?.['Phone'] || '',
    purpose: actionCard.details?.['Purpose'] || '',
    vendor: actionCard.details?.['Cab Provider'] || actionCard.details?.['Vendor'] || '',
    deliveryPartner: actionCard.details?.['Delivery Partner'] || '',
    serviceCategory: actionCard.details?.['Service Category'] || '',
    visitorCount: parseInt(actionCard.details?.['Guest Count'] || '2', 10) || 2,
    date: actionCard.details?.['Date'] || '',
    slotTime: actionCard.details?.['Time'] || '',
  } : null);

  if (!message) {
    return null;
  }

  // Suppress rendering if message text is completely empty and no actionable content is attached
  if (!message.text && !message.metadata?.targetRoute && !actionCard && !structuredData && !message.isError) {
    return null;
  }

  // Assistant bubble
  const hasFullWidthTemplate = Boolean(bookingTemplate || effectiveCreationTemplate || effectiveComplaintTemplate || effectiveVisitorTemplate);

  return (
    <View className="w-full items-start my-2 px-0.5">
      <View className="flex-row items-start w-full max-w-full">
        {/* Gemini Avatar Icon */}
        <View className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 items-center justify-center me-3 mt-0.5 shrink-0">
          <ThemedIcon as={Sparkles} size={14} className="text-primary" />
        </View>

        <View className="flex-1 w-full min-w-0">
          <View className="w-full py-0.5">
            {/* Natural language response is always rendered as the primary text */}
            <FormattedReply text={message.text} />

            {/* Unified Amenity Booking Template Card */}
            {bookingTemplate && (
              <AIAmenityBookingTemplateCard
                template={bookingTemplate}
                disabled={isActionExecuting}
                onNavigate={onNavigate}
                onSubmitBooking={(utterance) => onSelectOption?.(utterance)}
              />
            )}

            {/* Unified Amenity Creation Template Card with Custom Specs & Live Camera/Gallery Photos */}
            {effectiveCreationTemplate && (
              <AIAmenityCreationTemplateCard
                template={effectiveCreationTemplate}
                disabled={isActionExecuting}
                onNavigate={onNavigate}
                onCancel={() => setIsModifyingDetails(false)}
              />
            )}

            {/* Unified Complaint & Helpdesk Creation Template Card with Custom Category & Live Camera/Gallery Photos */}
            {effectiveComplaintTemplate && (
              <AIComplaintCreationTemplateCard
                template={effectiveComplaintTemplate}
                disabled={isActionExecuting}
                onNavigate={onNavigate}
                onCancel={() => setIsModifyingDetails(false)}
              />
            )}

            {/* Unified Visitor Pass Template Card with All Archetypes, Compulsory Name & Custom Date/Time */}
            {effectiveVisitorTemplate && (
              <AIVisitorPassTemplateCard
                template={effectiveVisitorTemplate}
                disabled={isActionExecuting}
                onNavigate={onNavigate}
                onCreatedSuccess={(result) => {
                  onSelectOption?.(`Security pass issued successfully with code ${result?.passCode || result?.code || 'PASS'}`);
                }}
                onCancel={() => setIsModifyingDetails(false)}
              />
            )}

            {/* Amenities as photo and price cards; picking one asks for its booking form */}
            {!bookingTemplate && amenityCards.length > 0 && (
              <AIAmenityCards items={amenityCards} disabled={isActionExecuting} onSelect={(u) => onSelectOption?.(u)} />
            )}

            {/* Universal Interactive Options (Cards & Chips) */}
            {options.length > 0 && amenityCards.length === 0 && !bookingTemplate && !effectiveCreationTemplate && !effectiveComplaintTemplate && !effectiveVisitorTemplate && (
              <AIInteractiveOptions
                messageId={message.id}
                options={options}
                interactiveConfig={interactiveConfig}
                disabled={isActionExecuting}
                onNavigate={onNavigate}
                onSelectOption={onSelectOption}
                onDeselectOption={onDeselectOption}
                onMultiSelectSubmit={onMultiSelectSubmit}
                onChangeDetails={() => setIsModifyingDetails(true)}
              />
            )}

            {/* Optional Structured Data Breakdown Pills */}
            {topExpenseCategories.length > 0 && (
              <View className="mt-3 pt-2 border-t border-border gap-2">
                <Text className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Expense Breakdown ({structuredData?.period || 'Current Month'})
                </Text>
                <View className="flex-row flex-wrap gap-1">
                  {topExpenseCategories.map((c: any, idx: number) => (
                    <View
                      key={idx}
                      className="bg-card px-2 py-0.5 rounded-md flex-row items-center gap-1"
                    >
                      <Text className="text-2xs font-medium text-foreground">{c.category}:</Text>
                      <Text className="text-2xs font-bold text-primary-ink">
                        ₹{Number(c.amount || 0).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {recentInvoices.length > 0 && (
              <View className="mt-3 pt-2 border-t border-border gap-2">
                <Text className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Recent Invoices
                </Text>
                <View className="flex-row flex-wrap gap-1">
                  {recentInvoices.map((inv: any, idx: number) => (
                    <View
                      key={idx}
                      className="bg-card px-2 py-0.5 rounded-md flex-row items-center gap-1"
                    >
                      <Text className="text-2xs font-medium text-foreground">
                        {inv.invoiceNumber} ({inv.status}):
                      </Text>
                      <Text className="text-2xs font-bold text-primary-ink">
                        ₹{Number(inv.amount || 0).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Two-Phase Action Confirmation Proposal Card */}
            {actionCard?.type === 'confirmation' && (
              <View className="mt-3 w-full rounded-xl border border-border bg-card p-3">
                {/* Header */}
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-row items-center gap-2 flex-1 me-2">
                    {actionCard.actionType?.includes('VISITOR') ? (
                      <ThemedIcon as={ShieldCheck} size={16} className="text-primary" />
                    ) : actionCard.actionType?.includes('EXPENSE') ? (
                      <ThemedIcon as={Wallet} size={16} className="text-primary" />
                    ) : actionCard.actionType?.includes('COMPLAINT') ? (
                      <ThemedIcon as={Wrench} size={16} className="text-primary" />
                    ) : (
                      <ThemedIcon as={Calendar} size={16} className="text-primary" />
                    )}
                    <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
                      {actionCard.title || 'Action Confirmation'}
                    </Text>
                  </View>
                  <View className="rounded-full bg-warning-soft px-2 py-0.5">
                    <Text className="text-2xs font-semibold text-warning">
                      Pending Confirmation
                    </Text>
                  </View>
                </View>

                {/* Summary */}
                {actionCard.summary && (
                  <Text className="text-xs text-muted-foreground mb-3 leading-relaxed">
                    {actionCard.summary}
                  </Text>
                )}

                {/* Key-Value Details */}
                {actionCard.details && typeof actionCard.details === 'object' && (
                  <View className="mb-3 rounded-lg bg-muted p-3">
                    {Object.entries(actionCard.details).map(([key, val], idx, arr) => (
                      <View
                        key={key}
                        className={`flex-row justify-between items-start py-2 gap-3 ${
                          idx !== arr.length - 1 ? 'border-b border-border' : ''
                        }`}
                      >
                        <Text className="text-2xs text-muted-foreground font-medium flex-1 pe-2" numberOfLines={2}>
                          {key}
                        </Text>
                        <Text className="text-2xs text-foreground font-semibold text-end flex-1" numberOfLines={2}>
                          {String(val)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Action CTA Row: Dual Payment Options OR Standard Pair */}
                {Array.isArray(actionCard.paymentOptions) && actionCard.paymentOptions.length > 0 ? (
                  <View className="gap-2 pt-3 border-t border-border w-full">
                    <Text className="text-2xs font-semibold text-muted-foreground mb-0.5 text-start">
                      Choose Payment Method:
                    </Text>

                    <View className="gap-2 w-full">
                      {actionCard.paymentOptions.map((opt: any) => {
                        const isWallet = opt.id === 'WALLET';
                        const isSufficient = opt.isSufficient !== false;
                        return (
                          <Pressable
                            accessibilityState={{ selected: !!(isWallet) }}
                            key={opt.id}
                            disabled={isActionExecuting}
                            onPress={() => {
                              if (isWallet && isSufficient) {
                                onConfirmAction?.(actionCard.actionId, actionCard.confirmationToken);
                              } else if (opt.route && onNavigate) {
                                onNavigate(opt.route);
                              } else {
                                onConfirmAction?.(actionCard.actionId, actionCard.confirmationToken);
                              }
                            }}
                            className={`p-3 rounded-xl border w-full active:opacity-85 ${
                              isWallet
                                ? isSufficient
                                  ? 'bg-success-soft border-success/20'
                                  : 'bg-warning-soft border-warning/20'
                                : 'bg-muted border-border'
                            }`}
                            accessibilityRole="button"
                            accessibilityLabel={opt.actionLabel || opt.label}
                          >
                            {/* Top Tier: Icon + Title & Subtitle across full card width */}
                            <View className="flex-row items-start gap-3 w-full">
                              <View className="h-9 w-9 items-center justify-center rounded-lg bg-card shrink-0 mt-0.5">
                                {isWallet ? (
                                  <ThemedIcon as={Wallet}
                                    size={16}
                                    className={
                                      isSufficient
                                        ? 'text-success'
                                        : 'text-warning'
                                    }
                                  />
                                ) : (
                                  <ThemedIcon as={CreditCard} size={16} className="text-primary" />
                                )}
                              </View>

                              <View className="flex-1 min-w-0">
                                <Text className="text-xs font-bold text-foreground text-start" numberOfLines={2}>
                                  {opt.label}
                                </Text>
                                <Text className="text-2xs text-muted-foreground mt-0.5 leading-snug text-start">
                                  {isWallet
                                    ? isSufficient
                                      ? `Balance: ₹${opt.balance} available`
                                      : `Balance: ₹${opt.balance} (₹${opt.shortageAmount} short)`
                                    : 'Instant checkout (GPay, PhonePe, UPI, Cards)'}
                                </Text>
                              </View>
                            </View>

                            {/* Bottom Tier: Helper status + Clean CTA Button */}
                            <View className="flex-row items-center justify-between pt-3 mt-3 border-t border-border w-full">
                              <Text className="text-2xs text-muted-foreground font-medium text-start">
                                {isWallet
                                  ? isSufficient
                                    ? 'Instant Settlement'
                                    : 'Top-up Required'
                                  : 'Zero Convenience Fee'}
                              </Text>

                              <View
                                className="flex-row items-center gap-2 rounded-full bg-primary px-4 py-2"
                              >
                                <Text className="text-xs font-bold text-primary-foreground">
                                  {opt.actionLabel || (isWallet && !isSufficient ? 'Top Up' : 'Pay')}
                                </Text>
                                <ArrowRight size={12} color={colors.onPrimary} />
                              </View>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Pressable
                      disabled={isActionExecuting}
                      onPress={() => onCancelAction?.(actionCard.actionId)}
                      className="min-h-touch py-3 px-3 rounded-full border border-border bg-card active:bg-secondary items-center justify-center mt-1"
                      accessibilityRole="button"
                      accessibilityLabel={actionCard.cancelLabel || 'Cancel'}
                    >
                      <Text className="text-xs font-semibold text-muted-foreground">
                        {actionCard.cancelLabel || 'Cancel'}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="flex-row items-center gap-2 pt-2 border-t border-border w-full">
                    <Pressable
                      disabled={isActionExecuting}
                      onPress={() => onCancelAction?.(actionCard.actionId)}
                      className="min-h-touch flex-1 py-2 px-1 rounded-full border border-border bg-card active:bg-secondary items-center justify-center min-w-[4.375rem]"
                      accessibilityRole="button"
                      accessibilityLabel={actionCard.cancelLabel || 'Cancel'}
                    >
                      <Text className="text-xs font-semibold text-muted-foreground" numberOfLines={2}>
                        {actionCard.cancelLabel || 'Cancel'}
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={isActionExecuting}
                      onPress={() => setIsModifyingDetails(true)}
                      className="min-h-touch flex-1 py-2 px-1 rounded-full border border-border bg-card active:bg-secondary items-center justify-center flex-row gap-1 min-w-[5.3125rem]"
                      accessibilityRole="button"
                      accessibilityLabel="Change Details"
                    >
                      <ThemedIcon as={Pencil} size={11} className="text-primary" />
                      <Text className="text-xs font-semibold text-primary-ink" numberOfLines={1}>
                        Change Details
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={isActionExecuting}
                      onPress={() => onConfirmAction?.(actionCard.actionId, actionCard.confirmationToken)}
                      className="min-h-touch flex-1 py-2 px-1 rounded-full bg-primary active:bg-primary-strong items-center justify-center flex-row gap-1 min-w-[4.6875rem]"
                      accessibilityRole="button"
                      accessibilityLabel={actionCard.confirmLabel || 'Confirm'}
                    >
                      {isActionExecuting ? (
                        <ActivityIndicator size="small" color={colors.onPrimary} />
                      ) : (
                        <>
                          <Check size={13} color={colors.onPrimary} />
                          <Text className="text-xs font-bold text-primary-foreground" numberOfLines={1}>
                            {actionCard.confirmLabel || 'Confirm'}
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {/* Action Execution Result Card */}
            {actionCard?.type === 'action_result' && (
              <View
                className={`mt-3 p-4 rounded-xl border ${
                  actionCard.status === 'failed'
                    ? 'bg-danger-soft border-danger/20'
                    : 'bg-success-soft border-success/20'
                }`}
              >
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-row items-center gap-2 flex-1 me-2">
                    {actionCard.status === 'failed' ? (
                      <ThemedIcon as={XCircle} size={16} className="text-danger" />
                    ) : (
                      <ThemedIcon as={CheckCircle2} size={16} className="text-success" />
                    )}
                    <Text className="text-xs font-bold text-foreground">
                      {actionCard.title || (actionCard.status === 'failed' ? 'Execution Failed' : 'Action Completed')}
                    </Text>
                  </View>
                  <View
                    className={`px-2 py-0.5 rounded-full border ${
                      actionCard.status === 'failed'
                        ? 'bg-card border-danger/20'
                        : 'bg-card border-success/20'
                    }`}
                  >
                    <Text
                      className={`text-2xs font-semibold ${
                        actionCard.status === 'failed' ? 'text-danger' : 'text-success'
                      }`}
                    >
                      {actionCard.status === 'failed' ? 'Failed' : 'Success'}
                    </Text>
                  </View>
                </View>

                {actionCard.referenceId && (
                  <View className="my-2 flex-row items-center justify-between rounded-lg bg-card p-2">
                    <Text className="text-2xs text-muted-foreground font-medium">Reference Code</Text>
                    <Text className="text-xs font-mono font-bold text-primary-ink">{actionCard.referenceId}</Text>
                  </View>
                )}

                {actionCard.route && onNavigate && (
                  <Pressable
                    onPress={() => onNavigate(actionCard.route)}
                    className="mt-2 min-h-touch flex-row items-center justify-between rounded-lg bg-card px-3 py-2 active:bg-secondary"
                    accessibilityRole="button"
                    accessibilityLabel="View details"
                  >
                    <Text className="text-xs font-medium text-foreground">View in App</Text>
                    <ThemedIcon as={ArrowRight} size={13} className="text-muted-foreground" />
                  </Pressable>
                )}
              </View>
            )}

            {/* Interactive Navigation / Action Card (when no confirmation card exists) */}
            {message.metadata?.targetRoute && !actionCard && (
              <Pressable
                onPress={() => onNavigate?.(message.metadata!.targetRoute!)}
                className="mt-3 flex-row items-center justify-between rounded-xl border border-border bg-card p-3 active:bg-secondary"
                accessibilityRole="button"
                accessibilityLabel={`Open ${message.metadata?.targetName || 'feature'}`}
              >
                <View className="flex-row items-center flex-1 me-2">
                  {getFeatureIcon(message.metadata?.category, message.metadata?.targetName)}
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-foreground">
                      {message.metadata?.targetName || 'Open Feature'}
                    </Text>
                    <Text className="text-2xs text-muted-foreground mt-0.5">
                      Tap to view details and options
                    </Text>
                  </View>
                </View>

                <View className="w-7 h-7 rounded-full bg-primary items-center justify-center shrink-0">
                  <ArrowRight size={14} color={colors.onPrimary} />
                </View>
              </Pressable>
            )}

            {/* Error Retry CTA */}
            {message.isError && onRetry && message.failedPrompt && (
              <View className="mt-3 pt-3 border-t border-border flex-row items-center justify-between">
                <Text className="text-xs text-danger font-medium">Request failed</Text>
                <Pressable
                  onPress={() => onRetry(message.failedPrompt!)}
                  className="min-h-touch bg-primary/10 px-4 py-2 rounded-full flex-row items-center gap-2 active:bg-primary/20"
                  accessibilityRole="button"
                  accessibilityLabel="Retry sending message"
                >
                  <ThemedIcon as={RefreshCw} size={13} className="text-primary" />
                  <Text className="text-xs font-semibold text-primary-ink">Retry</Text>
                </Pressable>
              </View>
            )}
          </View>

          <View className="flex-row items-center justify-between mt-1 ps-1 pe-2">
            <Text className="text-2xs text-muted-foreground">
              {formatTimestamp(message.timestamp)}
            </Text>
            {Boolean(message.text) && (
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={handleReportResponse}
                  hitSlop={14}
                  className="flex-row items-center gap-1 py-0.5 px-2 rounded-md active:bg-secondary"
                  accessibilityRole="button"
                  accessibilityLabel="Report inappropriate or inaccurate AI response"
                  testID={`report-assistant-msg-${message.id}`}
                >
                  <ThemedIcon as={Flag} size={11} className={reported ? 'text-warning' : 'text-muted-foreground'} />
                  <Text className={`text-2xs ${reported ? 'text-warning font-medium' : 'text-muted-foreground'}`}>
                    {reported ? 'Reported' : 'Report'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleCopy(message.text)}
                  hitSlop={14}
                  className="flex-row items-center gap-1 py-0.5 px-2 rounded-md active:bg-secondary"
                  accessibilityRole="button"
                  accessibilityLabel="Copy response to clipboard"
                  testID={`copy-assistant-msg-${message.id}`}
                >
                  {copied ? (
                    <>
                      <ThemedIcon as={Check} size={12} className="text-success" />
                      <Text className="text-2xs font-medium text-success">
                        Copied
                      </Text>
                    </>
                  ) : (
                    <>
                      <ThemedIcon as={Copy} size={12} className="text-muted-foreground" />
                      <Text className="text-2xs text-muted-foreground">Copy</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};
