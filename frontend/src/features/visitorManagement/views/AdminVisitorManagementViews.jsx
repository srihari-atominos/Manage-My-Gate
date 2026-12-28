import React, { useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useSelector } from 'react-redux'
import { TrendingUp, Users, AlertTriangle, BarChart3, LogIn } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import VisitorTopNav from '../components/VisitorTopNav.jsx'
import InvitationForm from '../components/InvitationForm.jsx'
import ActiveInvitesTable from '../components/ActiveInvitesTable.jsx'
import WalkInApprovalList from '../components/WalkInApprovalList.jsx'
import VisitorLogsTable from '../components/VisitorLogsTable.jsx'
import BlacklistSettings from '../components/BlacklistSettings.jsx'
import WalkInSettingsPanel from '../components/WalkInSettingsPanel.jsx'
import InvitationSuccessModal from '../components/InvitationSuccessModal.jsx'

import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'

import useAdminVisitorManagement from '../hooks/useAdminVisitorManagement.js'
import useLiveVisitorConfig from '../hooks/useLiveVisitorConfig.js'
import {
  getAllowedVisitorPassFlags,
  getAllowedWebInviteMethods,
} from '../utils/visitorPassPermissions.js'
import { getAllowedAdminVisitorTabs } from '../utils/visitorAdminTabs.js'
import '../styles/_visitorManagement.scss'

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

const statCardVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.5 },
  },
  hover: {
    y: -4,
    boxShadow: 'var(--nahom-shadow-lg)',
    transition: { duration: 0.3 },
  },
}

const methodButtonVariants = {
  initial: { scale: 1 },
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
}

