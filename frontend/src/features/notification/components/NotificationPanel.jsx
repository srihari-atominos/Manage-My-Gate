import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { CSpinner } from '@coreui/react'
import { BellOff, CheckCheck, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import useNotifications from '../hooks/useNotifications.js'
import NotificationItem from './NotificationItem.jsx'

const idOf = (item) => item.id || item._id

/**
 * Toolbar and scrolling list shared by the bell dropdown and the full page.
 * Older notifications load by themselves when the end of the list scrolls into view.
 */
const NotificationPanel = ({ onClose, footer }) => {
  const { t } = useTranslation()
  const {
    notifications,
    unreadCount,
    status,
    error,
    hasMore,
    pagination,
    deleting,
    fetchNextPage,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleDelete,
    handleDeleteMany,
  } = useNotifications()
  const { totalRecords } = pagination

  const [ticked, setTicked] = useState([])
  const [confirm, setConfirm] = useState(null) // 'selected' | 'all'
  const scrollRef = useRef(null)
  const endRef = useRef(null)
  const loadNextRef = useRef(fetchNextPage)

  // a ticked row can disappear (deleted elsewhere), so only count rows still in the list
  const selected = notifications.map(idOf).filter((id) => ticked.includes(id))
  const allSelected = notifications.length > 0 && selected.length === notifications.length
  const loading = status === 'loading'
  const busy = Boolean(deleting)

  useEffect(() => {
    loadNextRef.current = fetchNextPage
  })

  useEffect(() => {
    if (!hasMore || status !== 'succeeded' || busy) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && loadNextRef.current(),
      { root: scrollRef.current, rootMargin: '120px' },
    )
    observer.observe(endRef.current)
    return () => observer.disconnect()
  }, [hasMore, status, busy, notifications.length])

  const toggle = (id) =>
    setTicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const readAll = async () => {
    const result = await handleMarkAllAsRead()
    if (result?.error) toast.error(t('notification.failed'))
  }

  const deleteOne = async (id) => {
    const result = await handleDelete(id)
    if (result?.error) toast.error(t('notification.failed'))
  }

  const runDelete = async () => {
    const everything = confirm === 'all'
    const before = totalRecords
    setConfirm(null)
    try {
      const { deleted, failed } = await handleDeleteMany(everything ? undefined : selected)
      if (failed > 0) {
        toast.error(t('notification.deletedSome', { deleted, failed }))
      } else if (everything && before > deleted) {
        toast(t('notification.deletedRest', { deleted, left: before - deleted }))
      } else {
        toast.success(t('notification.deleted', { count: deleted }))
      }
    } catch {
      toast.error(t('notification.failed'))
    }
  }

  let toolbar
  if (busy) {
    toolbar = (
      <div className="notification-toolbar is-busy" role="status">
        <CSpinner color="primary" size="sm" />
        {deleting.total > 0
          ? t('notification.deletingProgress', deleting)
          : t('notification.deleting')}
      </div>
    )
  } else if (confirm) {
    toolbar = (
      <div
        className="notification-toolbar is-confirm"
        role="alertdialog"
        aria-labelledby="notification-confirm-text"
      >
        <span id="notification-confirm-text" className="notification-toolbar__text">
          <strong>
            {confirm === 'all'
              ? t('notification.confirmAll', { count: totalRecords })
              : t('notification.confirmSelected', { count: selected.length })}
          </strong>{' '}
          {t('notification.confirmHint')}
        </span>
        <button
          type="button"
          className="btn btn-sm btn-light"
          onClick={() => setConfirm(null)}
          autoFocus
        >
          {t('notification.cancel')}
        </button>
        <button type="button" className="btn btn-sm btn-danger" onClick={runDelete}>
          {t('notification.deleteOne')}
        </button>
      </div>
    )
  } else {
    toolbar = (
      <div className="notification-toolbar">
        <label className="notification-toolbar__select">
          <input
            type="checkbox"
            className="form-check-input"
            checked={allSelected}
            ref={(el) => {
              if (el) el.indeterminate = selected.length > 0 && !allSelected
            }}
            onChange={() => setTicked(allSelected ? [] : notifications.map(idOf))}
          />
          {selected.length > 0
            ? t('notification.selected', { count: selected.length })
            : t('notification.selectAll')}
        </label>
        {selected.length > 0 ? (
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => setConfirm('selected')}
          >
            <Trash2 size={14} aria-hidden="true" />
            {t('notification.deleteSelected')}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={readAll}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={14} aria-hidden="true" />
              {t('notification.readAll')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-danger"
              onClick={() => setConfirm('all')}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t('notification.deleteAll')}
            </button>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="notification-panel">
      {(notifications.length > 0 || busy) && toolbar}

      <div
        className="notification-scroll"
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label={t('notification.title')}
      >
        {notifications.map((notification) => (
          <NotificationItem
            key={idOf(notification)}
            notification={notification}
            onMarkAsRead={handleMarkAsRead}
            onDelete={deleteOne}
            onClose={onClose}
            selected={ticked.includes(idOf(notification))}
            onSelect={toggle}
          />
        ))}

        {notifications.length === 0 && !loading && !error && !busy && !hasMore && (
          <div className="notification-empty-state">
            <BellOff size={28} aria-hidden="true" />
            <p>{t('notification.empty')}</p>
          </div>
        )}

        {error && (
          <div className="notification-empty-state" role="alert">
            <p>{error}</p>
            {hasMore && (
              <button type="button" className="btn btn-sm btn-light" onClick={fetchNextPage}>
                {t('notification.loadMore')}
              </button>
            )}
          </div>
        )}

        <div ref={endRef} className="notification-end">
          {loading && <CSpinner color="primary" size="sm" />}
        </div>
      </div>

      {footer}
    </div>
  )
}

NotificationPanel.propTypes = {
  onClose: PropTypes.func,
  footer: PropTypes.node,
}

export default NotificationPanel
