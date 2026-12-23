import React from 'react'
import PropTypes from 'prop-types'

const Skeleton = ({ variant = 'text', width, height, className = '' }) => {
  const skeletonClass = `nahom-skeleton nahom-skeleton--${variant}`

  return (
    <div
      className={`${skeletonClass} ${className}`}
      style={{
        width: width || (variant === 'text' ? '100%' : 'auto'),
        height: height || (variant === 'text' ? '1rem' : '100px'),
      }}
      aria-hidden="true"
    />
  )
}

Skeleton.propTypes = {
  variant: PropTypes.oneOf(['text', 'avatar', 'card', 'button']),
  width: PropTypes.string,
  height: PropTypes.string,
  className: PropTypes.string,
}

// Card Skeleton
export const CardSkeleton = ({ count = 1, ...props }) => (
  <div style={{ display: 'grid', gap: '24px' }}>
    {Array.from({ length: count }).map((_, i) => (
      <Skeleton key={i} variant="card" {...props} />
    ))}
  </div>
)

CardSkeleton.propTypes = {
  count: PropTypes.number,
}

// Text Skeleton
export const TextSkeleton = ({ lines = 3, gap = '8px' }) => (
  <div style={{ display: 'grid', gap }}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton
        key={i}
        variant="text"
        height={i === lines - 1 ? '0.75rem' : '1rem'}
        width={i === lines - 1 ? '60%' : '100%'}
      />
    ))}
  </div>
)

TextSkeleton.propTypes = {
  lines: PropTypes.number,
  gap: PropTypes.string,
}

// Avatar Group Skeleton
export const AvatarGroupSkeleton = ({ count = 3 }) => (
  <div style={{ display: 'flex', gap: '12px' }}>
    {Array.from({ length: count }).map((_, i) => (
      <Skeleton key={i} variant="avatar" />
    ))}
  </div>
)

AvatarGroupSkeleton.propTypes = {
  count: PropTypes.number,
}

// Button Skeleton
export const ButtonSkeleton = ({ count = 1 }) => (
  <div style={{ display: 'flex', gap: '12px' }}>
    {Array.from({ length: count }).map((_, i) => (
      <Skeleton key={i} variant="button" width="120px" />
    ))}
  </div>
)

ButtonSkeleton.propTypes = {
  count: PropTypes.number,
}

// List Skeleton
export const ListSkeleton = ({ itemCount = 5 }) => (
  <div style={{ display: 'grid', gap: '16px' }}>
    {Array.from({ length: itemCount }).map((_, i) => (
      <div key={i} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
        <Skeleton variant="avatar" />
        <div style={{ flex: 1 }}>
          <Skeleton variant="text" width="80%" height="1rem" />
          <div style={{ marginTop: '8px' }}>
            <Skeleton variant="text" width="60%" height="0.875rem" />
          </div>
        </div>
      </div>
    ))}
  </div>
)

ListSkeleton.propTypes = {
  itemCount: PropTypes.number,
}

// Table Skeleton
export const TableSkeleton = ({ rows = 5, columns = 4 }) => (
  <div style={{ overflowX: 'auto' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          {Array.from({ length: columns }).map((_, i) => (
            <th key={i} style={{ padding: '16px' }}>
              <Skeleton variant="text" height="1rem" />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <tr key={rowIdx} style={{ borderBottom: '1px solid var(--nahom-border)' }}>
            {Array.from({ length: columns }).map((_, colIdx) => (
              <td key={colIdx} style={{ padding: '16px' }}>
                <Skeleton variant="text" height="1rem" />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

TableSkeleton.propTypes = {
  rows: PropTypes.number,
  columns: PropTypes.number,
}

export default Skeleton
