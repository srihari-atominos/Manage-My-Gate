import React, { useState, useMemo } from 'react'
import PersonName from '../../../components/common/PersonName'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Send, Ban, RotateCw, AlertCircle } from 'lucide-react'

import Button from '../../../components/common/Button'
import Badge from '../../../components/common/Badge'
import Card from '../../../components/common/Card'
import AppLoader from '../../../components/common/AppLoader'
import PageHeader from '../../../components/common/PageHeader'
import DataTable from '../../../components/common/DataTable'
import InvitationToolbar from '../components/InvitationToolbar'
import RevokeInvitationModal from '../components/RevokeInvitationModal'

import { useInvitationList } from '../hooks/useInvitationList'

import '../styles/_userManagement.scss'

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
 * InvitationManagementView Component
 *
 * Primary administrative view for managing workspace invitations:
 * viewing lifecycle status, resending, revoking, and filtering.
 */
const InvitationManagementView = () => {
  const { t } = useTranslation()

  const {
    invitations,
    currentPage,
    rowsPerPage,
    totalRecords,
    totalPages,
    statusFilter,
    searchQuery,
    loading,
    actionLoadingId,
    error,
    refreshInvitations,
    handleSearchChange,
    handleStatusChange,
    handlePageChange,
    handleRowsPerPageChange,
    handleResend,
    handleRevoke,
    STATUS_OPTIONS,
  } = useInvitationList()

  const [selectedForRevoke, setSelectedForRevoke] = useState(null)

  // Status to badge variant mapping
  const statusVariantMap = {
    ACCEPTED: 'success',
    PENDING: 'warning',
    EXPIRED: 'info',
    REVOKED: 'error',
    REJECTED: 'error',
  }

  // Resend action handler
  const onResendClick = async (invitation) => {
    try {
      const res = await handleResend(invitation._id)
      if (res?.error) {
        toast.error(
          res.error.message || t('invitations.resendFailed', 'Failed to resend invitation'),
        )
      } else {
        toast.success(
          t('invitations.resendSuccess', 'Invitation successfully resent to {{email}}', {
            email: invitation?.recipient?.email || 'recipient',
          }),
        )
      }
    } catch (err) {
      toast.error(err?.message || t('invitations.resendFailed', 'Failed to resend invitation'))
    }
  }

  // Revoke action confirmation
  const onConfirmRevoke = async (invitationId) => {
    const res = await handleRevoke(invitationId)
    if (res?.error) {
      throw new Error(
        res.error.message || t('invitations.revokeFailed', 'Failed to revoke invitation'),
      )
    }
    toast.success(t('invitations.revokeSuccess', 'Invitation successfully revoked'))
  }

  // Table Columns
  const columns = useMemo(
    () => [
      {
        key: 'recipient',
        label: t('invitations.columns.recipient', 'Recipient'),
        render: (_, row) => (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <PersonName name={row.recipient?.name || row.recipient?.username}>
              <div style={{ fontWeight: 600, color: 'var(--nahom-heading)' }}>
                {row.recipient?.name || row.recipient?.username || t('common.na', '—')}
              </div>
              <div style={{ fontSize: 'var(--nahom-font-xs)', color: 'var(--nahom-gray-600)' }}>
                {row.recipient?.email || t('common.na', '—')}
              </div>
              {row.recipient?.phone && (
                <div style={{ fontSize: 'var(--nahom-font-xs)', color: 'var(--nahom-gray-600)' }}>
                  {row.recipient.phone}
                </div>
              )}
            </PersonName>
          </motion.div>
        ),
      },
      {
        key: 'role',
        label: t('invitations.columns.role', 'Role & Residency'),
        render: (_, row) => (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <div style={{ marginBottom: 'var(--nahom-space-2)' }}>
              {row.role?.name ? (
                <Badge variant="primary">{row.role.name}</Badge>
              ) : (
                <span style={{ color: 'var(--nahom-gray-400)', fontSize: 'var(--nahom-font-sm)' }}>
                  {t('common.na', '—')}
                </span>
              )}
            </div>
            {row.residencyType && row.residencyType !== 'None' && (
              <div style={{ fontSize: 'var(--nahom-font-xs)', color: 'var(--nahom-gray-600)' }}>
                {row.residencyType}
              </div>
            )}
          </motion.div>
        ),
      },
      {
        key: 'inviter',
        label: t('invitations.columns.inviter', 'Inviter'),
        render: (_, row) => (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{
              fontSize: 'var(--nahom-font-sm)',
              color: 'var(--nahom-heading)',
            }}
          >
            {row.inviter?.name || row.inviter?.email || t('invitations.system', 'System')}
          </motion.div>
        ),
      },
      {
        key: 'createdAt',
        label: t('invitations.columns.sentDate', 'Sent Date'),
        render: (val) => (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{
              fontSize: 'var(--nahom-font-sm)',
              color: 'var(--nahom-gray-600)',
            }}
          >
            {val ? new Date(val).toLocaleDateString() : t('common.na', '—')}
          </motion.span>
        ),
      },
      {
        key: 'expiresAt',
        label: t('invitations.columns.expiresDate', 'Expires'),
        render: (val) => (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{
              fontSize: 'var(--nahom-font-sm)',
              color: 'var(--nahom-gray-600)',
            }}
          >
            {val ? new Date(val).toLocaleDateString() : t('common.na', '—')}
          </motion.span>
        ),
      },
      {
        key: 'status',
        label: t('invitations.columns.status', 'Status'),
        render: (val) => {
          const status = val ? String(val).toUpperCase() : 'PENDING'
          const variant = statusVariantMap[status] || 'info'

          return (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Badge variant={variant}>
                {t(`invitations.status.${status.toLowerCase()}`, status)}
              </Badge>
            </motion.div>
          )
        },
      },
    ],
    [t],
  )

  // Action column renderer
  const renderRowActions = (row) => {
    const status = row.status ? String(row.status).toUpperCase() : 'PENDING'
    const isActionLoading = actionLoadingId === row._id

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--nahom-space-2)',
          justifyContent: 'flex-end',
        }}
      >
        {/* Resend Action: Eligible for PENDING or EXPIRED */}
        {(status === 'PENDING' || status === 'EXPIRED') && (
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button
              variant="outline"
              size="default"
              disabled={isActionLoading}
              onClick={() => onResendClick(row)}
              icon={isActionLoading ? undefined : <Send size={16} />}
              title={t('invitations.resendTooltip', 'Resend invitation with new expiration')}
            >
              {isActionLoading ? 'Sending...' : t('invitations.resend', 'Resend')}
            </Button>
          </motion.div>
        )}

        {/* Revoke Action: Eligible for PENDING only */}
        {status === 'PENDING' && (
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button
              variant="danger"
              size="default"
              disabled={isActionLoading}
              onClick={() => setSelectedForRevoke(row)}
              icon={<Ban size={16} />}
              title={t('invitations.revokeTooltip', 'Revoke invitation')}
            >
              {t('invitations.revoke', 'Revoke')}
            </Button>
          </motion.div>
        )}

        {/* No actions for other statuses */}
        {status !== 'PENDING' && status !== 'EXPIRED' && (
          <span style={{ color: 'var(--nahom-gray-400)', fontSize: 'var(--nahom-font-sm)' }}>
            —
          </span>
        )}
      </motion.div>
    )
  }

  if (loading && !invitations.length) {
    return <AppLoader variant="page" label="Loading invitations..." />
  }

  return (
    <motion.div
      className="invitation-management-view"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page Header */}
      <motion.div variants={itemVariants}>
        <PageHeader
          title={t('invitations.pageTitle', 'Invitation Management')}
          breadcrumbs={[
            { label: t('nav.users', 'Users'), to: '/users' },
            { label: t('nav.invitations', 'Invitations') },
          ]}
        />
      </motion.div>

      {/* Error Alert */}
      {error && (
        <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
          <Card
            variant="outlined"
            style={{
              borderLeftWidth: '4px',
              borderLeftStyle: 'solid',
              borderLeftColor: 'var(--nahom-error)',
              backgroundColor: 'rgba(239, 68, 68, 0.05)',
              padding: 'var(--nahom-space-4)',
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: 'var(--nahom-space-3)',
                alignItems: 'flex-start',
              }}
            >
              <AlertCircle
                size={20}
                style={{ color: 'var(--nahom-error)', flexShrink: 0, marginTop: '2px' }}
              />
              <div style={{ color: 'var(--nahom-error)', fontSize: 'var(--nahom-font-sm)' }}>
                {error}
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Data Table Card */}
      <motion.div variants={itemVariants}>
        <Card variant="glass">
          <div>
            <DataTable
              columns={columns}
              data={invitations}
              toolbar={
                <InvitationToolbar
                  search={searchQuery}
                  onSearchChange={handleSearchChange}
                  status={statusFilter}
                  onStatusChange={handleStatusChange}
                  statusOptions={STATUS_OPTIONS}
                  onRefresh={refreshInvitations}
                  loading={loading}
                />
              }
              renderRowActions={renderRowActions}
              currentPage={currentPage}
              totalPages={totalPages}
              rowsPerPage={rowsPerPage}
              rowsPerPageOptions={[10, 20, 50]}
              onPageChange={handlePageChange}
              onRowsPerPageChange={handleRowsPerPageChange}
              loading={loading}
            />
          </div>
        </Card>
      </motion.div>

      {/* Confirmation Modal for Revoking */}
      <RevokeInvitationModal
        visible={!!selectedForRevoke}
        onClose={() => setSelectedForRevoke(null)}
        onConfirm={onConfirmRevoke}
        invitation={selectedForRevoke}
      />
    </motion.div>
  )
}

export default InvitationManagementView
