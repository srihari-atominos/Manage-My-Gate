import React, { useState, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, AlertTriangle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import Button from '../../../components/common/Button'
import Modal from '../../../components/common/Modal'
import Card from '../../../components/common/Card'

import BillingTopNav from '../components/BillingTopNav.jsx'
import AssessmentList from '../components/AssessmentList.jsx'
import AssessmentDetail from '../components/AssessmentDetail.jsx'
import AssessmentFormModal from '../components/AssessmentFormModal.jsx'
import BillingDashboardView from './BillingDashboardView.jsx'
import ResidentActionCenterView from './ResidentActionCenterView.jsx'
import { useAssessment } from '../../assessment/hooks/useAssessment'
import { clearAssessments } from '../../assessment/store/assessmentSlice'
import { useBillingSocket } from '../hooks/useBillingSocket.js'
import usePermission from '../../../hooks/usePermission'
import '../styles/_billing.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3 },
  },
}

/**
 * BillingView — Parent container / entry point for the entire Billing module.
 *
 * Acts as the orchestrator that renders the correct tab panel based on the
 * active nav selection. Manages modal state, permissions, and assessment CRUD.
 */
export const BillingView = () => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth?.user)
  const activeOrgId = useSelector((state) => state.workspace?.activeOrganizationId)
  useBillingSocket(user?.id || user?._id, activeOrgId)

  const hasDashboard = usePermission('billing', 'dashboard')
  const hasActionCenter = usePermission('billing', 'action_center')
  const hasAssessmentManager = usePermission('billing', 'assessment_manager')

  const [searchParams] = useSearchParams()

  // Dynamically resolve default tab based on user permissions
  const defaultTab = hasDashboard
    ? 'dashboard'
    : hasActionCenter
      ? 'action-center'
      : hasAssessmentManager
        ? 'assessment-manager'
        : ''

  const [activeTab, setActiveTab] = useState(defaultTab)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingAssessment, setEditingAssessment] = useState(null)
  const [deleteTargetTemplate, setDeleteTargetTemplate] = useState(null)

  // Sync activeTab if defaultTab changes (e.g. on async auth hydration)
  useEffect(() => {
    if (defaultTab && !activeTab) {
      setActiveTab(defaultTab)
    }
  }, [defaultTab, activeTab])

  // Sync activeTab from query param if provided (e.g. when clicked from notification)
  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (tabParam && ['dashboard', 'action-center', 'assessment-manager'].includes(tabParam)) {
      setActiveTab(tabParam)
    }
  }, [searchParams])

  const {
    assessmentsList: assessments,
    activeTemplate: selectedAssessment,
    pagination,
    loading,
    loadAssessments,
    deleteTemplate,
    selectTemplate: setSelectedAssessment,
    triggerBilling,
  } = useAssessment()

  const handleRunBilling = useCallback(
    async (assessment) => {
      try {
        await triggerBilling(assessment._id).unwrap()
        toast.success(
          t('billing.invoicesGenerated', 'Successfully generated invoices for "{{name}}"!', {
            name: assessment.name,
          }),
        )
      } catch (err) {
        toast.error(
          t('billing.failedToBilling', 'Failed to run billing cycle: {{error}}', { error: err }),
        )
      }
    },
    [triggerBilling, t],
  )

  useEffect(() => {
    if (activeTab === 'assessment-manager') {
      if (activeOrgId) {
        dispatch(clearAssessments())
        loadAssessments()
      }
    }
  }, [activeTab, activeOrgId, loadAssessments, dispatch])

  const handleOpenEditModal = useCallback((assessment) => {
    setEditingAssessment(assessment)
    setIsModalOpen(true)
  }, [])

  const handlePageChange = useCallback(
    (page) => {
      loadAssessments({ page })
    },
    [loadAssessments],
  )

  const handleDeleteAssessment = useCallback((assessment) => {
    setDeleteTargetTemplate(assessment)
  }, [])

  const handleConfirmDelete = async () => {
    if (!deleteTargetTemplate) return
    try {
      await deleteTemplate(deleteTargetTemplate._id)
      toast.success(t('billing.assessmentDeleted', 'Assessment template deleted successfully.'))
    } catch (err) {
      toast.error(
        t('billing.deleteError', 'Failed to delete template: {{error}}', { error: err.message }),
      )
    } finally {
      setDeleteTargetTemplate(null)
    }
  }

  return (
    <motion.div
      className="billing-module-wrapper billing-os-theme"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Assessment Form Modal ─────────────────────────────────────── */}
      <AssessmentFormModal
        visible={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingAssessment(null)
        }}
        onSuccess={loadAssessments}
        assessment={editingAssessment}
      />

      {/* ── Billing Top Navigation ────────────────────────────────────── */}
      <BillingTopNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* ── Main Content Area ─────────────────────────────────────────── */}
      <div className="view-container">
        <div className="view active" id="view-billing">
          {/* ── Tab: Dashboard ─────────────────────────────────────────── */}
          {activeTab === 'dashboard' && hasDashboard && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <BillingDashboardView onRunBillingClick={() => setActiveTab('assessment-manager')} />
            </motion.div>
          )}

          {/* ── Tab: Action Center ─────────────────────────────────────── */}
          {activeTab === 'action-center' && hasActionCenter && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <ResidentActionCenterView />
            </motion.div>
          )}

          {/* ── Tab: Assessment Manager ────────────────────────────────── */}
          {activeTab === 'assessment-manager' && hasAssessmentManager && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {/* Create Button Toolbar */}
              <div
                style={{
                  padding: 'var(--nahom-space-6)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                }}
              >
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    variant="primary"
                    size="default"
                    icon={<Plus size={18} />}
                    onClick={() => setIsModalOpen(true)}
                  >
                    {t('billing.createAssessment', 'Create New Assessment')}
                  </Button>
                </motion.div>
              </div>

              {/* Two-column Assessment Manager Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))',
                  gap: 'var(--nahom-space-6)',
                  padding: 'var(--nahom-space-6)',
                  paddingTop: 0,
                }}
              >
                {/* Left panel — Assessment templates list */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <AssessmentList
                    assessments={assessments}
                    selectedAssessment={selectedAssessment}
                    onSelectAssessment={setSelectedAssessment}
                    loading={loading}
                    pagination={pagination}
                    onPageChange={handlePageChange}
                    onEdit={handleOpenEditModal}
                    onDelete={handleDeleteAssessment}
                  />
                </motion.div>

                {/* Right panel — Configured residents for selected assessment */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <AssessmentDetail
                    assessment={selectedAssessment}
                    onEdit={handleOpenEditModal}
                    onRunBilling={handleRunBilling}
                  />
                </motion.div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* ── Confirm Delete Template Modal ─────────────────────────────── */}
      <Modal
        isOpen={!!deleteTargetTemplate}
        title={t('billing.deleteAssessment', 'Delete Assessment Template')}
        onClose={() => setDeleteTargetTemplate(null)}
        footer={
          <div style={{ display: 'flex', gap: 'var(--nahom-space-3)', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setDeleteTargetTemplate(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete}>
              {t('common.delete', 'Delete')}
            </Button>
          </div>
        }
      >
        <Card
          variant="outlined"
          style={{
            borderLeftWidth: '4px',
            borderLeftStyle: 'solid',
            borderLeftColor: 'var(--nahom-warning)',
            backgroundColor: 'rgba(245, 158, 11, 0.05)',
            padding: 'var(--nahom-space-4)',
            marginBottom: 'var(--nahom-space-4)',
          }}
        >
          <div style={{ display: 'flex', gap: 'var(--nahom-space-3)', alignItems: 'flex-start' }}>
            <AlertTriangle
              size={20}
              style={{
                color: 'var(--nahom-warning)',
                flexShrink: 0,
                marginTop: '2px',
              }}
            />
            <div
              style={{
                fontSize: 'var(--nahom-font-sm)',
                color: 'var(--nahom-warning)',
                lineHeight: '1.6',
              }}
            >
              {t(
                'billing.deleteWarning',
                'Are you sure you want to delete the template {{name}}? This action will archive or delete the template based on associated invoices history.',
                {
                  name: `"${deleteTargetTemplate?.name}"`,
                },
              )}
            </div>
          </div>
        </Card>
      </Modal>
    </motion.div>
  )
}

export default BillingView
