import { useRef, useEffect } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import useNotifications from '../hooks/useNotifications.js'
import NotificationPanel from './NotificationPanel.jsx'
import '../styles/_notification.scss'

/**
 * Dropdown Popover rendering notification list for desktop layouts.
 *
 * @component
 * @param {Object} props
 * @param {boolean} props.isOpen - Controls the visibility of the popover
 * @param {Function} props.onClose - Callback to close the popover
 */
export const NotificationPopover = ({ isOpen, onClose }) => {
  const { t } = useTranslation()
  const popoverRef = useRef(null)

  const { unreadCount } = useNotifications()

  // Close on a click outside or Escape
  useEffect(() => {
    if (!isOpen) return undefined

    const handleClickOutside = (event) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target) &&
        !event.target.closest('.notification-bell-container')
      ) {
        onClose()
      }
    }

    const handleKey = (event) => {
      if (event.key !== 'Escape') return
      onClose()
      document.getElementById('notification-bell-trigger-btn')?.focus()
    }

    document.addEventListener('keydown', handleKey)
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)

    return () => {
      document.removeEventListener('keydown', handleKey)
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="notification-popover"
      ref={popoverRef}
      role="dialog"
      aria-label={t('notification.panelTitle')}
    >
      {/* Popover Header */}
      <div className="popover-header">
        <h6>{t('notification.title')}</h6>
        {unreadCount > 0 && (
          <span className="notification-unread">
            {t('notification.unreadCount', { count: unreadCount })}
          </span>
        )}
      </div>

      <NotificationPanel
        onClose={onClose}
        footer={
          <div className="popover-footer">
            <Link to="/notifications" className="view-all-link" onClick={onClose}>
              {t('notification.viewAll')}
            </Link>
          </div>
        }
      />
    </div>
  )
}

NotificationPopover.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
}

export default NotificationPopover
