import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Search, AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

import useAmenityMaster from '../hooks/useAmenityMaster.js'
import AmenityGrid from '../components/master/AmenityGrid.jsx'
import AmenityFormModal from '../components/master/AmenityFormModal.jsx'
import AmenityDetailsDrawer from '../components/master/AmenityDetailsDrawer.jsx'
import DeleteConfirmationModal from '../components/common/DeleteConfirmationModal.jsx'
import AmenityDeactivationConflictModal from '../components/master/AmenityDeactivationConflictModal.jsx'
import AmenitiesTopNav from '../components/AmenitiesTopNav.jsx'

import Button from '../../../components/common/Button'
import Input from '../../../components/common/Input'
import Card from '../../../components/common/Card'
import AppLoader from '../../../components/common/AppLoader'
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

const AmenitiesMasterView = () => {
  const { t } = useTranslation()
  const {
    items,
    loading,
    error,
    canManage,
    canCreate,
    canUpdate,
    canDelete,
    search,
    setSearch,
    loadAmenities,
    createAmenity,
    updateAmenity,
    updateAmenityStatus,
    deleteAmenity,
  } = useAmenityMaster()

  const [formModalVisible, setFormModalVisible] = useState(false)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [selectedAmenity, setSelectedAmenity] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [statusModalVisible, setStatusModalVisible] = useState(false)
  const [deactivationConflict, setDeactivationConflict] = useState(null)

  useEffect(() => {
    loadAmenities()
  }, [loadAmenities])

  const handleAddClick = () => {
    setSelectedAmenity(null)
    setFormModalVisible(true)
  }

  const handleEditClick = (amenity) => {
    setSelectedAmenity(amenity)
    setFormModalVisible(true)
  }

  const handleViewDetails = (amenity) => {
    setSelectedAmenity(amenity)
    setDrawerVisible(true)
  }

  const handleSave = async (data) => {
    try {
      if (!data) throw new Error('Form data is undefined')

      // Map the legacy UI data to the new Domain schema required by backend V2
      const mappedPayload = {
        ...data,
        code:
          data.code ||
          (data.name || 'FACILITY').toUpperCase().replace(/\s+/g, '-').substring(0, 15) +
            '-' +
            Math.floor(1000 + Math.random() * 9000),
        archetype:
          data.type === 'Event Space'
            ? 'EVENT_SPACE'
            : data.type === 'Sports'
              ? 'EXCLUSIVE_HOURLY'
              : 'SHARED_CAPACITY',
        operatingHours:
          data.openDays?.map((day) => ({
            dayOfWeek: day,
            openTime: data.bookingRules?.openTime || '06:00',
            closeTime: data.bookingRules?.closeTime || '22:00',
            isOpen: true,
          })) || [],
        slotDurationMinutes: data.bookingRules?.slotDurationMinutes || 60,
        setupBufferMinutes: data.bookingRules?.bufferTimeMinutes || 0,
        advanceBookingDays: data.bookingRules?.advanceBookingDays || 7,
        maxCapacity: data.capacity || 1,
        maxHeadcountPerReservation: data.maxBookingsPerUserPerSlot || 1,
        pricingConfig: {
          pricingType: (data.pricing?.pricingType || 'FREE').toUpperCase(),
          baseRate: data.pricing?.baseRate || 0,
        },
        cancellationPolicy: {
          isAllowed: data.bookingRules?.isCancellationEnabled || false,
          refundCutoffHours:
            data.bookingRules?.cancellationRefundRules?.[0]?.cancelBeforeHours || 0,
          refundPercentage: data.bookingRules?.cancellationRefundRules?.[0]?.refundPercentage || 0,
        },
        location: data.location || 'N/A',
        status: String(data.status || 'ACTIVE').toUpperCase(),
      }

      if (selectedAmenity) {
        await updateAmenity(selectedAmenity._id, mappedPayload)
        toast.success(t('amenities.updated', 'Amenity updated successfully!'))
      } else {
        await createAmenity(mappedPayload)
        toast.success(t('amenities.created', 'Amenity created successfully!'))
      }
      setFormModalVisible(false)
      loadAmenities()
    } catch (err) {
      console.error('Failed to save amenity:', err)
      toast.error(
        typeof err === 'string'
          ? err
          : err.message || t('amenities.saveFailed', 'Failed to save amenity'),
      )
    }
  }

  const handleToggleStatusClick = (amenity) => {
    setSelectedAmenity(amenity)
    setStatusModalVisible(true)
  }

  const handleDeleteClick = (amenity) => {
    setSelectedAmenity(amenity)
    setDeleteModalVisible(true)
  }

  const confirmDelete = async () => {
    if (selectedAmenity) {
      setIsDeleting(true)
      try {
        await deleteAmenity(selectedAmenity._id)
        setDeleteModalVisible(false)
        toast.success(
          t('amenities.deletedSuccess', '{{name}} deleted successfully', {
            name: selectedAmenity.name,
          }),
        )
      } catch (err) {
        toast.error(
          typeof err === 'string'
            ? err
            : err.message || t('amenities.deleteFailed', 'Failed to delete amenity'),
        )
      } finally {
        setIsDeleting(false)
      }
    }
  }

  const confirmStatusChange = async () => {
    if (selectedAmenity) {
      const target = selectedAmenity
      const newStatus = target.status === 'active' ? 'inactive' : 'active'
      setStatusModalVisible(false)
      setIsDeleting(true)
      try {
        await updateAmenityStatus(target._id, newStatus)
        toast.success(
          t('amenities.statusChanged', '{{name}} {{status}} successfully', {
            name: target.name,
            status:
              newStatus === 'active'
                ? t('common.activated', 'activated')
                : t('common.deactivated', 'deactivated'),
          }),
        )
      } catch (err) {
        const errMsg = typeof err === 'string' ? err : err.message || ''
        if (errMsg.includes('bookingAction') || errMsg.includes('upcoming confirmed booking')) {
          const match = errMsg.match(/(\d+)\s+upcoming/i)
          const count = match ? parseInt(match[1], 10) : 1
          setDeactivationConflict({
            amenity: target,
            count,
            message: errMsg,
          })
        } else {
          toast.error(
            errMsg || t('amenities.statusChangeFailed', 'Failed to update amenity status'),
          )
        }
      } finally {
        setIsDeleting(false)
      }
    }
  }

  const handleResolveDeactivationConflict = async (bookingAction) => {
    if (!deactivationConflict?.amenity) return
    setIsDeleting(true)
    const target = deactivationConflict.amenity
    try {
      await updateAmenityStatus(target._id, 'inactive', bookingAction)
      setDeactivationConflict(null)
      toast.success(
        bookingAction === 'HONOR_EXISTING'
          ? t(
              'amenities.deactivatedHonor',
              '{{name}} deactivated. Existing bookings will be honored.',
              { name: target.name },
            )
          : t(
              'amenities.deactivatedCancel',
              '{{name}} deactivated. Existing bookings cancelled with 100% full refund.',
              { name: target.name },
            ),
      )
    } catch (err) {
      toast.error(
        typeof err === 'string'
          ? err
          : err.message || t('amenities.deactivateFailed', 'Failed to deactivate facility'),
      )
    } finally {
      setIsDeleting(false)
    }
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
        <div className="view active" id="view-admin-amenities">
          {/* Page Header */}
          <motion.div
            variants={itemVariants}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: 'var(--nahom-space-6)',
              flexWrap: 'wrap',
              gap: 'var(--nahom-space-4)',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  lineHeight: 1.3,
                  fontSize: 'var(--nahom-font-2xl)',
                  fontWeight: 700,
                  color: 'var(--nahom-heading)',
                }}
              >
                {t('amenities.master', 'Amenity Master')}
              </h2>
              <p
                style={{
                  color: 'var(--nahom-gray-600)',
                  margin: 'var(--nahom-space-2) 0 0',
                  fontWeight: 500,
                  fontSize: 'var(--nahom-font-sm)',
                }}
              >
                {t('amenities.manageDesc', 'Manage every bookable facility in your community.')}
              </p>
            </div>

            {/* Header Actions */}
            <div
              style={{
                display: 'flex',
                gap: 'var(--nahom-space-3)',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              {/* Search Input */}
              <Input
                type="text"
                placeholder={t('common.search', 'Search...')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search size={16} />}
                style={{ width: '240px' }}
              />

              {/* Add Button */}
              {canCreate && (
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    variant="primary"
                    size="default"
                    icon={<Plus size={18} />}
                    onClick={handleAddClick}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {t('amenities.addNew', 'Add New')}
                  </Button>
                </motion.div>
              )}
            </div>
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
                  style={{ display: 'flex', gap: 'var(--nahom-space-3)', alignItems: 'flex-start' }}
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

          {/* Loading or Content */}
          {loading && items.length === 0 ? (
            <motion.div
              variants={itemVariants}
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: 'var(--nahom-space-12)',
              }}
            >
              <AppLoader variant="block" />
            </motion.div>
          ) : (
            <motion.div variants={itemVariants}>
              <AmenityGrid
                amenities={items}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onEdit={handleEditClick}
                onDelete={handleDeleteClick}
                onToggleStatus={handleToggleStatusClick}
                onViewDetails={handleViewDetails}
              />
            </motion.div>
          )}
        </div>

        {/* ── MODALS ─────────────────────────────────────────── */}

        {/* Form Modal */}
        <AmenityFormModal
          visible={formModalVisible}
          onClose={() => setFormModalVisible(false)}
          onSave={handleSave}
          initialData={selectedAmenity}
        />

        {/* Details Drawer */}
        <AmenityDetailsDrawer
          visible={drawerVisible}
          onClose={() => setDrawerVisible(false)}
          amenity={selectedAmenity}
        />

        {/* Status Toggle Confirmation */}
        <DeleteConfirmationModal
          visible={statusModalVisible}
          onClose={() => setStatusModalVisible(false)}
          onConfirm={confirmStatusChange}
          isDeleting={isDeleting}
          title={
            selectedAmenity?.status === 'active'
              ? t('amenities.confirmDeactivate', 'Confirm Deactivate')
              : t('amenities.confirmActivate', 'Confirm Activate')
          }
          confirmText={
            selectedAmenity?.status === 'active'
              ? t('common.deactivate', 'Deactivate')
              : t('common.activate', 'Activate')
          }
          loadingText={
            selectedAmenity?.status === 'active'
              ? t('amenities.deactivating', 'Deactivating...')
              : t('amenities.activating', 'Activating...')
          }
          confirmColor={
            selectedAmenity?.status === 'active' ? 'var(--nahom-warning)' : 'var(--nahom-success)'
          }
          message={
            selectedAmenity
              ? t(
                  'amenities.confirmStatusChange',
                  'Are you sure you want to {{action}} {{name}}? {{detail}}',
                  {
                    action:
                      selectedAmenity.status === 'active'
                        ? t('common.deactivate', 'deactivate')
                        : t('common.activate', 'activate'),
                    name: selectedAmenity.name,
                    detail:
                      selectedAmenity.status === 'active'
                        ? t(
                            'amenities.deactivateDetail',
                            'It will no longer be available for booking.',
                          )
                        : t('amenities.activateDetail', 'It will become available for booking.'),
                  },
                )
              : ''
          }
        />

        {/* Deactivation Conflict Modal */}
        <AmenityDeactivationConflictModal
          visible={!!deactivationConflict}
          amenity={deactivationConflict?.amenity}
          bookingsCount={deactivationConflict?.count || 1}
          isLoading={isDeleting}
          onHonorExisting={() => handleResolveDeactivationConflict('HONOR_EXISTING')}
          onCancelAndRefund={() => handleResolveDeactivationConflict('CANCEL_AND_REFUND')}
          onClose={() => setDeactivationConflict(null)}
        />

        {/* Delete Confirmation Modal */}
        <DeleteConfirmationModal
          visible={deleteModalVisible}
          onClose={() => setDeleteModalVisible(false)}
          onConfirm={confirmDelete}
          isDeleting={isDeleting}
          title={t('common.confirmDelete', 'Confirm Delete')}
          confirmText={t('common.delete', 'Delete')}
          loadingText={t('common.deleting', 'Deleting...')}
          confirmColor="var(--nahom-error)"
          message={
            selectedAmenity
              ? t(
                  'amenities.confirmDeleteMessage',
                  'Are you sure you want to completely delete {{name}}? This action cannot be undone.',
                  {
                    name: selectedAmenity.name,
                  },
                )
              : ''
          }
        />
      </div>
    </motion.div>
  )
}

export default AmenitiesMasterView
