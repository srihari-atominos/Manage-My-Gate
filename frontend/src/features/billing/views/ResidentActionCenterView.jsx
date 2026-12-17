import React, { memo, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Calendar, Download, AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import Badge from '../../../components/common/Badge'
import AppLoader from '../../../components/common/AppLoader'

import HeroLiabilityBanner from '../components/HeroLiabilityBanner'
import TenantComplianceBadge from '../components/TenantComplianceBadge'
import { useBilling } from '../hooks/useBilling'
import { openInvoicePrintWindow } from '../utils/invoiceTemplate'
import '../styles/_billing.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
}

// Status to badge variant mapping
const statusVariantMap = {
  PAID: 'success',
  PARTIALLY_PAID: 'warning',
  UNPAID: 'error',
  OVERDUE: 'error',
}

/**
 * ResidentActionCenterView
 *
 * Mobile-first financial command center for residents (owners + tenants).
 * Renders the HeroLiabilityBanner and TenantComplianceBadge in a responsive grid.
 */
const ResidentActionCenterView = memo(() => {
  const { t } = useTranslation()
  const {
    activeDues,
    loadResidentDues,
    settleOffline,
    walletBalance,
    payInvoiceWallet,
    payInvoiceRazorpay,
    verifyRazorpay,
    loadingStates,
  } = useBilling()

  const handleDownloadInvoice = (item) => {
    openInvoicePrintWindow(item)
  }

  useEffect(() => {
    loadResidentDues()

    const handleRefresh = () => {
      loadResidentDues()
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadResidentDues()
      }
    }

    window.addEventListener('billing:refreshDues', handleRefresh)
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    return () => {
      window.removeEventListener('billing:refreshDues', handleRefresh)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    }
  }, [loadResidentDues])

  const currentPeriod = useMemo(() => {
    const now = new Date()
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ]
    return `${months[now.getMonth()]} ${now.getFullYear()}`
  }, [])

  if (
    loadingStates.fetchDues &&
    !activeDues?.unitBreakdown?.length &&
    !activeDues?.secondaryCompliance?.length
  ) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--nahom-space-12)',
        }}
      >
        <AppLoader variant="block" />
        <div
          style={{
            marginTop: 'var(--nahom-space-4)',
            color: 'var(--nahom-gray-600)',
            fontSize: 'var(--nahom-font-sm)',
            fontWeight: 500,
          }}
        >
          {t('billing.fetchingDues', 'Fetching outstanding dues...')}
        </div>
      </div>
    )
  }

  return (
    <motion.div
      className="billing-os-theme resident-action-center"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page Header */}
      <motion.div
        variants={itemVariants}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 'var(--nahom-space-4)',
          marginBottom: 'var(--nahom-space-6)',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2
            style={{
              fontSize: 'var(--nahom-font-2xl)',
              fontWeight: 700,
              color: 'var(--nahom-heading)',
              marginBottom: 'var(--nahom-space-2)',
            }}
          >
            {t('billing.myFinancials', 'My Financials')}
          </h2>
          <p
            style={{
              fontSize: 'var(--nahom-font-sm)',
              color: 'var(--nahom-gray-600)',
              lineHeight: '1.5',
            }}
          >
            {t(
              'billing.billingStatus',
              'Current billing status and outstanding dues for your units.',
            )}
          </p>
        </div>

        {/* Period Badge */}
        <Badge
          variant="info"
          style={{
            display: 'flex',
            gap: 'var(--nahom-space-2)',
            alignItems: 'center',
            padding: 'var(--nahom-space-2) var(--nahom-space-3)',
          }}
        >
          <Calendar size={16} />
          {currentPeriod}
        </Badge>
      </motion.div>

      {/* Hero Components Grid */}
      <motion.div
        variants={itemVariants}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 'var(--nahom-space-4)',
          marginBottom: 'var(--nahom-space-6)',
        }}
      >
        {/* Hero Liability Banner */}
        <div>
          <HeroLiabilityBanner
            activeDues={activeDues}
            settleOffline={settleOffline}
            walletBalance={walletBalance}
            payInvoiceWallet={payInvoiceWallet}
            payInvoiceRazorpay={payInvoiceRazorpay}
            verifyRazorpay={verifyRazorpay}
            loadingStates={loadingStates}
          />
        </div>

        {/* Tenant Compliance Badge */}
        <div>
          <TenantComplianceBadge activeDues={activeDues} />
        </div>
      </motion.div>

      {/* Recent Invoices Section */}
      {activeDues?.recentInvoices && activeDues.recentInvoices.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card variant="glass">
            <div>
              <h3
                style={{
                  fontSize: 'var(--nahom-font-lg)',
                  fontWeight: 600,
                  color: 'var(--nahom-heading)',
                  marginBottom: 'var(--nahom-space-4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--nahom-space-2)',
                }}
              >
                📄 {t('billing.recentInvoiceHistory', 'Recent Invoice History')}
              </h3>

              {/* Responsive Table */}
              <div style={{ overflowX: 'auto', marginBottom: 'var(--nahom-space-4)' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 'var(--nahom-font-sm)',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: `2px solid var(--nahom-gray-200)`,
                        backgroundColor: 'var(--nahom-gray-50)',
                      }}
                    >
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'left',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.period', 'Period')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'left',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.unit', 'Unit')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.billed', 'Billed')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.paid', 'Paid')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.balance', 'Balance')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'left',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('billing.status', 'Status')}
                      </th>
                      <th
                        style={{
                          padding: 'var(--nahom-space-3)',
                          textAlign: 'center',
                          fontWeight: 600,
                          color: 'var(--nahom-gray-600)',
                          textTransform: 'none',
                          fontSize: 'var(--nahom-font-xs)',
                          letterSpacing: 0,
                        }}
                      >
                        {t('common.action', 'Action')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeDues.recentInvoices.map((inv, idx) => (
                      <motion.tr
                        key={inv.invoiceId || inv._id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        style={{
                          borderBottom: `1px solid var(--nahom-gray-200)`,
                          backgroundColor:
                            idx % 2 === 0 ? 'var(--nahom-surface)' : 'var(--nahom-gray-50)',
                          transition: 'background-color 0.2s',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = 'var(--nahom-primary-light)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor =
                            idx % 2 === 0 ? '#fff' : 'var(--nahom-gray-50)'
                        }}
                      >
                        <td style={{ padding: 'var(--nahom-space-3)' }}>
                          <div style={{ color: 'var(--nahom-heading)', fontWeight: 500 }}>
                            {inv.billingPeriodString}
                          </div>
                          <div
                            style={{
                              fontSize: 'var(--nahom-font-xs)',
                              color: 'var(--nahom-gray-600)',
                            }}
                          >
                            {inv.assessmentName || 'Maintenance'}
                          </div>
                        </td>
                        <td
                          style={{
                            padding: 'var(--nahom-space-3)',
                            fontWeight: 500,
                            color: 'var(--nahom-primary)',
                          }}
                        >
                          {inv.unitNumber}
                        </td>
                        <td
                          style={{
                            padding: 'var(--nahom-space-3)',
                            textAlign: 'right',
                            color: 'var(--nahom-heading)',
                            fontWeight: 500,
                          }}
                        >
                          ₹{(inv.totalDue || 0).toLocaleString('en-IN')}
                        </td>
                        <td
                          style={{
                            padding: 'var(--nahom-space-3)',
                            textAlign: 'right',
                            color: 'var(--nahom-success)',
                            fontWeight: 600,
                          }}
                        >
                          ₹{(inv.paidAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td
                          style={{
                            padding: 'var(--nahom-space-3)',
                            textAlign: 'right',
                            color: 'var(--nahom-warning)',
                            fontWeight: 600,
                          }}
                        >
                          ₹{(inv.outstandingAmount ?? inv.totalDue ?? 0).toLocaleString('en-IN')}
                        </td>
                        <td style={{ padding: 'var(--nahom-space-3)' }}>
                          <Badge variant={statusVariantMap[inv.status] || 'info'}>
                            {inv.status ? inv.status.replace('_', ' ') : 'UNKNOWN'}
                          </Badge>
                        </td>
                        <td style={{ padding: 'var(--nahom-space-3)', textAlign: 'center' }}>
                          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <Button
                              variant="ghost"
                              size="default"
                              icon={<Download size={16} />}
                              onClick={() => handleDownloadInvoice(inv)}
                              title={t('billing.downloadReceipt', 'Download receipt')}
                            >
                              {t('common.receipt', 'Receipt')}
                            </Button>
                          </motion.div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Empty State */}
      {!loadingStates.fetchDues &&
        (!activeDues?.recentInvoices || activeDues.recentInvoices.length === 0) && (
          <motion.div variants={itemVariants}>
            <Card
              variant="outlined"
              style={{ padding: 'var(--nahom-space-12)', textAlign: 'center' }}
            >
              <AlertCircle
                size={32}
                style={{
                  color: 'var(--nahom-gray-400)',
                  marginBottom: 'var(--nahom-space-3)',
                }}
              />
              <p style={{ color: 'var(--nahom-gray-600)', fontSize: 'var(--nahom-font-sm)' }}>
                {t('billing.noInvoices', 'No invoices found')}
              </p>
            </Card>
          </motion.div>
        )}
    </motion.div>
  )
})

ResidentActionCenterView.displayName = 'ResidentActionCenterView'

export default ResidentActionCenterView
