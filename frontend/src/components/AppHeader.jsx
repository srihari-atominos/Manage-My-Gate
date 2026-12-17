import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useColorModes } from '@coreui/react'
import { CornerDownLeft, Menu, Moon, Search, Sun } from 'lucide-react'

import NotificationBell from '../features/notification/components/NotificationBell.jsx'
import WorkspaceSwitcher from './common/WorkspaceSwitcher.jsx'

const APP_SEARCH_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', keywords: 'home overview' },
  {
    label: 'Community Manager',
    to: '/super-admin/organizations',
    keywords: 'organization community',
  },
  { label: 'Audit Logs', to: '/super-admin/audit-logs', keywords: 'activity security events' },
  { label: 'Issue Reports', to: '/super-admin/issue-reports', keywords: 'reports bugs feedback' },
  { label: 'Workspace Settings', to: '/workspace/settings', keywords: 'workspace configuration' },
  { label: 'Unit Management', to: '/villas', keywords: 'villa unit property' },
  { label: 'User Management', to: '/users', keywords: 'users residents members' },
  { label: 'Invitations', to: '/users/invitations', keywords: 'invite invitation' },
  { label: 'Role Builder', to: '/role-builder', keywords: 'roles permissions access' },
  { label: 'Integration Hub', to: '/integrations', keywords: 'integration smtp email' },
  { label: 'Visitor Management', to: '/visitor-management', keywords: 'visitor passes guest' },
  { label: 'Notice Board', to: '/notices', keywords: 'notices announcements' },
  {
    label: 'Complaints / Maintenance',
    to: '/complaints',
    keywords: 'complaint maintenance request',
  },
  { label: 'Amenities & Bookings', to: '/amenities', keywords: 'amenity booking facility' },
  { label: 'Billing & Invoices', to: '/billing', keywords: 'bill invoice payment dues' },
]

/**
 * Compact sticky header: menu toggle, page search, workspace switcher, notifications and theme.
 * It slides away while scrolling down and returns on the way up. The account menu lives in the sidebar.
 */
const AppHeader = () => {
  const headerRef = useRef(null)
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const { colorMode, setColorMode } = useColorModes('coreui-free-react-admin-template-theme')
  const dispatch = useDispatch()
  const sidebarShow = useSelector((state) => state.ui.sidebarShow)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const isDark = colorMode === 'dark'
  const normalizedSearchTerm = searchTerm.trim().toLowerCase()
  const showResults = searchOpen && normalizedSearchTerm.length > 0
  const searchResults = useMemo(
    () =>
      normalizedSearchTerm
        ? APP_SEARCH_ITEMS.filter(({ label, keywords }) =>
            `${label} ${keywords}`.toLowerCase().includes(normalizedSearchTerm),
          ).slice(0, 6)
        : [],
    [normalizedSearchTerm],
  )

  const goToSearchResult = (item) => {
    navigate(item.to)
    setSearchTerm('')
    setSearchOpen(false)
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    if (searchResults[0]) goToSearchResult(searchResults[0])
  }

  // Classes are set directly so that scrolling never re-renders React.
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const header = headerRef.current
      if (!header) return
      const top = Math.max(0, window.scrollY)
      header.classList.toggle('is-scrolled', top > 4)
      if (top <= 10) header.classList.remove('is-hidden')
      else if (Math.abs(top - last) < 10) return
      else header.classList.toggle('is-hidden', top > last && top > 72)
      last = top
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const toggleTheme = () => {
    const nextMode = isDark ? 'light' : 'dark'
    setColorMode(nextMode)
    document.documentElement.setAttribute('data-coreui-theme', nextMode)
    localStorage.setItem('coreui-free-react-admin-template-theme', nextMode)
  }

  return (
    <header className="nahom-header" ref={headerRef}>
      <button
        type="button"
        className="nahom-header__btn d-lg-none"
        onClick={() => dispatch({ type: 'set', sidebarShow: !sidebarShow })}
        aria-expanded={sidebarShow}
        aria-label="Toggle navigation menu"
      >
        <Menu size={19} />
      </button>

      <div className="nahom-header__search d-none d-md-block">
        <form onSubmit={handleSearchSubmit} role="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            placeholder="Search pages..."
            aria-label="Search application pages"
            aria-autocomplete="list"
            aria-controls="app-header-search-results"
            onChange={(event) => {
              setSearchTerm(event.target.value)
              setSearchOpen(true)
            }}
            onKeyDown={(event) => event.key === 'Escape' && setSearchOpen(false)}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
          />
        </form>
        <AnimatePresence>
          {showResults && (
            <motion.div
              id="app-header-search-results"
              role="listbox"
              className="nahom-header__results"
              initial={reduce ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -6 }}
              transition={{ duration: 0.16 }}
            >
              {searchResults.length > 0 ? (
                searchResults.map((item, index) => (
                  <button
                    key={item.to}
                    type="button"
                    role="option"
                    aria-selected={index === 0}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => goToSearchResult(item)}
                  >
                    {item.label}
                    {index === 0 && <CornerDownLeft size={14} aria-hidden="true" />}
                  </button>
                ))
              ) : (
                <p>No matching pages</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="nahom-header__end">
        <WorkspaceSwitcher />
        <NotificationBell />
        <button
          type="button"
          className="nahom-header__btn"
          onClick={toggleTheme}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        >
          <motion.span
            key={isDark ? 'dark' : 'light'}
            className="d-inline-flex"
            initial={reduce ? false : { rotate: -60, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </motion.span>
        </button>
      </div>
    </header>
  )
}

export default AppHeader
