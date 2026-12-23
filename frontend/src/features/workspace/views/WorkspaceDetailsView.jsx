import React from 'react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import {
  Settings,
  Zap,
  Home,
  Building2,
  Shield,
  Wallet,
  Bell,
  Calendar,
  Wrench,
  QrCode,
  Gauge,
  Grid,
  List,
  Lock,
  AlertCircle,
  Save,
  Trash2,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import PlatformHeroBanner from '../../../components/common/PlatformHeroBanner'
import Button from '../../../components/common/Button'
import Card from '../../../components/common/Card'
import Badge from '../../../components/common/Badge'
import Input from '../../../components/common/Input'
import AppLoader from '../../../components/common/AppLoader'
import FeatureTabs from '../../../components/common/FeatureTabs'
import Switch from '../../../components/common/Switch'

import auditLogApi from '../../auditLog/services/auditLogApi.js'
import useWorkspaceDetails from '../hooks/useWorkspaceDetails.js'
import SearchableLanguageSelect from '../components/SearchableLanguageSelect.jsx'

import '../../visitorManagement/styles/_visitorManagement.scss'
import '../styles/_workspace.scss'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
}

const moduleCardVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3 },
  },
}

// Lucide icon mapping
const iconMap = {
  Users: 'Users',
  People: 'Users',
  Building2: 'Building2',
  Building: 'Building2',
  ShieldCheck: 'Shield',
  Wallet: 'Wallet',
  Bell: 'Bell',
  CalendarDays: 'Calendar',
  Wrench: 'Wrench',
  Home: 'Home',
  QrCode: 'QrCode',
  Speedometer: 'Gauge',
  Apps: 'Grid',
  List: 'List',
  LockLocked: 'Lock',
  Warning: 'AlertCircle',
  Settings: 'Settings',
}

// Lucide icons lookup
const lucideIcons = {
  Users,
  Building2,
  Shield,
  Wallet,
  Bell,
  Calendar,
  Wrench,
  Home,
  QrCode,
  Gauge,
  Grid,
  List,
  Lock,
  AlertCircle,
  Settings,
}

const getIconComponent = (iconName) => {
  const mappedName = iconMap[iconName] || 'Grid'
  return lucideIcons[mappedName]
}

