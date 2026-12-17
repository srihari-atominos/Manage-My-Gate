import React from 'react'
import { useNavigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import CIcon from '../../../components/common/CIcon'
import {
  cilInfo,
  cilCheckCircle,
  cilWarning,
  cilXCircle,
  cilCheck,
  cilTrash,
} from '../../../components/common/coreIcons'
import '../styles/_notification.scss'

/**
 * Format relative time using native Intl API
 * @param {string} dateString
 * @param {string} locale
 */
const formatRelativeTime = (dateString, locale = 'en') => {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now - date) / 1000)

  if (isNaN(diffInSeconds)) return ''

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })

  if (diffInSeconds < 60) {
    return rtf.format(-Math.max(1, diffInSeconds), 'second')
  }
  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) {
    return rtf.format(-diffInMinutes, 'minute')
  }
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) {
    return rtf.format(-diffInHours, 'hour')
  }
  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 30) {
    return rtf.format(-diffInDays, 'day')
  }
  const diffInMonths = Math.floor(diffInDays / 30)
  if (diffInMonths < 12) {
    return rtf.format(-diffInMonths, 'month')
  }
  const diffInYears = Math.floor(diffInMonths / 12)
  return rtf.format(-diffInYears, 'year')
}

/**
 * Maps notification type to CoreUI icon
 * @param {string} type
 */
const getNotificationIcon = (type) => {
  switch (type) {
    case 'SUCCESS':
    case 'INVITATION':
      return cilCheckCircle
    case 'WARNING':
      return cilWarning
    case 'ERROR':
      return cilXCircle
    case 'INFO':
    default:
      return cilInfo
  }
}

/** Maps the link stored on a notification to a route in this app. */
const resolveActionUrl = (actionUrl) => {
  let finalActionUrl = actionUrl

  // Handle invitation link routing
  if (finalActionUrl.includes('/invite/web/')) {
    finalActionUrl = '/invite/' + finalActionUrl.split('/invite/web/')[1]
  } else if (finalActionUrl.includes('/invite/app/')) {
    finalActionUrl = '/invite/' + finalActionUrl.split('/invite/app/')[1]
  } else if (finalActionUrl.includes('/invite/')) {
    finalActionUrl = '/invite/' + finalActionUrl.split('/invite/')[1]
  } else if (finalActionUrl.startsWith('/complaints/')) {
    finalActionUrl = '/complaints'
  } else if (finalActionUrl === '/assignee') {
    finalActionUrl = '/admin/complaints/assignee'
  } else if (
    finalActionUrl.startsWith('/admin/complaints') &&
    finalActionUrl !== '/admin/complaints/assignee'
  ) {
    finalActionUrl = '/complaints'
  } else if (
    finalActionUrl === '/tenant/platform-crm/enquiries' ||
    finalActionUrl.includes('platform-crm/enquiries')
  ) {
    finalActionUrl = '/super-admin/crm'
  } else if (finalActionUrl.includes('billing')) {
    finalActionUrl = '/billing?tab=action-center'
  } else if (finalActionUrl.startsWith('#/')) {
    finalActionUrl = finalActionUrl.replace('#', '')
  }

  return finalActionUrl
}

/**
 * Renders a single notification item.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.notification - The notification data object
 * @param {Function} props.onMarkAsRead - Callback when mark as read is clicked
 * @param {Function} props.onDelete - Callback when delete/clear is clicked
 * @param {boolean} props.selected - Whether the row is ticked for a bulk delete
 * @param {Function} props.onSelect - Callback when the tick box changes
 */
export const NotificationItem = ({
  notification,
  onMarkAsRead,
  onDelete,
  onClose,
  selected = false,
  onSelect,
}) => {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { _id, id, title, body, type, isRead, createdAt, actionUrl } = notification
  const notificationId = id || _id

  const handleMarkAsReadClick = () => {
    if (onMarkAsRead && !isRead) {
      onMarkAsRead(notificationId)
    }
  }

  const handleDeleteClick = () => {
    if (onDelete) {
      onDelete(notificationId)
    }
  }

  const itemClassNames = `notification-item ${isRead ? 'read' : 'unread'} type-${type}${selected ? ' is-selected' : ''}`

  const handleOpen = () => {
    handleMarkAsReadClick()
    if (!actionUrl) return
    if (onClose) onClose()
    navigate(resolveActionUrl(actionUrl))
  }

  return (
    <div className={itemClassNames}>
      {onSelect && (
        <label className="notification-check">
          <input
            type="checkbox"
            className="form-check-input"
            checked={selected}
            onChange={() => onSelect(notificationId)}
            aria-label={t('notification.selectOne', { title })}
          />
        </label>
      )}
      <button type="button" className="notification-main" onClick={handleOpen}>
        <span className={`notification-icon-wrapper ${type}`}>
          <CIcon icon={getNotificationIcon(type)} size="md" />
        </span>
        <span className="notification-content">
          <span className="notification-title">{title}</span>
          <span className="notification-body">{body}</span>
        </span>
      </button>
      <div className="notification-side">
        <span className="notification-time">{formatRelativeTime(createdAt, i18n.language)}</span>
        <div className="notification-actions">
          {!isRead && (
            <button
              type="button"
              className="mark-read-btn"
              onClick={handleMarkAsReadClick}
              title={t('notification.markAsRead')}
              aria-label={t('notification.markAsRead')}
            >
              <CIcon icon={cilCheck} size="sm" />
            </button>
          )}
          <button
            type="button"
            className="clear-btn"
            onClick={handleDeleteClick}
            title={t('notification.deleteOne')}
            aria-label={t('notification.deleteOne')}
          >
            <CIcon icon={cilTrash} size="sm" />
          </button>
        </div>
      </div>
    </div>
  )
}

NotificationItem.propTypes = {
  notification: PropTypes.shape({
    _id: PropTypes.string,
    id: PropTypes.string,
    title: PropTypes.string.isRequired,
    body: PropTypes.string.isRequired,
    type: PropTypes.oneOf(['INFO', 'WARNING', 'SUCCESS', 'ERROR', 'INVITATION']).isRequired,
    isRead: PropTypes.bool.isRequired,
    createdAt: PropTypes.string.isRequired,
    actionUrl: PropTypes.string,
  }).isRequired,
  onMarkAsRead: PropTypes.func.isRequired,
  onDelete: PropTypes.func,
  selected: PropTypes.bool,
  onSelect: PropTypes.func,
  onClose: PropTypes.func,
}

export default NotificationItem
