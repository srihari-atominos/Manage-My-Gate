import React, { useState } from 'react'
import PropTypes from 'prop-types'
import { CFormCheck, CRow, CCol, CButton, CBadge } from '@coreui/react'
import VisitorProviderConfigModal from './VisitorProviderConfigModal'

// One switch per screen. `perm` is what the app checks to show it; `parent` is the broader grant the
// server enforces on the data behind it, kept in step automatically (see toggleVisitorFeature).
export const VISITOR_FEATURE_SWITCHES = [
  { perm: 'visitor:community_passes', parent: 'visitor:admin', label: 'Community Pass' },
  { perm: 'visitor:admin_console', parent: 'visitor:admin', label: 'Admin Console' },
  { perm: 'visitor:blocklist', parent: 'visitor:admin', label: 'Visitor Blocklist' },
  { perm: 'visitor:security_logs', parent: 'visitor:admin', label: 'Gate Security Logs' },
  { perm: 'visitor:gate_console', parent: 'visitor:guard', label: 'Gate Console' },
]

const PASS_OPTIONS = [
  { key: 'guestPass', label: 'Guest Pass', perm: 'visitor:guest_pass' },
  { key: 'groupVisit', label: 'Group Visit', perm: 'visitor:group_visit' },
  { key: 'cabAuto', label: 'Cab / Auto', perm: 'visitor:cab_auto', hasProviders: true },
  { key: 'delivery', label: 'Delivery', perm: 'visitor:delivery', hasProviders: true },
  { key: 'serviceStaff', label: 'Service / Staff', perm: 'visitor:service_staff' },
]

export const DEFAULT_VISITOR_CONFIG = {
  residentPass: {
    enabled: false,
    guestPass: true,
    groupVisit: true,
    cabAuto: { enabled: true, providers: ['Red Taxi', 'Uber', 'Rapido', 'Ola'] },
    delivery: {
      enabled: true,
      providers: ['Swiggy', 'Zomato', 'Instamart', 'Amazon', 'Blinkit', 'Zepto'],
      dropOffOptions: { doorstep: true, leaveAtGate: true },
    },
    serviceStaff: true,
  },
  communityPass: {
    enabled: false,
    guestPass: true,
    groupVisit: true,
    cabAuto: { enabled: true, providers: ['Red Taxi', 'Uber', 'Rapido', 'Ola'] },
    delivery: {
      enabled: true,
      providers: ['Swiggy', 'Zomato', 'Instamart', 'Amazon', 'Blinkit', 'Zepto'],
      dropOffOptions: { doorstep: true, leaveAtGate: true },
    },
    serviceStaff: true,
  },
}

