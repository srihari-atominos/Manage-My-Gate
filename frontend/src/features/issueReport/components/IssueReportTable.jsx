import React from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { ChevronRight, Paperclip } from 'lucide-react'
import { REPORT_TYPES, FEATURE_MODULES } from '../constants/issueReport.constants.js'
import AppLoader from '../../../components/common/AppLoader'

export const IssueReportTable = ({ reports, loading, onViewDetails }) => {
  const { t } = useTranslation()

  if (loading && (!reports || reports.length === 0)) {
    return (
      <div className="text-center py-5">
        <AppLoader variant="block" />
        <span className="text-muted">
          {t('issueReport.loadingReports', { defaultValue: 'Loading issue reports...' })}
        </span>
      </div>
    )
  }

  if (!reports || reports.length === 0) {
    return (
      <div className="issue-list__empty">
        <h5 className="text-muted mb-1">
          {t('issueReport.noReportsTitle', { defaultValue: 'No issue reports found.' })}
        </h5>
        <p className="text-muted small mb-0">
          {t('issueReport.noReportsSubtitle', {
            defaultValue: 'Try changing your search term or filters.',
          })}
        </p>
      </div>
    )
  }

  return (
    <div className="issue-list" role="table" aria-busy={loading}>
      <div className="issue-list__head" role="row">
        <span role="columnheader">{t('issueReport.colNumber', { defaultValue: 'Report #' })}</span>
        <span role="columnheader">{t('issueReport.colTitle', { defaultValue: 'Title' })}</span>
        <span role="columnheader">{t('issueReport.colType', { defaultValue: 'Type' })}</span>
        <span role="columnheader">
          {t('issueReport.colReporter', { defaultValue: 'Reporter' })}
        </span>
        <span role="columnheader">{t('issueReport.colOrg', { defaultValue: 'Community' })}</span>
        <span role="columnheader">
          {t('issueReport.colCreated', { defaultValue: 'Submitted' })}
        </span>
        <span role="columnheader" aria-label={t('common.actions', { defaultValue: 'Actions' })} />
      </div>

      {reports.map((report) => {
        const id = report._id || report.id
        const typeConfig = REPORT_TYPES[report.reportType] || {
          label: report.reportType,
          color: 'secondary',
        }
        const featureLabel = FEATURE_MODULES[report.feature] || report.feature
        const submitted = report.createdAt ? dayjs(report.createdAt) : null
        const open = () => onViewDetails(id, report)

        return (
          <div key={id} className="issue-list__row" role="row" onClick={open}>
            <span className="issue-list__number" role="cell">
              {report.reportNumber}
            </span>
            <span className="issue-list__title" role="cell">
              <strong title={report.title}>{report.title}</strong>
              {report.attachments?.length > 0 && (
                <Paperclip size={13} strokeWidth={1.75} aria-label="Has screenshot" />
              )}
              <small title={featureLabel}>{featureLabel}</small>
            </span>
            <span role="cell" className={`issue-list__type issue-list__type--${typeConfig.color}`}>
              {typeConfig.label}
            </span>
            <span role="cell" className="issue-list__reporter" title={report.reporter?.email || ''}>
              {report.reporter?.name || '—'}
            </span>
            <span role="cell" className="issue-list__org" title={report.organisation?.name || ''}>
              {report.organisation?.name || '—'}
            </span>
            <time
              role="cell"
              dateTime={report.createdAt}
              title={submitted?.format('MMM DD, YYYY • hh:mm A')}
            >
              {submitted ? submitted.format('DD MMM, hh:mm A') : '—'}
            </time>
            <span role="cell" className="issue-list__action">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  open()
                }}
                title={t('issueReport.inspectTooltip', { defaultValue: 'Inspect Report' })}
              >
                {t('issueReport.viewBtn', { defaultValue: 'View' })}
                <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </span>
          </div>
        )
      })}
    </div>
  )
}

IssueReportTable.propTypes = {
  reports: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool,
  onViewDetails: PropTypes.func.isRequired,
}

export default IssueReportTable
