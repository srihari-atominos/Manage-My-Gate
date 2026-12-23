import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CFormInput, CAlert, CToast, CToastBody, CToastHeader, CToaster } from '@coreui/react'
import CIcon from '../../../components/common/CIcon'
import { cilSearch } from '../../../components/common/coreIcons'
import CloseButton from '../../../components/common/CloseButton'
import PageHeader from '../../../components/common/PageHeader'
import useIntegrationHub from '../hooks/useIntegrationHub.js'
import ProviderCard from '../components/ProviderCard.jsx'
import ProviderConnectionsModal from '../components/ProviderConnectionsModal.jsx'
import CreateConnectionModal from '../components/CreateConnectionModal.jsx'
import BankDetailsFormModal from '../components/BankDetailsFormModal.jsx'
import '../styles/_integrationHub.scss'

/**
 * Main View container for the Integration Hub.
 * Binds the useIntegrationHub hook to visual UI components.
 */
export const IntegrationHubView = () => {
  const { t } = useTranslation()
  const {
    // Redux State
    catalog,
    connections,
    bankDetails,
    pagination,
    isLoading,
    error,

    // Local UI State
    searchQuery,
    setSearchQuery,
    selectedProvider,
    setSelectedProvider,
    isModalOpen,
    setIsModalOpen,
    isCreateModalOpen,
    setIsCreateModalOpen,
    isBankModalOpen,
    setIsBankModalOpen,
    isMaximized,
    setIsMaximized,

    // Handlers
    handleSelectProvider,
    handlePageChange,
    handleCreateConnection,
    handleUpdateLabel,
    handleTestConnection,
    handleDeleteConnection,
    handleSaveBankDetails,
    handleClearError,
  } = useIntegrationHub()

  const [toastMessage, setToastMessage] = useState(null)
  const [toastColor, setToastColor] = useState('success')

  // Local actions error state to prevent overriding global loader/error
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState(null)

  // Filter catalog based on search query
  const filteredCatalog = useMemo(() => {
    return catalog.filter((provider) =>
      provider.name.toLowerCase().includes(searchQuery.toLowerCase()),
    )
  }, [catalog, searchQuery])

  const showToast = (message, color = 'success') => {
    setToastMessage(message)
    setToastColor(color)
  }

  const handleConnectionCreate = async (formData) => {
    setActionLoading(true)
    setActionError(null)
    const result = await handleCreateConnection(formData)
    setActionLoading(false)
    if (result.success) {
      showToast(
        t('integrationHub.toast.connectSuccess', 'Integration connected successfully!'),
        'success',
      )
      return true
    } else {
      setActionError(result.error)
      return false
    }
  }

  const handleLabelUpdate = async (id, newLabel) => {
    setActionLoading(true)
    setActionError(null)
    const result = await handleUpdateLabel(id, newLabel)
    setActionLoading(false)
    if (result.success) {
      showToast(t('integrationHub.toast.updateSuccess', 'Label updated successfully!'), 'success')
      return true
    } else {
      setActionError(result.error)
      return false
    }
  }

  const handleConnectionTest = async (id) => {
    setActionLoading(true)
    setActionError(null)
    const result = await handleTestConnection(id)
    setActionLoading(false)
    if (result.success) {
      if (result.data?.ok) {
        showToast(
          t('integrationHub.toast.testSuccess', 'Connection verified successfully!'),
          'success',
        )
      } else {
        showToast(
          t('integrationHub.toast.testFailed', {
            defaultValue: `Connection verification failed: ${result.data?.message || 'Upstream service error'}`,
            message: result.data?.message,
          }),
          'danger',
        )
      }
      return true
    } else {
      showToast(result.error || 'Connection verification failed', 'danger')
      return false
    }
  }

  const handleConnectionDelete = async (id) => {
    if (
      !window.confirm(
        t(
          'integrationHub.confirm.delete',
          'Are you sure you want to disconnect this account? Disabling or removing this integration will immediately stop voice assistant and related platform services for active users.',
        ),
      )
    ) {
      return
    }
    setActionLoading(true)
    setActionError(null)
    const result = await handleDeleteConnection(id)
    setActionLoading(false)
    if (result.success) {
      showToast(
        t('integrationHub.toast.deleteSuccess', 'Integration disconnected successfully!'),
        'success',
      )
    } else {
      // Gracefully catch and expose HTTP 409 errors (Orphan Mapping protection)
      showToast(result.error, 'danger')
    }
  }

  const handleBankDetailsSubmit = async (bankFormData) => {
    setActionLoading(true)
    setActionError(null)
    const result = await handleSaveBankDetails(bankFormData)
    setActionLoading(false)
    if (result.success) {
      showToast(
        t('integrationHub.toast.bankSuccess', 'Bank details & credentials saved successfully!'),
        'success',
      )
      return true
    } else {
      setActionError(result.error)
      return false
    }
  }

  return (
    <div className="integration-hub">
      {/* Page Header */}
      <PageHeader
        title={t('integrationHub.title', 'Integration Hub')}
        subtitle={t(
          'integrationHub.subtitle',
          'Configure and map external third-party API credentials.',
        )}
      />

      {error && (
        <CAlert color="danger" dismissible onClose={handleClearError}>
          {error}
        </CAlert>
      )}

      {/* Search Input */}
      <div className="integration-hub__search">
        <CIcon icon={cilSearch} />
        <CFormInput
          type="text"
          placeholder={t('integrationHub.searchPlaceholder', 'Search providers...')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && <CloseButton onClick={() => setSearchQuery('')} label="Clear search" />}
      </div>

      {/* Catalog Grid */}
      {filteredCatalog.length === 0 ? (
        <div className="integration-hub__empty">
          {t('integrationHub.catalogEmpty', 'No matching providers found.')}
        </div>
      ) : (
        <div className="integration-hub__grid">
          {filteredCatalog.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} onClick={handleSelectProvider} />
          ))}
        </div>
      )}

      {/* Connections List Modal */}
      <ProviderConnectionsModal
        isOpen={isModalOpen}
        isMaximized={isMaximized}
        selectedProvider={selectedProvider}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedProvider(null)
          setActionError(null)
        }}
        onToggleMaximize={() => setIsMaximized(!isMaximized)}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        connections={connections}
        pagination={pagination}
        onPageChange={handlePageChange}
        onUpdateLabel={handleLabelUpdate}
        onDeleteConnection={handleConnectionDelete}
        onTestConnection={handleConnectionTest}
        isLoading={actionLoading || isLoading}
      />

      {/* Connection Setup/Creation Modal */}
      <CreateConnectionModal
        isOpen={isCreateModalOpen}
        selectedProvider={selectedProvider}
        onClose={() => {
          setIsCreateModalOpen(false)
          setActionError(null)
        }}
        onCreateConnection={handleConnectionCreate}
        isLoading={actionLoading || isLoading}
        actionError={actionError}
      />

      {/* Toast Notifications */}
      {toastMessage && (
        <CToaster placement="top-end" className="position-fixed p-3">
          <CToast
            visible={true}
            autohide={true}
            delay={4000}
            color={toastColor}
            onClose={() => setToastMessage(null)}
          >
            <CToastHeader closeButton>
              <strong className="me-auto">
                {toastColor === 'danger'
                  ? t('integrationHub.toast.errorTitle', 'Error')
                  : t('integrationHub.toast.successTitle', 'Success')}
              </strong>
            </CToastHeader>
            <CToastBody
              className={toastColor === 'success' || toastColor === 'danger' ? 'text-white' : ''}
            >
              {toastMessage}
            </CToastBody>
          </CToast>
        </CToaster>
      )}
    </div>
  )
}

export default IntegrationHubView