const VisitorManagementConfig = ({
  selectedIds = [],
  visitorConfig = DEFAULT_VISITOR_CONFIG,
  onTogglePermission,
  onSelectAllGroup,
  onChangeVisitorConfig,
}) => {
  const [lastTypeWarning, setLastTypeWarning] = useState(null)
  const [modalState, setModalState] = useState({
    visible: false,
    passScope: 'residentPass',
    providerType: 'cabAuto',
  })

  const config = {
    residentPass: {
      ...DEFAULT_VISITOR_CONFIG.residentPass,
      ...(visitorConfig?.residentPass || {}),
    },
    communityPass: {
      ...DEFAULT_VISITOR_CONFIG.communityPass,
      ...(visitorConfig?.communityPass || {}),
    },
  }

  // The server enforces permissions, not the config flags, so the cards must reflect permissions only.
  // OR-ing the stored flag showed a scope as enabled after Select All was cleared.
  const isResidentEnabled = selectedIds.includes('visitor:resident')
  // Roles saved before the per-screen switches hold only the parent grant and read as "all on" until edited.
  const hasAnyFeaturePerm = VISITOR_FEATURE_SWITCHES.some((f) => selectedIds.includes(f.perm))
  const isFeatureOn = (f) =>
    hasAnyFeaturePerm ? selectedIds.includes(f.perm) : selectedIds.includes(f.parent)
  const isCommunityEnabled = isFeatureOn(VISITOR_FEATURE_SWITCHES[0])

  const toggleVisitorFeature = (item, on) => {
    const currentlyOn = VISITOR_FEATURE_SWITCHES.filter(isFeatureOn)
    if (!hasAnyFeaturePerm && currentlyOn.length > 0) {
      onSelectAllGroup(
        currentlyOn.map((f) => f.perm),
        true,
      )
    }
    onTogglePermission(item.perm, on)
    const nextOn = VISITOR_FEATURE_SWITCHES.filter((f) =>
      f.perm === item.perm ? on : currentlyOn.includes(f),
    )
    // Gate operators can already read gate logs, so logs next to the Gate Console must not add admin.
    const gateOn = nextOn.some((f) => f.parent === 'visitor:guard')
    onTogglePermission(
      'visitor:admin',
      nextOn.some(
        (f) => f.parent === 'visitor:admin' && !(gateOn && f.perm === 'visitor:security_logs'),
      ),
    )
    onTogglePermission('visitor:guard', gateOn)
  }

  const isOptionOn = (scopeData, option) =>
    option.hasProviders
      ? Boolean(scopeData?.[option.key]?.enabled)
      : Boolean(scopeData?.[option.key])

  // Pass-type permissions are shared by both scopes, so a permission stays only while some enabled
  // scope still has that pass type switched on. Without this, unticking a type left its permission
  // in the role and the server kept allowing it. Also adds the permissions for types that are ticked
  // but were never granted, so the saved role matches what the cards show.
  const syncPassTypePermissions = (nextConfig, residentOn, communityOn) => {
    const wanted = new Set(
      PASS_OPTIONS.filter(
        (o) =>
          (residentOn && isOptionOn(nextConfig.residentPass, o)) ||
          (communityOn && isOptionOn(nextConfig.communityPass, o)),
      ).map((o) => o.perm),
    )
    const toAdd = PASS_OPTIONS.map((o) => o.perm).filter(
      (p) => wanted.has(p) && !selectedIds.includes(p),
    )
    const toRemove = PASS_OPTIONS.map((o) => o.perm).filter(
      (p) => !wanted.has(p) && selectedIds.includes(p),
    )
    if (toAdd.length) onSelectAllGroup(toAdd, true)
    if (toRemove.length) onSelectAllGroup(toRemove, false)
  }

  const handleTogglePassScope = (scopeKey, permCode, checked) => {
    if (permCode === 'visitor:community_passes')
      toggleVisitorFeature(VISITOR_FEATURE_SWITCHES[0], checked)
    else onTogglePermission(permCode, checked)
    const nextConfig = {
      ...config,
      [scopeKey]: {
        ...config[scopeKey],
        enabled: checked,
      },
    }
    onChangeVisitorConfig(nextConfig)
    const residentOn = scopeKey === 'residentPass' ? checked : isResidentEnabled
    const communityOn = scopeKey === 'communityPass' ? checked : isCommunityEnabled
    syncPassTypePermissions(nextConfig, residentOn, communityOn)
  }

  const handleToggleOption = (scopeKey, option, checked) => {
    const currentScope = config[scopeKey]
    const updatedScope = { ...currentScope }

    // A scope with no pass type left would fall back to "all types allowed" on the server (legacy
    // roles have no pass-type permissions), so the last ticked type cannot be cleared.
    if (!checked) {
      const stillOn = PASS_OPTIONS.filter(
        (o) => o.key !== option.key && isOptionOn(currentScope, o),
      )
      if (stillOn.length === 0) {
        setLastTypeWarning(scopeKey)
        return
      }
    }
    setLastTypeWarning(null)

    if (option.hasProviders) {
      updatedScope[option.key] = {
        ...(currentScope[option.key] || { enabled: false, providers: [] }),
        enabled: checked,
      }
    } else {
      updatedScope[option.key] = checked
    }

    const nextConfig = {
      ...config,
      [scopeKey]: updatedScope,
    }
    onChangeVisitorConfig(nextConfig)
    syncPassTypePermissions(nextConfig, isResidentEnabled, isCommunityEnabled)
  }

  const handleSelectAllVisitor = (checked) => {
    onSelectAllGroup(allVisitorPerms, checked)
    const setScope = (scope) => ({
      ...scope,
      enabled: checked,
      ...(checked
        ? {
            guestPass: true,
            groupVisit: true,
            cabAuto: { ...(scope.cabAuto || { providers: [] }), enabled: true },
            delivery: { ...(scope.delivery || { providers: [] }), enabled: true },
            serviceStaff: true,
          }
        : {}),
    })
    onChangeVisitorConfig({
      ...config,
      residentPass: setScope(config.residentPass),
      communityPass: setScope(config.communityPass),
    })
    setLastTypeWarning(null)
  }

  // Doorstep delivery / Leave at security gate: at least one must stay on for a Delivery pass.
  const handleToggleDropOff = (scopeKey, key, checked) => {
    const currentScope = config[scopeKey]
    const current = {
      doorstep: true,
      leaveAtGate: true,
      ...(currentScope.delivery?.dropOffOptions || {}),
    }
    const other = key === 'doorstep' ? current.leaveAtGate : current.doorstep
    if (!checked && !other) return
    onChangeVisitorConfig({
      ...config,
      [scopeKey]: {
        ...currentScope,
        delivery: {
          ...(currentScope.delivery || { enabled: true, providers: [] }),
          dropOffOptions: { ...current, [key]: checked },
        },
      },
    })
  }

  const handleSaveProviders = (providers) => {
    const { passScope, providerType } = modalState
    const currentScope = config[passScope]
    onChangeVisitorConfig({
      ...config,
      [passScope]: {
        ...currentScope,
        [providerType]: {
          ...(currentScope[providerType] || { enabled: true }),
          enabled: true,
          providers,
        },
      },
    })
  }

  const renderPassScopeCard = (scopeKey, title, permCode, isEnabled) => {
    const scopeData = config[scopeKey]

    return (
      <div className="border rounded p-3 mb-3 bg-light">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <CFormCheck
            id={`visitor-scope-${scopeKey}`}
            label={<span className="fw-semibold">{title}</span>}
            checked={isEnabled}
            onChange={(e) => handleTogglePassScope(scopeKey, permCode, e.target.checked)}
          />
          <CBadge color={isEnabled ? 'success' : 'secondary'}>
            {isEnabled ? 'Enabled' : 'Disabled'}
          </CBadge>
        </div>

        <CRow className="g-2 ps-3 pt-1">
          {PASS_OPTIONS.map((option) => {
            const optionVal = scopeData[option.key]
            const isOptChecked = option.hasProviders
              ? Boolean(optionVal?.enabled)
              : Boolean(optionVal)
            const providerCount = option.hasProviders ? optionVal?.providers?.length || 0 : 0

            return (
              <CCol xs={12} md={6} key={`${scopeKey}-${option.key}`}>
                <div className="d-flex align-items-center justify-content-between border rounded px-2 py-1 bg-white">
                  <CFormCheck
                    id={`visitor-${scopeKey}-${option.key}`}
                    label={option.label}
                    checked={isOptChecked && isEnabled}
                    disabled={!isEnabled}
                    onChange={(e) => handleToggleOption(scopeKey, option, e.target.checked)}
                  />
                  {option.hasProviders && (
                    <CButton
                      color="primary"
                      variant="ghost"
                      size="sm"
                      disabled={!isEnabled}
                      onClick={() =>
                        setModalState({
                          visible: true,
                          passScope: scopeKey,
                          providerType: option.key,
                        })
                      }
                    >
                      Configure {providerCount > 0 ? `(${providerCount})` : ''}
                    </CButton>
                  )}
                </div>
              </CCol>
            )
          })}
          {isEnabled && scopeData.delivery?.enabled && (
            <CCol xs={12}>
              <div className="border rounded px-2 py-1 bg-white">
                <div className="small fw-semibold mb-1">Delivery drop-off options</div>
                <div className="d-flex flex-wrap gap-3">
                  {[
                    { key: 'doorstep', label: 'Doorstep Delivery' },
                    { key: 'leaveAtGate', label: 'Leave at Security Gate' },
                  ].map((opt) => (
                    <CFormCheck
                      key={`${scopeKey}-drop-${opt.key}`}
                      id={`visitor-${scopeKey}-drop-${opt.key}`}
                      label={opt.label}
                      checked={scopeData.delivery?.dropOffOptions?.[opt.key] !== false}
                      onChange={(e) => handleToggleDropOff(scopeKey, opt.key, e.target.checked)}
                    />
                  ))}
                </div>
              </div>
            </CCol>
          )}
        </CRow>
        {lastTypeWarning === scopeKey && (
          <div className="text-warning small ps-3 pt-2">
            Keep at least one pass type on, or turn this pass scope off.
          </div>
        )}
      </div>
    )
  }

  const allVisitorPerms = [
    'visitor:resident',
    'visitor:admin',
    'visitor:guard',
    ...VISITOR_FEATURE_SWITCHES.map((f) => f.perm),
    ...PASS_OPTIONS.map((o) => o.perm),
  ]
  const isAllSelected = allVisitorPerms.every((p) => selectedIds.includes(p))

  const activeProviders = config[modalState.passScope]?.[modalState.providerType]?.providers || []

  return (
    <div className="permission-category-card border rounded p-3 bg-white">
      <div className="permission-card-header d-flex justify-content-between align-items-center mb-3">
        <h6 className="permission-card-title m-0 fw-bold">Visitor Management</h6>
        <CFormCheck
          id="select-all-visitor"
          label="Select All"
          checked={isAllSelected}
          onChange={(e) => handleSelectAllVisitor(e.target.checked)}
          className="permission-select-all-check fw-semibold"
        />
      </div>

      {renderPassScopeCard('residentPass', 'Resident Pass', 'visitor:resident', isResidentEnabled)}
      {renderPassScopeCard(
        'communityPass',
        'Community Pass',
        'visitor:community_passes',
        isCommunityEnabled,
      )}

      <div className="border rounded p-2 px-3 bg-light d-flex flex-column gap-2">
        {VISITOR_FEATURE_SWITCHES.slice(1).map((item) => (
          <CFormCheck
            key={item.perm}
            id={`visitor-feature-${item.perm.split(':')[1]}`}
            label={item.label}
            checked={isFeatureOn(item)}
            onChange={(e) => toggleVisitorFeature(item, e.target.checked)}
          />
        ))}
      </div>

      <VisitorProviderConfigModal
        visible={modalState.visible}
        passScope={modalState.passScope}
        providerType={modalState.providerType}
        initialProviders={activeProviders}
        onClose={() => setModalState((prev) => ({ ...prev, visible: false }))}
        onSave={handleSaveProviders}
      />
    </div>
  )
}

VisitorManagementConfig.propTypes = {
  selectedIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  visitorConfig: PropTypes.object,
  onTogglePermission: PropTypes.func.isRequired,
  onSelectAllGroup: PropTypes.func.isRequired,
  onChangeVisitorConfig: PropTypes.func.isRequired,
}

export default VisitorManagementConfig
