import React from 'react'
import { motion } from 'framer-motion'
import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

import useDashboard from '../hooks/useDashboard.js'
import KpiWidget from '../components/dashboard/KpiWidget.jsx'
import RevenueChart from '../components/dashboard/RevenueChart.jsx'
import RecentActivityWidget from '../components/dashboard/RecentActivityWidget.jsx'
import AmenitiesTopNav from '../components/AmenitiesTopNav.jsx'

import Button from '../../../components/common/Button'
import '../styles/_amenities.scss'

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

const DashboardView = () => {
  const { t } = useTranslation()
  const { kpis, recentActivity } = useDashboard()

  const handleExport = () => {
    const wb = XLSX.utils.book_new()

    // Summary Sheet
    const summaryData = [
      [t('amenities.dashboardSummary', 'Dashboard Summary')],
      [],
      [t('common.metric', 'Metric'), t('common.value', 'Value')],
      [t('amenities.todayCheckIns', "Today's Check-Ins"), kpis?.checkIns || 0],
      [t('amenities.todayRevenue', "Today's Revenue"), `₹${kpis?.revenue || 0}`],
      [t('amenities.occupancyRate', 'Occupancy Rate'), `${kpis?.occupancy || 0}%`],
      [t('amenities.activeMaintenance', 'Active Maintenance'), kpis?.activeMaintenance || 0],
    ]
    const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

    // Activity Sheet
    if (recentActivity && recentActivity.length > 0) {
      const activityData = [
        [
          t('common.activity', 'Activity'),
          t('common.details', 'Details'),
          t('common.status', 'Status'),
          t('common.dateTime', 'Date & Time'),
        ],
      ]
      recentActivity.forEach((activity) => {
        activityData.push([
          activity.title || 'N/A',
          activity.subtitle || 'N/A',
          activity.status || 'N/A',
          activity.timestamp ? new Date(activity.timestamp).toLocaleString() : 'N/A',
        ])
      })
      const activityWs = XLSX.utils.aoa_to_sheet(activityData)
      XLSX.utils.book_append_sheet(wb, activityWs, 'Recent Activity')
    }

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    const blob = new Blob([wbout], { type: 'application/octet-stream' })
    saveAs(blob, 'dashboard_report.xlsx')
  }

  return (
    <motion.div
      className="amenities-module-wrapper amenity-os-theme"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <AmenitiesTopNav />
      <div className="view-container" style={{ padding: 'var(--nahom-space-6)' }}>
        <div className="view active" id="view-admin-dashboard">
          {/* Page Header */}
          <motion.div
            variants={itemVariants}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: 'var(--nahom-space-6)',
              gap: 'var(--nahom-space-4)',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 'var(--nahom-font-2xl)',
                  fontWeight: 700,
                  color: 'var(--nahom-heading)',
                }}
              >
                {t('amenities.managementOverview', 'Management Overview')}
              </h2>
              <p
                style={{
                  color: 'var(--nahom-gray-600)',
                  margin: 0,
                  fontSize: 'var(--nahom-font-sm)',
                  fontWeight: 500,
                  marginTop: 'var(--nahom-space-2)',
                }}
              >
                {t(
                  'amenities.realtimeMetrics',
                  'Real-time metrics across all community facilities.',
                )}
              </p>
            </div>

            {/* Export Button */}
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button
                variant="primary"
                size="default"
                icon={<Download size={18} />}
                onClick={handleExport}
              >
                {t('amenities.exportReport', 'Export Report')}
              </Button>
            </motion.div>
          </motion.div>

          {/* KPI Widget Section */}
          <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
            <KpiWidget />
          </motion.div>

          {/* Charts and Activity Grid */}
          <motion.div
            variants={itemVariants}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))',
              gap: 'var(--nahom-space-6)',
            }}
          >
            {/* Revenue Chart */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <RevenueChart />
            </motion.div>

            {/* Recent Activity Widget */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <RecentActivityWidget />
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}

export default DashboardView
