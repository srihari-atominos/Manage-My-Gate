import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormLabel,
  CFormSelect,
  CFormInput,
  CButton,
  CBadge,
  CListGroup,
  CListGroupItem,
} from '@coreui/react'

const PROVIDER_OPTIONS = {
  cabAuto: [
    'Uber',
    'Ola',
    'Rapido',
    'Namma Yatri',
    'BluSmart',
    'Red Taxi',
    'Auto / Local Taxi',
  ],
  delivery: [
    'Swiggy',
    'Zomato',
    'Amazon',
    'Flipkart',
    'Blinkit',
    'Zepto',
    'Instamart',
    'BigBasket',
    'BlueDart',
    'DTDC',
    'Delhivery',
  ],
}

const VisitorProviderConfigModal = ({
  visible,
  passScope,
  providerType,
  initialProviders = [],
  onClose,
  onSave,
}) => {
  const [selectedOption, setSelectedOption] = useState('')
  const [customProvider, setCustomProvider] = useState('')
  const [savedProviders, setSavedProviders] = useState([])

  useEffect(() => {
    if (visible) {
      setSavedProviders(Array.isArray(initialProviders) ? initialProviders : [])
      setSelectedOption('')
      setCustomProvider('')
    }
  }, [visible, initialProviders])

  const options = PROVIDER_OPTIONS[providerType] || []
  const isOthers = selectedOption === 'Others'
  const titleLabel = providerType === 'cabAuto' ? 'Cab / Auto' : 'Delivery'
  const scopeLabel = passScope === 'residentPass' ? 'Resident Pass' : 'Community Pass'

  const handleSaveProvider = () => {
    const valueToAdd = isOthers ? customProvider.trim() : selectedOption.trim()
    if (!valueToAdd) return

    const exists = savedProviders.some(
      (p) => p.toLowerCase() === valueToAdd.toLowerCase()
    )
    const updated = exists ? savedProviders : [...savedProviders, valueToAdd]
    setSavedProviders(updated)
    setSelectedOption('')
    setCustomProvider('')
    onSave(updated)
  }

  const handleRemoveProvider = (providerToRemove) => {
    const updated = savedProviders.filter((p) => p !== providerToRemove)
    setSavedProviders(updated)
    onSave(updated)
  }

  return (
    <CModal visible={visible} onClose={onClose} backdrop="static" alignment="center">
      <CModalHeader closeButton>
        <CModalTitle className="fs-6 fw-bold">
          {scopeLabel} — {titleLabel} Providers
        </CModalTitle>
      </CModalHeader>
      <CModalBody>
        <div className="mb-3">
          <CFormLabel htmlFor="visitor-provider-select" className="fw-semibold small">
            Select Provider
          </CFormLabel>
          <CFormSelect
            id="visitor-provider-select"
            value={selectedOption}
            onChange={(e) => setSelectedOption(e.target.value)}
          >
            <option value="">-- Select Provider --</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value="Others">Others</option>
          </CFormSelect>
        </div>

        {isOthers && (
          <div className="mb-3">
            <CFormLabel htmlFor="visitor-custom-provider" className="fw-semibold small">
              Other Provider Name
            </CFormLabel>
            <CFormInput
              id="visitor-custom-provider"
              type="text"
              placeholder="Type provider name..."
              value={customProvider}
              onChange={(e) => setCustomProvider(e.target.value)}
            />
          </div>
        )}

        <div className="d-flex justify-content-end mb-3">
          <CButton
            color="primary"
            size="sm"
            onClick={handleSaveProvider}
            disabled={isOthers ? !customProvider.trim() : !selectedOption}
          >
            Save
          </CButton>
        </div>

        <div className="border-top pt-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-semibold small">Saved Providers</span>
            <CBadge color="secondary">{savedProviders.length}</CBadge>
          </div>

          {savedProviders.length === 0 ? (
            <div className="text-body-secondary small">No providers configured yet.</div>
          ) : (
            <CListGroup>
              {savedProviders.map((provider) => (
                <CListGroupItem
                  key={provider}
                  className="d-flex justify-content-between align-items-center py-2"
                >
                  <span className="small fw-medium">{provider}</span>
                  <CButton
                    color="danger"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveProvider(provider)}
                  >
                    Remove
                  </CButton>
                </CListGroupItem>
              ))}
            </CListGroup>
          )}
        </div>
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" variant="outline" size="sm" onClick={onClose}>
          Done
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

VisitorProviderConfigModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  passScope: PropTypes.oneOf(['residentPass', 'communityPass']).isRequired,
  providerType: PropTypes.oneOf(['cabAuto', 'delivery']).isRequired,
  initialProviders: PropTypes.arrayOf(PropTypes.string),
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
}

export default VisitorProviderConfigModal
