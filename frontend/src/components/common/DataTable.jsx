import React from 'react'
import PropTypes from 'prop-types'
import {
  CCard,
  CCardBody,
  CTable,
  CTableHead,
  CTableBody,
  CTableRow,
  CTableHeaderCell,
  CTableDataCell,
  CPagination,
  CPaginationItem,
} from '@coreui/react'

/** First, last and the pages around the current one; null marks a gap. */
const visiblePages = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push(null)
  for (let page = start; page <= end; page += 1) pages.push(page)
  if (end < total - 1) pages.push(null)
  return [...pages, total]
}

/**
 * DataTable Component
 *
 * Reusable enterprise data table with:
 * - Card containment (reduced padding)
 * - Sticky headers & vertical scrolling limit
 * - Spaced rows & typography enhancements
 * - Pagination footer & page sizer controls
 */
const DataTable = ({
  columns,
  data,
  toolbar,
  renderRowActions,
  currentPage = 1,
  totalPages = 1,
  rowsPerPage = 10,
  rowsPerPageOptions = [10, 20, 50],
  onPageChange = () => {},
  onRowsPerPageChange = () => {},
  loading = false,
}) => {
  return (
    <CCard className="data-table border-0">
      <CCardBody>
        {/* Responsive Toolbar */}
        {toolbar && <div className="data-table__toolbar">{toolbar}</div>}

        {/* Scrollable Container with sticky header support */}
        <div className="data-table__scroll">
          <CTable
            className="um-table m-0"
            aria-busy={loading}
            hover
            responsive
            bordered={false}
            align="middle"
          >
            <CTableHead>
              <CTableRow align="middle">
                {columns.map((col) => (
                  <CTableHeaderCell key={col.key} className="data-table__header-cell">
                    {col.label}
                  </CTableHeaderCell>
                ))}
                {renderRowActions && (
                  <CTableHeaderCell className="data-table__header-cell data-table__actions">
                    Actions
                  </CTableHeaderCell>
                )}
              </CTableRow>
            </CTableHead>
            <CTableBody>
              {loading ? (
                Array.from({ length: 5 }, (_, row) => (
                  <CTableRow key={row} aria-hidden="true">
                    {Array.from(
                      { length: columns.length + (renderRowActions ? 1 : 0) },
                      (__, cell) => (
                        <CTableDataCell key={cell} className="data-table__cell">
                          <div className="nahom-skeleton nahom-skeleton--text mb-0" />
                        </CTableDataCell>
                      ),
                    )}
                  </CTableRow>
                ))
              ) : data.length === 0 ? (
                <CTableRow align="middle">
                  <CTableDataCell
                    colSpan={columns.length + (renderRowActions ? 1 : 0)}
                    className="data-table__message text-center text-muted py-5"
                  >
                    No records found.
                  </CTableDataCell>
                </CTableRow>
              ) : (
                data.map((row, index) => (
                  <CTableRow key={row.id || index} align="middle">
                    {columns.map((col) => (
                      <CTableDataCell key={col.key} className="data-table__cell">
                        {col.render ? col.render(row[col.key], row) : row[col.key]}
                      </CTableDataCell>
                    ))}
                    {renderRowActions && (
                      <CTableDataCell className="data-table__cell data-table__actions">
                        {renderRowActions(row)}
                      </CTableDataCell>
                    )}
                  </CTableRow>
                ))
              )}
            </CTableBody>
          </CTable>
        </div>

        {/* Pagination & Sizer Footer */}
        <div className="data-table__footer">
          {/* Left: Rows Per Page Sizer */}
          <div className="d-flex align-items-center gap-2">
            <span className="datatable-sizer-text">Rows per page:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => onRowsPerPageChange(Number(e.target.value))}
              className="form-select form-select-sm datatable-sizer-select"
            >
              {rowsPerPageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* Right: Pagination Navigation */}
          {totalPages >= 1 && (
            <CPagination className="mb-0" size="sm" aria-label="Page navigation">
              <CPaginationItem
                disabled={currentPage === 1}
                onClick={() => onPageChange(currentPage - 1)}
                className={`datatable-page-item ${currentPage === 1 ? 'disabled' : ''}`}
              >
                Previous
              </CPaginationItem>
              {visiblePages(currentPage, totalPages).map((page, index) =>
                page === null ? (
                  <CPaginationItem key={`gap-${index}`} disabled aria-hidden="true">
                    …
                  </CPaginationItem>
                ) : (
                  <CPaginationItem
                    key={page}
                    active={page === currentPage}
                    onClick={() => onPageChange(page)}
                    className="datatable-page-item"
                  >
                    {page}
                  </CPaginationItem>
                ),
              )}
              <CPaginationItem
                disabled={currentPage === totalPages}
                onClick={() => onPageChange(currentPage + 1)}
                className={`datatable-page-item ${currentPage === totalPages ? 'disabled' : ''}`}
              >
                Next
              </CPaginationItem>
            </CPagination>
          )}
        </div>
      </CCardBody>
    </CCard>
  )
}

DataTable.propTypes = {
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      render: PropTypes.func,
    }),
  ).isRequired,
  data: PropTypes.array.isRequired,
  toolbar: PropTypes.node,
  renderRowActions: PropTypes.func,
  currentPage: PropTypes.number,
  totalPages: PropTypes.number,
  rowsPerPage: PropTypes.number,
  rowsPerPageOptions: PropTypes.arrayOf(PropTypes.number),
  onPageChange: PropTypes.func,
  onRowsPerPageChange: PropTypes.func,
  loading: PropTypes.bool,
}

export default DataTable
