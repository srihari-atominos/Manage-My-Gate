import React, { useEffect, useState, useMemo } from 'react'
import FeatureTabs from '../../../components/common/FeatureTabs'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  CAlert,
  CButton,
  CForm,
  CFormInput,
  CFormLabel,
  CPagination,
  CPaginationItem,
} from '@coreui/react'
import {
  CalendarClock,
  Copy,
  House,
  Megaphone,
  Phone,
  Plus,
  TicketCheck,
  Trees,
  Users,
  Wrench,
} from 'lucide-react'
import apiClient from '../../../services/apiClient'
import toast from 'react-hot-toast'
import DashboardPanel from '../../../components/dashboard/DashboardPanel'
import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'

const FEED_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'NOTICE', label: 'Notices' },
  { key: 'AMENITY_MAINTENANCE', label: 'Maintenance' },
]

export const ResidentDashboard = () => {
  const { user } = useSelector((state) => state.auth)
  const [villaDetails, setVillaDetails] = useState(null)
  const [loading, setLoading] = useState(false)

  // Guest pass generator state
  const [guestName, setGuestName] = useState('')
  const [generatedPass, setGeneratedPass] = useState(null)

  const navigate = useNavigate()
  const [announcements, setAnnouncements] = useState([])
  // true only until the first load, so the 30 second refresh does not blink
  const [announcementsLoading, setAnnouncementsLoading] = useState(true)
  const [feedFilter, setFeedFilter] = useState('ALL') // 'ALL' | 'NOTICE' | 'AMENITY_MAINTENANCE'
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  const fetchAnnouncements = () => {
    apiClient
      .get('/dashboard-feed/announcements')
      .then((res) => {
        setAnnouncements(res.data?.data || [])
      })
      .catch((err) => {
        console.error('Failed to load dashboard announcements', err)
      })
      .finally(() => {
        setAnnouncementsLoading(false)
      })
  }

  useEffect(() => {
    const initialFetchId = window.setTimeout(fetchAnnouncements, 0)
    const intervalId = setInterval(fetchAnnouncements, 30000)

    return () => {
      window.clearTimeout(initialFetchId)
      clearInterval(intervalId)
    }
  }, [])

  const formatRelativeTime = (isoDate, timeString = '') => {
    if (!isoDate) return ''
    const target = new Date(isoDate)
    const now = new Date()
    const diffMs = target - now
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return `Today ${timeString}`
    if (diffDays === 1) return `Tomorrow ${timeString}`
    if (diffDays === -1) return `Yesterday ${timeString}`
    if (diffDays > 1 && diffDays < 7) return `In ${diffDays} days ${timeString}`

    return `${target.toLocaleDateString()} ${timeString}`
  }

  const handleAnnouncementClick = (item) => {
    if (item.type === 'NOTICE') {
      navigate(`/dashboard/community-notices/${item.id}`)
    } else if (item.type === 'AMENITY_MAINTENANCE') {
      navigate(`/dashboard/maintenance/${item.id}`)
    }
  }

  useEffect(() => {
    if (user?.villaId) {
      const loadVillaId = window.setTimeout(() => {
        setLoading(true)
        apiClient
          .get(`/villas/${user.villaId}`)
          .then((res) => {
            setVillaDetails(res.data || null)
          })
          .catch((err) => {
            console.error('Failed to load resident villa details:', err)
          })
          .finally(() => {
            setLoading(false)
          })
      }, 0)

      return () => window.clearTimeout(loadVillaId)
    }
  }, [user])

  const handleCreatePass = (e) => {
    e.preventDefault()
    if (!guestName.trim()) return

    const passCode = `G-${Math.floor(100000 + Math.random() * 900000)}`
    setGeneratedPass({
      guestName: guestName.trim(),
      code: passCode,
      validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString(),
    })
    setGuestName('')
    toast.success(`Guest pass generated for ${guestName.trim()}`)
  }

  const handleCopyPass = () => {
    if (!generatedPass) return
    const text = `NAHOM Guest Pass\nGuest: ${generatedPass.guestName}\nCode: ${generatedPass.code}\nValid Until: ${generatedPass.validUntil}`
    navigator.clipboard.writeText(text)
    toast.success('Copied pass details to clipboard!')
  }

  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }, [])

  const displayName = useMemo(() => {
    if (!user) return 'Neighbor'
    return user.firstName || user.name?.split(' ')[0] || user.username || 'Neighbor'
  }, [user])

  // Filtered announcements
  const filteredAnnouncements = useMemo(() => {
    if (feedFilter === 'ALL') return announcements
    return announcements.filter((item) => item.type === feedFilter)
  }, [announcements, feedFilter])

  // Calculate pagination state
  const totalPages = Math.ceil(filteredAnnouncements.length / itemsPerPage)
  const currentAnnouncements = filteredAnnouncements.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  )
  const startItem = (currentPage - 1) * itemsPerPage + 1
  const endItem = Math.min(currentPage * itemsPerPage, filteredAnnouncements.length)

  if (!user?.villaId) {
    return (
      <CAlert color="warning" className="dash-notice">
        <House size={26} aria-hidden="true" />
        <h1>Pending Unit Allocation</h1>
        <p>
          Your account is verified, but you are not currently allocated to a villa or apartment.
          Please contact your community administrator to link your residency record.
        </p>
      </CAlert>
    )
  }

  const villaNumber = villaDetails?.villa?.villaNumber || user.villaNumber || 'My Villa'
  const blockName = villaDetails?.villa?.block || user.block || 'Main Community'
  const intercom = villaDetails?.villa?.intercom || 'None'
  const config = villaDetails?.villa?.configuration || 'Standard Unit'
  const residentType = user.residentType || 'Resident'

  const coResidents = villaDetails?.residents?.filter((r) => r.id !== user.id) || []
  const facts = [
    { label: 'Intercom ext', value: intercom, icon: Phone },
    { label: 'Unit config', value: config, icon: House },
    { label: 'Community', value: 'NAHOM Estates', icon: Trees },
  ]

  return (
    <div className="resident-portal-dashboard">
      <PlatformHeroBanner
        photo
        eyebrow={`Resident Portal / ${villaNumber}`}
        titlePrefix={`${greeting}, ${displayName}`}
        subtitle="Welcome to your residential hub. Manage passes, review community broadcasts, and stay connected."
        meta={
          <span className="platform-hero-chip">
            <span className="platform-hero-chip__dot" aria-hidden="true" />
            Community Active
          </span>
        }
      />

      <div className="dash-columns">
        <div className="dash-stack">
          <DashboardPanel
            icon={<House size={17} />}
            title={villaNumber}
            aside={<span className="nahom-badge nahom-badge--success">Verified Account</span>}
          >
            {loading || !villaDetails ? (
              <div aria-busy="true">
                <span className="visually-hidden">Loading villa occupancy data...</span>
                <div className="nahom-skeleton nahom-skeleton--text w-75" />
                <div className="nahom-skeleton nahom-skeleton--text w-50" />
              </div>
            ) : (
              <>
                <div className="dash-chips">
                  <span className="nahom-badge nahom-badge--info">{blockName}</span>
                  <span className="nahom-badge nahom-badge--primary">{residentType}</span>
                </div>
                <dl className="dash-facts">
                  {facts.map(({ label, value, icon: Icon }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <Icon size={15} aria-hidden="true" />
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </DashboardPanel>

          {villaDetails && !loading && (
            <DashboardPanel
              icon={<Users size={17} />}
              title="Co-residents Directory"
              aside={
                <span className="nahom-badge nahom-badge--info">
                  {villaDetails.residents?.length || 1} Registered
                </span>
              }
            >
              {coResidents.length === 0 ? (
                <p className="dash-empty">
                  No other family members or co-residents registered yet for this unit.
                </p>
              ) : (
                <ul className="dash-list">
                  {coResidents.map((res) => (
                    <li key={res.id}>
                      <span className="dash-avatar" aria-hidden="true">
                        {res.name ? res.name.charAt(0).toUpperCase() : 'U'}
                      </span>
                      <span className="dash-list__copy">
                        <strong>{res.name || res.email?.split('@')[0]}</strong>
                        <small>{res.email}</small>
                      </span>
                      <span className="nahom-badge nahom-badge--info">
                        {res.residentType || 'Resident'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </DashboardPanel>
          )}
        </div>

        <div className="dash-stack">
          <DashboardPanel icon={<TicketCheck size={17} />} title="Visitor Gate Pass">
            {generatedPass ? (
              <div className="dash-pass">
                <span>Pass Generated for {generatedPass.guestName}</span>
                <strong>{generatedPass.code}</strong>
                <small>Valid for 24 Hours • Expires: {generatedPass.validUntil}</small>
                <div>
                  <CButton
                    color="outline-secondary"
                    size="sm"
                    onClick={() => setGeneratedPass(null)}
                  >
                    New Pass
                  </CButton>
                  <CButton color="primary" size="sm" onClick={handleCopyPass}>
                    <Copy size={14} aria-hidden="true" />
                    Copy & Share
                  </CButton>
                </div>
              </div>
            ) : (
              <CForm onSubmit={handleCreatePass}>
                <CFormLabel htmlFor="guest-name-input">Guest or Visitor Name</CFormLabel>
                <div className="dash-inline">
                  <CFormInput
                    id="guest-name-input"
                    type="text"
                    placeholder="e.g. David Miller, Courier, etc."
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    required
                  />
                  <CButton type="submit" color="primary">
                    <Plus size={16} aria-hidden="true" />
                    Generate Entry Code
                  </CButton>
                </div>
                <p className="dash-hint">
                  Generates an instant 6-digit touchless gate verification code.
                </p>
              </CForm>
            )}
          </DashboardPanel>

          <DashboardPanel
            icon={<Megaphone size={17} />}
            title="Dashboard Feed"
            aside={
              <span className="nahom-badge nahom-badge--info">{announcements.length} Total</span>
            }
          >
            <FeatureTabs
              size="sm"
              label="Filter feed"
              items={FEED_FILTERS.map(({ key, label }) => ({ id: key, name: label }))}
              activeId={feedFilter}
              onSelect={(key) => {
                setFeedFilter(key)
                setCurrentPage(1)
              }}
            />

            {announcementsLoading ? (
              <div aria-busy="true">
                <span className="visually-hidden">Loading updates...</span>
                <div className="nahom-skeleton nahom-skeleton--text w-75" />
                <div className="nahom-skeleton nahom-skeleton--text" />
                <div className="nahom-skeleton nahom-skeleton--text w-50" />
              </div>
            ) : currentAnnouncements.length > 0 ? (
              <>
                <ul className="dash-feed">
                  {currentAnnouncements.map((item) => {
                    const isNotice = item.type === 'NOTICE'
                    const Icon = isNotice ? Megaphone : Wrench
                    const urgent = ['High', 'Critical', 'high', 'critical'].includes(item.priority)
                    return (
                      <li key={item.id}>
                        <button type="button" onClick={() => handleAnnouncementClick(item)}>
                          <span
                            className={`dash-feed__icon${isNotice ? '' : ' is-maintenance'}`}
                            aria-hidden="true"
                          >
                            <Icon size={16} />
                          </span>
                          <span className="dash-feed__copy">
                            <span className="dash-feed__kind">
                              {isNotice ? 'Community Notice' : 'Amenity Maintenance'}
                              {urgent && (
                                <span className="nahom-badge nahom-badge--error">
                                  High Priority
                                </span>
                              )}
                            </span>
                            <strong>{item.title}</strong>
                            <span className="dash-feed__text">{item.description}</span>
                            <small>
                              <CalendarClock size={13} aria-hidden="true" />
                              {isNotice
                                ? formatRelativeTime(item.createdAt)
                                : formatRelativeTime(
                                    item.metadata?.startDate,
                                    item.metadata?.startTime
                                      ? `${item.metadata.startTime} - ${item.metadata.endTime || ''}`
                                      : '',
                                  )}
                              <span>By {item.createdBy}</span>
                            </small>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {totalPages > 1 && (
                  <div className="dash-pages">
                    <span>
                      Showing {startItem}–{endItem} of {filteredAnnouncements.length}
                    </span>
                    <CPagination className="mb-0" size="sm" aria-label="Dashboard feed pagination">
                      <CPaginationItem
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </CPaginationItem>
                      {[...Array(totalPages)].map((_, i) => (
                        <CPaginationItem
                          key={i + 1}
                          active={i + 1 === currentPage}
                          onClick={() => setCurrentPage(i + 1)}
                        >
                          {i + 1}
                        </CPaginationItem>
                      ))}
                      <CPaginationItem
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </CPaginationItem>
                    </CPagination>
                  </div>
                )}
              </>
            ) : (
              <p className="dash-empty">No announcements match your current filter.</p>
            )}
          </DashboardPanel>
        </div>
      </div>
    </div>
  )
}

export default ResidentDashboard
