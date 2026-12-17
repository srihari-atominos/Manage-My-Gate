import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormLabel,
  CFormInput,
  CFormTextarea,
  CFormCheck,
  CButton,
  CRow,
  CCol,
  CSpinner,
  CAlert,
} from '@coreui/react'
import useRoleForm from '../hooks/useRoleForm'
import RoleIntegrationConfigurator from './RoleIntegrationConfigurator'
import PermissionMatrix from './PermissionMatrix'
import {
  ROLE_SCOPE_OPTIONS,
  getRoleScopeOption,
  isTenantScope,
  COMMUNITY_DEFAULT_ROLE_TEMPLATES,
} from '../roleScopes'
import '../styles/_roleBuilder.scss'

/**
 * RoleFormModal Component
 *
 * Form modal for creating or editing roles.
 * Displays role details and a visual checkbox grid grouped by permissions category.
 */
const RoleFormModal = ({
  visible,
  role,
  permissionsList,
  isPermissionsLoading,
  onLoadPermissions,
  onClose,
  onSave,
}) => {
  const [isConfiguratorOpen, setIsConfiguratorOpen] = useState(false)

  const {
    register,
    handleSubmit,
    errors,
    isSubmitting,
    saveError,
    selectedPermissions,
    isTenantRole,
    roleScope,
    integrationMappings,
    visitorConfig,
    activeMappingsCount,
    setValue,
    handleSelectAllGroup,
    handleTogglePermission,
    handleChangeVisitorConfig,
  } = useRoleForm({ role, visible, onSave })

  const handleSelectScope = (scope) => {
    setValue('roleScope', scope, { shouldValidate: true, shouldDirty: true })
    setValue('isTenantRole', isTenantScope(scope), { shouldValidate: true, shouldDirty: true })
    const defaultPerms = getRoleScopeOption(scope)?.defaultPermissions
    if (defaultPerms) {
      const merged = Array.from(new Set([...(selectedPermissions || []), ...defaultPerms]))
      setValue('permissions', merged, { shouldValidate: true, shouldDirty: true })
    }
  }

  const handleApplyTemplate = (template) => {
    setValue('name', template.name, { shouldValidate: true, shouldDirty: true })
    setValue('description', template.description, { shouldValidate: true, shouldDirty: true })
    handleSelectScope(template.roleScope)
    setValue('isTenantRole', template.isTenantRole, { shouldValidate: true, shouldDirty: true })
    if (template.allPermissions) {
      const allPerms = []
      Object.values(permissionsList || {}).forEach((group) => {
        if (Array.isArray(group)) {
          group.forEach((p) => {
            const val = p.name || p.code || p._id
            if (val) allPerms.push(val)
          })
        }
      })
      setValue('permissions', allPerms, { shouldValidate: true, shouldDirty: true })
    } else if (template.permissions) {
      setValue('permissions', template.permissions, { shouldValidate: true, shouldDirty: true })
    }
  }

  // Load available permissions when modal opens
  useEffect(() => {
    if (visible && onLoadPermissions) {
      onLoadPermissions()
    }
  }, [visible, onLoadPermissions])

  return (
    <CModal visible={visible} onClose={onClose} id="role-form-modal" alignment="center" size="lg">
      <CModalHeader>
        <CModalTitle className="modal-title-custom">
          {role ? `Edit Role - ${role.name}` : 'Create New Role'}
        </CModalTitle>
      </CModalHeader>
      <CModalBody>
        {saveError && (
          <CAlert color="danger" className="mb-3" id="role-form-save-error">
            {saveError}
          </CAlert>
        )}
        <form id="role-form" onSubmit={handleSubmit}>
          {!role && (
            <div className="mb-3 p-3 bg-light border rounded">
              <div className="fw-bold small mb-1">Community Default Templates</div>
              <div className="text-body-secondary small mb-2">
                Click a preset to quickly prefill recommended permissions, then customize as needed:
              </div>
              <div className="d-flex flex-wrap gap-1">
                {COMMUNITY_DEFAULT_ROLE_TEMPLATES.map((tmpl) => (
                  <CButton
                    key={tmpl.name}
                    color="primary"
                    variant="outline"
                    size="sm"
                    className="py-1 px-2"
                    onClick={() => handleApplyTemplate(tmpl)}
                  >
                    {tmpl.name}
                  </CButton>
                ))}
              </div>
            </div>
          )}
          <div className="mb-3">
            <CFormLabel htmlFor="role-name-input" className="form-label-custom">
              Role Name
            </CFormLabel>
            <CFormInput
              id="role-name-input"
              type="text"
              placeholder="e.g., Branch Manager"
              {...register('name')}
              invalid={!!errors.name}
            />
            {errors.name && (
              <div className="text-danger small mt-1" id="role-name-error">
                {errors.name.message}
              </div>
            )}
          </div>

          <div className="mb-3">
            <CFormLabel htmlFor="role-desc-input" className="form-label-custom">
              Description
            </CFormLabel>
            <CFormTextarea
              id="role-desc-input"
              placeholder="Enter role description..."
              rows={3}
              {...register('description')}
              invalid={!!errors.description}
            />
            {errors.description && (
              <div className="text-danger small mt-1" id="role-desc-error">
                {errors.description.message}
              </div>
            )}
          </div>

          {/* Scope Archetype Selection */}
          <div className="mb-3">
            <CFormLabel className="form-label-custom">Role Scope & Tenancy Archetype</CFormLabel>
            <div className="row g-2">
              {ROLE_SCOPE_OPTIONS.map((option) => {
                const isSelected = roleScope === option.value
                return (
                  <div className="col-12 col-md-6" key={option.value}>
                    <div
                      className={`p-3 border rounded h-100 ${
                        isSelected
                          ? `border-${option.color} bg-${option.color}-subtle`
                          : 'bg-body-tertiary'
                      }`}
                      onClick={() => handleSelectScope(option.value)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <span className={`fw-bold small text-${option.color}-emphasis`}>
                          {option.label}
                        </span>
                        <input
                          type="radio"
                          name="roleScopeOption"
                          checked={isSelected}
                          onChange={() => handleSelectScope(option.value)}
                        />
                      </div>
                      <div className="text-body-secondary small" style={{ fontSize: '0.75rem' }}>
                        {option.description}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Role Integration Configuration Segment */}
          <div className="mb-3">
            <CFormLabel className="form-label-custom">Role Integrations</CFormLabel>
            <div className="d-flex align-items-center gap-3 p-2 border rounded bg-body-secondary-subtle">
              <CButton
                type="button"
                color="info"
                variant="outline"
                size="sm"
                className="fw-semibold"
                onClick={() => setIsConfiguratorOpen(!isConfiguratorOpen)}
              >
                {isConfiguratorOpen ? 'Hide Configurator' : 'Configure Integrations'}
              </CButton>
              <span className="small text-body-secondary">
                {activeMappingsCount > 0
                  ? `Mapped: ${activeMappingsCount} active provider${activeMappingsCount > 1 ? 's' : ''}`
                  : 'No mapped integrations.'}
              </span>
            </div>

            <RoleIntegrationConfigurator
              isOpen={isConfiguratorOpen}
              onClose={() => setIsConfiguratorOpen(false)}
              mappings={integrationMappings}
              onApply={(newMappings) => {
                setValue('integrationMappings', newMappings, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }}
            />
          </div>

          <div className="form-label-custom mb-2">Granular Permissions Mapping</div>

          <div className="permissions-scroll-container pe-2">
            {isPermissionsLoading ? (
              <div className="d-flex justify-content-center align-items-center py-4 my-2">
                <CSpinner color="primary" size="sm" className="me-2" />
                <span className="text-body-secondary small">Loading available permissions...</span>
              </div>
            ) : (
              <PermissionMatrix
                groupedPermissions={permissionsList}
                selectedIds={selectedPermissions}
                onSelectAllGroup={handleSelectAllGroup}
                onTogglePermission={handleTogglePermission}
                visitorConfig={visitorConfig}
                onChangeVisitorConfig={handleChangeVisitorConfig}
              />
            )}
          </div>

          {errors.permissions && (
            <div className="text-danger small mt-2" id="role-permissions-error">
              {errors.permissions.message}
            </div>
          )}
        </form>
      </CModalBody>
      <CModalFooter className="border-0 pt-0">
        <CButton
          id="close-role-form-btn"
          color="light"
          size="sm"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </CButton>
        <CButton
          id="save-role-btn"
          type="submit"
          form="role-form"
          color="primary"
          size="sm"
          className="fw-semibold"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <CSpinner size="sm" className="me-1" />
              Saving...
            </>
          ) : role ? (
            'Save Changes'
          ) : (
            'Create Role'
          )}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

RoleFormModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  role: PropTypes.object,
  permissionsList: PropTypes.object,
  isPermissionsLoading: PropTypes.bool,
  onLoadPermissions: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
}

export default RoleFormModal
