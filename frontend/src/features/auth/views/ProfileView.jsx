import React, { useEffect, useState, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useForm, Controller } from 'react-hook-form'
import { motion } from 'framer-motion'
import PhoneInput from 'react-phone-input-2'
import 'react-phone-input-2/lib/style.css'
import {
  Building2,
  Shield,
  Home,
  MapPin,
  Upload,
  Mail,
  User,
  Phone,
  Eye,
  EyeOff,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import Input from '../../../components/common/Input'
import Badge from '../../../components/common/Badge'
import Toast from '../../../components/common/Toast'
import AppLoader from '../../../components/common/AppLoader'
import config from '../../../config/config.js'
import useAuth from '../hooks/useAuth'
import { switchWorkspaceContext } from '../store/authSlice'
import useWorkspace from '../../workspace/hooks/useWorkspace'
import '../styles/_auth.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
}

const ProfileView = () => {
  const dispatch = useDispatch()
  const { currentUser, updateProfile, loading, error, successMsg, clearStatus } = useAuth()
  const { organizationName, activeOrganizationId, activeRole } = useWorkspace()
  const availableWorkspaces = useSelector((state) => state.workspace.availableWorkspaces) || []

  const [previewUrl, setPreviewUrl] = useState(null)
  const [expectedPhoneLength, setExpectedPhoneLength] = useState(12)
  const [showRolePicker, setShowRolePicker] = useState(false)
  const [showOrgPicker, setShowOrgPicker] = useState(false)
  const [showUnitPicker, setShowUnitPicker] = useState(false)
  const [showAssignmentPicker, setShowAssignmentPicker] = useState(false)
  const [switchingContext, setSwitchingContext] = useState(false)
  const [contextError, setContextError] = useState(null)
  const [showPhoneHint, setShowPhoneHint] = useState(false)

  const activeOrgId = activeOrganizationId || currentUser?.orgId
  const activeOrgName =
    organizationName || currentUser?.organizationName || currentUser?.orgName || 'Active Community'
  const currentActiveRole = activeRole || currentUser?.role || 'User'
  const activeAssignment =
    useSelector((state) => state.workspace.activeAssignment) ||
    currentUser?.activeAssignment ||
    null
  const availableAssignments =
    useSelector((state) => state.workspace.availableAssignments) ||
    currentUser?.availableAssignments ||
    currentUser?.accessibleAssignments ||
    []

  const currentWs = availableWorkspaces.find((w) => (w.orgId || w._id) === activeOrgId)
  const rolesInOrg = useMemo(() => {
    if (currentWs?.roles && Array.isArray(currentWs.roles) && currentWs.roles.length > 0) {
      return Array.from(new Set(currentWs.roles.filter(Boolean)))
    }
    if (
      currentUser?.roles &&
      Array.isArray(currentUser.roles) &&
      (currentUser.orgId === activeOrgId || !currentUser.orgId)
    ) {
      return Array.from(new Set(currentUser.roles.filter(Boolean)))
    }
    return currentActiveRole ? [currentActiveRole] : []
  }, [currentWs, currentUser, currentActiveRole, activeOrgId])

  const isResidentRole = /resident|tenant|owner|family/i.test(currentActiveRole || '')
  const isSecurityRole = /security|guard/i.test(currentActiveRole || '')
  const isFacilityRole = /facility|amenity|staff|maintenance/i.test(currentActiveRole || '')

  const accessibleUnits = useMemo(() => {
    return isResidentRole && Array.isArray(currentUser?.accessibleUnits)
      ? currentUser.accessibleUnits
      : []
  }, [isResidentRole, currentUser])

  const hasMultipleUnits = isResidentRole && accessibleUnits.length > 1
  const hasMultipleOrgs = availableWorkspaces && availableWorkspaces.length > 1
  const hasMultipleRoles = rolesInOrg && rolesInOrg.length > 1
  const hasMultipleAssignments =
    (isSecurityRole || isFacilityRole) &&
    Array.isArray(availableAssignments) &&
    availableAssignments.length > 1
  const hasAnyContextSwitcher =
    hasMultipleOrgs || hasMultipleRoles || hasMultipleUnits || hasMultipleAssignments

  const handleSwitchRole = async (targetRole) => {
    if (targetRole === currentActiveRole) {
      setShowRolePicker(false)
      return
    }
    setSwitchingContext(true)
    setContextError(null)
    try {
      await dispatch(switchWorkspaceContext({ targetOrgId: activeOrgId, targetRole })).unwrap()
      setShowRolePicker(false)
      window.location.reload()
    } catch (err) {
      setContextError(err?.message || 'Failed to switch role context')
    } finally {
      setSwitchingContext(false)
    }
  }

  const handleSwitchOrg = async (targetOrgId, targetVillaId) => {
    if (targetOrgId === activeOrgId) {
      setShowOrgPicker(false)
      return
    }
    setSwitchingContext(true)
    setContextError(null)
    try {
      await dispatch(switchWorkspaceContext({ targetOrgId, targetVillaId })).unwrap()
      setShowOrgPicker(false)
      window.location.href = '/dashboard'
    } catch (err) {
      setContextError(err?.message || 'Failed to switch workspace context')
    } finally {
      setSwitchingContext(false)
    }
  }

  const handleSwitchUnit = async (targetVillaId) => {
    if (targetVillaId === currentUser?.villaId) {
      setShowUnitPicker(false)
      return
    }
    setSwitchingContext(true)
    setContextError(null)
    try {
      await dispatch(
        switchWorkspaceContext({
          targetOrgId: activeOrgId,
          targetRole: currentActiveRole,
          targetVillaId,
        }),
      ).unwrap()
      setShowUnitPicker(false)
      window.location.reload()
    } catch (err) {
      setContextError(err?.message || 'Failed to switch property unit context')
    } finally {
      setSwitchingContext(false)
    }
  }

  const handleSwitchAssignment = async (asg) => {
    if (
      activeAssignment &&
      (activeAssignment.id === asg.id || activeAssignment.name === asg.name)
    ) {
      setShowAssignmentPicker(false)
      return
    }
    setSwitchingContext(true)
    setContextError(null)
    try {
      await dispatch(
        switchWorkspaceContext({
          targetOrgId: activeOrgId,
          targetRole: currentActiveRole,
          targetAssignmentId: asg.id,
          targetAssignmentName: asg.name,
          targetAssignmentType: asg.type,
        }),
      ).unwrap()
      setShowAssignmentPicker(false)
      window.location.reload()
    } catch (err) {
      setContextError(err?.message || 'Failed to switch assignment context')
    } finally {
      setSwitchingContext(false)
    }
  }

  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      avatar: null,
      hidePhoneInDirectory: false,
    },
  })

  const avatarFile = watch('avatar')

  useEffect(() => {
    if (avatarFile && avatarFile.length > 0) {
      const file = avatarFile[0]
      const objectUrl = URL.createObjectURL(file)
      setPreviewUrl(objectUrl)
      return () => URL.revokeObjectURL(objectUrl)
    } else {
      setPreviewUrl(null)
    }
  }, [avatarFile])

  useEffect(() => {
    if (currentUser) {
      reset({
        name: currentUser.name || '',
        phone: currentUser.phone || '',
        email: currentUser.email || '',
        avatar: null,
        hidePhoneInDirectory: currentUser.showPhoneInDirectory === false,
      })
      clearStatus()
      setPreviewUrl(null)
    }
  }, [currentUser, reset, clearStatus])

  const onSubmit = async (data) => {
    const formData = new FormData()
    formData.append('name', data.name)
    if (data.phone !== undefined) {
      formData.append('phone', data.phone)
    }
    formData.append('showPhoneInDirectory', data.hidePhoneInDirectory ? 'false' : 'true')
    if (data.avatar && data.avatar.length > 0) {
      formData.append('avatar', data.avatar[0])
    }
    await updateProfile(formData)
  }

  const apiBase = config.apiUrl
  const backendHost = apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase
  const existingAvatarUrl = currentUser?.avatar
    ? `${backendHost}/${currentUser.avatar.startsWith('/') ? currentUser.avatar.substring(1) : currentUser.avatar}`
    : null

  const fallbackLetter = currentUser?.username ? currentUser.username.charAt(0).toUpperCase() : 'U'

  if (switchingContext) {
    return <AppLoader variant="page" label="Switching workspace context..." />
  }

  return (
    <motion.div
      className="container-fluid"
      style={{ padding: 'var(--nahom-space-6)' }}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Toast Notifications */}
      {error && (
        <Toast type="error" message={error} duration={5000} onClose={() => clearStatus()} />
      )}
      {successMsg && (
        <Toast type="success" message={successMsg} duration={3000} onClose={() => clearStatus()} />
      )}
      {contextError && (
        <Toast
          type="error"
          message={contextError}
          duration={5000}
          onClose={() => setContextError(null)}
        />
      )}

      {/* Profile Context Card */}
      <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
        <Card variant="glass">
          <div>
            <h2
              style={{
                fontSize: 'var(--nahom-font-xl)',
                fontWeight: 600,
                color: 'var(--nahom-heading)',
                marginBottom: 'var(--nahom-space-6)',
              }}
            >
              Profile Context
            </h2>

            {/* Context Display Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 'var(--nahom-space-4)',
                marginBottom: 'var(--nahom-space-6)',
              }}
            >
              {/* Current Community */}
              <div>
                <div
                  style={{
                    fontSize: 'var(--nahom-font-xs)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    textTransform: 'none',
                    letterSpacing: 0,
                    marginBottom: 'var(--nahom-space-2)',
                  }}
                >
                  Current Community
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--nahom-space-2)',
                    fontSize: 'var(--nahom-font-lg)',
                    fontWeight: 600,
                    color: 'var(--nahom-heading)',
                  }}
                >
                  <Building2 size={18} style={{ color: 'var(--nahom-primary)' }} />
                  {activeOrgName}
                </div>
              </div>

              {/* Current Role */}
              <div>
                <div
                  style={{
                    fontSize: 'var(--nahom-font-xs)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    textTransform: 'none',
                    letterSpacing: 0,
                    marginBottom: 'var(--nahom-space-2)',
                  }}
                >
                  Current Role
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--nahom-space-2)',
                    fontSize: 'var(--nahom-font-lg)',
                    fontWeight: 600,
                    color: 'var(--nahom-heading)',
                  }}
                >
                  <Shield size={18} style={{ color: 'var(--nahom-success)' }} />
                  <Badge variant="primary">{currentActiveRole}</Badge>
                </div>
              </div>

              {/* Current Unit/Assignment */}
              {isResidentRole && (
                <div>
                  <div
                    style={{
                      fontSize: 'var(--nahom-font-xs)',
                      fontWeight: 600,
                      color: 'var(--nahom-gray-600)',
                      textTransform: 'none',
                      letterSpacing: 0,
                      marginBottom: 'var(--nahom-space-2)',
                    }}
                  >
                    Current Villa / Unit
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--nahom-space-2)',
                      fontSize: 'var(--nahom-font-lg)',
                      fontWeight: 600,
                      color: 'var(--nahom-heading)',
                    }}
                  >
                    <Home size={18} style={{ color: 'var(--nahom-info)' }} />
                    <span>
                      {currentUser?.villaNumber
                        ? `Unit ${currentUser.villaNumber}${currentUser.villaBlock ? ` (${currentUser.villaBlock})` : ''}`
                        : 'No Unit Assigned'}
                    </span>
                  </div>
                </div>
              )}

              {(isSecurityRole || isFacilityRole) && activeAssignment && (
                <div>
                  <div
                    style={{
                      fontSize: 'var(--nahom-font-xs)',
                      fontWeight: 600,
                      color: 'var(--nahom-gray-600)',
                      textTransform: 'none',
                      letterSpacing: 0,
                      marginBottom: 'var(--nahom-space-2)',
                    }}
                  >
                    Current Assignment
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--nahom-space-2)',
                      fontSize: 'var(--nahom-font-lg)',
                      fontWeight: 600,
                      color: 'var(--nahom-heading)',
                    }}
                  >
                    <MapPin size={18} style={{ color: 'var(--nahom-warning)' }} />
                    <Badge variant="warning">{activeAssignment.name}</Badge>
                  </div>
                </div>
              )}
            </div>

            {/* Context Switch Buttons */}
            {hasAnyContextSwitcher && (
              <motion.div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 'var(--nahom-space-3)',
                  paddingTop: 'var(--nahom-space-4)',
                  borderTop: '1px solid var(--nahom-gray-100)',
                }}
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {hasMultipleOrgs && (
                  <motion.div variants={itemVariants}>
                    <Button
                      variant={showOrgPicker ? 'primary' : 'outline'}
                      disabled={switchingContext}
                      onClick={() => {
                        setShowOrgPicker(!showOrgPicker)
                        setShowRolePicker(false)
                        setShowUnitPicker(false)
                        setShowAssignmentPicker(false)
                      }}
                      icon={<Building2 size={16} />}
                    >
                      Switch Community
                    </Button>
                  </motion.div>
                )}

                {hasMultipleRoles && (
                  <motion.div variants={itemVariants}>
                    <Button
                      variant={showRolePicker ? 'primary' : 'outline'}
                      disabled={switchingContext}
                      onClick={() => {
                        setShowRolePicker(!showRolePicker)
                        setShowOrgPicker(false)
                        setShowUnitPicker(false)
                        setShowAssignmentPicker(false)
                      }}
                      icon={<Shield size={16} />}
                    >
                      Switch Role
                    </Button>
                  </motion.div>
                )}

                {hasMultipleUnits && (
                  <motion.div variants={itemVariants}>
                    <Button
                      variant={showUnitPicker ? 'primary' : 'outline'}
                      disabled={switchingContext}
                      onClick={() => {
                        setShowUnitPicker(!showUnitPicker)
                        setShowOrgPicker(false)
                        setShowRolePicker(false)
                        setShowAssignmentPicker(false)
                      }}
                      icon={<Home size={16} />}
                    >
                      Switch Unit
                    </Button>
                  </motion.div>
                )}

                {hasMultipleAssignments && (
                  <motion.div variants={itemVariants}>
                    <Button
                      variant={showAssignmentPicker ? 'primary' : 'outline'}
                      disabled={switchingContext}
                      onClick={() => {
                        setShowAssignmentPicker(!showAssignmentPicker)
                        setShowRolePicker(false)
                        setShowOrgPicker(false)
                        setShowUnitPicker(false)
                      }}
                      icon={<MapPin size={16} />}
                    >
                      Switch Assignment
                    </Button>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* Inline Pickers */}
            {showRolePicker && (
              <motion.div
                variants={itemVariants}
                style={{
                  marginTop: 'var(--nahom-space-4)',
                  padding: 'var(--nahom-space-4)',
                  backgroundColor: 'var(--nahom-gray-50)',
                  borderRadius: 'var(--nahom-radius-lg)',
                  border: '1px solid var(--nahom-gray-100)',
                }}
              >
                <div
                  style={{
                    fontSize: 'var(--nahom-font-sm)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    marginBottom: 'var(--nahom-space-3)',
                  }}
                >
                  Select a role in {activeOrgName}:
                </div>
                {rolesInOrg.length === 0 ? (
                  <p style={{ color: 'var(--nahom-gray-400)', margin: 0 }}>
                    No other roles assigned to this account.
                  </p>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--nahom-space-2)',
                    }}
                  >
                    {rolesInOrg.map((r) => {
                      const isCurrent = r === currentActiveRole
                      return (
                        <motion.button
                          key={r}
                          type="button"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleSwitchRole(r)}
                          disabled={switchingContext}
                          style={{
                            padding: 'var(--nahom-space-3)',
                            backgroundColor: isCurrent ? 'var(--nahom-primary)' : 'white',
                            color: isCurrent ? 'white' : 'var(--nahom-navy)',
                            border: isCurrent ? 'none' : '1px solid var(--nahom-gray-200)',
                            borderRadius: 'var(--nahom-radius-lg)',
                            cursor: 'pointer',
                            fontWeight: 500,
                            transition: 'all var(--nahom-transition-base)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span>{r}</span>
                          {isCurrent && <CheckCircle size={16} />}
                        </motion.button>
                      )
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {showOrgPicker && (
              <motion.div
                variants={itemVariants}
                style={{
                  marginTop: 'var(--nahom-space-4)',
                  padding: 'var(--nahom-space-4)',
                  backgroundColor: 'var(--nahom-gray-50)',
                  borderRadius: 'var(--nahom-radius-lg)',
                  border: '1px solid var(--nahom-gray-100)',
                }}
              >
                <div
                  style={{
                    fontSize: 'var(--nahom-font-sm)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    marginBottom: 'var(--nahom-space-3)',
                  }}
                >
                  Select a community:
                </div>
                {availableWorkspaces.length === 0 ? (
                  <p style={{ color: 'var(--nahom-gray-400)', margin: 0 }}>
                    No other communities found for this account.
                  </p>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--nahom-space-2)',
                    }}
                  >
                    {availableWorkspaces.map((ws) => {
                      const wsOrgId = ws.orgId || ws._id
                      const isCurrent = wsOrgId === activeOrgId
                      return (
                        <motion.button
                          key={wsOrgId}
                          type="button"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleSwitchOrg(wsOrgId, ws.villaId)}
                          disabled={switchingContext}
                          style={{
                            padding: 'var(--nahom-space-3)',
                            backgroundColor: isCurrent ? 'var(--nahom-primary)' : 'white',
                            color: isCurrent ? 'white' : 'var(--nahom-navy)',
                            border: isCurrent ? 'none' : '1px solid var(--nahom-gray-200)',
                            borderRadius: 'var(--nahom-radius-lg)',
                            cursor: 'pointer',
                            transition: 'all var(--nahom-transition-base)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            textAlign: 'left',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600 }}>{ws.name}</div>
                            {ws.roles && ws.roles.length > 0 && (
                              <div style={{ fontSize: 'var(--nahom-font-xs)', opacity: 0.7 }}>
                                Roles: {ws.roles.join(', ')}
                              </div>
                            )}
                          </div>
                          {isCurrent && <CheckCircle size={16} />}
                        </motion.button>
                      )
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {showUnitPicker && hasMultipleUnits && (
              <motion.div
                variants={itemVariants}
                style={{
                  marginTop: 'var(--nahom-space-4)',
                  padding: 'var(--nahom-space-4)',
                  backgroundColor: 'var(--nahom-gray-50)',
                  borderRadius: 'var(--nahom-radius-lg)',
                  border: '1px solid var(--nahom-gray-100)',
                }}
              >
                <div
                  style={{
                    fontSize: 'var(--nahom-font-sm)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    marginBottom: 'var(--nahom-space-3)',
                  }}
                >
                  Select a property unit in {activeOrgName}:
                </div>
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 'var(--nahom-space-2)' }}
                >
                  {accessibleUnits.map((u) => {
                    const isCurrent = u.villaId === currentUser?.villaId
                    return (
                      <motion.button
                        key={u.villaId}
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleSwitchUnit(u.villaId)}
                        disabled={switchingContext}
                        style={{
                          padding: 'var(--nahom-space-3)',
                          backgroundColor: isCurrent ? 'var(--nahom-info)' : 'white',
                          color: isCurrent ? 'white' : 'var(--nahom-navy)',
                          border: isCurrent ? 'none' : '1px solid var(--nahom-gray-200)',
                          borderRadius: 'var(--nahom-radius-lg)',
                          cursor: 'pointer',
                          transition: 'all var(--nahom-transition-base)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          textAlign: 'left',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>Unit {u.villaNumber}</div>
                          <div style={{ fontSize: 'var(--nahom-font-xs)', opacity: 0.7 }}>
                            {u.block ? `${u.block} • ` : ''}
                            {u.residentType || 'Resident'}
                          </div>
                        </div>
                        {isCurrent && <CheckCircle size={16} />}
                      </motion.button>
                    )
                  })}
                </div>
              </motion.div>
            )}

            {showAssignmentPicker && (
              <motion.div
                variants={itemVariants}
                style={{
                  marginTop: 'var(--nahom-space-4)',
                  padding: 'var(--nahom-space-4)',
                  backgroundColor: 'var(--nahom-gray-50)',
                  borderRadius: 'var(--nahom-radius-lg)',
                  border: '1px solid var(--nahom-gray-100)',
                }}
              >
                <div
                  style={{
                    fontSize: 'var(--nahom-font-sm)',
                    fontWeight: 600,
                    color: 'var(--nahom-gray-600)',
                    marginBottom: 'var(--nahom-space-3)',
                  }}
                >
                  Select your active duty station or facility:
                </div>
                {availableAssignments.length === 0 ? (
                  <p style={{ color: 'var(--nahom-gray-400)', margin: 0 }}>
                    No assignments configured for this role.
                  </p>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--nahom-space-2)',
                    }}
                  >
                    {availableAssignments.map((asg, idx) => {
                      const asgObj =
                        typeof asg === 'string' ? { id: asg, name: asg, type: 'general' } : asg
                      const isCurrent =
                        activeAssignment &&
                        (activeAssignment.id === asgObj.id || activeAssignment.name === asgObj.name)
                      return (
                        <motion.button
                          key={asgObj.id || asgObj.name || idx}
                          type="button"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleSwitchAssignment(asgObj)}
                          disabled={switchingContext}
                          style={{
                            padding: 'var(--nahom-space-3)',
                            backgroundColor: isCurrent ? 'var(--nahom-warning)' : 'white',
                            color: isCurrent ? 'white' : 'var(--nahom-navy)',
                            border: isCurrent ? 'none' : '1px solid var(--nahom-gray-200)',
                            borderRadius: 'var(--nahom-radius-lg)',
                            cursor: 'pointer',
                            transition: 'all var(--nahom-transition-base)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            textAlign: 'left',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600 }}>{asgObj.name}</div>
                            <div style={{ fontSize: 'var(--nahom-font-xs)', opacity: 0.7 }}>
                              Type: {asgObj.type || 'General'}
                            </div>
                          </div>
                          {isCurrent && <CheckCircle size={16} />}
                        </motion.button>
                      )
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Personal Information Card */}
      <motion.div variants={itemVariants}>
        <Card variant="glass">
          <div>
            <h2
              style={{
                fontSize: 'var(--nahom-font-xl)',
                fontWeight: 600,
                color: 'var(--nahom-heading)',
                marginBottom: 'var(--nahom-space-6)',
              }}
            >
              Personal Information
            </h2>

            <form onSubmit={handleSubmit(onSubmit)}>
              {/* Avatar Preview */}
              <motion.div
                variants={itemVariants}
                style={{
                  textAlign: 'center',
                  marginBottom: 'var(--nahom-space-8)',
                }}
              >
                <div style={{ marginBottom: 'var(--nahom-space-4)' }}>
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Preview"
                      style={{
                        width: '90px',
                        height: '90px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '3px solid var(--nahom-primary-light)',
                      }}
                    />
                  ) : existingAvatarUrl ? (
                    <img
                      src={existingAvatarUrl}
                      alt="Avatar"
                      style={{
                        width: '90px',
                        height: '90px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '3px solid var(--nahom-primary-light)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '90px',
                        height: '90px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--nahom-primary)',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.875rem',
                        fontWeight: 700,
                        margin: '0 auto',
                      }}
                    >
                      {fallbackLetter}
                    </div>
                  )}
                </div>

                <Input
                  label="Upload New Avatar"
                  type="file"
                  accept="image/*"
                  icon={<Upload size={18} />}
                  hint="JPG, PNG, WebP (Max 2MB)"
                  {...register('avatar')}
                />
              </motion.div>

              {/* Form Fields Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gap: 'var(--nahom-space-4)',
                  marginBottom: 'var(--nahom-space-6)',
                }}
              >
                {/* Email */}
                <motion.div variants={itemVariants}>
                  <Input
                    label="Email Address"
                    type="email"
                    disabled
                    icon={<Mail size={18} />}
                    hint="Managed by administrator"
                    {...register('email')}
                  />
                </motion.div>

                {/* Full Name */}
                <motion.div variants={itemVariants}>
                  <Input
                    label="Full Name"
                    type="text"
                    placeholder="e.g. John Doe"
                    icon={<User size={18} />}
                    error={errors.name?.message}
                    {...register('name', { required: 'Name is required' })}
                  />
                </motion.div>

                {/* Phone */}
                <motion.div variants={itemVariants}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 'var(--nahom-font-sm)',
                      fontWeight: 600,
                      color: 'var(--nahom-heading)',
                      marginBottom: 'var(--nahom-space-2)',
                    }}
                  >
                    Phone Number
                  </label>
                  <div>
                    <Controller
                      name="phone"
                      control={control}
                      rules={{
                        validate: (value) => {
                          if (!value) return true
                          if (value.length < expectedPhoneLength) {
                            return 'Invalid phone number length for this country.'
                          }
                          return true
                        },
                      }}
                      render={({ field: { onChange, value } }) => (
                        <PhoneInput
                          country={'in'}
                          value={value}
                          onChange={(phone, country) => {
                            if (country && country.format) {
                              setExpectedPhoneLength(country.format.replace(/[^.]/g, '').length)
                            }
                            onChange(phone)
                          }}
                          containerStyle={{ width: '100%' }}
                          inputStyle={{ width: '100%' }}
                          buttonStyle={{
                            border: 'none',
                            backgroundColor: 'transparent',
                          }}
                          disabled={loading}
                        />
                      )}
                    />
                  </div>
                  {errors.phone && (
                    <div
                      style={{
                        color: 'var(--nahom-error)',
                        fontSize: 'var(--nahom-font-xs)',
                        marginTop: 'var(--nahom-space-2)',
                      }}
                    >
                      {errors.phone.message}
                    </div>
                  )}
                </motion.div>
              </div>

              {/* Privacy Setting */}
              <motion.div
                variants={itemVariants}
                style={{
                  padding: 'var(--nahom-space-4)',
                  backgroundColor: 'var(--nahom-gray-50)',
                  borderRadius: 'var(--nahom-radius-lg)',
                  border: '1px solid var(--nahom-gray-100)',
                  marginBottom: 'var(--nahom-space-6)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 'var(--nahom-space-3)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    style={{
                      width: '20px',
                      height: '20px',
                      marginTop: '2px',
                      cursor: 'pointer',
                    }}
                    {...register('hidePhoneInDirectory')}
                  />
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 'var(--nahom-font-sm)',
                        color: 'var(--nahom-heading)',
                      }}
                    >
                      Hide phone number in Community Directory
                    </div>
                    <div
                      style={{
                        fontSize: 'var(--nahom-font-xs)',
                        color: 'var(--nahom-gray-600)',
                        marginTop: 'var(--nahom-space-1)',
                      }}
                    >
                      Keep your phone number private so other residents cannot view or call it
                    </div>
                  </div>
                </label>
              </motion.div>

              {/* Action Buttons */}
              <motion.div
                variants={itemVariants}
                style={{
                  display: 'flex',
                  gap: 'var(--nahom-space-3)',
                  justifyContent: 'flex-end',
                }}
              >
                <Button variant="ghost" type="button">
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  disabled={loading}
                  icon={loading ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </Button>
              </motion.div>
            </form>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  )
}

export default ProfileView
