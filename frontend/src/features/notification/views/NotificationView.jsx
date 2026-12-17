import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import useNotifications from '../hooks/useNotifications.js'
import NotificationPanel from '../components/NotificationPanel.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import '../styles/_notification.scss'

/**
 * Top-level view for the `/notifications` full-page route.
 *
 * @component
 */
export const NotificationView = () => {
  const { t } = useTranslation()
  const { unreadCount, pagination, fetchNotifications } = useNotifications()

  useEffect(() => {
    fetchNotifications()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="notifications-view-container">
      <PageHeader
        title={t('notification.fullViewTitle')}
        subtitle={t('notification.fullViewSubtitle')}
        actionButtons={
          <div className="notification-counts">
            <span>{t('notification.totalCount', { count: pagination.totalRecords })}</span>
            {unreadCount > 0 && (
              <span className="notification-unread">
                {t('notification.unreadCount', { count: unreadCount })}
              </span>
            )}
          </div>
        }
      />

      <div className="card notifications-card">
        <NotificationPanel />
      </div>
    </div>
  )
}

export default NotificationView