export const WorkspaceDetailsView = () => {
  const { t } = useTranslation()
  const {
    activeWorkspaceDetails,
    workspaceModules,
    wsError,
    activeRole,
    activeTab,
    setActiveTab,
    editForm,
    handleGeneralInfoSubmit,
    handleModuleToggle,
  } = useWorkspaceDetails()

  const isManager = ['Platform Super Admin', 'Super Admin', 'Community Admin'].includes(activeRole)

  const [pendingModule, setPendingModule] = React.useState(null)
  const [logRetentionDays, setLogRetentionDays] = React.useState(30)
  const [isSavingRetention, setIsSavingRetention] = React.useState(false)
  const [isPurging, setIsPurging] = React.useState(false)
  const [retentionStatusMsg, setRetentionStatusMsg] = React.useState('')
  const [retentionStatusType, setRetentionStatusType] = React.useState('success')

  React.useEffect(() => {
    if (activeTab === 'settings') {
      auditLogApi
        .fetchAuditLogSettings()
        .then((res) => {
          if (res?.data?.retentionDays) {
            setLogRetentionDays(res.data.retentionDays)
          }
        })
        .catch(() => {})
    }
  }, [activeTab])

  const toggleModule = async (mod) => {
    setPendingModule(mod._id)
    await handleModuleToggle(mod._id, mod.enabled)
    setPendingModule(null)
  }

  const handleSaveRetention = async () => {
    const days = parseInt(logRetentionDays, 10)
    if (isNaN(days) || days < 1 || days > 3650) {
      setRetentionStatusType('error')
      setRetentionStatusMsg('Retention days must be between 1 and 3,650.')
      toast.error('Invalid retention period')
      return
    }
    try {
      setIsSavingRetention(true)
      await auditLogApi.updateAuditLogSettings({ retentionDays: days, autoDeleteEnabled: true })
      setRetentionStatusType('success')
      setRetentionStatusMsg(`Retention policy updated to ${days} days successfully.`)
      toast.success(`Retention updated to ${days} days`)
    } catch (err) {
      setRetentionStatusType('error')
      setRetentionStatusMsg(err.message || 'Failed to update retention policy.')
      toast.error(err.message || 'Failed to update retention policy')
    } finally {
      setIsSavingRetention(false)
    }
  }

  const handlePurgeNow = async () => {
    if (
      window.confirm(
        `Are you sure you want to permanently purge audit logs older than ${logRetentionDays} days now?`,
      )
    ) {
      try {
        setIsPurging(true)
        const res = await auditLogApi.triggerAuditLogPurge()
        setRetentionStatusType('success')
        setRetentionStatusMsg(res?.message || 'Purge completed successfully.')
        toast.success('Audit logs purged successfully')
      } catch (err) {
        setRetentionStatusType('error')
        setRetentionStatusMsg(err.message || 'Failed to purge logs.')
        toast.error(err.message || 'Failed to purge logs')
      } finally {
        setIsPurging(false)
      }
    }
  }

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    watch: watchEdit,
    setValue: setValueEdit,
    formState: { errors: editErrors, isSubmitting: isEditSubmitting },
  } = editForm

  const tabs = [
    { id: 'create', name: 'Module Management', icon: Zap },
    { id: 'settings', name: 'Workspace Settings', icon: Settings },
  ]

  if (!activeWorkspaceDetails) {
    if (wsError) {
      return (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{ padding: 'var(--nahom-space-6)' }}
        >
          <Card
            variant="outlined"
            style={{
              borderLeftWidth: '4px',
              borderLeftStyle: 'solid',
              borderLeftColor: 'var(--nahom-error)',
              backgroundColor: 'rgba(239, 68, 68, 0.05)',
              padding: 'var(--nahom-space-4)',
            }}
          >
            <div style={{ display: 'flex', gap: 'var(--nahom-space-3)', alignItems: 'flex-start' }}>
              <AlertCircle size={20} style={{ color: 'var(--nahom-error)', flexShrink: 0 }} />
              <div style={{ color: 'var(--nahom-error)', fontSize: 'var(--nahom-font-sm)' }}>
                {wsError}
              </div>
            </div>
          </Card>
        </motion.div>
      )
    }
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--nahom-space-12)' }}>
        <div style={{ textAlign: 'center' }}>
          <AppLoader variant="block" />
          <div style={{ marginTop: 'var(--nahom-space-4)', color: 'var(--nahom-gray-600)' }}>
            {t('workspace.details.loading', 'Loading workspace settings...')}
          </div>
        </div>
      </div>
    )
  }

  return (
    <motion.div
      className="workspace-details-view visitor-os-theme"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <div>
        {/* Page Header */}
        <motion.div variants={itemVariants}>
          <PlatformHeroBanner
            eyebrow="SYSTEM CONFIGURATION"
            titlePrefix="Workspace"
            titleHighlight="Settings"
            subtitle="Configure active workspace modules, preferences, and platform-level defaults."
          />
        </motion.div>

        {/* Error Alert */}
        {wsError && (
          <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
            <Card
              variant="outlined"
              style={{
                borderLeftWidth: '4px',
                borderLeftStyle: 'solid',
                borderLeftColor: 'var(--nahom-error)',
                backgroundColor: 'rgba(239, 68, 68, 0.05)',
                padding: 'var(--nahom-space-4)',
              }}
            >
              <div
                style={{ display: 'flex', gap: 'var(--nahom-space-3)', alignItems: 'flex-start' }}
              >
                <AlertCircle
                  size={20}
                  style={{ color: 'var(--nahom-error)', flexShrink: 0, marginTop: '2px' }}
                />
                <div style={{ color: 'var(--nahom-error)', fontSize: 'var(--nahom-font-sm)' }}>
                  {wsError}
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Tabs */}
        <motion.div variants={itemVariants} style={{ marginBottom: 'var(--nahom-space-6)' }}>
          <FeatureTabs
            items={tabs}
            activeId={activeTab}
            onSelect={setActiveTab}
            label="Workspace settings"
          />
        </motion.div>

        {/* Content Card */}
        <motion.div variants={itemVariants}>
          <Card variant="glass">
            <div>
              {/* MODULE MANAGEMENT TAB */}
              {activeTab === 'create' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div style={{ marginBottom: 'var(--nahom-space-6)' }}>
                    <h2
                      style={{
                        fontSize: 'var(--nahom-font-2xl)',
                        fontWeight: 700,
                        color: 'var(--nahom-heading)',
                        marginBottom: 'var(--nahom-space-2)',
                      }}
                    >
                      {t('workspace.details.createHeader', 'Module Management')}
                    </h2>
                    <p
                      style={{
                        fontSize: 'var(--nahom-font-sm)',
                        lineHeight: '1.6',
                        color: 'var(--nahom-gray-600)',
                      }}
                    >
                      Turn a feature on and it shows up in the sidebar on the left. Turn it off, and
                      it's gone from the sidebar completely -- not greyed out, just not there.
                    </p>
                  </div>

                  {/* Modules List */}
                  <div className="workspace-modules">
                    {(workspaceModules || []).map((mod) => {
                      if (!mod) return null
                      const IconComponent = getIconComponent(mod.icon)

                      return (
                        <motion.div
                          key={mod._id}
                          variants={moduleCardVariants}
                          className={`workspace-module${mod.enabled ? ' is-on' : ''}`}
                        >
                          <span className="workspace-module__icon" aria-hidden="true">
                            {IconComponent && <IconComponent size={20} strokeWidth={1.7} />}
                          </span>
                          <div className="workspace-module__copy">
                            <h5>{mod.moduleName}</h5>
                            {mod.enabled ? (
                              <span className="status-note status-note--on">
                                Visible in sidebar
                              </span>
                            ) : (
                              <span className="status-note">
                                Still in configuration, hidden from sidebar
                              </span>
                            )}
                          </div>
                          <Switch
                            checked={Boolean(mod.enabled)}
                            onChange={() => toggleModule(mod)}
                            label={`${mod.moduleName} in sidebar`}
                            disabled={!isManager}
                            busy={pendingModule === mod._id}
                          />
                        </motion.div>
                      )
                    })}

                    {workspaceModules.length === 0 && (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: 'var(--nahom-space-12)',
                          borderRadius: '12px',
                          borderStyle: 'dashed',
                          borderWidth: '1px',
                          borderColor: 'var(--nahom-gray-300)',
                          color: 'var(--nahom-gray-400)',
                        }}
                      >
                        {t(
                          'workspace.details.noFeatures',
                          'No dynamic features registered in this workspace yet.',
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* WORKSPACE SETTINGS TAB */}
              {activeTab === 'settings' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {/* General Settings Section */}
                  <div style={{ marginBottom: 'var(--nahom-space-8)' }}>
                    <h3
                      style={{
                        fontSize: 'var(--nahom-font-xl)',
                        fontWeight: 700,
                        color: 'var(--nahom-heading)',
                        marginBottom: 'var(--nahom-space-6)',
                      }}
                    >
                      {t('workspace.details.settingsHeader', 'Workspace Settings')}
                    </h3>

                    <h4
                      style={{
                        fontSize: 'var(--nahom-font-base)',
                        fontWeight: 600,
                        color: 'var(--nahom-heading)',
                        marginBottom: 'var(--nahom-space-4)',
                      }}
                    >
                      {t('workspace.details.metaTitle', 'Workspace Metadata')}
                    </h4>

                    <form onSubmit={handleSubmitEdit(handleGeneralInfoSubmit)}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                          gap: 'var(--nahom-space-4)',
                          marginBottom: 'var(--nahom-space-6)',
                        }}
                      >
                        {/* Workspace Name */}
                        <Input
                          label={t('workspace.details.nameLabel', 'Workspace Name *')}
                          disabled={!isManager}
                          error={editErrors.workspaceName?.message}
                          {...registerEdit('workspaceName', {
                            required: 'Workspace name is required.',
                          })}
                        />

                        {/* Workspace Description */}
                        <Input
                          label={t('workspace.details.descLabel', 'Workspace Description')}
                          disabled={!isManager}
                          {...registerEdit('description')}
                        />

                        {/* Organization Name */}
                        <Input
                          label={t('workspace.details.orgNameLabel', 'Community Name')}
                          disabled={!isManager}
                          {...registerEdit('organizationName')}
                        />

                        {/* Time Zone Select */}
                        <div>
                          <label
                            style={{
                              display: 'block',
                              marginBottom: 'var(--nahom-space-2)',
                              fontSize: 'var(--nahom-font-sm)',
                              fontWeight: 500,
                              color: 'var(--nahom-heading)',
                            }}
                          >
                            {t('workspace.details.timeZoneLabel', 'Time Zone')}
                          </label>
                          <select
                            disabled={!isManager}
                            {...registerEdit('timeZone')}
                            style={{
                              width: '100%',
                              padding: 'var(--nahom-space-2) var(--nahom-space-3)',
                              borderRadius: '8px',
                              border: `1px solid var(--nahom-gray-300)`,
                              fontSize: 'var(--nahom-font-sm)',
                              color: 'var(--nahom-heading)',
                              backgroundColor: 'var(--nahom-surface)',
                              cursor: !isManager ? 'not-allowed' : 'pointer',
                              opacity: !isManager ? 0.5 : 1,
                              transition: 'border-color 0.2s',
                            }}
                            onFocus={(e) => {
                              e.target.style.borderColor = 'var(--nahom-primary)'
                              e.target.style.boxShadow = '0 0 0 3px rgba(214, 107, 50, 0.1)'
                            }}
                            onBlur={(e) => {
                              e.target.style.borderColor = 'var(--nahom-gray-300)'
                              e.target.style.boxShadow = 'none'
                            }}
                          >
                            <option value="">
                              {t('workspace.details.selectTimeZone', 'Select Time Zone')}
                            </option>
                            <option value="UTC">UTC (Coordinated Universal Time)</option>
                            <option value="GMT">GMT (Greenwich Mean Time)</option>
                            <option value="BST">BST (British Summer Time)</option>
                            <option value="CET">CET (Central European Time)</option>
                            <option value="EET">EET (Eastern European Time)</option>
                            <option value="AST">AST (Arabia Standard Time - UTC+3)</option>
                            <option value="GST">GST (Gulf Standard Time - UTC+4)</option>
                            <option value="IST">IST (Indian Standard Time - UTC+5:30)</option>
                            <option value="SGT">SGT (Singapore Time - UTC+8)</option>
                            <option value="JST">JST (Japan Standard Time - UTC+9)</option>
                            <option value="AEST">
                              AEST (Australian Eastern Standard Time - UTC+10)
                            </option>
                            <option value="NZST">NZST (New Zealand Standard Time - UTC+12)</option>
                            <option value="PST">PST (Pacific Standard Time - UTC-8)</option>
                            <option value="MST">MST (Mountain Standard Time - UTC-7)</option>
                            <option value="CST">CST (Central Standard Time - UTC-6)</option>
                            <option value="EST">EST (Eastern Standard Time - UTC-5)</option>
                          </select>
                        </div>

                        {/* Language Select */}
                        <SearchableLanguageSelect
                          label={t('workspace.details.languageLabel', 'Language')}
                          disabled={!isManager}
                          value={watchEdit('language')}
                          onChange={(val) =>
                            setValueEdit('language', val, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                        />

                        {/* Contact Email */}
                        <Input
                          type="email"
                          label={t('workspace.details.emailLabel', 'Contact Email')}
                          disabled={!isManager}
                          error={editErrors.contactEmail?.message}
                          {...registerEdit('contactEmail')}
                        />

                        {/* Contact Phone */}
                        <Input
                          type="tel"
                          label={t('workspace.details.phoneLabel', 'Contact Phone')}
                          disabled={!isManager}
                          {...registerEdit('contactPhone')}
                        />

                        {/* Authentication Method */}
                        <div>
                          <label
                            style={{
                              display: 'block',
                              marginBottom: 'var(--nahom-space-2)',
                              fontSize: 'var(--nahom-font-sm)',
                              fontWeight: 500,
                              color: 'var(--nahom-heading)',
                            }}
                          >
                            {t('workspace.details.authMethodLabel', 'Authentication Method')}
                          </label>
                          <select
                            disabled={!isManager}
                            {...registerEdit('authenticationMethod')}
                            style={{
                              width: '100%',
                              padding: 'var(--nahom-space-2) var(--nahom-space-3)',
                              borderRadius: '8px',
                              border: `1px solid var(--nahom-gray-300)`,
                              fontSize: 'var(--nahom-font-sm)',
                              color: 'var(--nahom-heading)',
                              backgroundColor: 'var(--nahom-surface)',
                              cursor: !isManager ? 'not-allowed' : 'pointer',
                              opacity: !isManager ? 0.5 : 1,
                              transition: 'border-color 0.2s',
                            }}
                            onFocus={(e) => {
                              e.target.style.borderColor = 'var(--nahom-primary)'
                              e.target.style.boxShadow = '0 0 0 3px rgba(214, 107, 50, 0.1)'
                            }}
                            onBlur={(e) => {
                              e.target.style.borderColor = 'var(--nahom-gray-300)'
                              e.target.style.boxShadow = 'none'
                            }}
                          >
                            <option value="EXISTING_SYSTEM">
                              {t('workspace.details.authExisting', 'Existing System')}
                            </option>
                            <option value="OTP_LOGIN">
                              {t('workspace.details.authOtp', 'OTP Login')}
                            </option>
                          </select>
                        </div>
                      </div>

                      {/* Save Button */}
                      {isManager && (
                        <div style={{ textAlign: 'right', marginBottom: 'var(--nahom-space-6)' }}>
                          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                            <Button
                              type="submit"
                              variant="primary"
                              icon={<Save size={18} />}
                              disabled={isEditSubmitting || !editForm.formState.isDirty}
                            >
                              {isEditSubmitting
                                ? t('common.saving', 'Saving...')
                                : t('workspace.details.save', 'Save Changes')}
                            </Button>
                          </motion.div>
                        </div>
                      )}
                    </form>
                  </div>

                  {/* Audit Log Retention Section */}
                  <Card variant="elevated">
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                          gap: 'var(--nahom-space-4)',
                          marginBottom: 'var(--nahom-space-6)',
                        }}
                      >
                        <div>
                          <h5
                            style={{
                              fontSize: 'var(--nahom-font-base)',
                              fontWeight: 600,
                              color: 'var(--nahom-heading)',
                              marginBottom: 'var(--nahom-space-2)',
                            }}
                          >
                            {t('workspace.details.auditLogTitle', 'Audit Log Retention Policy')}
                          </h5>
                          <p
                            style={{
                              fontSize: 'var(--nahom-font-sm)',
                              color: 'var(--nahom-gray-600)',
                              marginBottom: 0,
                            }}
                          >
                            {t(
                              'workspace.details.auditLogSubtitle',
                              'Configure how many days administrative and system audit logs are retained before automatic deletion.',
                            )}
                          </p>
                        </div>
                        <Badge variant="info">Current: {logRetentionDays} Days</Badge>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                          gap: 'var(--nahom-space-4)',
                          alignItems: 'end',
                        }}
                      >
                        <Input
                          type="number"
                          min={1}
                          max={3650}
                          label={t(
                            'workspace.details.retentionDays',
                            'Log Retention Period (Days)',
                          )}
                          value={logRetentionDays}
                          disabled={!isManager}
                          onChange={(e) => setLogRetentionDays(e.target.value)}
                          helperText="Logs older than this threshold are automatically excluded and purged."
                        />

                        <div style={{ display: 'flex', gap: 'var(--nahom-space-2)' }}>
                          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                            <Button
                              variant="primary"
                              icon={<Save size={16} />}
                              disabled={!isManager || isSavingRetention}
                              onClick={handleSaveRetention}
                            >
                              {isSavingRetention ? 'Updating...' : 'Update Days'}
                            </Button>
                          </motion.div>

                          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                            <Button
                              variant="danger"
                              icon={<Trash2 size={16} />}
                              disabled={!isManager || isPurging}
                              onClick={handlePurgeNow}
                            >
                              {isPurging ? 'Purging...' : 'Purge Now'}
                            </Button>
                          </motion.div>
                        </div>
                      </div>

                      {/* Status Message */}
                      {retentionStatusMsg && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          style={{ marginTop: 'var(--nahom-space-4)' }}
                        >
                          <Card
                            variant="outlined"
                            style={{
                              borderLeftWidth: '4px',
                              borderLeftStyle: 'solid',
                              borderLeftColor:
                                retentionStatusType === 'success'
                                  ? 'var(--nahom-success)'
                                  : 'var(--nahom-error)',
                              backgroundColor:
                                retentionStatusType === 'success'
                                  ? 'rgba(16, 185, 129, 0.05)'
                                  : 'rgba(239, 68, 68, 0.05)',
                              padding: 'var(--nahom-space-4)',
                            }}
                          >
                            <div
                              style={{
                                fontSize: 'var(--nahom-font-sm)',
                                color:
                                  retentionStatusType === 'success'
                                    ? 'var(--nahom-success)'
                                    : 'var(--nahom-error)',
                              }}
                            >
                              {retentionStatusMsg}
                            </div>
                          </Card>
                        </motion.div>
                      )}
                    </div>
                  </Card>
                </motion.div>
              )}
            </div>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  )
}

export default WorkspaceDetailsView
