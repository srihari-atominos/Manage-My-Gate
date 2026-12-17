import React, { useEffect } from 'react'
import {
  CAlert,
  CBadge,
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import { useTranslation } from 'react-i18next'
import useSos from '../hooks/useSos.js'
import '../styles/_sos.scss'

const STATUS_COLORS = {
  ACTIVE: 'danger',
  ACKNOWLEDGED: 'warning',
  RESOLVED: 'success',
  CANCELLED: 'secondary',
}

const SosIncidentList = () => {
  const { t } = useTranslation()
  const {
    activeAlerts,
    incidents,
    pagination,
    loading,
    error,
    loadActive,
    loadIncidents,
    acknowledge,
    resolve,
  } = useSos()

  useEffect(() => {
    loadActive()
    loadIncidents({ page: 1, limit: 20 })
  }, [loadActive, loadIncidents])

  return (
    <div className="sos-incident-view">
      {error && <CAlert color="danger">{error}</CAlert>}

      {activeAlerts.map((alert) => (
        <CAlert
          key={alert._id}
          color="danger"
          className="sos-active-banner d-flex justify-content-between align-items-center"
        >
          <div>
            <strong>
              {alert.villaNumber
                ? `Villa ${alert.villaNumber}`
                : t('sos.residenceLabel', 'Residence')}
            </strong>
            {' — '}
            {alert.residentName} ({alert.emergencyType})
            {alert.description ? ` • ${alert.description}` : ''}
          </div>
          <div className="d-flex gap-2">
            {alert.status === 'ACTIVE' && (
              <CButton color="warning" size="sm" onClick={() => acknowledge(alert._id)}>
                {t('sos.acknowledgeBtn', 'Acknowledge')}
              </CButton>
            )}
            <CButton color="dark" size="sm" onClick={() => resolve(alert._id)}>
              {t('sos.resolveBtn', 'Mark Resolved')}
            </CButton>
          </div>
        </CAlert>
      ))}

      <CCard>
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <span>{t('sos.incidentsTitle', 'SOS Emergency Incidents')}</span>
          <CButton
            color="light"
            size="sm"
            onClick={() => loadIncidents({ page: pagination.currentPage, limit: 20 })}
          >
            {t('common.refresh', 'Refresh')}
          </CButton>
        </CCardHeader>
        <CCardBody>
          <CTable hover responsive>
            <CTableHead>
              <CTableRow>
                <CTableHeaderCell>{t('sos.colVilla', 'Villa')}</CTableHeaderCell>
                <CTableHeaderCell>{t('sos.colResident', 'Resident')}</CTableHeaderCell>
                <CTableHeaderCell>{t('sos.colType', 'Type')}</CTableHeaderCell>
                <CTableHeaderCell>{t('sos.colDescription', 'Description')}</CTableHeaderCell>
                <CTableHeaderCell>{t('sos.colStatus', 'Status')}</CTableHeaderCell>
                <CTableHeaderCell>{t('sos.colTime', 'Triggered At')}</CTableHeaderCell>
              </CTableRow>
            </CTableHead>
            <CTableBody>
              {!loading && incidents.length === 0 ? (
                <CTableRow>
                  <CTableDataCell colSpan={6} className="text-center text-body-secondary">
                    {t('sos.noHistoryTitle', 'No SOS History')}
                  </CTableDataCell>
                </CTableRow>
              ) : (
                incidents.map((item) => (
                  <CTableRow key={item._id}>
                    <CTableDataCell>{item.villaNumber || '-'}</CTableDataCell>
                    <CTableDataCell>{item.residentName}</CTableDataCell>
                    <CTableDataCell>{item.emergencyType}</CTableDataCell>
                    <CTableDataCell>{item.description || '-'}</CTableDataCell>
                    <CTableDataCell>
                      <CBadge color={STATUS_COLORS[item.status] || 'secondary'}>
                        {item.status}
                      </CBadge>
                    </CTableDataCell>
                    <CTableDataCell>{new Date(item.createdAt).toLocaleString()}</CTableDataCell>
                  </CTableRow>
                ))
              )}
            </CTableBody>
          </CTable>
        </CCardBody>
      </CCard>
    </div>
  )
}

export default SosIncidentList
