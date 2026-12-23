import React, { memo, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useDispatch } from 'react-redux'
import { Play, Download, AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import AppLoader from '../../../components/common/AppLoader'

import BillingLedgerTable from '../components/BillingLedgerTable.jsx'
import CommunityFinancePanel from '../components/CommunityFinancePanel.jsx'
import { useBilling } from '../hooks/useBilling'
import { clearInvoicesGrid } from '../store/billingSlice'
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

/**
 * BillingDashboardView
 *
 * Admin dashboard tab — community billing ledger with KPI strip and data grid.
 */
const BillingDashboardView = memo(({ onRunBillingClick }) => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const billingData = useBilling()

  const {
    kpis,
    invoicesList,
    pagination,
    loadingStates,
    activeOrgId,
    loadAdminDashboard,
    changeTablePage,
    settleOffline,
    approveOffline,
    sendReminder,
  } = billingData

  useEffect(() => {
    if (activeOrgId) {
      loadAdminDashboard(activeOrgId)
      changeTablePage(1)
    }

    return () => {
      dispatch(clearInvoicesGrid())
    }
  }, [activeOrgId, loadAdminDashboard, changeTablePage, dispatch])

  const isLoading = loadingStates.fetchGrid || loadingStates.fetchKPIs

  return (
    <motion.div
      className="billing-os-theme billing-dashboard-view"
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
            {t('billing.dashboard.title', 'Billing Ledger')}
          </h2>
          <p
            style={{
              fontSize: 'var(--nahom-font-sm)',
              color: 'var(--nahom-gray-600)',
              lineHeight: '1.5',
            }}
          >
            {t(
              'billing.dashboard.subtitle',
              'All community invoices for the current billing period.',
            )}
          </p>
        </div>

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--nahom-space-2)',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          {onRunBillingClick && (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button
                variant="primary"
                size="default"
                icon={<Play size={18} />}
                onClick={onRunBillingClick}
              >
                {t('billing.dashboard.runBilling', 'Run Billing')}
              </Button>
            </motion.div>
          )}

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="outline"
              size="default"
              icon={<Download size={18} />}
              onClick={() => {}}
              title={t('billing.dashboard.exportCsv', 'Export billing data as CSV')}
            >
              {t('common.export', 'Export')}
            </Button>
          </motion.div>
        </div>
      </motion.div>

      {/* Community Finance KPI Panel */}
      <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
        <CommunityFinancePanel />
      </motion.div>

      {/* Billing Ledger Table */}
      <motion.div variants={itemVariants}>
        {isLoading && invoicesList.length === 0 ? (
          <Card variant="glass" style={{ padding: 'var(--nahom-space-12)' }}>
            <div style={{ textAlign: 'center' }}>
              <AppLoader variant="block" />
              <div
                style={{
                  marginTop: 'var(--nahom-space-4)',
                  color: 'var(--nahom-gray-600)',
                  fontSize: 'var(--nahom-font-sm)',
                }}
              >
                {t('common.loadingData', 'Loading billing data...')}
              </div>
            </div>
          </Card>
        ) : (
          <BillingLedgerTable
            kpis={kpis}
            invoices={invoicesList}
            pagination={pagination}
            loading={isLoading}
            onPageChange={changeTablePage}
            onSettleOffline={settleOffline}
            onApproveOffline={approveOffline}
            onSendReminder={sendReminder}
          />
        )}
      </motion.div>
    </motion.div>
  )
})

BillingDashboardView.displayName = 'BillingDashboardView'

export default BillingDashboardView
