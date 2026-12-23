import React, { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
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

import accessPhoto from '../../../assets/images/signin/access.webp'
import communityPhoto from '../../../assets/images/signin/community.webp'
import communityPhotoSm from '../../../assets/images/signin/community-sm.webp'
import insightsPhoto from '../../../assets/images/signin/insights.webp'
import insightsPhotoSm from '../../../assets/images/signin/insights-sm.webp'
import administrationPhoto from '../../../assets/images/signin/administration.webp'
import administrationPhotoSm from '../../../assets/images/signin/administration-sm.webp'

const EASE = [0.22, 1, 0.36, 1]

const AccessWidget = () => (
  <div className="gc-feat-anim gc-anim-access" aria-hidden="true">
    {[0, 1.3].map((delay) => (
      <motion.div
        key={delay}
        className="gc-pulse-ring"
        animate={{ scale: [0.6, 2.05], opacity: [0.75, 0] }}
        transition={{ duration: 2.6, delay, repeat: Infinity, ease: 'easeOut' }}
      />
    ))}
    <div className="gc-pass-chip">
      <QrCode size={16} className="gc-pass-qr" />
      <span className="gc-pass-code">GATE A · PASS OK</span>
      <CheckCircle2 size={16} className="gc-pass-ok" />
      <motion.span
        className="gc-scan-line"
        animate={{ left: ['-35%', '120%'] }}
        transition={{ duration: 2.1, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  </div>
)

const CommunityWidget = () => (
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
          transition={{ duration: 3, delay: row.delay, repeat: Infinity, ease: 'easeInOut' }}
        >
          <span className="gc-unit-badge">{row.unit}</span>
          <span className="gc-unit-bar" />
          <span className="gc-unit-meta">
            <Users size={12} />
            {row.meta}
          </span>
        </motion.div>
      ))}
    </div>
  </div>
)

const InsightsWidget = () => (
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
            repeatType: 'mirror',
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
    <svg className="gc-spark-svg" viewBox="0 0 80 34" fill="none">
      <motion.path
        d="M2 28 L18 20 L32 24 L48 11 L62 15 L78 5"
        stroke="#D66B32"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.4, delay: 0.3, ease: 'easeOut' }}
      />
    </svg>
    <span className="gc-live-pill">
      <i /> LIVE
    </span>
  </div>
)

const AdminWidget = () => (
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
        animate={{ backgroundColor: ['#C3C9D2', '#D66B32', '#D66B32', '#C3C9D2'] }}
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
)

const STORIES = [
  {
    id: 'access',
    tag: 'Gatehouse',
    title: 'Secure Access',
    text: 'Instant QR passes, OTP verification, and real-time gatehouse approvals for guests and staff.',
    Icon: ShieldCheck,
    Widget: AccessWidget,
    photo: [accessPhoto],
    focus: '58% 60%',
  },
  {
    id: 'community',
    tag: 'Directory',
    title: 'Community Management',
    text: 'Unite villas, residents, notices, amenity bookings, and helpdesk requests in one place.',
    Icon: Building2,
    Widget: CommunityWidget,
    photo: [communityPhoto, communityPhotoSm],
    focus: '50% 35%',
  },
  {
    id: 'insights',
    tag: 'Analytics',
    title: 'Real-time Insights',
    text: 'Monitor gate traffic, occupancy, dues collection, and service SLAs with live telemetry.',
    Icon: Activity,
    Widget: InsightsWidget,
    photo: [insightsPhoto, insightsPhotoSm],
    focus: '50% 60%',
  },
  {
    id: 'administration',
    tag: 'Controls',
    title: 'Easy Administration',
    text: 'Configure roles, multi-community workspaces, billing rules, and audit logs effortlessly.',
    Icon: SlidersHorizontal,
    Widget: AdminWidget,
    photo: [administrationPhoto, administrationPhotoSm],
    focus: '68% 40%',
  },
]

const STEPS = STORIES.length - 1

const Story = ({ story, index, progress, still }) => {
  const { tag, title, text, Icon, Widget, photo, focus } = story
  const arrives = (index - 1) / STEPS
  const rests = index / STEPS
  const leaves = (index + 1) / STEPS

  // The photo settles as its panel arrives; the panel recedes as the next one covers it.
  const photoScale = useTransform(progress, [arrives, rests, leaves], [1.3, 1.04, 1])
  const panelScale = useTransform(progress, [rests, leaves], [1, 0.92])
  const shade = useTransform(progress, [rests, leaves], [0, 0.55])
  const isLast = index === STEPS

  return (
    <motion.article
      className="gc-story"
      style={still || isLast ? undefined : { scale: panelScale }}
    >
      <motion.img
        className="gc-story-photo"
        src={photo[0]}
        srcSet={photo[1] ? `${photo[1]} 1000w, ${photo[0]} 2000w` : undefined}
        sizes="(max-width: 1240px) 130vw, 1240px"
        alt=""
        loading="lazy"
        draggable="false"
        style={still ? { objectPosition: focus } : { objectPosition: focus, scale: photoScale }}
      />
      <div className="gc-story-scrim" aria-hidden="true" />

      <div className="gc-story-body">
        <motion.div
          className="gc-story-copy"
          initial={{ opacity: 0, y: 48 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <span className="gc-feat-tag">
            <i>
              <Icon size={17} aria-hidden="true" />
            </i>
            {tag}
          </span>
          <h3>{title}</h3>
          <p>{text}</p>
        </motion.div>

        <motion.div
          className="gc-story-widget"
          initial={{ opacity: 0, y: 70, rotateX: 16 }}
          whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 1, delay: 0.15, ease: EASE }}
        >
          <Widget />
        </motion.div>
      </div>

      {!still && !isLast && (
        <motion.div className="gc-story-shade" style={{ opacity: shade }} aria-hidden="true" />
      )}
    </motion.article>
  )
}

const Word = ({ children, range, progress, still }) => {
  const opacity = useTransform(progress, range, [0.16, 1])
  return <motion.span style={still ? undefined : { opacity }}>{children} </motion.span>
}

const HEADING = 'Built for modern gated communities'.split(' ')

/**
 * EstateShowcase — photo stories below the hero. Each panel pins
 * while the next slides over it: Secure Access, Community Management,
 * Real-time Insights, and Easy Administration.
 */
const EstateShowcase = () => {
  const headRef = useRef(null)
  const storiesRef = useRef(null)
  const still = useReducedMotion()
  const { scrollYProgress: headProgress } = useScroll({
    target: headRef,
    offset: ['start 0.85', 'end 0.55'],
  })
  const { scrollYProgress: progress } = useScroll({
    target: storiesRef,
    offset: ['start 0.13', 'end 0.87'], // matches the pinned position in CSS
  })

  return (
    <section className="gc-showcase" aria-label="NAHOM Platform Capabilities">
      <div className="gc-showcase-head" ref={headRef}>
        <span className="gc-showcase-kicker">
          <Sparkles size={15} aria-hidden="true" />
          NAHOM ECOSYSTEM
        </span>
        <h2>
          {HEADING.map((word, i) => (
            <Word
              key={word}
              progress={headProgress}
              range={[i / HEADING.length, (i + 1) / HEADING.length]}
              still={still}
            >
              {word}
            </Word>
          ))}
        </h2>
      </div>

      <div className="gc-stories" ref={storiesRef}>
        {STORIES.map((story, index) => (
          <Story key={story.id} story={story} index={index} progress={progress} still={still} />
        ))}
      </div>
    </section>
  )
}

export default EstateShowcase
