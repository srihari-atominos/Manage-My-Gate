import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Card from '../../../components/common/Card'
import Button from '../../../components/common/Button'

const MAX_DEST_PRESETS = [3, 5, 10, 15, 20, 25]

export const WalkInSettingsPanel = ({
  settings,
  loading = false,
  saving = false,
  error = null,
  onSave,
}) => {
  const { t } = useTranslation()
  const [maxDestinations, setMaxDestinations] = useState(settings?.maxDestinations ?? 10)
  const [multiVillaApprovalMode, setMultiVillaApprovalMode] = useState(
    settings?.multiVillaApprovalMode || 'ANY_ONE_VILLA',
  )
  const [validationError, setValidationError] = useState(null)

  useEffect(() => {
    if (!settings) return
    setMaxDestinations(settings.maxDestinations ?? 10)
    setMultiVillaApprovalMode(settings.multiVillaApprovalMode || 'ANY_ONE_VILLA')
  }, [settings])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const parsed = Number(maxDestinations)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 25) {
      setValidationError(
        t('visitor.maxVillasRangeError', 'Max villas per walk-in must be between 1 and 25.'),
      )
      return
    }
    setValidationError(null)
    await onSave?.({
      maxDestinations: parsed,
      multiVillaApprovalMode,
    })
  }

  const shownError = validationError || error

  return (
    <Card variant="glass">
      <form onSubmit={handleSubmit} className="p-4 d-flex flex-column gap-4">
        <div>
          <h3 className="m-0 fw-bold fs-5">
            {t('visitor.walkInSettingsTitle', 'Walk-In Settings')}
          </h3>
          <p className="text-muted small mb-0 mt-1">
            {t(
              'visitor.walkInSettingsSubtitle',
              'Configure multi-villa selection limits and approval rules for this community.',
            )}
          </p>
        </div>

        {shownError && (
          <div className="alert alert-danger py-2 px-3 mb-0 small" role="alert">
            {shownError}
          </div>
        )}

        {/* 1. Max Villas Per Walk-In */}
        <div className="border rounded p-3">
          <label className="form-label fw-semibold mb-1" htmlFor="walkin-max-destinations">
            {t('visitor.maxVillasLabel', 'Max Villas Per Walk-In (1–25)')}
          </label>
          <p className="text-muted small mb-2">
            {t(
              'visitor.maxVillasHelper',
              'Prevents accidental spam notifications when guards select multiple villas.',
            )}
          </p>
          <div className="d-flex flex-wrap gap-2 mb-3">
            {MAX_DEST_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant={Number(maxDestinations) === preset ? 'primary' : 'outline'}
                onClick={() => {
                  setMaxDestinations(preset)
                  setValidationError(null)
                }}
              >
                {preset}
              </Button>
            ))}
          </div>
          <input
            id="walkin-max-destinations"
            type="number"
            min={1}
            max={25}
            className="form-control"
            value={maxDestinations}
            onChange={(e) => {
              setMaxDestinations(e.target.value)
              setValidationError(null)
            }}
            disabled={loading || saving}
          />
        </div>

        {/* 2. Multi-Villa Entry Approval Rule */}
        <div className="border rounded p-3">
          <div className="fw-semibold mb-1">
            {t('visitor.multiVillaApprovalLabel', 'Multi-Villa Entry Approval Rule')}
          </div>
          <p className="text-muted small mb-2">
            {t(
              'visitor.multiVillaApprovalHelper',
              'Controls when a multi-villa walk-in is shown as cleared for entry on the guard console.',
            )}
          </p>
          <div className="d-flex flex-column gap-2">
            <label className="form-check">
              <input
                type="radio"
                className="form-check-input"
                name="multiVillaApprovalMode"
                value="ANY_ONE_VILLA"
                checked={multiVillaApprovalMode === 'ANY_ONE_VILLA'}
                onChange={() => setMultiVillaApprovalMode('ANY_ONE_VILLA')}
                disabled={loading || saving}
              />
              <span className="form-check-label fw-medium">
                {t('visitor.anyOneVillaApproves', 'Any One Villa Approves')}
              </span>
              <div className="text-muted small">
                {t(
                  'visitor.anyOneVillaApprovesDesc',
                  'Visitor is cleared once at least one selected villa approves.',
                )}
              </div>
            </label>
            <label className="form-check">
              <input
                type="radio"
                className="form-check-input"
                name="multiVillaApprovalMode"
                value="ALL_VILLAS"
                checked={multiVillaApprovalMode === 'ALL_VILLAS'}
                onChange={() => setMultiVillaApprovalMode('ALL_VILLAS')}
                disabled={loading || saving}
              />
              <span className="form-check-label fw-medium">
                {t('visitor.allVillasMustApprove', 'All Selected Villas Must Approve')}
              </span>
              <div className="text-muted small">
                {t(
                  'visitor.allVillasMustApproveDesc',
                  'Guard waits until every selected villa approves entry.',
                )}
              </div>
            </label>
          </div>
        </div>

        <div className="d-flex justify-content-end">
          <Button type="submit" variant="primary" disabled={loading || saving}>
            {saving ? t('common.saving', 'Saving...') : t('common.saveSettings', 'Save Settings')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

export default WalkInSettingsPanel
