import React, { memo, useState } from 'react'
import {
  CCard,
  CCardBody,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
} from '@coreui/react'
import Glyph from '../../../../components/common/Glyph'

const TransactionHistory = memo(({ transactions = [], loading }) => {
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  if (!loading && transactions.length === 0) {
    return (
      <CCard className="border-0 shadow-sm mb-4">
        <CCardBody className="text-center p-5 text-muted">
          <Glyph className="fa-solid fa-receipt fs-2 mb-3 opacity-50" />
          <p className="mb-0">No transaction history available.</p>
        </CCardBody>
      </CCard>
    )
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success':
        return <CBadge color="success">Success</CBadge>
      case 'refunded':
        return <CBadge color="info">Refunded</CBadge>
      case 'pending':
        return <CBadge color="warning">Pending</CBadge>
      case 'failed':
        return <CBadge color="danger">Failed</CBadge>
      default:
        return <CBadge color="secondary">{status}</CBadge>
    }
  }

  const getTypeBadge = (type) => {
    return type === 'Credit' ? (
      <CBadge color="success">Credit</CBadge>
    ) : (
      <CBadge color="danger">Debit</CBadge>
    )
  }

  const totalItems = transactions.length
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1
  const startIndex = (currentPage - 1) * itemsPerPage
  const currentTransactions = transactions.slice(startIndex, startIndex + itemsPerPage)
  const actualEndIndex = Math.min(startIndex + itemsPerPage, totalItems)

  return (
    <CCard className="border-0 shadow-sm mb-4">
      {/* Desktop Table View */}
      <CCardBody className="p-0 d-none d-md-block" style={{ overflowX: 'auto' }}>
        <CTable hover align="middle" className="mb-0 border-0">
          <CTableHead color="light">
            <CTableRow>
              <CTableHeaderCell>Date</CTableHeaderCell>
              <CTableHeaderCell>Transaction ID</CTableHeaderCell>
              <CTableHeaderCell>Booking ID</CTableHeaderCell>
              <CTableHeaderCell>Amenity</CTableHeaderCell>
              <CTableHeaderCell>Type</CTableHeaderCell>
              <CTableHeaderCell>Method</CTableHeaderCell>
              <CTableHeaderCell>Amount</CTableHeaderCell>
              <CTableHeaderCell>Status</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody>
            {currentTransactions.map((txn) => (
              <CTableRow key={txn._id}>
                <CTableDataCell className="small">
                  {new Date(txn.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  <br />
                  <span className="text-muted">
                    {new Date(txn.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </CTableDataCell>
                <CTableDataCell
                  className="small fw-bold user-select-all"
                  style={{
                    maxWidth: '120px',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {txn.transactionId}
                </CTableDataCell>
                <CTableDataCell className="small text-muted">{txn.bookingId || '-'}</CTableDataCell>
                <CTableDataCell className="fw-semibold">
                  {txn.amenityName || 'Wallet Top-Up'}
                </CTableDataCell>
                <CTableDataCell>{getTypeBadge(txn.type)}</CTableDataCell>
                <CTableDataCell className="text-capitalize small">
                  {txn.paymentMethod}
                </CTableDataCell>
                <CTableDataCell
                  className={`fw-bold ${txn.type === 'Credit' ? 'text-success' : 'text-danger'}`}
                >
                  {txn.type === 'Credit' ? '+' : '-'}₹{txn.amount.toFixed(2)}
                </CTableDataCell>
                <CTableDataCell>{getStatusBadge(txn.paymentStatus)}</CTableDataCell>
              </CTableRow>
            ))}
          </CTableBody>
        </CTable>
      </CCardBody>

      {/* Mobile Phone Card Stream View */}
      <div className="d-md-none p-3">
        <div className="d-flex flex-column gap-3">
          {currentTransactions.map((txn) => (
            <div
              key={txn._id}
              className="transaction-card-mobile p-3 rounded-3 border bg-body shadow-sm"
            >
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="small text-muted">
                  <Glyph className="fa-regular fa-calendar me-1" />
                  {new Date(txn.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  •{' '}
                  {new Date(txn.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {getStatusBadge(txn.paymentStatus)}
              </div>

              <div className="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <div className="fw-bold">{txn.amenityName || 'Wallet Top-Up'}</div>
                  <div className="d-flex align-items-center gap-2 mt-1">
                    {getTypeBadge(txn.type)}
                    <span className="badge bg-body-secondary text-dark text-capitalize">
                      {txn.paymentMethod || 'Online'}
                    </span>
                  </div>
                </div>
                <div
                  className={`fs-5 fw-bold ${txn.type === 'Credit' ? 'text-success' : 'text-danger'}`}
                >
                  {txn.type === 'Credit' ? '+' : '-'}₹{txn.amount.toFixed(2)}
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center pt-2 border-top text-muted small">
                <span className="font-monospace user-select-all" style={{ fontSize: '11px' }}>
                  ID: {txn.transactionId ? `${txn.transactionId.substring(0, 14)}...` : '-'}
                </span>
                {txn.bookingId && (
                  <span className="badge bg-light text-dark border">BKG: {txn.bookingId}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {totalItems > 0 && (
        <div className="card-footer bg-body border-top d-flex justify-content-between align-items-center p-3 flex-wrap gap-2">
          <div className="text-muted small">
            {startIndex + 1}-{actualEndIndex} of {totalItems}
          </div>
          <div className="d-flex gap-2">
            <button
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
            >
              <Glyph className="fa-solid fa-chevron-left" /> Prev
            </button>
            <button
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              Next <Glyph className="fa-solid fa-chevron-right" />
            </button>
          </div>
        </div>
      )}
    </CCard>
  )
})

export default TransactionHistory
