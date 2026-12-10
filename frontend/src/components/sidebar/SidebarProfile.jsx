import React, { useState } from 'react'
import { useSelector } from 'react-redux'
import { LogOut, ChevronUp, ShieldCheck } from 'lucide-react'
import config from '../../config/config.js'
import useAuth from '../../features/auth/hooks/useAuth'
import useWorkspace from '../../features/workspace/hooks/useWorkspace'
import UserProfileModal from '../../features/auth/components/UserProfileModal'

/**
 * Compact user profile card docked at the bottom of the navigation sidebar.
 * Opens UserProfileModal for account/role/workspace management and provides a quick sign-out action.
 */
const SidebarProfile = () => {
  const { currentUser, logout } = useAuth()
  const { organizationName, activeRole, isPlatform } = useWorkspace()
  const availableWorkspaces = useSelector((state) => state.workspace?.availableWorkspaces) || []
  const [profileOpen, setProfileOpen] = useState(false)

  if (!currentUser) return null

  const displayName = currentUser.username || currentUser.fullName || currentUser.email || 'Member'
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'U'

  const roleLabel = activeRole || currentUser.role || 'User'
  const contextLabel =
    organizationName ||
    currentUser.organizationName ||
    availableWorkspaces?.[0]?.orgName ||
    (isPlatform ? 'Platform Console' : 'Community')

  const apiBase = config.apiUrl || ''
  const backendHost = apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase
  const avatarUrl = currentUser?.avatar
    ? `${backendHost}/${currentUser.avatar.startsWith('/') ? currentUser.avatar.substring(1) : currentUser.avatar}`
    : null

  return (
    <>
      <div className="app-sidebar-profile" role="region" aria-label="User profile">
        <button
          type="button"
          className="app-sidebar-profile__trigger"
          onClick={() => setProfileOpen(true)}
          aria-label={`Open profile for ${displayName}`}
          title={`${displayName} · ${roleLabel} · ${contextLabel}`}
        >
          <span className="app-sidebar-profile__avatar" aria-hidden="true">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="app-sidebar-profile__avatar-img" />
            ) : (
              initials
            )}
            <span className="app-sidebar-profile__status-dot" />
          </span>

          <span className="app-sidebar-profile__meta">
            <span className="app-sidebar-profile__name">{displayName}</span>
            <span className="app-sidebar-profile__sub">
              <ShieldCheck size={11} aria-hidden="true" className="flex-shrink-0" />
              <span className="app-sidebar-profile__role">{roleLabel}</span>
            </span>
          </span>

          <ChevronUp size={14} className="app-sidebar-profile__chevron" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="app-sidebar-profile__logout"
          onClick={logout}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={15} aria-hidden="true" />
        </button>
      </div>

      <UserProfileModal visible={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  )
}

export default React.memo(SidebarProfile)
