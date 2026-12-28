import React, { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormInput,
  CAlert,
  CSpinner,
} from '@coreui/react'
import { useTranslation } from 'react-i18next'
import { fetchResidentDues, downloadNoDuesCertificate } from '../services/villaService'

const rupees = (value) => `\u20B9${Number(value).toLocaleString('en-IN')}`

const RemoveResidentModal = ({ villaId, userId, onClose, onConfirm }) => {
  const { t } = useTranslation()
  const [dues, setDues] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchResidentDues(villaId, userId)
      .then((result) => !cancelled && setDues(result))
      .catch(
        () =>
          !cancelled &&
          setError(t('villas.details.duesCheckFailed', 'Could not check pending dues.')),
      )
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [villaId, userId, t])

  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(typeof err === 'string' ? err : err?.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <CModal visible onClose={onClose} alignment="center">
      <CModalHeader>
        <CModalTitle>{t('villas.details.removeTitle', 'Remove resident')}</CModalTitle>
      </CModalHeader>
      <CModalBody>
        <p>
          {t(
            'villas.details.confirmRemove',
            'Are you sure you want to remove this resident from the unit?',
          )}
        </p>
        {loading && <CSpinner size="sm" />}
        {dues?.hasDues && (
          <>
            <CAlert color="warning">
              <strong>
                {t('villas.details.pendingDues', 'Pending dues')}: {rupees(dues.totalOutstanding)}
              </strong>
              {dues.invoices.map((inv) => (
                <div key={inv.invoiceId} className="small">
                  {inv.invoiceNumber}: {rupees(inv.outstandingAmount)}
                </div>
              ))}
            </CAlert>
            <CFormInput
              label={t('villas.details.duesReason', 'Reason for removing with dues')}
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
            />
          </>
        )}
        {dues && !dues.hasDues && (
          <CButton
            color="secondary"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => run(() => downloadNoDuesCertificate(villaId, userId))}
          >
            {t('villas.details.certificate', 'Download no-dues certificate')}
          </CButton>
        )}
        {error && (
          <CAlert color="danger" className="mt-2 mb-0">
            {error}
          </CAlert>
        )}
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" variant="ghost" disabled={busy} onClick={onClose}>
          {t('common.cancel', 'Cancel')}
        </CButton>
        <CButton
          color="danger"
          disabled={busy || loading || (dues?.hasDues && !reason.trim())}
          onClick={() =>
            run(() =>
              onConfirm(
                userId,
                dues?.hasDues ? { acknowledgeDues: true, reason: reason.trim() } : undefined,
              ),
            )
          }
        >
          {dues?.hasDues
            ? t('villas.details.removeAnyway', 'Remove anyway')
            : t('villas.details.remove', 'Remove')}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

RemoveResidentModal.propTypes = {
  villaId: PropTypes.string,
  userId: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
}

export default RemoveResidentModal
