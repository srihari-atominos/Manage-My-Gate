import React from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { CCard, CCardBody } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilChevronRight,
  cilCreditCard,
  cilBank,
  cilEnvelopeClosed,
  cilBolt,
  cilScreenSmartphone,
  cilChatBubble,
  cilSend,
  cilFire,
  cilSettings,
  cilMicrophone,
  cilPuzzle,
} from '@coreui/icons'
import '../styles/_integrationHub.scss'

const PROVIDER_ICON_MAP = {
  razorpay: cilCreditCard,
  'credit-card': cilCreditCard,
  banking: cilBank,
  landmark: cilBank,
  smtp: cilEnvelopeClosed,
  mail: cilEnvelopeClosed,
  resend: cilBolt,
  zap: cilBolt,
  twilio: cilScreenSmartphone,
  smartphone: cilScreenSmartphone,
  messagecentral: cilChatBubble,
  'message-square': cilChatBubble,
  msg91: cilSend,
  send: cilSend,
  firebase: cilFire,
  flame: cilFire,
  openai: cilSettings,
  bot: cilSettings,
  gemini: cilMicrophone,
  mic: cilMicrophone,
}

/**
 * Dumb UI component for rendering supported integration providers.
 */
export const ProviderCard = ({ provider, onClick }) => {
  const { t } = useTranslation()

  const getBrandColor = (id) => {
    switch (id) {
      case 'twilio':
        return '#f22f46'
      case 'openai':
        return '#10a37f'
      case 'resend':
        return '#2563eb'
      case 'firebase':
        return '#FFCA28'
      case 'messageCentral':
      case 'messagecentral':
        return '#1565C0'
      case 'gemini':
        return '#1a73e8'
      default:
        return 'var(--cui-primary, #4f46e5)'
    }
  }

  const getDefaultDescription = (provider) => {
    if (provider.description) {
      return provider.description
    }
    if (String(provider.id).toLowerCase() === 'messagecentral') {
      return 'Configure Message Central for SMS OTP and Transactional SMS.'
    }
    return `Connect to ${provider.name} Integration`
  }

  return (
    <CCard className="provider-card h-100 shadow-sm border-0" onClick={() => onClick(provider)}>
      <CCardBody className="d-flex align-items-center justify-content-between p-4">
        <div className="d-flex align-items-center gap-3">
          <div
            className="provider-logo-container d-flex align-items-center justify-content-center"
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: `${getBrandColor(provider.id)}15`,
              color: getBrandColor(provider.id),
              fontWeight: 700,
              fontSize: '1.25rem',
            }}
          >
            <CIcon
              icon={
                PROVIDER_ICON_MAP[String(provider.id || '').toLowerCase()] ||
                PROVIDER_ICON_MAP[String(provider.icon || '').toLowerCase()] ||
                cilPuzzle
              }
              size="xl"
            />
          </div>
          <div>
            <h5 className="provider-name mb-1 fw-semibold">{provider.name}</h5>
            <small className="text-muted">
              {t(`integrationHub.providers.${provider.id}.description`, {
                defaultValue: getDefaultDescription(provider),
              })}
            </small>
          </div>
        </div>
        <div className="provider-card-arrow">
          <CIcon icon={cilChevronRight} className="text-muted" size="lg" />
        </div>
      </CCardBody>
    </CCard>
  )
}

ProviderCard.propTypes = {
  provider: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    fields: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
        type: PropTypes.string.isRequired,
      }),
    ).isRequired,
  }).isRequired,
  onClick: PropTypes.func.isRequired,
}

export default ProviderCard
