import React, { useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import renderIcon from '../common/renderIcon'
import './_toolDeck.scss'

/**
 * One launcher for every tool on a dashboard. A navy stage introduces the tool
 * under the pointer, and a glass marker glides between the tools beside it.
 */
const ToolDeck = ({ groups, label = 'Tools' }) => {
  const reduce = useReducedMotion()
  const tools = groups.flatMap((group) => group.tools)
  const [activeId, setActiveId] = useState(tools[0]?.id)
  const active = tools.find((tool) => tool.id === activeId) || tools[0]

  if (!active) return null

  return (
    <section className="tool-deck" aria-label={label}>
      <Link to={active.to} className="tool-deck__stage" tabIndex={-1} aria-hidden="true">
        <span className="tool-deck__orbit" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={active.id}
            className="tool-deck__scene"
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <span className="tool-deck__emblem">{renderIcon(active.icon, 30)}</span>
            <span className="tool-deck__name">{active.title}</span>
            <span className="tool-deck__about">{active.description}</span>
          </motion.span>
        </AnimatePresence>
        <span className="tool-deck__go">
          <ArrowRight size={18} aria-hidden="true" />
        </span>
      </Link>

      <div className="tool-deck__groups">
        {groups.map((group) => (
          <div key={group.id} className="tool-deck__group">
            <h2 className="tool-deck__heading">{group.title}</h2>
            {group.subtitle && <p className="tool-deck__lead">{group.subtitle}</p>}
            <div className="tool-deck__list">
              {group.tools.map((tool) => {
                const isActive = tool.id === active.id
                return (
                  <Link
                    key={tool.id}
                    id={`portal-card-${tool.id}`}
                    to={tool.to}
                    className={`tool-deck__tool${isActive ? ' is-active' : ''}`}
                    onPointerEnter={() => setActiveId(tool.id)}
                    onFocus={() => setActiveId(tool.id)}
                  >
                    {isActive && (
                      <motion.span
                        className="tool-deck__marker"
                        layoutId={reduce ? undefined : `tool-deck-${label}`}
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="tool-deck__icon" aria-hidden="true">
                      {renderIcon(tool.icon, 19)}
                    </span>
                    <span className="tool-deck__copy">
                      <span className="tool-deck__title">{tool.title}</span>
                      <span className="tool-deck__note">{tool.description}</span>
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

ToolDeck.propTypes = {
  groups: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      subtitle: PropTypes.string,
      tools: PropTypes.arrayOf(
        PropTypes.shape({
          id: PropTypes.string.isRequired,
          title: PropTypes.string.isRequired,
          description: PropTypes.string,
          to: PropTypes.string.isRequired,
          icon: PropTypes.oneOfType([PropTypes.node, PropTypes.elementType]),
        }),
      ).isRequired,
    }),
  ).isRequired,
  label: PropTypes.string,
}

export default ToolDeck
