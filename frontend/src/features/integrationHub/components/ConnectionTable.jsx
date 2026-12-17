import React, { useState } from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import {
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
  CButton,
  CBadge,
  CPagination,
  CPaginationItem,
  CFormInput,
} from '@coreui/react'
import CIcon from '../../../components/common/CIcon'
import {
  cilPencil,
  cilTrash,
  cilCheck,
  cilX,
  cilReload,
} from '../../../components/common/coreIcons'
import { CSpinner } from '@coreui/react'
import '../styles/_integrationHub.scss'

/**
 * Table showing active connections for the selected provider with renaming and deletion capabilities.
 */
export const ConnectionTable = ({
  connections = [],
  pagination,
  onPageChange,
  onUpdateLabel,
  onDelete,
  onTest,
  isActionLoading,
}) => {
  const { t } = useTranslation()
  const [editingId, setEditingId] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [testingId, setTestingId] = useState(null)

  const handleTest = async (id) => {
    if (!onTest) return
    setTestingId(id)
    try {
      await onTest(id)
    } finally {
      setTestingId(null)
    }
  }

  const startEditing = (id, currentLabel) => {
    setEditingId(id)
    setEditValue(currentLabel)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditValue('')
  }

  const saveEdit = async (id) => {
    if (!editValue.trim()) return
    const success = await onUpdateLabel(id, editValue.trim())
    if (success) {
      setEditingId(null)
      setEditValue('')
    }
  }

  const getStatusBadgeColor = (status) => {
    return status === 'connected' ? 'success' : 'secondary'
  }

  const currentPage = pagination?.currentPage || 1
  const totalPages = pagination?.totalPages || 1

  return (
    <div className="connection-table-wrapper">
      {!connections || connections.length === 0 ? (
        <div className="connection-empty">
          <span>{t('integrationHub.table.empty', 'No connections established yet.')}</span>
        </div>
      ) : (
        <>
          {/* Table Scroll Wrapper */}
          <div className="connection-scroll">
            <CTable align="middle" hover responsive className="mb-0">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>
                    {t('integrationHub.table.accountLabel', 'Label')}
                  </CTableHeaderCell>
                  <CTableHeaderCell>{t('integrationHub.table.status', 'Status')}</CTableHeaderCell>
                  <CTableHeaderCell>
                    {t('integrationHub.table.verification', 'Verification')}
                  </CTableHeaderCell>
                  <CTableHeaderCell>
                    {t('integrationHub.table.createdAt', 'Connected At')}
                  </CTableHeaderCell>
                  <CTableHeaderCell className="text-end">
                    {t('integrationHub.table.actions', 'Actions')}
                  </CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {connections.map((conn) => {
                  const isEditing = editingId === conn.id
                  return (
                    <CTableRow key={conn.id}>
                      <CTableDataCell>
                        {isEditing ? (
                          <div className="d-flex align-items-center gap-2">
                            <CFormInput
                              size="sm"
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              disabled={isActionLoading}
                              style={{ maxWidth: '200px' }}
                            />
                            <CButton
                              color="success"
                              size="sm"
                              onClick={() => saveEdit(conn.id)}
                              disabled={isActionLoading || !editValue.trim()}
                            >
                              <CIcon icon={cilCheck} />
                            </CButton>
                            <CButton
                              color="secondary"
                              size="sm"
                              onClick={cancelEditing}
                              disabled={isActionLoading}
                            >
                              <CIcon icon={cilX} />
                            </CButton>
                          </div>
                        ) : (
                          <span className="fw-semibold ">{conn.accountLabel}</span>
                        )}
                      </CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={getStatusBadgeColor(conn.status)}>
                          {t(`integrationHub.status.${conn.status}`, { defaultValue: conn.status })}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        {conn.lastCheck?.ok === true && (
                          <CBadge
                            color="success"
                            className="d-inline-flex align-items-center gap-1"
                          >
                            {t('integrationHub.table.verified', 'Verified')}
                          </CBadge>
                        )}
                        {conn.lastCheck?.ok === false && (
                          <CBadge
                            color="danger"
                            className="d-inline-flex align-items-center gap-1"
                            title={conn.lastCheck.message}
                          >
                            {t('integrationHub.table.failed', 'Failed')}
                          </CBadge>
                        )}
                        {!conn.lastCheck && (
                          <CBadge color="secondary">
                            {t('integrationHub.table.untested', 'Untested')}
                          </CBadge>
                        )}
                      </CTableDataCell>
                      <CTableDataCell className="text-body-secondary">
                        {conn.createdAt ? new Date(conn.createdAt).toLocaleString() : 'N/A'}
                      </CTableDataCell>
                      <CTableDataCell className="text-end">
                        {!isEditing && (
                          <div className="connection-actions">
                            {onTest && (
                              <CButton
                                color="primary"
                                variant="outline"
                                size="sm"
                                title={t('integrationHub.table.testTooltip', 'Test Connection')}
                                onClick={() => handleTest(conn.id)}
                                disabled={isActionLoading || testingId === conn.id}
                              >
                                {testingId === conn.id ? (
                                  <CSpinner size="sm" />
                                ) : (
                                  <CIcon icon={cilReload} />
                                )}
                              </CButton>
                            )}
                            <CButton
                              color="secondary"
                              variant="outline"
                              size="sm"
                              title={t('common.edit', 'Edit')}
                              aria-label={t('common.edit', 'Edit')}
                              onClick={() => startEditing(conn.id, conn.accountLabel)}
                              disabled={isActionLoading}
                            >
                              <CIcon icon={cilPencil} />
                            </CButton>
                            <CButton
                              color="danger"
                              variant="outline"
                              size="sm"
                              title={t('common.delete', 'Delete')}
                              aria-label={t('common.delete', 'Delete')}
                              onClick={() => onDelete(conn.id)}
                              disabled={isActionLoading}
                            >
                              <CIcon icon={cilTrash} />
                            </CButton>
                          </div>
                        )}
                      </CTableDataCell>
                    </CTableRow>
                  )
                })}
              </CTableBody>
            </CTable>
          </div>

          {/* Pagination Footer */}
          <div className="connection-foot">
            <span className="">
              {t('integrationHub.table.paginationInfo', {
                defaultValue: `Page ${currentPage} of ${totalPages}`,
                current: currentPage,
                total: totalPages,
              })}
            </span>
            <CPagination className="mb-0">
              <CPaginationItem
                disabled={currentPage === 1}
                onClick={() => onPageChange(currentPage - 1)}
                style={{ cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
              >
                {t('integrationHub.pagination.prev', 'Previous')}
              </CPaginationItem>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <CPaginationItem
                  key={p}
                  active={p === currentPage}
                  onClick={() => onPageChange(p)}
                  style={{ cursor: 'pointer' }}
                >
                  {p}
                </CPaginationItem>
              ))}
              <CPaginationItem
                disabled={currentPage === totalPages || totalPages === 0}
                onClick={() => onPageChange(currentPage + 1)}
                style={{
                  cursor:
                    currentPage === totalPages || totalPages === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                {t('integrationHub.pagination.next', 'Next')}
              </CPaginationItem>
            </CPagination>
          </div>
        </>
      )}
    </div>
  )
}

ConnectionTable.propTypes = {
  connections: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      provider: PropTypes.string.isRequired,
      accountLabel: PropTypes.string.isRequired,
      status: PropTypes.string.isRequired,
      createdAt: PropTypes.string,
    }),
  ).isRequired,
  pagination: PropTypes.shape({
    totalRecords: PropTypes.number.isRequired,
    currentPage: PropTypes.number.isRequired,
    totalPages: PropTypes.number.isRequired,
    limit: PropTypes.number.isRequired,
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
  onUpdateLabel: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onTest: PropTypes.func,
  isActionLoading: PropTypes.bool,
}

export default ConnectionTable
