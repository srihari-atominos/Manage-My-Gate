import React, { memo } from 'react'
import { CInputGroup, CInputGroupText, CFormInput } from '@coreui/react'
import Glyph from '../../../../components/common/Glyph'

const SearchBar = memo(
  ({ value, onChange, placeholder = 'Search amenities by name or location...' }) => {
    return (
      <CInputGroup className="mb-4 shadow-sm" size="lg">
        <CInputGroupText className="bg-body border-end-0">
          <Glyph className="fa-solid fa-search text-muted" />
        </CInputGroupText>
        <CFormInput
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="border-start-0 ps-0"
          aria-label={placeholder}
        />
      </CInputGroup>
    )
  },
)

export default SearchBar
