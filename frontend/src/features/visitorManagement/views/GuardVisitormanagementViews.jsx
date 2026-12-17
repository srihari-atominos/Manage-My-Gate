import React from 'react'
import { motion } from 'framer-motion'

import VisitorTopNav from '../components/VisitorTopNav.jsx'
import GuardInviteVisitorForm from '../components/GuardInviteVisitorForm.jsx'
import GuardScannerConsole from '../components/GuardScannerConsole.jsx'
import LiveEntriesTable from '../components/LiveEntriesTable.jsx'
import VillaDirectoryList from '../components/VillaDirectoryList.jsx'
import WalkInApprovalList from '../components/WalkInApprovalList.jsx'

import useGuardVisitorManagement from '../hooks/useGuardVisitorManagement.js'
import '../styles/_visitorManagement.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3 },
  },
}

export const GuardVisitormanagementViews = () => {
  const {
    activeTab,
    setActiveTab,
    passes,
    liveEntries,
    villas,
    dbVillas,
    dbUsers,
    loadingDirectory,
    handleCheckInSuccess,
    handleCheckOutSuccess,
    handleInitiateWalkIn,
  } = useGuardVisitorManagement()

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
        <div className="view active" id="view-guard-visitor">
          {/* ── INVITE TAB ────────────────────────────────────────── */}
          {activeTab === 'invite' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <GuardInviteVisitorForm
                dbVillas={dbVillas}
                dbUsers={dbUsers}
                loadingDirectory={loadingDirectory}
                onInitiateWalkIn={handleInitiateWalkIn}
                onCheckInSuccess={handleCheckInSuccess}
              />
            </motion.div>
          )}

          {/* ── WALKIN TAB ────────────────────────────────────────── */}
          {activeTab === 'walkin' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <WalkInApprovalList walkins={liveEntries} setWalkins={() => {}} logs={liveEntries} />
            </motion.div>
          )}

          {/* ── SCANNER TAB ────────────────────────────────────────── */}
          {activeTab === 'scanner' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <GuardScannerConsole
                passes={passes}
                liveEntries={liveEntries}
                onCheckInSuccess={handleCheckInSuccess}
                onCheckOutSuccess={handleCheckOutSuccess}
              />
            </motion.div>
          )}

          {/* ── LIVE ENTRIES TAB ────────────────────────────────────────── */}
          {activeTab === 'live' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <LiveEntriesTable
                liveEntries={liveEntries}
                onCheckOutSuccess={handleCheckOutSuccess}
              />
            </motion.div>
          )}

          {/* ── DIRECTORY TAB ────────────────────────────────────────── */}
          {activeTab === 'directory' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <VillaDirectoryList villas={villas} />
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default GuardVisitormanagementViews
