import React from 'react'
import { useSelector } from 'react-redux'
import useDashboard from './hooks/useDashboard'
import { useAuth } from '../../features/auth/hooks/useAuth'
import AdminDashboard from './components/AdminDashboard'
import PlatformAdminDashboard from './components/PlatformAdminDashboard'
import ResidentDashboard from './components/ResidentDashboard'
import GuardDashboard from './components/GuardDashboard'

const Dashboard = () => {
  const { checkPermission } = useAuth()
  const { groups } = useDashboard()
  const userName = useSelector(
    (state) => state.auth.user?.name || state.auth.user?.username || 'there',
  )
  const isSystemPlatform = useSelector((state) => {
    const ws = state.workspace?.activeWorkspaceDetails
    return Boolean(
      ws?.isSystemPlatform ||
        ws?.type === 'PLATFORM' ||
        ws?.name === 'System Platform' ||
        state.auth?.user?.isPlatformAdmin ||
        groups.some((g) => (g.title || g.name || '').toLowerCase().includes('platform')),
    )
  })

  const isGuard = checkPermission('visitors:guard') || checkPermission('guard:dashboard')
  const isAdmin =
    checkPermission('users:read') ||
    checkPermission('dashboard:view_analytics') ||
    checkPermission('roles:read') ||
    checkPermission('billing:dashboard')

  return (
    <div className="portal-hub">
      {/* Dynamic Dashboard Selector based on Role & Workspace */}
      {isSystemPlatform ? (
        <PlatformAdminDashboard groups={groups} userName={userName} />
      ) : isAdmin ? (
        <AdminDashboard groups={groups} userName={userName} />
      ) : isGuard ? (
        <GuardDashboard />
      ) : (
        <ResidentDashboard />
      )}
    </div>
  )
}

export default Dashboard
