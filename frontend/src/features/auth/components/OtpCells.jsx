import React, { useRef } from 'react'

/**
 * OtpCells — accessible segmented one-time-code input.
 * Handles auto-advance, backspace, arrow keys, full-code paste and
 * platform one-time-code autofill. The code lives only in parent React
 * state — it is never persisted or logged.
 */
const OtpCells = ({ length, value, onChange, disabled, invalid, label, onComplete }) => {
  const refs = useRef([])
  const digits = Array.from({ length }, (_, i) => value[i] || '')

  const focusCell = (i) => {
    const el = refs.current[Math.max(0, Math.min(length - 1, i))]
    if (el) {
      el.focus()
      el.select()
    }
  }

  const commit = (next) => {
    const clean = next.replace(/\D/g, '').slice(0, length)
    onChange(clean)
    if (clean.length === length && onComplete) onComplete(clean)
  }

  const handleChange = (i, e) => {
    const typed = e.target.value.replace(/\D/g, '')
    if (!typed) return
    // autofill / multi-char input spreads across cells
    const next = (value.slice(0, i) + typed).slice(0, length)
    commit(next)
    focusCell(Math.min(i + typed.length, length - 1))
  }

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[i]) {
        commit(value.slice(0, i) + value.slice(i + 1))
      } else if (i > 0) {
        commit(value.slice(0, i - 1) + value.slice(i))
        focusCell(i - 1)
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusCell(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusCell(i + 1)
    }
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '')
    if (!pasted) return
    e.preventDefault()
    commit(pasted)
    focusCell(Math.min(pasted.length, length - 1))
  }

  return (
    <div role="group" aria-label={label} className="nahom-otp-cells" onPaste={handlePaste}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={`nahom-otp-cell${d ? ' is-filled' : ''}${invalid ? ' is-invalid' : ''}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          maxLength={length}
          value={d}
          disabled={disabled}
          autoFocus={i === 0}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  )
}

export default OtpCells
