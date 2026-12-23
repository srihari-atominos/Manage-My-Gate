import React, { useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useSelector } from 'react-redux'
import { useTranslation } from 'react-i18next'

import VisitorTopNav from '../components/VisitorTopNav.jsx'
import InvitationForm from '../components/InvitationForm.jsx'
import ActiveInvitesTable from '../components/ActiveInvitesTable.jsx'
import WalkInApprovalList from '../components/WalkInApprovalList.jsx'
import InvitationSuccessModal from '../components/InvitationSuccessModal.jsx'

import Button from '../../../components/common/Button'

import useResidentVisitorManagement from '../hooks/useResidentVisitorManagement.js'
import useLiveVisitorConfig from '../hooks/useLiveVisitorConfig.js'
import {
  getAllowedVisitorPassFlags,
  getAllowedWebInviteMethods,
} from '../utils/visitorPassPermissions.js'
import '../styles/_visitorManagement.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3 },
  },
}

const methodButtonVariants = {
  initial: { scale: 1 },
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
}

export const ResidentVisitorManagementView = () => {
  const { t } = useTranslation()
  const {
    activeTab,
    setActiveTab,
    inviteMethod,
    setInviteMethod,
    guestPassType,
    setGuestPassType,
    cabPassType,
    setCabPassType,
    cabUsageType,
    setCabUsageType,
    servicePassType,
    setServicePassType,
    serviceUsageType,
    setServiceUsageType,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    passes,
    walkins,
    setWalkins,
    formData,
    handleInputChange,
    handleCreatePass,
    handleRevokePass,
    handleCopyPass,
    handleApproveEntry,
    handleDenyEntry,
    generatedPass,
    setGeneratedPass,
    logs,
  } = useResidentVisitorManagement()

  const currentUser = useSelector((state) => state.auth?.user)
  const liveUser = useLiveVisitorConfig(currentUser)

  const passFlags = useMemo(() => getAllowedVisitorPassFlags(liveUser, 'residentPass'), [liveUser])
  const availableInviteMethods = useMemo(
    () => getAllowedWebInviteMethods(liveUser, 'residentPass'),
    [liveUser],
  )

  useEffect(() => {
    if (
      availableInviteMethods.length > 0 &&
      !availableInviteMethods.some((m) => m.id === inviteMethod)
    ) {
      setInviteMethod(availableInviteMethods[0].id)
    }
  }, [availableInviteMethods, inviteMethod, setInviteMethod])

  return (
    <motion.div
      className="visitor-management-module-wrapper visitor-os-theme"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Top Navigation */}
      <VisitorTopNav activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="view-container" style={{ padding: 'var(--nahom-space-6)' }}>
        <div className="view active" id="view-resident-visitor">
          {/* Success Modal */}
          <InvitationSuccessModal
            visible={!!generatedPass}
            onClose={() => setGeneratedPass(null)}
            passData={generatedPass}
          />

          {activeTab === 'create' ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {/* Invitation Method Selector */}
              <div style={{ marginBottom: 'var(--nahom-space-6)' }}>
                <label
                  style={{
                    fontSize: 'var(--nahom-font-xs)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    textTransform: 'none',
                    letterSpacing: 0,
                    display: 'block',
                    marginBottom: 'var(--nahom-space-3)',
                  }}
                >
                  {t('visitor.invitationMethod', 'Invitation Method')}
                </label>

                <div
                  style={{
                    display: 'flex',
                    gap: 'var(--nahom-space-2)',
                    flexWrap: 'wrap',
                  }}
                >
                  {availableInviteMethods.map((method) => {
                    const isSelected = inviteMethod === method.id
                    return (
                      <motion.div
                        key={method.id}
                        variants={methodButtonVariants}
                        whileHover="hover"
                        whileTap="tap"
                      >
                        <Button
                          variant={isSelected ? 'primary' : 'outline'}
                          size="default"
                          onClick={() => {
                            setInviteMethod(method.id)
                            setSearchQuery('')
                            setCurrentPage(1)
                          }}
                          style={{
                            fontWeight: 500,
                          }}
                        >
                          {method.name}
                        </Button>
                      </motion.div>
                    )
                  })}
                </div>
              </div>

              {/* Form and List Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))',
                  gap: 'var(--nahom-space-6)',
                }}
              >
                {/* Left: Invitation Form */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <InvitationForm
                    inviteMethod={inviteMethod}
                    guestPassType={guestPassType}
                    setGuestPassType={setGuestPassType}
                    cabPassType={cabPassType}
                    setCabPassType={setCabPassType}
                    cabUsageType={cabUsageType}
                    setCabUsageType={setCabUsageType}
                    servicePassType={servicePassType}
                    setServicePassType={setServicePassType}
                    serviceUsageType={serviceUsageType}
                    setServiceUsageType={setServiceUsageType}
                    formData={formData}
                    handleInputChange={handleInputChange}
                    handleCreatePass={handleCreatePass}
                    allowedCabTypes={{ cab: passFlags.cab, delivery: passFlags.delivery }}
                  />
                </motion.div>

                {/* Right: Active Invites Table */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ActiveInvitesTable
                    passes={passes}
                    inviteMethod={inviteMethod}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    itemsPerPage={itemsPerPage}
                    handleCopyPass={handleCopyPass}
                    handleRevokePass={handleRevokePass}
                    setGeneratedPass={setGeneratedPass}
                  />
                </motion.div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <WalkInApprovalList
                walkins={walkins}
                setWalkins={setWalkins}
                onApprove={handleApproveEntry}
                onDeny={handleDenyEntry}
                logs={logs}
              />
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default ResidentVisitorManagementView
