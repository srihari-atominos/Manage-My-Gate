import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Plus, Grid, Edit, Search, Upload, TrendingUp, Home, AlertCircle, Eye } from 'lucide-react'

import PageHeader from '../../../components/common/PageHeader'
import DataTable from '../../../components/common/DataTable'
import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import Badge from '../../../components/common/Badge'
import AppLoader from '../../../components/common/AppLoader'

import { useAuth } from '../../auth/hooks/useAuth'
import useVilla from '../hooks/useVilla'
import useVillaSocket from '../hooks/useVillaSocket'

import VillaToolbar from '../components/VillaToolbar'
import VillaDetailsModal from '../components/VillaDetailsModal'
import BatchGenerateModal from '../components/BatchGenerateModal'
import BulkUploadVillasModal from '../components/BulkUploadVillasModal'
import VillaFormModal from '../components/VillaFormModal'
import '../styles/_villa.scss'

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

/**
 * VillaManagementView container
 * Orchestrates layout, state hooks, search queries, pagination, and modals.
 */
export const VillaManagementView = () => {
  const { t } = useTranslation()
  const { checkPermission } = useAuth()
  const canCreate = checkPermission('villas:create')

  const {
    villas,
    blocks,
    blocksLoading,
    stats,
    searchQuery,
    blockFilter,
    statusFilter,
    currentPage,
    totalPages,
    loading,
    error,
    orgId,

    // Modal Control Flags
    detailsVisible,
    selectedVillaId,
    formVisible,
    editingVilla,
    batchVisible,
    bulkUploadVisible,

    // Actions
    openDetails,
    closeDetails,
    openForm,
    closeForm,
    openBatch,
    closeBatch,
    openBulkUpload,
    closeBulkUpload,
    handleSearch,
    handleBlockChange,
    handleStatusChange,
    handlePageChange,
    createVilla,
    updateVilla,
    bulkUploadVillas,
  } = useVilla()

  // Mount silent socket listener for real-time state sync
  useVillaSocket(orgId)

  const handleFormSubmit = async (formData) => {
    if (editingVilla) {
      await updateVilla(editingVilla._id, formData)
    } else {
      await createVilla(formData)
    }
  }

  // Status to badge variant mapping
  const statusVariantMap = {
    Occupied: 'success',
    Vacant: 'warning',
    'Under Maintenance': 'error',
  }

  // DataTable Columns Configuration
  const columns = useMemo(
    () => [
      {
        key: 'unitNumber',
        label: t('villas.table.unitNumber', 'Unit Number'),
        render: (val) => (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{ fontWeight: 600, color: 'var(--nahom-primary)' }}
          >
            {val}
          </motion.span>
        ),
      },
      {
        key: 'blockOrBuilding',
        label: t('villas.table.block', 'Block/Building'),
        render: (val) => (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{ color: 'var(--nahom-heading)' }}
          >
            {val || t('common.na', '—')}
          </motion.span>
        ),
      },
      {
        key: 'type',
        label: t('villas.table.type', 'Type'),
        render: (val) => (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{ color: 'var(--nahom-gray-600)', fontSize: 'var(--nahom-font-sm)' }}
          >
            {val || t('common.na', '—')}
          </motion.span>
        ),
      },
      {
        key: 'status',
        label: t('villas.table.status', 'Status'),
        render: (val) => {
          const status = val || 'Vacant'
          const variant = statusVariantMap[status] || 'info'

          return (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Badge variant={variant}>
                {t(`villas.status.${status.toLowerCase().replace(/\s+/g, '_')}`, status)}
              </Badge>
            </motion.div>
          )
        },
      },
    ],
    [t],
  )

  // Render Actions for Data Grid
  const renderRowActions = (villa) => {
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
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button
            variant="outline"
            size="default"
            icon={<Eye size={16} />}
            onClick={() => openDetails(villa)}
            title={t('common.viewDetails', 'View Details')}
          >
            {t('common.view', 'View')}
          </Button>
        </motion.div>

        {canCreate && (
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button
              variant="outline"
              size="default"
              icon={<Edit size={16} />}
              onClick={() => openForm(villa)}
              title={t('common.edit', 'Edit')}
            >
              {t('common.edit', 'Edit')}
            </Button>
          </motion.div>
        )}
      </motion.div>
    )
  }

  // Stat Card Component
  const StatCard = ({ title, value, icon: Icon, iconColor }) => (
    <motion.div variants={statCardVariants} whileHover="hover" style={{ cursor: 'default' }}>
      <Card variant="glass">
        <div className="mini-stat">
          <span
            className="mini-stat__icon"
            style={{
              color: iconColor,
              backgroundColor: `color-mix(in srgb, ${iconColor} 11%, transparent)`,
            }}
          >
            <Icon size={19} aria-hidden="true" />
          </span>
          <div>
            <div className="mini-stat__label">{title}</div>
            <div className="mini-stat__value">{value}</div>
          </div>
        </div>
      </Card>
    </motion.div>
  )

  // Toolbar with Action Buttons
  const toolbar = (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--nahom-space-3)',
        width: '100%',
      }}
    >
      <VillaToolbar
        searchQuery={searchQuery}
        handleSearch={handleSearch}
        blockFilter={blockFilter}
        handleBlockChange={handleBlockChange}
        statusFilter={statusFilter}
        handleStatusChange={handleStatusChange}
        blocks={blocks}
        blocksLoading={blocksLoading}
      />

      {canCreate && (
        <div
          style={{
            display: 'flex',
            gap: 'var(--nahom-space-2)',
            flexWrap: 'wrap',
          }}
        >
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button
              variant="outline"
              size="default"
              icon={<Upload size={16} />}
              onClick={openBulkUpload}
            >
              {t('villas.bulkUpload', 'Bulk Upload')}
            </Button>
          </motion.div>

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button variant="outline" size="default" icon={<Grid size={16} />} onClick={openBatch}>
              {t('villas.batchGenerate', 'Batch Generate')}
            </Button>
          </motion.div>
        </div>
      )}
    </div>
  )

  if (loading && !villas.length) {
    return <AppLoader variant="page" label={t('common.loading', 'Loading units...')} />
  }

  return (
    <motion.div
      className="villa-management-view"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page Header */}
      <motion.div variants={itemVariants}>
        <PageHeader
          title={t('villas.pageTitle', 'Unit Management')}
          subtitle={t(
            'villas.pageSubtitle',
            'Manage community units, occupancies, and property configuration.',
          )}
          actionButtons={
            canCreate ? (
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  variant="primary"
                  size="default"
                  icon={<Plus size={18} />}
                  onClick={() => openForm()}
                >
                  {t('villas.createUnit', 'Create Unit')}
                </Button>
              </motion.div>
            ) : null
          }
        />
      </motion.div>

      {/* Error Alert */}
      {error && (
        <motion.div
          variants={itemVariants}
          style={{
            marginBottom: 'var(--nahom-space-6)',
          }}
        >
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
                style={{
                  color: 'var(--nahom-error)',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              />
              <div
                style={{
                  color: 'var(--nahom-error)',
                  fontSize: 'var(--nahom-font-sm)',
                }}
              >
                {error}
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Statistics Grid */}
      <motion.div
        variants={itemVariants}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 'var(--nahom-space-4)',
          marginBottom: 'var(--nahom-space-6)',
        }}
      >
        <StatCard
          title={t('villas.totalUnits', 'Total Units')}
          value={stats.total || 0}
          icon={Home}
          iconColor="var(--nahom-primary)"
        />
        <StatCard
          title={t('villas.occupiedUnits', 'Occupied Units')}
          value={stats.occupied || 0}
          icon={TrendingUp}
          iconColor="var(--nahom-success)"
        />
        <StatCard
          title={t('villas.vacantUnits', 'Vacant Units')}
          value={stats.vacant || 0}
          icon={Home}
          iconColor="var(--nahom-warning)"
        />
        <StatCard
          title={t('villas.maintenanceUnits', 'Under Maintenance')}
          value={stats.maintenance || 0}
          icon={AlertCircle}
          iconColor="var(--nahom-error)"
        />
      </motion.div>

      {/* Data Table */}
      <motion.div variants={itemVariants}>
        <Card variant="glass">
          <div>
            <DataTable
              columns={columns}
              data={villas}
              toolbar={toolbar}
              renderRowActions={renderRowActions}
              currentPage={currentPage}
              totalPages={totalPages}
              rowsPerPage={12}
              rowsPerPageOptions={[12, 25, 50]}
              onPageChange={handlePageChange}
              loading={loading}
            />
          </div>
        </Card>
      </motion.div>

      {/* Details Modal */}
      <VillaDetailsModal
        visible={detailsVisible}
        onClose={closeDetails}
        villaId={selectedVillaId}
        onEdit={(villa) => {
          closeDetails()
          openForm(villa)
        }}
      />

      {/* Form Modal (Create / Edit) */}
      <VillaFormModal
        visible={formVisible}
        onClose={closeForm}
        onSubmit={handleFormSubmit}
        editingVilla={editingVilla}
      />

      {/* Batch Generate Modal */}
      <BatchGenerateModal visible={batchVisible} onClose={closeBatch} />

      {/* Bulk Upload Modal */}
      <BulkUploadVillasModal
        visible={bulkUploadVisible}
        onClose={closeBulkUpload}
        onBulkUpload={bulkUploadVillas}
      />
    </motion.div>
  )
}

export default VillaManagementView
