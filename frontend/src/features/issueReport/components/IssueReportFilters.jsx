import React, { useState, useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { CFormInput, CFormSelect, CButton } from '@coreui/react'
import { FunnelX, Search } from 'lucide-react'
import CloseButton from '../../../components/common/CloseButton'
import { REPORT_TYPE_OPTIONS, FEATURE_MODULE_OPTIONS } from '../constants/issueReport.constants.js'
import { loadOrganizations } from '../../organization/store/organizationSlice.js'

const SEARCH_DELAY = 450

/** One-line filter bar. The search runs by itself shortly after typing stops, or on Enter. */
export const IssueReportFilters = ({
  filters,
  onFilterChange,
  onReset,
  loading,
  hideOrganizationFilter = false,
}) => {
  const { t } = useTranslation()
  const dispatch = useDispatch()

  const organizations = useSelector((state) => state.organization?.list || [])
  const [searchInput, setSearchInput] = useState(filters.search || '')
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (!hideOrganizationFilter && organizations.length === 0) {
      dispatch(loadOrganizations({ page: 1, limit: 100 }))
    }
  }, [dispatch, organizations.length, hideOrganizationFilter])

  const runSearch = (value) => {
    clearTimeout(timer.current)
    onFilterChange({ search: value })
  }

  const handleSearchChange = (e) => {
    const { value } = e.target
    setSearchInput(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => runSearch(value), SEARCH_DELAY)
  }

  const handleClearSearch = () => {
    setSearchInput('')
    runSearch('')
  }

  const handleReset = () => {
    clearTimeout(timer.current)
    setSearchInput('')
    onReset()
  }

  const hasActiveFilters = Boolean(
    filters.search ||
    filters.reportType ||
    filters.feature ||
    filters.organisationId ||
    filters.startDate ||
    filters.endDate,
  )

  return (
    <div className="issue-filters">
      <div className="issue-filters__search">
        <Search size={16} strokeWidth={1.75} aria-hidden="true" />
        <CFormInput
          size="sm"
          aria-label={t('common.search', { defaultValue: 'Search' })}
          placeholder={t('issueReport.searchPlaceholder', {
            defaultValue: 'Search by title, number, user, or org...',
          })}
          value={searchInput}
          onChange={handleSearchChange}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              runSearch(searchInput)
            }
          }}
        />
        {searchInput && <CloseButton onClick={handleClearSearch} label="Clear search" />}
      </div>

      <CFormSelect
        size="sm"
        aria-label={t('issueReport.colType', { defaultValue: 'Type' })}
        value={filters.reportType || ''}
        onChange={(e) => onFilterChange({ reportType: e.target.value })}
        disabled={loading}
      >
        {REPORT_TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </CFormSelect>

      <CFormSelect
        size="sm"
        aria-label={t('issueReport.colFeature', { defaultValue: 'Feature' })}
        value={filters.feature || ''}
        onChange={(e) => onFilterChange({ feature: e.target.value })}
        disabled={loading}
      >
        {FEATURE_MODULE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </CFormSelect>

      {!hideOrganizationFilter && (
        <CFormSelect
          size="sm"
          aria-label={t('issueReport.colOrg', { defaultValue: 'Community' })}
          value={filters.organisationId || ''}
          onChange={(e) => onFilterChange({ organisationId: e.target.value })}
          disabled={loading}
        >
          <option value="">{t('issueReport.allOrgs', { defaultValue: 'All Communities' })}</option>
          {organizations.map((org) => (
            <option key={org._id || org.id} value={org._id || org.id}>
              {org.name}
            </option>
          ))}
        </CFormSelect>
      )}

      <div className="issue-filters__dates">
        <label>
          {t('issueReport.from', { defaultValue: 'From' })}
          <input
            type="date"
            value={filters.startDate ? filters.startDate.slice(0, 10) : ''}
            onChange={(e) => onFilterChange({ startDate: e.target.value })}
            disabled={loading}
          />
        </label>
        <label>
          {t('issueReport.to', { defaultValue: 'To' })}
          <input
            type="date"
            value={filters.endDate ? filters.endDate.slice(0, 10) : ''}
            onChange={(e) => onFilterChange({ endDate: e.target.value })}
            disabled={loading}
          />
        </label>
      </div>

      {hasActiveFilters && (
        <CButton
          color="secondary"
          variant="ghost"
          size="sm"
          onClick={handleReset}
          disabled={loading}
        >
          <FunnelX strokeWidth={1.75} aria-hidden="true" />
          {t('issueReport.resetFilters', { defaultValue: 'Reset Filters' })}
        </CButton>
      )}
    </div>
  )
}

IssueReportFilters.propTypes = {
  filters: PropTypes.object.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  hideOrganizationFilter: PropTypes.bool,
}

export default IssueReportFilters
