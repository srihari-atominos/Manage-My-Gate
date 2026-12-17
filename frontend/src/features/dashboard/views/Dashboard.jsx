import React, { Suspense } from 'react'
import { motion } from 'framer-motion'
import KpiCard from '../../../components/common/KpiCard'
import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import AppLoader from '../../../components/common/AppLoader'
import ServerHealthDials from '../../serverHealth/components/ServerHealthDials.jsx'
import Hero3D from '../components/Hero3D'
import { TrendingUp, Activity, Users, Zap } from 'lucide-react'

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
    transition: { duration: 0.5, ease: 'easeOut' },
  },
}

const Dashboard = () => {
  return (
    <motion.div
      className="portal-hub"
      style={{ padding: 'var(--nahom-space-6)' }}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Hero Section with 3D Villa */}
      <motion.div
        variants={itemVariants}
        style={{
          marginBottom: 'var(--nahom-space-8)',
          borderRadius: 'var(--nahom-radius-xl)',
          overflow: 'hidden',
        }}
      >
        <Card variant="glass" hover={false}>
          <div style={{ minHeight: '400px', position: 'relative' }}>
            <Suspense fallback={<AppLoader variant="page" label="Loading 3D Scene..." />}>
              <Hero3D />
            </Suspense>
          </div>
        </Card>
      </motion.div>

      {/* Welcome & Header Section */}
      <motion.div
        variants={itemVariants}
        style={{
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--nahom-space-6)',
          marginBottom: 'var(--nahom-space-8)',
          paddingBottom: 'var(--nahom-space-6)',
          borderBottom: '1px solid var(--nahom-gray-100)',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <motion.h1
            style={{
              fontSize: 'var(--nahom-font-2xl)',
              fontWeight: 700,
              color: 'var(--nahom-heading)',
              margin: 0,
              marginBottom: 'var(--nahom-space-2)',
              letterSpacing: '-0.02em',
            }}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            Platform Overview
          </motion.h1>
          <motion.p
            style={{
              fontSize: 'var(--nahom-font-base)',
              color: 'var(--nahom-gray-600)',
              margin: 0,
            }}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
          >
            Super Admin global metrics, system health, and tenancy analytics
          </motion.p>
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
        >
          <Button variant="primary" size="default">
            Open CRM Workspace
          </Button>
        </motion.div>
      </motion.div>

      {/* System Health Section */}
      <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-8)' }}>
        <Suspense fallback={<AppLoader variant="page" label="Loading health data..." />}>
          <ServerHealthDials />
        </Suspense>
      </motion.div>

      {/* KPI Cards Section */}
      <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-8)' }}>
        <motion.h2
          style={{
            fontSize: 'var(--nahom-font-lg)',
            fontWeight: 600,
            color: 'var(--nahom-heading)',
            marginBottom: 'var(--nahom-space-4)',
            letterSpacing: '-0.01em',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          Key Performance Indicators
        </motion.h2>

        <motion.div
          className="row g-4"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {/* KPI 1: Open Enquiries */}
          <motion.div className="col-12 col-sm-6 col-lg-3" variants={itemVariants}>
            <KpiCard
              label="Open Enquiries"
              value="24"
              trend="3 today"
              trendDirection="up"
              icon={<TrendingUp size={20} />}
            />
          </motion.div>

          {/* KPI 2: Quotes Awaiting */}
          <motion.div className="col-12 col-sm-6 col-lg-3" variants={itemVariants}>
            <KpiCard
              label="Quotes Awaiting Action"
              value="8"
              trend="Requires follow up"
              trendDirection="neutral"
              icon={<Activity size={20} />}
            />
          </motion.div>

          {/* KPI 3: Active Free Trials */}
          <motion.div className="col-12 col-sm-6 col-lg-3" variants={itemVariants}>
            <KpiCard
              label="Active Free Trials"
              value="12"
              trend="2 expiring soon"
              trendDirection="down"
              icon={<Zap size={20} />}
            />
          </motion.div>

          {/* KPI 4: Active Subscriptions */}
          <motion.div className="col-12 col-sm-6 col-lg-3" variants={itemVariants}>
            <KpiCard
              label="Active Subscriptions"
              value="86"
              trend="12% MRR"
              trendDirection="up"
              icon={<Users size={20} />}
            />
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Additional Stats Section - Coming Soon */}
      <motion.div variants={itemVariants}>
        <Card variant="outlined" hover>
          <div style={{ padding: 'var(--nahom-space-6)', textAlign: 'center' }}>
            <h3
              style={{
                fontSize: 'var(--nahom-font-lg)',
                fontWeight: 600,
                color: 'var(--nahom-heading)',
                margin: 0,
                marginBottom: 'var(--nahom-space-2)',
              }}
            >
              Coming Soon
            </h3>
            <p
              style={{
                fontSize: 'var(--nahom-font-base)',
                color: 'var(--nahom-gray-600)',
                margin: 0,
              }}
            >
              Additional analytics and insights will be available in the next update
            </p>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  )
}

export default Dashboard
