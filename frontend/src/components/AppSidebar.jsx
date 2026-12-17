/**
 * AppSidebar Component
 *
 * Collapsible navigation sidebar with branding, menu items, and toggle controls.
 *
 * Features:
 * - Beside the page on desktop: open, or folded to a rail of icons (remembered)
 * - A drawer over the page on phones and tablets
 * - Close button for mobile devices
 *
 * @component
 * @example
 * return (
 *   <AppSidebar />
 * )
 */

import React, { useCallback, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { ChevronLeft, X } from 'lucide-react'

import { AppSidebarNav } from './AppSidebarNav'
import SidebarProfile from './sidebar/SidebarProfile'
import BrandName from './common/BrandName'
import useIsDesktop from './common/useIsDesktop'

import nahomEmblem from '../assets/images/nahom_emblem.png'

import { useAuth } from '../features/auth/hooks/useAuth'

// sidebar nav config
import navigation from '../_nav'
import CloseButton from './common/CloseButton'

// Split nav into portal and super-admin sections
const EMPTY_LIST = []
const SUPER_ADMIN_PATHS = new Set([
  '/super-admin/organizations',
  '/super-admin/audit-logs',
  '/super-admin/issue-reports',
])
const portalNav = navigation.filter((item) => !SUPER_ADMIN_PATHS.has(item.to))

/**
 * AppSidebar functional component
 *
 * Manages sidebar state with Redux:
 * - sidebarShow: whether the drawer is open on phones and tablets
 * - sidebarUnfoldable: whether the desktop sidebar is folded to icons
 *
 * Renders navigation from _nav.js configuration file.
 * Memoized to prevent unnecessary re-renders.
 *
 * @returns {React.ReactElement} Sidebar with navigation
 */
const AppSidebar = () => {
  const dispatch = useDispatch()
  const isDesktop = useIsDesktop()
  const folded = useSelector((state) => state.ui.sidebarUnfoldable)
  const drawerOpen = useSelector((state) => state.ui.sidebarShow)
  const collapsed = isDesktop && folded
  const visible = isDesktop || drawerOpen
  const workspaceModules = useSelector((state) => state.workspace?.modules)
  const workspaceEnabledModules = useSelector((state) => state.workspace?.workspaceModules)
  const currentUser = useSelector((state) => state.auth.user)
  const activeWorkspace = { modules: workspaceModules, workspaceModules: workspaceEnabledModules }
  const allowedFeatures = useSelector((state) => state.workspace?.allowedFeatures) || EMPTY_LIST
  const isPlatformWorkspace = useSelector((state) => state.workspace?.isPlatform || false)
  const isPlatformUser = Boolean(
    currentUser?.role === 'Platform Super Admin' ||
    currentUser?.isPlatform === true ||
    currentUser?.isPlatformSuperAdmin === true ||
    (Array.isArray(currentUser?.permissions) && currentUser.permissions.includes('*')),
  )
  const isPlatform = isPlatformWorkspace || isPlatformUser

  const { checkPermission } = useAuth()

  /**
   * Recursively filter a navigation item based on allowedFeatures and user permissions.
   * - CNavTitle: kept if at least one following sibling passes.
   * - CNavGroup: kept if its requiredPermission is satisfied; its children are
   *   filtered by the same rule (items without requiredPermission are always kept).
   * - CNavItem: kept if no requiredPermission OR requiredPermission is in allowedFeatures AND user has permission.
   * Super-admin platform items are handled via the isPlatform gate.
   */
  const isFeatureEnabled = (perm) => {
    if (!perm) return true
    if (isPlatform) return true
    if (allowedFeatures.includes('*')) return true

    const featurePart = perm.split(':')[0]
    if (featurePart === 'workspaces' || featurePart === 'dashboard') return true

    const isModuleEnabled = (key) => {
      return allowedFeatures.some((f) => f === key || f.startsWith(`${key}:`))
    }

    if (featurePart === 'amenities' || featurePart === 'booking') {
      return ['amenities', 'booking', 'amenity', 'amenitiesBooking'].some((f) => isModuleEnabled(f))
    }

    if (['villas', 'users', 'roles', 'integrations', 'staff'].includes(featurePart)) {
      return (
        isModuleEnabled('administration_security') ||
        isModuleEnabled(featurePart) ||
        isModuleEnabled('staff') ||
        allowedFeatures.includes(perm)
      )
    }

    return isModuleEnabled(featurePart) || allowedFeatures.includes(perm)
  }

  const isPermitted = (item) => {
    if (item.requirePlatform && !isPlatform) {
      return false
    }

    if (!item.requiredPermission) {
      return true
    }

    if (isPlatform) {
      return true
    }

    if (Array.isArray(item.requiredPermission)) {
      return item.requiredPermission.some((perm) => isFeatureEnabled(perm) && checkPermission(perm))
    }

    return isFeatureEnabled(item.requiredPermission) && checkPermission(item.requiredPermission)
  }

  const filterItems = (items) => {
    const result = []
    for (let i = 0; i < items.length; i++) {
      const item = items[i]

      const tenantOnlyRoutes = [
        '/visitor-management',
        '/villas',
        '/amenities',
        '/notices',
        '/billing',
        '/assessments',
        '/complaints',
      ]

      if (isPlatform && tenantOnlyRoutes.includes(item.to)) {
        continue
      }

      // Section titles: include only if something below them is visible
      if (!item.to && !item.items) {
        const remaining = items.slice(i + 1)
        const hasVisible = remaining.some((next) => {
          if (!next.to && !next.items) return false // another title
          if (isPlatform && tenantOnlyRoutes.includes(next.to)) return false
          return isPermitted(next)
        })
        if (hasVisible) result.push(item)
        continue
      }

      // Groups: check top-level permission; filter children recursively
      if (item.items) {
        if (!isPermitted(item)) {
          continue
        }
        const filteredChildren = item.items.filter((child) => {
          if (isPlatform && tenantOnlyRoutes.includes(child.to)) return false
          return isPermitted(child)
        })
        if (filteredChildren.length === 0) continue
        result.push({ ...item, items: filteredChildren })
        continue
      }

      // Regular items
      if (isPermitted(item)) result.push(item)
    }
    return result
  }

  // Filtering walks the whole nav tree and runs permission checks; only redo it
  // when the inputs change, and keep a stable reference so AppSidebarNav can skip renders.
  const filteredNavigationItems = useMemo(() => {
    const baseItems = isPlatform ? navigation : portalNav
    return filterItems(baseItems)
  }, [allowedFeatures, workspaceModules, workspaceEnabledModules, isPlatform, currentUser]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => dispatch({ type: 'set', sidebarShow: false })
  const setFolded = useCallback(
    (value) => dispatch({ type: 'set', sidebarUnfoldable: value }),
    [dispatch],
  )
  const expand = useCallback(() => setFolded(false), [setFolded])

  useEffect(() => {
    localStorage.setItem('nahom-sidebar-folded', folded ? '1' : '0')
  }, [folded])

  // The drawer always starts closed, including after a window is made narrow.
  useEffect(() => {
    dispatch({ type: 'set', sidebarShow: false })
  }, [isDesktop, dispatch])

  // On phones and tablets the sidebar is a drawer: Escape closes it.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        dispatch({ type: 'set', sidebarShow: false })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  // It must stay a direct sibling of .wrapper: the page is shifted with a sibling selector.
  return (
    <>
      <aside
        className={`nahom-sidebar sidebar sidebar-light sidebar-fixed ${visible ? 'show' : 'hide'}${
          collapsed ? ' is-collapsed' : ''
        }`}
        inert={!visible}
      >
        {/* the rim of the glass, and a glint that crosses it each time it opens or folds */}
        <span className="nahom-sidebar__glass" aria-hidden="true">
          <i key={collapsed ? 'folded' : 'open'} />
        </span>
        <div className="nahom-sidebar__top">
          <Link to="/dashboard" className="nahom-sidebar__brand" aria-label="NAHOM dashboard">
            <img src={nahomEmblem} alt="" aria-hidden="true" />
            <BrandName />
          </Link>
          <CloseButton className="d-lg-none" label="Close sidebar" onClick={close} />
        </div>

        <AppSidebarNav items={filteredNavigationItems} collapsed={collapsed} onExpand={expand} />
        <SidebarProfile />
        <button
          type="button"
          className="nahom-sidebar__fold d-none d-lg-grid"
          onClick={() => setFolded(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft size={15} aria-hidden="true" />
        </button>
      </aside>
      {!isDesktop && drawerOpen && (
        <div className="nahom-sidebar-scrim" onClick={close} aria-hidden="true" />
      )}
    </>
  )
}

export default React.memo(AppSidebar)
