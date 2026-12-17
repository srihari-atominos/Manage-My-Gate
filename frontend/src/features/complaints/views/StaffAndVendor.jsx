import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { fetchStaffVendorsAnalytics } from '../store/complaintSlice'
import { useStaffVendorSocket } from '../hooks/useStaffVendorSocket'
import ComplaintTopNav from '../components/ComplaintTopNav'
import TechnicianModal from '../components/TechnicianModal'
import { technicianService } from '../services/technician.service'
import { toast } from 'react-hot-toast'
import '../styles/_complaints.scss'
import { staffCategoryLabel, staffCategoryOf } from '../staffCategories'
import { BadgeCheck, CircleCheck, Hourglass, Pencil, Trash2, Users } from 'lucide-react'
import PersonName from '../../../components/common/PersonName'
import StatBand from '../../../components/common/StatBand'
import Glyph from '../../../components/common/Glyph'

const StaffAndVendor = () => {
  const dispatch = useDispatch()
  const { staffVendors, status } = useSelector((state) => state.complaints)
  useStaffVendorSocket()

  const [filter, setFilter] = useState('All Departments')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedTechnician, setSelectedTechnician] = useState(null)

  useEffect(() => {
    dispatch(fetchStaffVendorsAnalytics({}))
  }, [dispatch])

  const technicians = staffVendors?.technicians || []
  const summary = staffVendors?.summary || {}

  const filteredStaff = technicians.filter((s) => {
    if (filter !== 'All Departments' && s.department !== filter) return false
    if (categoryFilter !== 'ALL' && staffCategoryOf(s) !== categoryFilter) return false
    if (search && !s.name.toLowerCase().includes(search.toLowerCase()) && !s.phone.includes(search))
      return false
    return true
  })

  const handleAddNew = () => {
    setSelectedTechnician(null)
    setIsModalOpen(true)
  }

  const handleEdit = (technician) => {
    setSelectedTechnician(technician)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedTechnician(null)
    dispatch(fetchStaffVendorsAnalytics({})) // Refresh data after update
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this staff/vendor?')) return
    try {
      await technicianService.delete(id)
      toast.success('Deleted successfully')
      dispatch(fetchStaffVendorsAnalytics({}))
    } catch (error) {
      toast.error(error?.message || 'Failed to delete')
    }
  }

  const { t } = useTranslation()

  return (
    <motion.div
      className="complaints-module-wrapper complaints-os-theme"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <ComplaintTopNav />
      <div className="view-container">
        <div className="view active" id="staff">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div>
              <h2 style={{ margin: 0 }} className="fs-2">
                Staff & Vendors Directory
              </h2>
              <p style={{ color: 'var(--text-muted)', margin: 0 }} className="fw-medium">
                Manage technicians and monitor active workloads
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={handleAddNew}
              style={{ whiteSpace: 'nowrap', alignSelf: 'center' }}
            >
              <Glyph className="fa-solid fa-plus" /> Add New Staff/Vendor
            </button>
          </div>

          <StatBand
            items={[
              { icon: Users, label: 'Active Staff', value: summary.activeStaff || 0 },
              {
                icon: CircleCheck,
                label: 'Available Staff',
                value: summary.availableStaff || 0,
                tone: 'success',
              },
              {
                icon: Hourglass,
                label: 'Busy Staff',
                value: summary.busyStaff || 0,
                tone: 'warning',
              },
              {
                icon: BadgeCheck,
                label: 'Jobs Completed Today',
                value: summary.completedToday || 0,
              },
            ]}
          />

          <div className="filter-row">
            <div className="filter-group">
              <div className="search-bar" style={{ flex: '0 0 350px' }}>
                <Glyph
                  className="fa-solid fa-magnifying-glass"
                  style={{ color: 'var(--ink-faint)' }}
                />
                <input
                  type="text"
                  placeholder="Search by name, phone or trade..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="filter-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>All Departments</option>
                <option>Electrical</option>
                <option>Plumbing</option>
                <option>Housekeeping</option>
                <option>Security</option>
                <option>Carpentry</option>
                <option>Others</option>
              </select>
              <select
                className="filter-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Staff Categories</option>
                <option value="COMMUNITY">Community Staff (Global Staff)</option>
                <option value="UNIT">Unit Staff (Internal Staff)</option>
              </select>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
              <table className="ent-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Trade / Dept</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Active Tasks</th>
                    <th>Completed Today</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {status === 'loading' && !staffVendors ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        Loading workloads...
                      </td>
                    </tr>
                  ) : filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4">
                        No staff/vendors found.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((s) => (
                      <tr key={s._id}>
                        <td>
                          <PersonName name={s.name}>
                            <b style={{ color: 'var(--ink)', display: 'block' }}>{s.name}</b>
                            <span
                              style={{ color: 'var(--ink-faint)', display: 'block' }}
                              className="small"
                            >
                              {s.phone}
                            </span>
                            {s.email && (
                              <span
                                style={{ color: 'var(--ink-faint)', display: 'block' }}
                                className="small"
                              >
                                {s.email}
                              </span>
                            )}
                          </PersonName>
                        </td>
                        <td>{s.department}</td>
                        <td>{s.type}</td>
                        <td>
                          <span
                            className={`badge ${staffCategoryOf(s) === 'UNIT' ? 'badge-warning' : 'badge-info'}`}
                          >
                            {staffCategoryLabel(s)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${s.activeComplaintsCount > 0 ? 'badge-warning' : 'badge-success'}`}
                          >
                            {s.activeComplaintsCount || 0} Active
                          </span>
                        </td>
                        <td>
                          <span style={{ color: 'var(--primary)' }} className="fw-semibold">
                            {s.completedTodayCount || 0} Tasks
                          </span>
                        </td>
                        <td>
                          <span
                            className={s.status === 'Active' ? 'badge resolved' : 'badge normal'}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(s)}>
                              <Pencil aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--nahom-error)' }}
                              onClick={() => handleDelete(s._id)}
                            >
                              <Trash2 aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <TechnicianModal
        visible={isModalOpen}
        technician={selectedTechnician}
        onClose={handleCloseModal}
      />
    </motion.div>
  )
}

export default StaffAndVendor