export const AdminVisitorManagementViews = () => {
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
    logs,
    blacklist,
    setBlacklist,
    formData,
    handleInputChange,
    handleCreatePass,
    handleRevokePass,
    handleCopyPass,
    handleApproveEntry,
    handleDenyEntry,
    activeOrgId,
    generatedPass,
    setGeneratedPass,
    walkInSettings,
    walkInSettingsStatus,
    walkInSettingsSaving,
    walkInSettingsError,
    handleSaveWalkInSettings,
  } = useAdminVisitorManagement()

  const currentUser = useSelector((state) => state.auth?.user)
  const liveUser = useLiveVisitorConfig(currentUser)
  const passFlags = useMemo(() => getAllowedVisitorPassFlags(liveUser, 'communityPass'), [liveUser])
  const availableInviteMethods = useMemo(
    () => getAllowedWebInviteMethods(liveUser, 'communityPass'),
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

  // Never leave a hidden tab open (the default tab, a URL, or a role edited while the page is up).
  const allowedTabs = useMemo(() => getAllowedAdminVisitorTabs(currentUser), [currentUser])
  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0])
    }
  }, [allowedTabs, activeTab, setActiveTab])
  const shownTab = allowedTabs.includes(activeTab) ? activeTab : null

  const todayDateString = new Date().toDateString()

  const entriesToday = logs.filter((log) => {
    const logDateStr = log.checkInTime || log.createdAt
    if (!logDateStr) return false
    const logDate = new Date(logDateStr)
    const status = log.status || log.logStatus
    return (
      logDate.toDateString() === todayDateString && (status === 'COMPLETED' || status === 'INSIDE')
    )
  }).length

  const activePassesCount = passes.filter((p) => {
    const status = p.status || p.passStatus
    return status === 'ACTIVE' || status === 'Active'
  }).length

  const blockedCount = blacklist.length

  // Check if we are connected to a database org (versus default offline local mocks)
  const isDbActive = !!activeOrgId
  const entriesTodayDisplay = isDbActive ? entriesToday : 142
  const activePassesDisplay = isDbActive ? activePassesCount : 48
  const blockedDisplay = isDbActive ? blockedCount : 3

  // Stat Card Component
  const StatCard = ({ title, value, icon: Icon, iconColor, trend }) => (
    <motion.div variants={statCardVariants} whileHover="hover">
      <Card variant="glass">
        <div
          style={{
            padding: 'var(--nahom-space-6)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: 'var(--nahom-space-3)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: `color-mix(in srgb, ${iconColor} 12%, transparent)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon size={24} style={{ color: iconColor }} />
            </div>
            {trend && (
              <div
                style={{
                  fontSize: 'var(--nahom-font-xs)',
                  fontWeight: 600,
                  color: 'var(--nahom-success)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <TrendingUp size={14} />
                {trend}
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: 'var(--nahom-font-xs)',
              fontWeight: 500,
              color: 'var(--nahom-gray-600)',
              textTransform: 'none',
              letterSpacing: 0,
              marginBottom: 'var(--nahom-space-2)',
            }}
          >
            {title}
          </div>

          <div
            style={{
              fontSize: 'var(--nahom-font-3xl)',
              fontWeight: 700,
              color: 'var(--nahom-heading)',
            }}
          >
            {value}
          </div>
        </div>
      </Card>
    </motion.div>
  )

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
        <div className="view active" id="view-admin-visitor">
          {/* Success Modal */}
          <InvitationSuccessModal
            visible={!!generatedPass}
            onClose={() => setGeneratedPass(null)}
            passData={generatedPass}
          />

          {/* ── OVERVIEW TAB ────────────────────────────────────────── */}
          {shownTab === 'overview' && (
            <motion.div variants={containerVariants} initial="hidden" animate="visible">
              {/* KPI Statistics Grid */}
              <motion.div
                variants={itemVariants}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                  gap: 'var(--nahom-space-4)',
                  marginBottom: 'var(--nahom-space-6)',
                }}
              >
                <StatCard
                  title={t('visitor.totalEntriestoday', 'Total Gate Entries Today')}
                  value={entriesTodayDisplay}
                  icon={LogIn}
                  iconColor="var(--nahom-primary)"
                  trend="+8.2%"
                />

                <StatCard
                  title={t('visitor.activeVisitorPasses', 'Active Visitor Passes')}
                  value={activePassesDisplay}
                  icon={Users}
                  iconColor="var(--nahom-success)"
                />

                <StatCard
                  title={t('visitor.securityAlerts', 'Security Alerts / Blocked')}
                  value={blockedDisplay}
                  icon={AlertTriangle}
                  iconColor="var(--nahom-error)"
                  trend={t('visitor.highPriority', 'High Priority')}
                />
              </motion.div>

              {/* Chart/Analytics Section */}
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
                      <BarChart3 size={20} style={{ color: 'var(--nahom-primary)' }} />
                      {t('visitor.gateEntryTrends', 'Gate Entry Trends & Peak Hours')}
                    </h3>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '240px',
                        backgroundColor: 'var(--nahom-gray-50)',
                        borderRadius: '12px',
                        border: '1px dashed var(--nahom-gray-300)',
                        color: 'var(--nahom-gray-400)',
                        gap: 'var(--nahom-space-3)',
                      }}
                    >
                      <BarChart3 size={48} />
                      <div style={{ textAlign: 'center' }}>
                        <div
                          style={{
                            fontSize: 'var(--nahom-font-base)',
                            fontWeight: 600,
                            color: 'var(--nahom-heading)',
                            marginBottom: 'var(--nahom-space-1)',
                          }}
                        >
                          {t('visitor.peakEntryTime', 'Peak Entry Traffic Hour: 17:00 - 19:00')}
                        </div>
                        <div
                          style={{
                            fontSize: 'var(--nahom-font-xs)',
                            color: 'var(--nahom-gray-600)',
                          }}
                        >
                          {t(
                            'visitor.chartSimulated',
                            'Chart visualization data is simulated for active security guards logs.',
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            </motion.div>
          )}

          {/* ── CREATE TAB ────────────────────────────────────────── */}
          {shownTab === 'create' && (
            <motion.div variants={containerVariants} initial="hidden" animate="visible">
              {/* Invitation Method Selector */}
              <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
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
              </motion.div>

              {/* Form and List Grid */}
              <motion.div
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
              </motion.div>
            </motion.div>
          )}

          {/* ── WALKIN TAB ────────────────────────────────────────── */}
          {shownTab === 'walkin' && (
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

          {/* ── LOGS TAB ────────────────────────────────────────── */}
          {shownTab === 'logs' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <VisitorLogsTable logs={logs} />
            </motion.div>
          )}

          {/* ── BLACKLIST TAB ────────────────────────────────────────── */}
          {shownTab === 'blacklist' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <BlacklistSettings blacklist={blacklist} setBlacklist={setBlacklist} />
            </motion.div>
          )}

          {/* ── WALK-IN SETTINGS TAB ─────────────────────────────────── */}
          {shownTab === 'settings' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <WalkInSettingsPanel
                settings={walkInSettings}
                loading={walkInSettingsStatus === 'loading'}
                saving={walkInSettingsSaving}
                error={walkInSettingsError}
                onSave={handleSaveWalkInSettings}
              />
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default AdminVisitorManagementViews
