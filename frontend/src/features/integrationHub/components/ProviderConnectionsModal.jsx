import React from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { CModal, CModalHeader, CModalTitle, CModalBody, CButton } from '@coreui/react'
import CIcon from '../../../components/common/CIcon'
import { cilFullscreen, cilFullscreenExit, cilPlus } from '../../../components/common/coreIcons'
import CloseButton from '../../../components/common/CloseButton'
import ConnectionTable from './ConnectionTable.jsx'
import '../styles/_integrationHub.scss'

/**
 * Modal displaying existing integration connections with an option to open the creation form.
 */
export const ProviderConnectionsModal = ({
  isOpen,
  isMaximized,
  selectedProvider,
  onClose,
  onToggleMaximize,
  onOpenCreateModal,
  connections,
  pagination,
  onPageChange,
  onUpdateLabel,
  onDeleteConnection,
  onTestConnection,
  isLoading,
}) => {
  const { t } = useTranslation()

  if (!isOpen || !selectedProvider) return null

  return (
    <CModal
      visible={isOpen}
      onClose={onClose}
      size="xl"
      fullscreen={isMaximized}
      backdrop="static"
      alignment="center"
      className="integration-modal"
    >
      {/* Header */}
      <CModalHeader closeButton={false}>
        <CModalTitle className="h5 font-bold mb-0">
          {t('integrationHub.modal.title', {
            defaultValue: `Manage ${selectedProvider.name} Connections`,
            providerName: selectedProvider.name,
          })}
        </CModalTitle>
        <div className="integration-modal__tools">
          <CButton
            color="secondary"
            variant="outline"
            onClick={onToggleMaximize}
            title={
              isMaximized
                ? t('integrationHub.modal.minimize', 'Minimize')
                : t('integrationHub.modal.maximize', 'Maximize')
            }
            aria-label={
              isMaximized
                ? t('integrationHub.modal.minimize', 'Minimize')
                : t('integrationHub.modal.maximize', 'Maximize')
            }
            className="integration-modal__size"
          >
            <CIcon icon={isMaximized ? cilFullscreenExit : cilFullscreen} />
          </CButton>
          <CloseButton onClick={onClose} label={t('integrationHub.modal.close', 'Close')} />
        </div>
      </CModalHeader>

      {/* Section heading and its one action share a line */}
      <div className="integration-modal__bar">
        <h6>{t('integrationHub.table.title', 'Existing Connections')}</h6>
        <CButton color="primary" size="sm" onClick={onOpenCreateModal}>
          <CIcon icon={cilPlus} />
          <span>{t('integrationHub.modal.addConnection', 'Add Connection')}</span>
        </CButton>
      </div>

      <CModalBody className="integration-modal__body">
        <ConnectionTable
          connections={connections}
          pagination={pagination}
          onPageChange={onPageChange}
          onUpdateLabel={onUpdateLabel}
          onDelete={onDeleteConnection}
          onTest={onTestConnection}
          isActionLoading={isLoading}
        />
      </CModalBody>
    </CModal>
  )
}

ProviderConnectionsModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  isMaximized: PropTypes.bool.isRequired,
  selectedProvider: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    fields: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
        type: PropTypes.string.isRequired,
      }),
    ).isRequired,
  }),
  onClose: PropTypes.func.isRequired,
  onToggleMaximize: PropTypes.func.isRequired,
  onOpenCreateModal: PropTypes.func.isRequired,
  connections: PropTypes.array.isRequired,
  pagination: PropTypes.object.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onUpdateLabel: PropTypes.func.isRequired,
  onDeleteConnection: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
}

export default ProviderConnectionsModal
