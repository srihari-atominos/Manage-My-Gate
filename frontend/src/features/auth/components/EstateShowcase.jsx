import React from 'react'
import { motion } from 'framer-motion'
import {
  ShieldCheck,
  Building2,
  Activity,
  SlidersHorizontal,
  CheckCircle2,
  QrCode,
  Users,
  Sparkles,
} from 'lucide-react'

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.11,
    },
  },
}

const cardVariants = {
  hidden: { opacity: 0, y: 28, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 260, damping: 24 },
  },
}

/**
 * EstateShowcase — Framer Motion powered animated feature cards
 * below the sign-in fold: Secure Access, Community Management,
 * Real-time Insights, and Easy Administration.
 */
const EstateShowcase = () => {
  return (
    <section className="gc-showcase" aria-label="NAHOM Platform Capabilities">
      <motion.div
        className="gc-showcase-head"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="gc-showcase-kicker">
          <Sparkles size={13} aria-hidden="true" />
          NAHOM ECOSYSTEM
        </span>
        <h2>Built for modern gated communities</h2>
      </motion.div>

      <motion.div
        className="gc-showcase-grid"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
      >
        {/* 1. Secure Access */}
        <motion.article
          className="gc-feat-card"
          variants={cardVariants}
          whileHover={{ y: -6, transition: { type: 'spring', stiffness: 360, damping: 24 } }}
        >
          <div className="gc-feat-top">
            <span className="gc-feat-badge">
              <ShieldCheck size={17} aria-hidden="true" />
            </span>
            <span className="gc-feat-tag">Gatehouse</span>
          </div>

          <div className="gc-feat-anim gc-anim-access" aria-hidden="true">
            <motion.div
              className="gc-pulse-ring"
              animate={{ scale: [0.6, 2.05], opacity: [0.75, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.div
              className="gc-pulse-ring"
              animate={{ scale: [0.6, 2.05], opacity: [0.75, 0] }}
              transition={{ duration: 2.6, delay: 1.3, repeat: Infinity, ease: 'easeOut' }}
            />
            <div className="gc-pass-chip">
              <QrCode size={14} className="gc-pass-qr" />
              <span className="gc-pass-code">GATE A · PASS OK</span>
              <CheckCircle2 size={14} className="gc-pass-ok" />
              <motion.span
                className="gc-scan-line"
                animate={{ left: ['-35%', '120%'] }}
                transition={{ duration: 2.1, repeat: Infinity, ease: 'linear' }}
              />
            </div>
          </div>

          <h3>Secure Access</h3>
          <p>
            Instant QR passes, OTP verification, and real-time gatehouse approvals for guests and
            staff.
          </p>
        </motion.article>

        {/* 2. Community Management */}
        <motion.article
          className="gc-feat-card"
          variants={cardVariants}
          whileHover={{ y: -6, transition: { type: 'spring', stiffness: 360, damping: 24 } }}
        >
          <div className="gc-feat-top">
            <span className="gc-feat-badge">
              <Building2 size={17} aria-hidden="true" />
            </span>
            <span className="gc-feat-tag">Directory</span>
          </div>

          <div className="gc-feat-anim gc-anim-community" aria-hidden="true">
            <div className="gc-villa-stack">
              {[
                { unit: 'A-104', meta: 'Occupied', delay: 0 },
                { unit: 'B-208', meta: 'Visitor In', delay: 0.35 },
                { unit: 'Club', meta: '12 Active', delay: 0.7 },
              ].map((row) => (
                <motion.div
                  key={row.unit}
                  className="gc-mini-unit"
                  animate={{ y: [0, -2.5, 0] }}
                  transition={{
                    duration: 3,
                    delay: row.delay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <span className="gc-unit-badge">{row.unit}</span>
                  <span className="gc-unit-bar" />
                  <span className="gc-unit-meta">
                    <Users size={10} />
                    {row.meta}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>

          <h3>Community Management</h3>
          <p>
            Unite villas, residents, notices, amenity bookings, and helpdesk requests in one place.
          </p>
        </motion.article>

        {/* 3. Real-time Insights */}
        <motion.article
          className="gc-feat-card"
          variants={cardVariants}
          whileHover={{ y: -6, transition: { type: 'spring', stiffness: 360, damping: 24 } }}
        >
          <div className="gc-feat-top">
            <span className="gc-feat-badge">
              <Activity size={17} aria-hidden="true" />
            </span>
            <span className="gc-feat-tag">Analytics</span>
          </div>

          <div className="gc-feat-anim gc-anim-insights" aria-hidden="true">
            <div className="gc-bars">
              {[0.52, 0.84, 0.64, 0.96, 0.76].map((scale, idx) => (
                <motion.span
                  key={idx}
                  style={{ height: `${Math.round(scale * 100)}%` }}
                  animate={{ scaleY: [0.76, 1.05, 0.82] }}
                  transition={{
                    duration: 1.9,
                    delay: idx * 0.18,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              ))}
            </div>
            <svg className="gc-spark-svg" viewBox="0 0 80 34" fill="none">
              <motion.path
                d="M2 28 L18 20 L32 24 L48 11 L62 15 L78 5"
                stroke="var(--gc-orange)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.4, ease: 'easeOut' }}
              />
            </svg>
            <span className="gc-live-pill">
              <i /> LIVE
            </span>
          </div>

          <h3>Real-time Insights</h3>
          <p>
            Monitor gate traffic, occupancy, dues collection, and service SLAs with live telemetry.
          </p>
        </motion.article>

        {/* 4. Easy Administration */}
        <motion.article
          className="gc-feat-card"
          variants={cardVariants}
          whileHover={{ y: -6, transition: { type: 'spring', stiffness: 360, damping: 24 } }}
        >
          <div className="gc-feat-top">
            <span className="gc-feat-badge">
              <SlidersHorizontal size={17} aria-hidden="true" />
            </span>
            <span className="gc-feat-tag">Controls</span>
          </div>

          <div className="gc-feat-anim gc-anim-admin" aria-hidden="true">
            <div className="gc-switch-row">
              <span className="gc-switch-lbl">RBAC Guard</span>
              <span className="gc-switch-track on">
                <span className="gc-switch-knob" />
              </span>
            </div>
            <div className="gc-switch-row">
              <span className="gc-switch-lbl">Auto-Sync</span>
              <motion.span
                className="gc-switch-track"
                animate={{
                  background: [
                    'rgba(100,116,139,0.35)',
                    'linear-gradient(90deg, #ff6b00, #1e3a8a)',
                    'linear-gradient(90deg, #ff6b00, #1e3a8a)',
                    'rgba(100,116,139,0.35)',
                  ],
                }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              >
                <motion.span
                  className="gc-switch-knob"
                  animate={{ x: [0, 14, 14, 0] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              </motion.span>
            </div>
          </div>

          <h3>Easy Administration</h3>
          <p>
            Configure roles, multi-community workspaces, billing rules, and audit logs effortlessly.
          </p>
        </motion.article>
      </motion.div>
    </section>
  )
}

export default EstateShowcase
