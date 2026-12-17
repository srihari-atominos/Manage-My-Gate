import React, { useState } from 'react'
import PropTypes from 'prop-types'
import { motion } from 'framer-motion'
import LiquidMarker from './LiquidMarker'
import renderIcon from './renderIcon'

const Tabs = ({ tabs, defaultTab = 0, onChange, className = '' }) => {
  const [activeTab, setActiveTab] = useState(defaultTab)

  const handleTabChange = (index) => {
    setActiveTab(index)
    onChange?.(index)
  }

  return (
    <div className={`nahom-tabs ${className}`}>
      {/* Tab Navigation */}
      <div className="nahom-tabs__nav" role="tablist">
        <LiquidMarker watch={activeTab} />
        {tabs.map((tab, index) => (
          <button
            type="button"
            key={index}
            role="tab"
            className={`nahom-tabs__tab ${activeTab === index ? 'nahom-tabs__tab--active' : ''}`}
            data-live={activeTab === index || undefined}
            onClick={() => handleTabChange(index)}
            aria-selected={activeTab === index}
            aria-controls={`tab-panel-${index}`}
          >
            <span>
              {renderIcon(tab.icon)}
              {tab.label}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        className="nahom-tabs__content"
        role="tabpanel"
        id={`tab-panel-${activeTab}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tabs[activeTab].content}
      </motion.div>
    </div>
  )
}

Tabs.propTypes = {
  tabs: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      content: PropTypes.node.isRequired,
      icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]),
    }),
  ).isRequired,
  defaultTab: PropTypes.number,
  onChange: PropTypes.func,
  className: PropTypes.string,
}

export default Tabs
