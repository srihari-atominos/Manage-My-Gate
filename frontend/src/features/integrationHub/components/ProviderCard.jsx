import React from 'react'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import CIcon from '../../../components/common/CIcon'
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
} from '../../../components/common/coreIcons'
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
        return 'var(--nahom-primary)'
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
    <button
      type="button"
      className="provider-tile"
      style={{ '--brand': getBrandColor(provider.id) }}
      onClick={() => onClick(provider)}
    >
      <span className="provider-tile__logo" aria-hidden="true">
        <CIcon
          icon={
            PROVIDER_ICON_MAP[String(provider.id || '').toLowerCase()] ||
            PROVIDER_ICON_MAP[String(provider.icon || '').toLowerCase()] ||
            cilPuzzle
          }
        />
      </span>
      <span className="provider-tile__copy">
        <span className="provider-tile__name">{provider.name}</span>
        <span className="provider-tile__about">
          {t(`integrationHub.providers.${provider.id}.description`, {
            defaultValue: getDefaultDescription(provider),
          })}
        </span>
      </span>
      <CIcon icon={cilChevronRight} className="provider-tile__arrow" />
    </button>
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
