import React from 'react'
import { useTranslation } from 'react-i18next'
import PropTypes from 'prop-types'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  COffcanvasBody,
  CCloseButton,
} from '@coreui/react'
import AppLoader from '../../../components/common/AppLoader'

/**
 * User Detail Drawer — Offcanvas with aligned drawer styling and full safety guards.
 */
export const UserDetailDrawer = ({
  visible = false,
  onClose,
  user = null,
  loading = false,
  error = null,
  onRetry,
  organizationName = '',
}) => {
  const { t } = useTranslation()

  const getStatusClass = (status) => {
    switch (status) {
      case 'Active':
        return 'status-active'
      case 'Pending':
      case 'Pending Verification':
        return 'status-pending'
      case 'Suspended':
      case 'Blocked':
        return 'status-blocked'
      default:
        return 'status-inactive'
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return 'N/A'
    }
  }

  // Safe extraction of user payload
  const userData = user?.data || user
  const displayName = userData?.name || userData?.username || 'User Profile'
  const displayEmail = userData?.email || 'N/A'
  const displayPhone = userData?.phone || 'N/A'
  const initial = displayName ? displayName.charAt(0).toUpperCase() : 'U'
  const avatarSrc = userData?.avatar || null
  const userStatus = userData?.status || userData?.userStatus || 'Active'

  // Safe extraction of roles
  const rawRoles = userData?.roles || (userData?.role ? [userData.role] : [])
  const rolesList = Array.isArray(rawRoles) ? rawRoles : [rawRoles]

  // Safe extraction of villa
  const villa = userData?.villa
  const villaBlock = villa?.blockOrBuilding || villa?.block || ''
  const villaUnit = villa?.unitNumber || villa?.unit || ''
  const villaStatus = villa?.status || 'Assigned'
  const villaDisplay = villaUnit
    ? `${villaBlock ? `${villaBlock} - ` : ''}${villaUnit} (${villaStatus})`
    : 'Unassigned'

  const joinedDate = userData?.joinedDate || userData?.createdAt
  const lastLogin = userData?.lastLogin || userData?.updatedAt

  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={onClose}
      portal={true}
      className="org-user-drawer"
    >
      <COffcanvasHeader>
        <COffcanvasTitle>
          {t('superAdmin.orgDetails.userProfileTitle', { defaultValue: 'User Profile Details' })}
        </COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={onClose} />
      </COffcanvasHeader>
      <COffcanvasBody>
        {loading ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '32px 16px',
              gap: '12px',
              color: 'var(--nahom-text-muted)',
            }}
          >
            <AppLoader variant="block" />
            <span>
              {t('superAdmin.orgDetails.loadingUserDetail', {
                defaultValue: 'Loading user details...',
              })}
            </span>
          </div>
        ) : error ? (
          <div style={{ padding: '20px 16px', textAlign: 'center' }}>
            <div className="alert alert-danger mb-3" style={{ fontSize: '13px' }}>
              {error}
            </div>
            {onRetry && (
              <button
                className="btn btn-outline-primary btn-sm"
                onClick={onRetry}
                style={{ borderRadius: '20px', padding: '6px 16px' }}
              >
                {t('superAdmin.orgDetails.retryBtn', { defaultValue: 'Retry' })}
              </button>
            )}
          </div>
        ) : !userData ? (
          <div
            style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--nahom-text-muted)' }}
          >
            {t('superAdmin.orgDetails.noUserSelected', {
              defaultValue: 'No user details available.',
            })}
          </div>
        ) : (
          <div>
            {/* Profile Header */}
            <div className="drawer-profile-header">
              <div className="drawer-avatar">
                {avatarSrc ? <img src={avatarSrc} alt={displayName} /> : initial}
              </div>
              <div className="drawer-name">{displayName}</div>
              <div className="drawer-email">{displayEmail}</div>
              <span
                className={`status-pill ${getStatusClass(userStatus)}`}
                style={{ display: 'inline-flex' }}
              >
                {userStatus}
              </span>
            </div>

            {/* Detail Fields */}
            <div className="drawer-fields">
              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.phone', { defaultValue: 'Phone Number' })}
                </div>
                <div className="drawer-field-value">{displayPhone}</div>
              </div>

              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.assignedRoles', { defaultValue: 'Assigned Roles' })}
                </div>
                <div className="drawer-roles-list">
                  {rolesList.length > 0 ? (
                    rolesList.map((r, idx) => {
                      const roleName = typeof r === 'object' ? r.name || r.id : String(r)
                      const roleKey =
                        typeof r === 'object' ? r.id || r._id || r.name || idx : `${r}-${idx}`
                      return (
                        <span key={roleKey} className="drawer-role-pill">
                          {roleName}
                        </span>
                      )
                    })
                  ) : (
                    <span
                      className="drawer-role-pill"
                      style={{
                        background: 'var(--nahom-surface-muted)',
                        color: 'var(--nahom-text-muted)',
                      }}
                    >
                      {t('superAdmin.orgDetails.defaultMemberRole', { defaultValue: 'Member' })}
                    </span>
                  )}
                </div>
              </div>

              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.community', {
                    defaultValue: 'Community / Organization',
                  })}
                </div>
                <div className="drawer-field-value">
                  {organizationName || userData?.organizationName || 'Current Organization'}
                </div>
              </div>

              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.villaUnit', {
                    defaultValue: 'Villa / Unit Assignment',
                  })}
                </div>
                <div className="drawer-field-value">{villaDisplay}</div>
              </div>

              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.joinedDate', {
                    defaultValue: 'Registration / Join Date',
                  })}
                </div>
                <div className="drawer-field-value">{formatDate(joinedDate)}</div>
              </div>

              <div className="drawer-field">
                <div className="drawer-field-label">
                  {t('superAdmin.orgDetails.lastLogin', { defaultValue: 'Last Activity / Login' })}
                </div>
                <div className="drawer-field-value">{formatDate(lastLogin)}</div>
              </div>
            </div>
          </div>
        )}
      </COffcanvasBody>
    </COffcanvas>
  )
}

UserDetailDrawer.propTypes = {
  visible: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  user: PropTypes.object,
  loading: PropTypes.bool,
  error: PropTypes.string,
  onRetry: PropTypes.func,
  organizationName: PropTypes.string,
}

export default React.memo(UserDetailDrawer)
