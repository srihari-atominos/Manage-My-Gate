import React, { memo } from 'react'
import FeatureTabs from '../../../../components/common/FeatureTabs'

const CalendarHeader = memo(
  ({ currentDate, navigateDate, setToday, viewMode, setViewMode, hideViewOptions = false }) => {
    const monthYear = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    const weekYear = `Week of ${currentDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
    const dayYear = currentDate.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })

    const title = viewMode === 'week' ? weekYear : viewMode === 'day' ? dayYear : monthYear

    return (
      <div className="rcv-cal-header">
        <div className="rcv-cal-header__left">
          <div className="rcv-nav-group">
            <button className="rcv-btn-icon" onClick={() => navigateDate(-1)} aria-label="Previous">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <button
              className="rcv-btn-ghost"
              onClick={setToday}
              style={{ marginLeft: '4px', marginRight: '4px' }}
            >
              Today
            </button>
            <button className="rcv-btn-icon" onClick={() => navigateDate(1)} aria-label="Next">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
          <h4 className="rcv-cal-header__title">{title}</h4>
        </div>

        {!hideViewOptions && (
          <div className="rcv-cal-header__right">
            <FeatureTabs
              size="sm"
              label="Calendar view"
              items={[
                { id: 'month', name: 'Month' },
                { id: 'week', name: 'Week' },
                { id: 'day', name: 'Day' },
              ]}
              activeId={viewMode}
              onSelect={setViewMode}
            />
          </div>
        )}

        <style>{`
        .rcv-cal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          border-bottom: 1px solid var(--nahom-border);
          background: var(--nahom-surface);
        }
        .rcv-cal-header__left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .rcv-cal-header__title {
          font-size: 18px;
          font-weight: 700;
          color: var(--nahom-text);
          letter-spacing: -0.02em;
          margin: 0;
          min-width: 180px;
        }
        .rcv-btn-ghost {
          padding: 7px 16px;
          border-radius: 8px;
          border: 1px solid var(--nahom-border);
          background: var(--nahom-surface);
          font-size: 13px;
          font-weight: 600;
          color: var(--nahom-text);
          cursor: pointer;
          transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease, opacity 0.15s ease, max-height 0.15s ease;
        }
        .rcv-btn-ghost:hover {
          background: var(--nahom-primary-tint);
          border-color: var(--nahom-primary);
          color: var(--nahom-primary);
        }
        .rcv-nav-group {
          display: flex;
          gap: 2px;
        }
        .rcv-btn-icon {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 1px solid var(--nahom-border);
          background: var(--nahom-surface);
          color: var(--nahom-text-muted);
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease, opacity 0.15s ease, max-height 0.15s ease;
        }
        .rcv-btn-icon:hover {
          background: var(--nahom-primary-tint);
          border-color: var(--nahom-primary);
          color: var(--nahom-primary);
        }
        .rcv-view-toggle {
          display: flex;
          background: var(--nahom-surface-muted);
          padding: 4px;
          border-radius: 8px;
          gap: 2px;
        }
        .rcv-view-btn {
          padding: 6px 16px;
          border-radius: 6px;
          border: none;
          background: transparent;
          font-size: 13px;
          font-weight: 600;
          color: var(--nahom-text-muted);
          cursor: pointer;
          transition: color 0.2s, background-color 0.2s, border-color 0.2s, box-shadow 0.2s, transform 0.2s, opacity 0.2s, max-height 0.2s;
        }
        .rcv-view-btn.active {
          background: var(--nahom-surface);
          color: var(--nahom-text);
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .rcv-view-btn:hover:not(.active) {
          color: var(--nahom-text);
        }
      `}</style>
      </div>
    )
  },
)

export default CalendarHeader
