import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronsUpDown, LogOut, UserRound } from 'lucide-react'
import config from '../../config/config.js'
import useAuth from '../../features/auth/hooks/useAuth'
import useWorkspace from '../../features/workspace/hooks/useWorkspace'
import { switchWorkspaceContext } from '../../features/auth/store/authSlice'
import UserProfileModal from '../../features/auth/components/UserProfileModal'

/**
 * Profile card docked at the bottom of the sidebar. Opens a menu with the profile, role and
 * home switching, and sign out (this replaces the avatar menu that used to sit in the header).
 */
const SidebarProfile = () => {
  const { t } = useTranslation()
  const { currentUser, logout } = useAuth()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const { organizationName, activeOrganizationId, activeRole, isPlatform } = useWorkspace()
  const workspaces = useSelector((state) => state.workspace?.availableWorkspaces)
  const [open, setOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const roles = useMemo(() => {
    const current = workspaces?.find((w) => (w.orgId || w._id) === activeOrganizationId)
    if (Array.isArray(current?.roles) && current.roles.length > 0) {
      return Array.from(new Set(current.roles.filter(Boolean)))
    }
    if (
      Array.isArray(currentUser?.roles) &&
      (currentUser.orgId === activeOrganizationId || !currentUser.orgId)
    ) {
      return Array.from(new Set(currentUser.roles.filter(Boolean)))
    }
    return currentUser?.role ? [currentUser.role] : []
  }, [workspaces, currentUser, activeOrganizationId])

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
    workspaces?.[0]?.orgName ||
    (isPlatform ? 'Platform Console' : 'Community')

  const apiBase = config.apiUrl || ''
  const backendHost = apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase
  const avatarUrl = currentUser.avatar
    ? `${backendHost}/${currentUser.avatar.startsWith('/') ? currentUser.avatar.substring(1) : currentUser.avatar}`
    : null

  const run = (action) => () => {
    setOpen(false)
    action()
  }

  const switchRole = async (roleName) => {
    if (roleName === currentUser.role) return
    try {
      await dispatch(
        switchWorkspaceContext({ targetOrgId: activeOrganizationId, targetRole: roleName }),
      ).unwrap()
    } catch (err) {
      console.error('Failed to switch role context:', err)
    }
  }

  const switchWorkspace = async (targetOrgId, targetVillaId) => {
    if (
      targetOrgId === activeOrganizationId &&
      (targetVillaId || null) === (currentUser.villaId || null)
    )
      return
    try {
      await dispatch(switchWorkspaceContext({ targetOrgId, targetVillaId })).unwrap()
      navigate('/dashboard')
    } catch (err) {
      console.error('Failed to switch workspace context:', err)
    }
  }

  return (
    <div className="nahom-profile" ref={rootRef} role="region" aria-label="User profile">
      <AnimatePresence>
        {open && (
          <motion.div
            id="sidebar-profile-menu"
            className="nahom-profile__menu"
            initial={reduce ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              id="dropdown-profile"
              className="nahom-profile__item"
              onClick={run(() => setProfileOpen(true))}
            >
              <UserRound size={16} aria-hidden="true" />
              {t('header.dropdown.profile', { defaultValue: 'Profile' })}
            </button>

            {roles.length > 1 && (
              <>
                <p className="nahom-profile__heading">
                  {t('header.dropdown.switchRole', { defaultValue: 'Switch Role' })}
                </p>
                {roles.map((roleName) => {
                  const active = roleName === currentUser.role
                  return (
                    <button
                      type="button"
                      key={roleName}
                      id={`dropdown-role-${roleName.toLowerCase().replace(/\s+/g, '-')}`}
                      className={`nahom-profile__item${active ? ' is-active' : ''}`}
                      onClick={run(() => switchRole(roleName))}
                    >
                      <span className="text-truncate">{roleName}</span>
                      {active && <Check size={15} aria-label="Active role" />}
                    </button>
                  )
                })}
              </>
            )}

            <p className="nahom-profile__heading">
              {isPlatform
                ? t('header.dropdown.switchOrg', { defaultValue: 'Switch Organization' })
                : t('header.dropdown.switchHouse', { defaultValue: 'Switch House' })}
            </p>
            <div className="nahom-profile__list">
              {!workspaces?.length && (
                <p className="nahom-profile__empty">
                  {isPlatform
                    ? t('header.dropdown.globalPlatform', { defaultValue: 'Global Platform' })
                    : t('header.dropdown.noActiveWorkspace', {
                        defaultValue: 'No active workspace',
                      })}
                </p>
              )}
              {workspaces?.map((ws, idx) => {
                const active =
                  ws.orgId === activeOrganizationId &&
                  (ws.villaId || null) === (currentUser.villaId || null)
                return (
                  <button
                    type="button"
                    key={`${ws.orgId}-${ws.villaId || 'admin'}-${idx}`}
                    id={`dropdown-org-${ws.orgId}-${ws.villaId || 'admin'}`}
                    className={`nahom-profile__item${active ? ' is-active' : ''}`}
                    onClick={run(() => switchWorkspace(ws.orgId, ws.villaId))}
                  >
                    <span className="text-truncate">
                      {ws.villaNumber
                        ? `${ws.name} - Unit ${ws.villaNumber} (${ws.residentType})`
                        : ws.name}
                    </span>
                    {active && <Check size={15} aria-label="Active workspace" />}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              id="dropdown-logout"
              className="nahom-profile__item nahom-profile__item--danger"
              onClick={run(logout)}
            >
              <LogOut size={16} aria-hidden="true" />
              {t('header.dropdown.logout', { defaultValue: 'Logout' })}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        ref={triggerRef}
        className={`nahom-profile__card${open ? ' is-open' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="sidebar-profile-menu"
        title={`${displayName} · ${roleLabel} · ${contextLabel}`}
      >
        <span className="nahom-profile__avatar" aria-hidden="true">
          {avatarUrl ? <img src={avatarUrl} alt="" /> : initials}
        </span>
        <span className="nahom-profile__meta">
          <span className="nahom-profile__name">{displayName}</span>
          <span className="nahom-profile__role">{roleLabel}</span>
        </span>
        <ChevronsUpDown size={15} className="nahom-profile__caret" aria-hidden="true" />
      </button>

      <UserProfileModal visible={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}

export default React.memo(SidebarProfile)
