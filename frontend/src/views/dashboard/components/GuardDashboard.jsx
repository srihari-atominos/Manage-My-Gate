import React, { useState, useEffect } from 'react'
import {
  CRow,
  CCol,
  CFormInput,
  CButton,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormLabel,
  CFormSelect,
} from '@coreui/react'
import { Phone, Plus, Search, ShieldCheck } from 'lucide-react'
import apiClient from '../../../services/apiClient'
import toast from 'react-hot-toast'
import DashboardPanel from '../../../components/dashboard/DashboardPanel'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'

export const GuardDashboard = () => {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [visitorLogs, setVisitorLogs] = useState([
    {
      id: 1,
      name: 'David Miller',
      phone: '+966 50 123 4567',
      villa: 'Villa 04',
      type: 'Delivery',
      checkIn: '3:45 PM',
      status: 'Checked In',
    },
    {
      id: 2,
      name: 'Sarah Connor',
      phone: '+966 55 987 6543',
      villa: 'Villa 12',
      type: 'Guest',
      checkIn: '2:15 PM',
      status: 'Checked Out',
    },
    {
      id: 3,
      name: 'FedEx Courier',
      phone: '—',
      villa: 'Villa 21',
      type: 'Delivery',
      checkIn: '1:05 PM',
      status: 'Checked Out',
    },
  ])

  // Check-In modal state
  const [modalVisible, setModalVisible] = useState(false)
  const [visitorName, setVisitorName] = useState('')
  const [visitorPhone, setVisitorPhone] = useState('')
  const [visitorType, setVisitorType] = useState('Delivery')
  const [targetVillaNumber, setTargetVillaNumber] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Load directory on search query change
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      setLoading(true)
      apiClient
        .get(`/villas?search=${search}&limit=5`)
        .then((res) => {
          setResults(res.data?.data || [])
        })
        .catch((err) => {
          console.error('Failed to load guard directory:', err)
        })
        .finally(() => {
          setLoading(false)
        })
    }, 300)

    return () => clearTimeout(delayDebounce)
  }, [search])

  const handleDialIntercom = (villa) => {
    if (villa.intercom) {
      toast.success(`Dialing Intercom ${villa.intercom} for ${villa.villaNumber}...`)
    } else {
      toast.error(`No intercom configured for ${villa.villaNumber}`)
    }
  }

  const handleCheckInSubmit = (e) => {
    e.preventDefault()
    if (!visitorName.trim() || !targetVillaNumber.trim()) return

    setSubmitting(true)
    setTimeout(() => {
      const newLog = {
        id: Date.now(),
        name: visitorName.trim(),
        phone: visitorPhone.trim() || '—',
        villa: targetVillaNumber.trim(),
        type: visitorType,
        checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'Checked In',
      }

      setVisitorLogs((prev) => [newLog, ...prev])
      setVisitorName('')
      setVisitorPhone('')
      setTargetVillaNumber('')
      setModalVisible(false)
      setSubmitting(false)
      toast.success(`Checked in ${newLog.name} successfully!`)
    }, 500)
  }

  const handleCheckOut = (logId) => {
    setVisitorLogs((prev) =>
      prev.map((log) => (log.id === logId ? { ...log, status: 'Checked Out' } : log)),
    )
    toast.success('Visitor checked out successfully.')
  }

  return (
    <div className="guard-portal-dashboard">
      <PlatformHeroBanner
        photo
        titlePrefix="Gatehouse Portal"
        subtitle="Guard Console"
        actionLabel="New Visitor"
        actionIcon={<Plus size={16} aria-hidden="true" />}
        onAction={() => setModalVisible(true)}
      />

      <div className="dash-columns dash-columns--even">
        <DashboardPanel icon={<Search size={17} />} title="Intercom & Villa Directory">
          <CFormInput
            type="search"
            placeholder="Search by villa number (e.g. 05)..."
            aria-label="Search villa directory"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-3"
          />

          {loading && results.length === 0 ? (
            <div aria-busy="true">
              <span className="visually-hidden">Searching community directory...</span>
              <div className="nahom-skeleton nahom-skeleton--text" />
              <div className="nahom-skeleton nahom-skeleton--text w-75" />
            </div>
          ) : results.length === 0 ? (
            <p className="dash-empty">Enter search terms to find villa details.</p>
          ) : (
            <ul className={`dash-list${loading ? ' is-refreshing' : ''}`}>
              {results.map((villa) => (
                <li key={villa._id}>
                  <span className="dash-list__copy">
                    <strong>{villa.villaNumber}</strong>
                    <small>
                      Block: {villa.block || '—'} | Occupancy: {villa.occupancyStatus}
                    </small>
                  </span>
                  {villa.intercom && (
                    <span className="nahom-badge nahom-badge--info">{villa.intercom}</span>
                  )}
                  <CButton
                    color="primary"
                    size="sm"
                    variant="outline"
                    onClick={() => handleDialIntercom(villa)}
                  >
                    <Phone size={13} aria-hidden="true" />
                    Call
                  </CButton>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>

        <DashboardPanel icon={<ShieldCheck size={17} />} title="Recent Entry/Exit Logs">
          <div className="table-responsive">
            <CTable align="middle" hover className="mb-0">
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Visitor</CTableHeaderCell>
                  <CTableHeaderCell>Villa</CTableHeaderCell>
                  <CTableHeaderCell>Time</CTableHeaderCell>
                  <CTableHeaderCell>Status</CTableHeaderCell>
                  <CTableHeaderCell className="text-end">Actions</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {visitorLogs.map((log) => (
                  <CTableRow key={log.id}>
                    <CTableDataCell>
                      <div className="fw-semibold">{log.name}</div>
                      <small className="text-muted">
                        {log.type} | {log.phone}
                      </small>
                    </CTableDataCell>
                    <CTableDataCell className="text-nowrap">{log.villa}</CTableDataCell>
                    <CTableDataCell className="text-nowrap">{log.checkIn}</CTableDataCell>
                    <CTableDataCell>
                      <span
                        className={`nahom-badge text-nowrap nahom-badge--${log.status === 'Checked In' ? 'success' : 'info'}`}
                      >
                        {log.status}
                      </span>
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      {log.status === 'Checked In' ? (
                        <CButton
                          color="outline-danger"
                          size="sm"
                          className="text-nowrap"
                          onClick={() => handleCheckOut(log.id)}
                        >
                          Check Out
                        </CButton>
                      ) : (
                        <small className="text-muted">Completed</small>
                      )}
                    </CTableDataCell>
                  </CTableRow>
                ))}
              </CTableBody>
            </CTable>
          </div>
        </DashboardPanel>
      </div>

      {/* Visitor Check-In Modal */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} alignment="center">
        <CModalHeader>
          <CModalTitle>Visitor Check-In Log</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleCheckInSubmit}>
          <CModalBody>
            <div className="mb-3">
              <CFormLabel htmlFor="visitor-name">Visitor name</CFormLabel>
              <CFormInput
                id="visitor-name"
                type="text"
                placeholder="Enter visitor/courier name..."
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                required
              />
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="visitor-phone">Visitor phone (optional)</CFormLabel>
              <CFormInput
                id="visitor-phone"
                type="tel"
                placeholder="e.g. +966 50 000 0000"
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
              />
            </div>

            <CRow className="mb-3">
              <CCol>
                <CFormLabel htmlFor="visitor-type">Visit purpose</CFormLabel>
                <CFormSelect
                  id="visitor-type"
                  value={visitorType}
                  onChange={(e) => setVisitorType(e.target.value)}
                >
                  <option value="Delivery">Delivery / Courier</option>
                  <option value="Guest">Personal Guest</option>
                  <option value="Services">Maintenance Staff</option>
                  <option value="Other">Other</option>
                </CFormSelect>
              </CCol>
              <CCol>
                <CFormLabel htmlFor="visitor-villa">Destination villa</CFormLabel>
                <CFormInput
                  id="visitor-villa"
                  type="text"
                  placeholder="e.g. Villa 10"
                  value={targetVillaNumber}
                  onChange={(e) => setTargetVillaNumber(e.target.value)}
                  required
                />
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton
              color="light"
              size="sm"
              onClick={() => setModalVisible(false)}
              disabled={submitting}
            >
              Cancel
            </CButton>
            <CButton
              type="submit"
              color="primary"
              size="sm"
              disabled={submitting}
              className="fw-semibold"
            >
              {submitting ? 'Checking In...' : 'Verify & Log Entry'}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </div>
  )
}

export default GuardDashboard
