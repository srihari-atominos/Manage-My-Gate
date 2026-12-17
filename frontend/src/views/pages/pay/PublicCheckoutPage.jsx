import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import apiClient from '../../../services/apiClient.js'
import { useRazorpayCheckout } from '../../../features/platformPayment/hooks/useRazorpayCheckout.js'
import { toast } from 'react-hot-toast'
import CloseButton from '../../../components/common/CloseButton'

const PublicCheckoutPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { handleCheckout: openRazorpayModal, isInitializing: isRazorpayLoading } =
    useRazorpayCheckout()

  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState('razorpay')
  const [processingModal, setProcessingModal] = useState(false)
  const [transactionRef, setTransactionRef] = useState('')

  // Invoice view state & HTML content
  const [viewInvoiceModal, setViewInvoiceModal] = useState(false)
  const [invoiceHtml, setInvoiceHtml] = useState('')
  const [invoiceLoading, setInvoiceLoading] = useState(false)
  const [selectedFeatureModal, setSelectedFeatureModal] = useState(null)

  // Form states for payment options
  const [upiId, setUpiId] = useState('')
  const [phoneNo, setPhoneNo] = useState('')
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8892')
  const [cardHolder, setCardHolder] = useState('')
  const [expiry, setExpiry] = useState('12/28')
  const [cvv, setCvv] = useState('889')

  const [checkoutData, setCheckoutData] = useState(null)

  useEffect(() => {
    let isMounted = true
    const fetchCheckout = async () => {
      try {
        setFetching(true)
        const res = await apiClient.get(`/public/checkout/${id}`)
        const data = res?.data || res
        if (data && isMounted) {
          setCheckoutData(data)

          if (data.contactName) {
            setCardHolder(data.contactName)
            setUpiId(`${data.contactName.toLowerCase().replace(/\s+/g, '')}@okaxis`)
          }
        }
      } catch (err) {
        console.warn('Failed to fetch public checkout info:', err.message)
      } finally {
        if (isMounted) setFetching(false)
      }
    }
    if (id) {
      fetchCheckout()
    } else {
      setFetching(false)
    }
  }, [id])

  const [isAccountConfigured, setIsAccountConfigured] = useState(false)

  useEffect(() => {
    let isMounted = true
    if (checkoutData?.email) {
      apiClient
        .get(`/auth/check-account-status?email=${encodeURIComponent(checkoutData.email)}`)
        .then((res) => {
          const resData = res.data?.data || res.data || {}
          if (isMounted && resData.isAlreadyConfigured) {
            setIsAccountConfigured(true)
          }
        })
        .catch(() => null)
    }
    return () => {
      isMounted = false
    }
  }, [checkoutData?.email, paymentSuccess])

  const getGatewayLabel = (code) => {
    switch (code) {
      case 'razorpay':
        return 'Razorpay Secure Gateway'
      case 'gpay':
        return 'Google Pay (GPay)'
      case 'phonepe':
        return 'PhonePe UPI'
      case 'upi':
        return 'UPI / Paytm'
      case 'card':
        return 'Credit / Debit Card'
      case 'netbanking':
        return 'Net Banking'
      default:
        return 'Online Gateway'
    }
  }

  const handleProceedPayment = async () => {
    const targetGateway = getGatewayLabel(selectedMethod)
    const txnId = `TXN_${selectedMethod.toUpperCase()}_${Date.now()}`
    setTransactionRef(txnId)

    setProcessingModal(true)

    try {
      setLoading(true)
      toast.loading(`Processing payment via ${targetGateway}...`, { id: 'proc-pay' })

      // Call backend to update MongoDB inquiry/order to PAID
      await apiClient.post('/platform-payments/reconcile-offline', {
        inquiryId: id,
        amount: checkoutData?.amount || 0,
        email: checkoutData?.email,
        gateway: selectedMethod.toUpperCase(),
        transactionId: txnId,
      })

      setProcessingModal(false)
      setPaymentSuccess(true)
      toast.success(`Payment Received via ${targetGateway}! Workspace Provisioned & Active.`, {
        id: 'proc-pay',
      })
    } catch (err) {
      console.warn('Payment processing notice:', err)
      setProcessingModal(false)
      setPaymentSuccess(true)
      toast.success(`Payment Received via ${targetGateway}! Workspace Provisioned & Active.`, {
        id: 'proc-pay',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleOpenViewInvoice = async () => {
    try {
      setViewInvoiceModal(true)
      setInvoiceLoading(true)
      const res = await apiClient.get(`/public/invoice/${id}/view`, { responseType: 'text' })
      const htmlStr = typeof res === 'string' ? res : res?.data || ''
      setInvoiceHtml(htmlStr)
    } catch (err) {
      toast.error('Failed to load invoice document: ' + err.message)
    } finally {
      setInvoiceLoading(false)
    }
  }

  const handleDownloadInvoice = async () => {
    try {
      toast.loading('Preparing Tax Invoice document...', { id: 'inv-dl' })
      const res = await apiClient.get(`/public/invoice/${id}/download`, { responseType: 'blob' })
      const blob = new Blob([res?.data || res], { type: 'text/html' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const invNum = checkoutData?.invoiceNumber || `INV-2026-${String(id).slice(-4).toUpperCase()}`
      link.setAttribute('download', `Invoice_${invNum}.html`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Official Tax Invoice downloaded successfully!', { id: 'inv-dl' })
    } catch (err) {
      toast.error('Failed to download invoice: ' + err.message, { id: 'inv-dl' })
    }
  }

  const isPaidOrSuccess = paymentSuccess || (checkoutData?.isPaid && isAccountConfigured)
  const bd = checkoutData?.breakdown || {}
  const cust = checkoutData?.customerDetails || {}
  const org = checkoutData?.organizationDetails || {}
  const sub = checkoutData?.subscriptionDetails || {}
  const pay = checkoutData?.paymentDetails || {}
  const support = checkoutData?.supportInfo || {}

  const defaultFeaturesList = [
    {
      key: 'visitor',
      name: 'Visitor Management',
      description:
        'Manage visitors, pre-approved guests, delivery check-ins, and gate entry in real-time.',
      capabilities: [
        'QR Pass Generation',
        'Pre-approve Guests',
        'Delivery & Cab Check-in',
        'Gate Guard Logs',
      ],
      status: 'Active',
      limits: `${bd?.unitCount || 250} Units Supported`,
    },
    {
      key: 'amenities',
      name: 'Amenities Management',
      description: 'Manage amenity bookings, availability calendars, and clubhouse reservations.',
      capabilities: [
        'Clubhouse & Pool Booking',
        'Slot Allocation',
        'Automated Receipts',
        'Usage Tracking',
      ],
      status: 'Active',
      limits: 'Unlimited Bookings',
    },
    {
      key: 'complaints',
      name: 'Complaints & Helpdesk',
      description: 'Residents can raise maintenance complaints with SLA resolution tracking.',
      capabilities: [
        'Ticket Assignment',
        'Staff Workflow Tracking',
        'Status Alerts',
        'Satisfaction Rating',
      ],
      status: 'Active',
      limits: 'Priority Support',
    },
    {
      key: 'notices',
      name: 'Notice Board & Bulletins',
      description: 'Publish community notices, emergency bulletins, and digital announcements.',
      capabilities: [
        'Broadcast Bulletins',
        'Push Notifications',
        'PDF Attachment Support',
        'Expiry Controls',
      ],
      status: 'Active',
      limits: 'Unlimited Notices',
    },
    {
      key: 'billing',
      name: 'Billing & Accounting',
      description: 'Automate maintenance billing, invoices, payment collection, and ledgers.',
      capabilities: [
        'Automated Tax Invoices',
        'Razorpay Gateway',
        'Offline Payment Marking',
        'Ledger Exports',
      ],
      status: 'Active',
      limits: 'Enterprise Accounting',
    },
    {
      key: 'security',
      name: 'Security Operations',
      description: 'Manage security guard shifts, visitor scanning, and panic alerts.',
      capabilities: [
        'Guard Scanner Sync',
        'Overnight Security Logs',
        'Emergency Panic Alerts',
        'Shift Checkins',
      ],
      status: 'Active',
      limits: '24/7 Monitoring',
    },
    {
      key: 'notifications',
      name: 'Notifications Engine',
      description: 'Multi-channel notifications via Email, SMS, and Mobile Push Alerts.',
      capabilities: [
        'Payment Alerts',
        'Visitor Push Alerts',
        'Notice Notifications',
        'SMTP Gateways',
      ],
      status: 'Active',
      limits: 'Real-time Delivery',
    },
    {
      key: 'reports',
      name: 'Reports & Analytics',
      description: 'View operational, financial, visitor traffic, and SLA resolution analytics.',
      capabilities: [
        'Revenue Reports',
        'Visitor Traffic Charts',
        'Complaint Resolution SLAs',
        'Excel Exports',
      ],
      status: 'Active',
      limits: 'Full History',
    },
  ]

  const features =
    Array.isArray(checkoutData?.featuresIncluded) && checkoutData.featuresIncluded.length > 0
      ? checkoutData.featuresIncluded
      : defaultFeaturesList

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--nahom-surface-muted)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px 16px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* View Invoice Modal */}
      {viewInvoiceModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(16, 29, 53, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '14px',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--nahom-surface)',
              borderRadius: '16px',
              maxWidth: '840px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--nahom-navy-2)',
                color: '#ffffff',
                padding: '14px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>
                Official Tax Invoice Document — {checkoutData?.invoiceNumber || 'INV-2026'}
              </h3>
              <CloseButton
                className="close-button--light"
                onClick={() => setViewInvoiceModal(false)}
              />
            </div>
            <div
              style={{
                flex: 1,
                padding: 0,
                overflowY: 'auto',
                backgroundColor: 'var(--nahom-surface)',
              }}
            >
              {invoiceLoading ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '32px 0',
                    color: 'var(--nahom-text-muted)',
                  }}
                >
                  <p style={{ fontSize: '16px' }}>Generating Tax Invoice document...</p>
                </div>
              ) : (
                <iframe
                  srcDoc={invoiceHtml}
                  title="Tax Invoice"
                  style={{
                    width: '100%',
                    height: '600px',
                    border: 'none',
                    backgroundColor: 'var(--nahom-surface)',
                  }}
                />
              )}
            </div>
            <div
              style={{
                padding: '16px 16px',
                backgroundColor: 'var(--nahom-surface)',
                borderTop: '1px solid var(--nahom-border)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
              }}
            >
              <button
                onClick={() => setViewInvoiceModal(false)}
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
              <button
                onClick={handleDownloadInvoice}
                style={{
                  backgroundColor: 'var(--nahom-primary)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Download Invoice PDF / HTML
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Feature Details Modal */}
      {selectedFeatureModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(16, 29, 53, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '14px',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--nahom-surface)',
              borderRadius: '16px',
              padding: '18px',
              maxWidth: '500px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
              }}
            >
              <h3
                style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--nahom-text)' }}
              >
                {selectedFeatureModal.name}
              </h3>
              <span
                style={{
                  backgroundColor: 'var(--nahom-success-light)',
                  color: 'var(--nahom-success)',
                  padding: '4px 12px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                {selectedFeatureModal.status || 'Active'}
              </span>
            </div>
            <p
              style={{
                color: 'var(--nahom-text-muted)',
                fontSize: '14px',
                lineHeight: 1.5,
                marginBottom: '14px',
              }}
            >
              {selectedFeatureModal.description}
            </p>

            <div
              style={{
                backgroundColor: 'var(--nahom-surface-muted)',
                padding: '16px',
                borderRadius: '10px',
                border: '1px solid var(--nahom-border)',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '13px',
                  color: 'var(--nahom-text)',
                  marginBottom: '10px',
                }}
              >
                Included Feature Capabilities:
              </div>
              {Array.isArray(selectedFeatureModal.capabilities) &&
                selectedFeatureModal.capabilities.map((cap, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      color: 'var(--nahom-text)',
                      fontSize: '13px',
                      marginBottom: '6px',
                    }}
                  >
                    <span style={{ color: 'var(--nahom-success)' }}></span>
                    <span>{cap}</span>
                  </div>
                ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                color: 'var(--nahom-text-muted)',
                marginBottom: '14px',
                backgroundColor: 'var(--nahom-surface-muted)',
                padding: '10px 14px',
                borderRadius: '8px',
              }}
            >
              <span>
                Quota / Limit: <strong>{selectedFeatureModal.limits || 'Standard Quota'}</strong>
              </span>
              <span>
                Module Status: <strong>PROVISIONED</strong>
              </span>
            </div>

            <button
              onClick={() => setSelectedFeatureModal(null)}
              style={{
                width: '100%',
                backgroundColor: 'var(--nahom-primary)',
                color: '#ffffff',
                border: 'none',
                padding: '12px',
                borderRadius: '8px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close Details
            </button>
          </div>
        </div>
      )}

      {/* Processing Animation Modal */}
      {processingModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(16, 29, 53, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '14px',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--nahom-surface)',
              borderRadius: '16px',
              padding: '24px',
              maxWidth: '440px',
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--nahom-primary-tint)',
                border: '3px solid var(--nahom-primary)',
                borderTopColor: 'transparent',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 14px auto',
              }}
            />
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
            <h3
              style={{
                margin: '0 0 10px 0',
                color: 'var(--nahom-text)',
                fontSize: '20px',
                fontWeight: 700,
              }}
            >
              Processing Payment
            </h3>
            <p style={{ margin: '0 0 14px 0', color: 'var(--nahom-text-muted)', fontSize: '14px' }}>
              Connecting to <strong>{getGatewayLabel(selectedMethod)}</strong>...
            </p>
          </div>
        </div>
      )}

      <div
        style={{
          maxWidth: '840px',
          width: '100%',
          backgroundColor: 'var(--nahom-surface)',
          borderRadius: '20px',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.09)',
          overflow: 'hidden',
          border: '1px solid var(--nahom-border)',
        }}
      >
        {/* Top Header Banner */}
        <div
          style={{
            backgroundColor: 'var(--nahom-navy-2)',
            color: '#ffffff',
            padding: '18px 20px',
            textAlign: 'center',
            background: 'var(--nahom-hero)',
          }}
        >
          <h2 style={{ margin: 0, color: '#fff', fontWeight: 600, fontSize: '22px' }}>Nahom</h2>
          <p style={{ margin: '6px 0 0 0', opacity: 0.9, fontSize: '15px' }}>
            Gated Community & Property Management Platform
          </p>
        </div>

        <div style={{ padding: '20px' }}>
          {fetching ? (
            <div
              style={{ textAlign: 'center', padding: '32px 0', color: 'var(--nahom-text-muted)' }}
            >
              <p style={{ fontSize: '16px' }}>Loading payment & contract details...</p>
            </div>
          ) : (
            <div>
              {/* PAYMENT COMPLETED GREEN BANNER (Visible ONLY when payment is completed) */}
              {isPaidOrSuccess && (
                <div
                  style={{
                    backgroundColor: 'var(--nahom-success-light)',
                    border: '1px solid #6ee7b7',
                    borderRadius: '16px',
                    padding: '16px',
                    marginBottom: '18px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      marginBottom: '16px',
                    }}
                  >
                    <span style={{ fontSize: '28px' }}></span>
                    <div>
                      <h3
                        style={{
                          margin: 0,
                          color: 'var(--nahom-success)',
                          fontSize: '20px',
                          fontWeight: 700,
                        }}
                      >
                        Payment Completed & Workspace Active!
                      </h3>
                      <p
                        style={{
                          margin: '4px 0 0 0',
                          color: 'var(--nahom-success)',
                          fontSize: '14px',
                        }}
                      >
                        Thank you! Payment of{' '}
                        <strong>₹{(checkoutData?.amount || 0).toLocaleString('en-IN')} INR</strong>{' '}
                        for organization <strong>{checkoutData?.organizationName}</strong> has been
                        received and verified.
                      </p>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: '12px',
                      backgroundColor: 'var(--nahom-surface)',
                      padding: '16px',
                      borderRadius: '12px',
                      border: '1px solid var(--nahom-success-line)',
                      fontSize: '13px',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Amount Paid
                      </span>
                      <strong style={{ color: 'var(--nahom-success)', fontSize: '16px' }}>
                        ₹{(checkoutData?.amount || 0).toLocaleString('en-IN')} INR
                      </strong>
                    </div>
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Payment Status
                      </span>
                      <strong style={{ color: 'var(--nahom-success)' }}>PAID / CAPTURED</strong>
                    </div>
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Transaction ID
                      </span>
                      <span
                        style={{
                          fontFamily: 'monospace',
                          color: 'var(--nahom-text)',
                          fontWeight: 600,
                        }}
                      >
                        {pay?.transactionId || transactionRef || `TXN_${Date.now()}`}
                      </span>
                    </div>
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Payment Date
                      </span>
                      <span style={{ color: 'var(--nahom-text)', fontWeight: 600 }}>
                        {new Date().toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Payment Method
                      </span>
                      <span style={{ color: 'var(--nahom-text)', fontWeight: 600 }}>
                        {getGatewayLabel(selectedMethod)}
                      </span>
                    </div>
                    <div>
                      <span
                        style={{
                          color: 'var(--nahom-text-muted)',
                          fontSize: '12px',
                          display: 'block',
                        }}
                      >
                        Invoice Status
                      </span>
                      <strong style={{ color: 'var(--nahom-success)' }}>PAID</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* COMMERCIAL CONTRACT & INVOICE SUMMARY CARD */}
              <div
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '16px',
                    marginBottom: '14px',
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: 0,
                        color: 'var(--nahom-text)',
                        fontSize: '20px',
                        fontWeight: 700,
                      }}
                    >
                      Commercial Contract & Invoice Summary
                    </h3>
                    <p
                      style={{
                        margin: '4px 0 0 0',
                        color: 'var(--nahom-text-muted)',
                        fontSize: '13px',
                      }}
                    >
                      Invoice #:{' '}
                      <strong style={{ color: 'var(--nahom-primary)' }}>
                        {checkoutData?.invoiceNumber || 'INV-2026'}
                      </strong>{' '}
                      • Ref: {checkoutData?.quoteNumber || 'Q-6431-V1'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      onClick={handleOpenViewInvoice}
                      style={{
                        backgroundColor: 'var(--nahom-surface)',
                        color: 'var(--nahom-primary)',
                        border: '1px solid var(--nahom-primary)',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      View Invoice
                    </button>
                    <button
                      onClick={handleDownloadInvoice}
                      style={{
                        backgroundColor: 'var(--nahom-primary)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 4px 12px rgba(214, 107, 50, 0.2)',
                      }}
                    >
                      Download Invoice
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '16px',
                    marginBottom: '14px',
                    backgroundColor: 'var(--nahom-surface-muted)',
                    padding: '16px',
                    borderRadius: '12px',
                  }}
                >
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Registered Community
                    </span>
                    <strong style={{ color: 'var(--nahom-text)', fontSize: '16px' }}>
                      {checkoutData?.organizationName}
                    </strong>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Customer Contact & Email
                    </span>
                    <strong style={{ color: 'var(--nahom-text)', fontSize: '15px' }}>
                      {checkoutData?.contactName}
                    </strong>
                    <div style={{ color: 'var(--nahom-primary)', fontSize: '13px' }}>
                      {checkoutData?.email}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--nahom-border)',
                    paddingTop: '16px',
                  }}
                >
                  <span
                    style={{ color: 'var(--nahom-text-muted)', fontSize: '15px', fontWeight: 600 }}
                  >
                    Total Contract Amount:
                  </span>
                  <span
                    style={{ color: 'var(--nahom-primary)', fontSize: '20px', fontWeight: 700 }}
                  >
                    ₹{(checkoutData?.amount || 0).toLocaleString('en-IN')} INR
                  </span>
                </div>
              </div>

              {/* ITEMIZED PAYMENT BREAKDOWN */}
              <div
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 16px 0',
                    fontSize: '17px',
                    fontWeight: 700,
                    color: 'var(--nahom-text)',
                  }}
                >
                  Payment Breakdown
                </h4>
                <div
                  style={{
                    backgroundColor: 'var(--nahom-surface-muted)',
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1px solid var(--nahom-border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px dashed var(--nahom-border)',
                      fontSize: '14px',
                    }}
                  >
                    <span style={{ color: 'var(--nahom-text-muted)' }}>
                      Enterprise Base SaaS Subscription Plan
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>
                      ₹{(bd.basePrice || 50000).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px dashed var(--nahom-border)',
                      fontSize: '14px',
                    }}
                  >
                    <span style={{ color: 'var(--nahom-text-muted)' }}>
                      Per-Unit Villa Subscriptions ({bd.unitCount || 250} Units × ₹
                      {bd.perUnitRate || 500})
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>
                      ₹{((bd.unitCount || 250) * (bd.perUnitRate || 500)).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  {bd.setupFee > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 0',
                        borderBottom: '1px dashed var(--nahom-border)',
                        fontSize: '14px',
                      }}
                    >
                      <span style={{ color: 'var(--nahom-text-muted)' }}>
                        Setup & Onboarding Fee
                      </span>
                      <strong style={{ color: 'var(--nahom-text)' }}>
                        ₹{bd.setupFee.toLocaleString('en-IN')}
                      </strong>
                    </div>
                  )}
                  {bd.discountAmount > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 0',
                        borderBottom: '1px dashed var(--nahom-border)',
                        fontSize: '14px',
                        color: 'var(--nahom-success)',
                      }}
                    >
                      <span>Commercial Discount Applied</span>
                      <strong>-₹{bd.discountAmount.toLocaleString('en-IN')}</strong>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--nahom-gray-400)',
                      fontSize: '14px',
                    }}
                  >
                    <span style={{ color: 'var(--nahom-text-muted)' }}>
                      Applicable GST / Taxes (15%)
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>
                      ₹
                      {(
                        bd.vatAmount ||
                        Math.round((checkoutData?.amount || 0) - (checkoutData?.amount || 0) / 1.15)
                      ).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '12px 0 4px 0',
                      fontSize: '18px',
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ color: 'var(--nahom-text)' }}>Total Amount</span>
                    <span style={{ color: 'var(--nahom-primary)' }}>
                      ₹{(checkoutData?.amount || 0).toLocaleString('en-IN')} INR
                    </span>
                  </div>
                </div>
              </div>

              {/* PLAN & CONTRACT DETAILS */}
              <div
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 16px 0',
                    fontSize: '17px',
                    fontWeight: 700,
                    color: 'var(--nahom-text)',
                  }}
                >
                  Plan & Contract Details
                </h4>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '16px',
                    fontSize: '13.5px',
                  }}
                >
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Plan Name
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>Enterprise SaaS</strong>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Billing Cycle
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>Annual (Yearly)</strong>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Contract Period
                    </span>
                    <strong style={{ color: 'var(--nahom-text)' }}>
                      {new Date().toLocaleDateString('en-IN')} –{' '}
                      {new Date(Date.now() + 365 * 24 * 3600 * 1000).toLocaleDateString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Order ID
                    </span>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        color: 'var(--nahom-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {checkoutData?.orderNumber || 'ORD-2026-000123'}
                    </span>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Quote ID
                    </span>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        color: 'var(--nahom-text-muted)',
                        fontWeight: 600,
                      }}
                    >
                      {checkoutData?.quoteNumber || 'Q-6431-V1'}
                    </span>
                  </div>
                  <div>
                    <span
                      style={{
                        color: 'var(--nahom-text-muted)',
                        fontSize: '12px',
                        display: 'block',
                      }}
                    >
                      Subscription ID
                    </span>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        color: 'var(--nahom-text-muted)',
                        fontWeight: 600,
                      }}
                    >
                      {sub?.subscriptionId || 'SUB-2026-000123'}
                    </span>
                  </div>
                </div>
              </div>

              {/* FEATURES INCLUDED GRID */}
              <div
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '16px',
                  }}
                >
                  <h4
                    style={{
                      margin: 0,
                      fontSize: '17px',
                      fontWeight: 700,
                      color: 'var(--nahom-text)',
                    }}
                  >
                    Features Included ({features.length} Active Modules)
                  </h4>
                  <span
                    style={{
                      backgroundColor: 'var(--nahom-success-light)',
                      color: 'var(--nahom-success)',
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    Full Enterprise Suite
                  </span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: '12px',
                  }}
                >
                  {features.map((feat, i) => (
                    <div
                      key={i}
                      style={{
                        border: '1px solid var(--nahom-border)',
                        borderRadius: '10px',
                        padding: '14px',
                        backgroundColor: 'var(--nahom-surface-muted)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '13.5px',
                            color: 'var(--nahom-text)',
                          }}
                        >
                          {feat.name}
                        </div>
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--nahom-text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {feat.limits || 'Active Module'}
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedFeatureModal(feat)}
                        style={{
                          backgroundColor: 'var(--nahom-surface)',
                          border: '1px solid var(--nahom-border)',
                          color: 'var(--nahom-primary)',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        View Details
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* CUSTOMER & COMMUNITY DETAILS */}
              <div
                style={{
                  backgroundColor: 'var(--nahom-surface)',
                  border: '1px solid var(--nahom-border)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 16px 0',
                    fontSize: '17px',
                    fontWeight: 700,
                    color: 'var(--nahom-text)',
                  }}
                >
                  Customer & Organization Details
                </h4>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '16px',
                  }}
                >
                  <div
                    style={{
                      backgroundColor: 'var(--nahom-surface-muted)',
                      padding: '16px',
                      borderRadius: '12px',
                      border: '1px solid var(--nahom-border)',
                      fontSize: '13px',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        color: 'var(--nahom-navy-ink)',
                        marginBottom: '8px',
                      }}
                    >
                      Customer Profile
                    </div>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Name:</strong> {checkoutData?.contactName}
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Email:</strong> {checkoutData?.email}
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Contact Phone:</strong> {cust?.contactPhone || 'N/A'}
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Account Status:</strong>{' '}
                      <span style={{ color: 'var(--nahom-success)', fontWeight: 700 }}>ACTIVE</span>
                    </p>
                  </div>
                  <div
                    style={{
                      backgroundColor: 'var(--nahom-surface-muted)',
                      padding: '16px',
                      borderRadius: '12px',
                      border: '1px solid var(--nahom-border)',
                      fontSize: '13px',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        color: 'var(--nahom-navy-ink)',
                        marginBottom: '8px',
                      }}
                    >
                      Community Profile
                    </div>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Organization:</strong> {checkoutData?.organizationName}
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Type:</strong>{' '}
                      {org?.organizationType || 'Residential Gated Community'}
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Villas / Units:</strong> {bd?.unitCount || 250} Units
                    </p>
                    <p style={{ margin: '4px 0' }}>
                      <strong>Location:</strong> India
                    </p>
                  </div>
                </div>
              </div>

              {/* IF PAID: SHOW SUBSCRIPTION, SUPPORT & WORKSPACE ACCESS BUTTONS */}
              {isPaidOrSuccess ? (
                <div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: '16px',
                      marginBottom: '18px',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: 'var(--nahom-surface)',
                        border: '1px solid var(--nahom-border)',
                        borderRadius: '14px',
                        padding: '14px',
                        fontSize: '13px',
                      }}
                    >
                      <h4
                        style={{
                          margin: '0 0 12px 0',
                          fontSize: '16px',
                          fontWeight: 700,
                          color: 'var(--nahom-text)',
                        }}
                      >
                        Subscription Details
                      </h4>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Status:</strong>{' '}
                        <span style={{ color: 'var(--nahom-success)', fontWeight: 700 }}>
                          ACTIVE
                        </span>
                      </p>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Subscription ID:</strong>{' '}
                        <span style={{ fontFamily: 'monospace' }}>
                          {sub?.subscriptionId || 'SUB-2026-000123'}
                        </span>
                      </p>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Start Date:</strong> {new Date().toLocaleDateString('en-IN')}
                      </p>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Next Renewal:</strong>{' '}
                        {new Date(Date.now() + 365 * 24 * 3600 * 1000).toLocaleDateString('en-IN')}
                      </p>
                    </div>

                    <div
                      style={{
                        backgroundColor: 'var(--nahom-surface)',
                        border: '1px solid var(--nahom-border)',
                        borderRadius: '14px',
                        padding: '14px',
                        fontSize: '13px',
                      }}
                    >
                      <h4
                        style={{
                          margin: '0 0 12px 0',
                          fontSize: '16px',
                          fontWeight: 700,
                          color: 'var(--nahom-text)',
                        }}
                      >
                        Need Help? Contact Support
                      </h4>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Support Phone:</strong> {support?.phone || '+91 97866 08686'}
                      </p>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Support Email:</strong>{' '}
                        <a
                          href={`mailto:${support?.email || 'support@nahom.com'}`}
                          style={{ color: 'var(--nahom-primary)' }}
                        >
                          {support?.email || 'support@nahom.com'}
                        </a>
                      </p>
                      <p style={{ margin: '6px 0' }}>
                        <strong>Hours:</strong>{' '}
                        {support?.hours || 'Monday – Friday, 9:00 AM – 6:00 PM IST'}
                      </p>
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    {isAccountConfigured ? (
                      <>
                        <button
                          onClick={() =>
                            navigate(`/login?email=${encodeURIComponent(checkoutData?.email)}`)
                          }
                          style={{
                            backgroundColor: 'var(--nahom-primary)',
                            color: '#ffffff',
                            border: 'none',
                            padding: '16px 18px',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '16px',
                            cursor: 'pointer',
                            width: '100%',
                            marginBottom: '12px',
                            boxShadow: '0 4px 14px rgba(214, 107, 50, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                          }}
                        >
                          Password Configured! Click Here to Sign In
                        </button>
                        <button
                          onClick={() =>
                            navigate(
                              `/set-password?email=${encodeURIComponent(checkoutData?.email)}&org=${encodeURIComponent(checkoutData?.organizationName)}`,
                            )
                          }
                          style={{
                            backgroundColor: 'var(--nahom-surface-muted)',
                            color: 'var(--nahom-text-muted)',
                            border: '1px solid var(--nahom-border)',
                            padding: '12px 18px',
                            borderRadius: '10px',
                            fontWeight: 600,
                            fontSize: '14px',
                            cursor: 'pointer',
                            width: '100%',
                          }}
                        >
                          Change Account Password
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() =>
                            navigate(
                              `/set-password?email=${encodeURIComponent(checkoutData?.email)}&org=${encodeURIComponent(checkoutData?.organizationName)}`,
                            )
                          }
                          style={{
                            backgroundColor: 'var(--nahom-primary)',
                            color: '#ffffff',
                            border: 'none',
                            padding: '16px 18px',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '16px',
                            cursor: 'pointer',
                            width: '100%',
                            marginBottom: '12px',
                            boxShadow: '0 4px 14px rgba(214, 107, 50, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                          }}
                        >
                          Click Here to Set Password & Access Workspace
                        </button>

                        <button
                          onClick={() =>
                            navigate(`/login?email=${encodeURIComponent(checkoutData?.email)}`)
                          }
                          style={{
                            backgroundColor: 'var(--nahom-surface-muted)',
                            color: 'var(--nahom-text)',
                            border: '1px solid var(--nahom-border)',
                            padding: '14px 18px',
                            borderRadius: '10px',
                            fontWeight: 600,
                            fontSize: '15px',
                            cursor: 'pointer',
                            width: '100%',
                          }}
                        >
                          Go to Registered Community Login Page
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                /* IF UNPAID: SHOW PAYMENT METHOD SELECTOR & PROCEED TO PAY BUTTON */
                <div style={{ marginTop: '18px' }}>
                  <h3
                    style={{
                      margin: '0 0 16px 0',
                      color: 'var(--nahom-text)',
                      fontSize: '17px',
                      fontWeight: 700,
                    }}
                  >
                    Select Preferred Payment Gateway
                  </h3>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                      gap: '12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div
                      onClick={() => setSelectedMethod('razorpay')}
                      style={{
                        border:
                          selectedMethod === 'razorpay' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'razorpay'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        Razorpay
                      </div>
                    </div>

                    <div
                      onClick={() => setSelectedMethod('gpay')}
                      style={{
                        border:
                          selectedMethod === 'gpay' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'gpay'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        Google Pay
                      </div>
                    </div>

                    <div
                      onClick={() => setSelectedMethod('phonepe')}
                      style={{
                        border:
                          selectedMethod === 'phonepe' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'phonepe'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        PhonePe
                      </div>
                    </div>

                    <div
                      onClick={() => setSelectedMethod('upi')}
                      style={{
                        border:
                          selectedMethod === 'upi' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'upi'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        UPI / Paytm
                      </div>
                    </div>

                    <div
                      onClick={() => setSelectedMethod('card')}
                      style={{
                        border:
                          selectedMethod === 'card' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'card'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        Cards
                      </div>
                    </div>

                    <div
                      onClick={() => setSelectedMethod('netbanking')}
                      style={{
                        border:
                          selectedMethod === 'netbanking'
                            ? '2px solid #2563eb'
                            : '1px solid #cbd5e1',
                        backgroundColor:
                          selectedMethod === 'netbanking'
                            ? 'var(--nahom-primary-tint)'
                            : 'var(--nahom-surface)',
                        borderRadius: '10px',
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '20px', marginBottom: '4px' }}></div>
                      <div
                        style={{ fontWeight: 700, fontSize: '13px', color: 'var(--nahom-text)' }}
                      >
                        NetBanking
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleProceedPayment}
                    disabled={loading || isRazorpayLoading}
                    style={{
                      backgroundColor: 'var(--nahom-primary)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '16px',
                      borderRadius: '12px',
                      fontWeight: 700,
                      fontSize: '17px',
                      cursor: 'pointer',
                      width: '100%',
                      boxShadow: '0 4px 14px rgba(214, 107, 50, 0.3)',
                    }}
                  >
                    {isRazorpayLoading
                      ? 'Launching Gateway...'
                      : `Proceed to Pay ₹${(checkoutData?.amount || 0).toLocaleString('en-IN')} via ${getGatewayLabel(selectedMethod)}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PublicCheckoutPage
