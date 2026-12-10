import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useMsal } from '@azure/msal-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Smartphone,
  Mail,
  ArrowRight,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react'
import PhoneInput from 'react-phone-input-2'
import 'react-phone-input-2/lib/style.css'
import '../styles/_auth.scss'

import useAuthRouting from '../hooks/useAuthRouting.js'
import useAuth from '../hooks/useAuth.js'
import useEstateEffects from '../hooks/useEstateEffects.js'
import { loginWithGoogle } from '../store/authSlice.js'
import OtpCells from './OtpCells'
import GoogleSignInButton from './GoogleSignInButton'
import EstateShowcase from './EstateShowcase'
import nahomEmblem from '../../../assets/images/nahom_emblem.png'
import gatedCommunityHero from '../../../assets/images/gated_community_hero.jpg'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const maskEmail = (e) => {
  const [u = '', d = ''] = (e || '').split('@')
  return `${u.slice(0, 2)}${'•'.repeat(Math.max(u.length - 2, 2))}@${d}`
}

const maskPhone = (p) => {
  const digits = (p || '').replace(/\D/g, '')
  if (digits.length <= 4) return `+${digits}`
  return `+${digits.slice(0, 2)} ${'•'.repeat(Math.max(digits.length - 6, 2))} ${digits.slice(-4)}`
}

const getInitialTheme = (searchParams) => {
  const pick = searchParams.get('theme')
  if (pick === 'light' || pick === 'dark') return pick
  if (typeof document !== 'undefined') {
    const coreuiTheme = document.documentElement.getAttribute('data-coreui-theme')
    if (coreuiTheme === 'light' || coreuiTheme === 'dark') return coreuiTheme
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export const LoginForm = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { handlePostAuthRedirect, isAuthenticated, loading, error } = useAuthRouting()
  const { loginMicrosoft, sendOtp, verifyOtp, otpSent, clearStatus } = useAuth()
  const { instance: msalInstanceObj } = useMsal()

  const inviteTokenParam = searchParams.get('invite_token')
  const emailParam = searchParams.get('email') || location.state?.email || ''

  const [theme, setTheme] = useState(() => getInitialTheme(searchParams))
  const [loginMethod, setLoginMethod] = useState('phone') // 'phone' | 'email'
  const [phoneNumber, setPhoneNumber] = useState('')
  const [emailValue, setEmailValue] = useState(
    emailParam || localStorage.getItem('rememberedEmail') || '',
  )
  const [rememberMe, setRememberMe] = useState(localStorage.getItem('rememberedEmail') !== null)
  const [otpCode, setOtpCode] = useState('')
  const [otpTimer, setOtpTimer] = useState(0)
  const [fieldError, setFieldError] = useState('')
  const [submitState, setSubmitState] = useState('idle') // 'idle' | 'done' | 'fail'
  const [otpVerified, setOtpVerified] = useState(false)
  const fullHeadline = 'Welcome home.'
  const [typedLength, setTypedLength] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? fullHeadline.length
      : 0,
  )

  const rootRef = useRef(null)
  const bgPhotoRef = useRef(null)
  const bgCanvasRef = useRef(null)
  const fxCanvasRef = useRef(null)
  const cardRef = useRef(null)
  const submitRef = useRef(null)
  const emailInputRef = useRef(null)
  const phoneWrapRef = useRef(null)
  const otpVerifyLockRef = useRef(false)

  const effectiveSubmitState = loading ? 'loading' : submitState

  const { handleSubmit, setValue, clearErrors } = useForm({
    defaultValues: {
      phone: '',
      login: emailParam || localStorage.getItem('rememberedEmail') || '',
    },
  })

  const { pulse, triggerKeyPulse, triggerErrorFx, triggerSuccessFx } = useEstateEffects({
    rootRef,
    bgPhotoRef,
    bgCanvasRef,
    fxCanvasRef,
    cardRef,
    submitRef,
    theme,
  })

  useEffect(() => {
    if (error || fieldError) {
      triggerErrorFx()
    }
  }, [error, fieldError, triggerErrorFx])

  useEffect(() => {
    if (isAuthenticated) {
      handlePostAuthRedirect({ skipInviteToken: otpVerified || !!inviteTokenParam })
    }
  }, [isAuthenticated, otpVerified, inviteTokenParam, handlePostAuthRedirect])

  useEffect(() => {
    if (otpTimer <= 0) return undefined
    const interval = setInterval(() => {
      setOtpTimer((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [otpTimer])

  // Smooth typewriter effect for "Welcome home."
  useEffect(() => {
    if (typedLength >= fullHeadline.length) return undefined
    const timer = setTimeout(() => {
      setTypedLength((prev) => prev + 1)
    }, 65)
    return () => clearTimeout(timer)
  }, [typedLength, fullHeadline.length])

  const handleGoogleSuccess = useCallback(
    async (credentialResponse) => {
      try {
        const response = await dispatch(
          loginWithGoogle({ token: credentialResponse.credential, inviteToken: inviteTokenParam }),
        ).unwrap()

        if (response.data?.isNewUser) {
          navigate('/register', {
            state: {
              email: response.data.googleData.email,
              name: response.data.googleData.name,
              isGoogleSso: true,
            },
          })
        } else {
          setSubmitState('done')
          triggerSuccessFx()
          handlePostAuthRedirect({ skipInviteToken: true })
        }
      } catch (err) {
        toast.error(err?.message || 'Failed to verify Google account')
        triggerErrorFx()
      }
    },
    [
      dispatch,
      inviteTokenParam,
      navigate,
      handlePostAuthRedirect,
      triggerSuccessFx,
      triggerErrorFx,
    ],
  )

  const handleGoogleError = useCallback(() => {
    toast.error('Google Sign-In failed')
    triggerErrorFx()
  }, [triggerErrorFx])

  const handleMicrosoftLogin = () => {
    if (!import.meta.env.VITE_MICROSOFT_CLIENT_ID) {
      toast.error('Microsoft Sign-In requires a valid VITE_MICROSOFT_CLIENT_ID in .env')
      return
    }
    msalInstanceObj
      .loginPopup({
        scopes: ['openid', 'profile', 'user.read'],
      })
      .then(async (response) => {
        if (!response || (!response.idToken && !response.accessToken)) {
          toast.error('MSAL authentication response empty')
          return
        }
        const tokenToUse = response.idToken || response.accessToken
        const res = await loginMicrosoft(tokenToUse, inviteTokenParam)
        if (res.success) {
          setSubmitState('done')
          triggerSuccessFx()
        } else {
          toast.error(res.error?.message || 'Microsoft login failed')
          triggerErrorFx()
        }
      })
      .catch((err) => {
        console.error('Microsoft login failed:', err)
        if (
          err?.errorCode === 'interaction_in_progress' ||
          (err?.message && err.message.includes('interaction_in_progress'))
        ) {
          sessionStorage.clear()
          toast.error('Stuck Microsoft session cleared. Please try again.')
        } else {
          toast.error('Microsoft login error')
        }
        triggerErrorFx()
      })
  }

  const handleSendOtp = async (identifier, isEmail) => {
    const resultAction = await sendOtp(identifier, isEmail)
    if (resultAction.meta.requestStatus === 'fulfilled') {
      setOtpTimer(60)
      toast.success(t('auth.login.otpSent', 'OTP sent successfully!'))
      if (cardRef.current) {
        const r = cardRef.current.getBoundingClientRect()
        pulse(r.left + r.width / 2, r.top + r.height / 2, 160, 1.1)
      }
    } else {
      setSubmitState('fail')
      triggerErrorFx()
      toast.error(resultAction.payload || t('auth.login.otpFailed', 'Failed to send OTP'))
      setTimeout(() => setSubmitState('idle'), 700)
    }
  }

  const otpLength = 6

  const switchMethod = (method) => {
    if (method === loginMethod) return
    setFieldError('')
    setLoginMethod(method)
    clearStatus()
    setOtpCode('')
    clearErrors()
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect()
      pulse(r.left + r.width / 2, r.top + 80, 100, 0.8)
    }
  }

  const verifyEnteredOtp = useCallback(
    async (codeToVerify) => {
      if (otpVerifyLockRef.current || loading || otpVerified) return
      const cleanCode = String(codeToVerify || '').replace(/\D/g, '')
      if (cleanCode.length !== otpLength) {
        setFieldError(`Enter the ${otpLength}-digit code`)
        return
      }
      const isEmail = loginMethod === 'email'
      const rawPhone = phoneNumber.replace(/[^0-9]/g, '')
      const identifier = isEmail ? emailValue.trim() : `+${rawPhone}`

      otpVerifyLockRef.current = true
      setFieldError('')
      try {
        const res = await verifyOtp(identifier, cleanCode, isEmail, inviteTokenParam || undefined)
        if (res?.success) {
          setOtpVerified(true)
          setSubmitState('done')
          triggerSuccessFx()
          handlePostAuthRedirect({ skipInviteToken: true })
        } else {
          setSubmitState('fail')
          triggerErrorFx()
          setTimeout(() => setSubmitState('idle'), 700)
        }
      } finally {
        otpVerifyLockRef.current = false
      }
    },
    [
      loading,
      otpVerified,
      otpLength,
      loginMethod,
      phoneNumber,
      emailValue,
      verifyOtp,
      inviteTokenParam,
      triggerSuccessFx,
      triggerErrorFx,
      handlePostAuthRedirect,
    ],
  )

  const onSubmit = async (data) => {
    const isEmail = loginMethod === 'email'
    const rawPhone = phoneNumber.replace(/[^0-9]/g, '')
    const identifier = isEmail
      ? (emailValue || data.login || '').trim()
      : `+${rawPhone || (data.phone || '').trim()}`

    if (rememberMe && isEmail && emailValue.trim()) {
      localStorage.setItem('rememberedEmail', emailValue.trim())
    } else if (!rememberMe) {
      localStorage.removeItem('rememberedEmail')
    }

    if (!otpSent) {
      if (isEmail && !EMAIL_RE.test(identifier)) {
        setFieldError('Enter a valid email address, e.g. name@example.com')
        emailInputRef.current?.focus()
        return
      }
      if (!isEmail && (rawPhone.length < 8 || rawPhone.length > 15)) {
        setFieldError('Enter a valid mobile number including the country code')
        phoneWrapRef.current?.querySelector('input')?.focus()
        return
      }
      setFieldError('')
      await handleSendOtp(identifier, isEmail)
    } else {
      await verifyEnteredOtp(otpCode)
    }
  }

  const activeError = fieldError || error
  const typedHeadline = fullHeadline.slice(0, typedLength)
  const isTypingDone = typedLength >= fullHeadline.length

  return (
    <div className="gc-root" ref={rootRef} data-theme={theme}>
      {/* High-quality gated community background image with adaptive moving jiggle */}
      <div className="gc-photo-stage" aria-hidden="true">
        <div
          className="gc-photo-bg"
          ref={bgPhotoRef}
          style={{ backgroundImage: `url(${gatedCommunityHero})` }}
        />
      </div>
      <div className="gc-photo-scrim" aria-hidden="true" />

      <canvas className="gc-bg-canvas" ref={bgCanvasRef} aria-hidden="true" />

      <div className="gc-page">
        <header className="gc-top">
          <Link to="/login" className="gc-brand" aria-label="NAHOM Home">
            <img src={nahomEmblem} alt="NAHOM" />
            <div className="gc-brand-text">
              <span className="gc-brand-name">NAHOM</span>
              <span className="gc-brand-tag">Connect Harmony</span>
            </div>
          </Link>

          <div className="gc-top-actions">
            <button
              type="button"
              className="gc-ghost gc-theme-btn"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to sunlit theme' : 'Switch to twilight theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <section className="gc-hero-viewport">
          <main className="gc-stage">
            {/* LEFT: Borderless hero with typing effect & animated points */}
            <motion.section
              className="gc-intro"
              aria-label="About NAHOM"
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="gc-eyebrow">Gated community · Smart access</p>
              <h1 className="gc-headline" aria-label={fullHeadline}>
                <span aria-hidden="true">{typedHeadline}</span>
                <span className={`gc-caret${isTypingDone ? ' is-done' : ''}`} aria-hidden="true" />
              </h1>
              <motion.p
                className="gc-lede"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.25 }}
              >
                Manage gate passes, residents, notices, and community services in one calm glass
                workspace.
              </motion.p>
              <ul className="gc-ticks">
                {[
                  { id: 'otp', text: 'Instant Mobile & Email OTP gate entry', Icon: CheckCircle2 },
                  { id: 'sso', text: 'Google & Microsoft community SSO', Icon: CheckCircle2 },
                  { id: 'sec', text: 'Villa-isolated security & audit trails', Icon: ShieldCheck },
                ].map(({ id, text, Icon }, idx) => (
                  <motion.li
                    key={id}
                    initial={{ opacity: 0, x: -18 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      type: 'spring',
                      stiffness: 280,
                      damping: 24,
                      delay: 0.35 + idx * 0.14,
                    }}
                    whileHover={{ x: 5 }}
                  >
                    <motion.span
                      className="gc-tick-ico"
                      initial={{ scale: 0.4, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 18,
                        delay: 0.42 + idx * 0.14,
                      }}
                    >
                      <Icon size={14} aria-hidden="true" />
                    </motion.span>
                    <span>{text}</span>
                  </motion.li>
                ))}
              </ul>
            </motion.section>

            {/* RIGHT: Modern compact Liquid Glass Sign-In card */}
            <motion.div
              className="gc-card-slot"
              initial={{ opacity: 0, y: 22, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <section className="gc-card" ref={cardRef} aria-labelledby="cardTitle">
                <div className="gc-card-head">
                  <h2 id="cardTitle">{otpSent ? 'Verify your code' : 'Sign in to NAHOM'}</h2>
                  <p className="gc-sub">
                    {otpSent
                      ? `We sent a ${otpLength}-digit code to ${
                          loginMethod === 'email'
                            ? maskEmail(emailValue.trim())
                            : maskPhone(phoneNumber)
                        }.`
                      : 'Choose Mobile or Email OTP, or sign in with SSO.'}
                  </p>
                </div>

                {/* Sliding Pill Toggle Switch between Mobile and Email */}
                {!otpSent && (
                  <div className="gc-toggle" role="tablist" aria-label="Sign-in method">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={loginMethod === 'phone'}
                      className={`gc-toggle-btn${loginMethod === 'phone' ? ' is-active' : ''}`}
                      onClick={() => switchMethod('phone')}
                    >
                      {loginMethod === 'phone' && (
                        <motion.span
                          layoutId="nahomAuthMethodPill"
                          className="gc-toggle-thumb"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        />
                      )}
                      <span className="gc-toggle-content">
                        <Smartphone size={15} aria-hidden="true" />
                        <span>Mobile</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={loginMethod === 'email'}
                      className={`gc-toggle-btn${loginMethod === 'email' ? ' is-active' : ''}`}
                      onClick={() => switchMethod('email')}
                    >
                      {loginMethod === 'email' && (
                        <motion.span
                          layoutId="nahomAuthMethodPill"
                          className="gc-toggle-thumb"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        />
                      )}
                      <span className="gc-toggle-content">
                        <Mail size={15} aria-hidden="true" />
                        <span>Email</span>
                      </span>
                    </button>
                  </div>
                )}

                <div className="gc-sr" role="status" aria-live="polite">
                  {otpSent ? `Verification code sent. Enter the ${otpLength}-digit code.` : ''}
                </div>

                {activeError && (
                  <p className="gc-form-msg" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{activeError}</span>
                  </p>
                )}

                <form noValidate onSubmit={(e) => handleSubmit(onSubmit)(e)}>
                  <AnimatePresence mode="wait" initial={false}>
                    {loginMethod === 'email' && !otpSent && (
                      <motion.div
                        key="email-step"
                        className="gc-field"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                      >
                        <label htmlFor="login">Email address</label>
                        <div className={`gc-control${activeError ? ' bad' : ''}`}>
                          <span className="gc-tank-clip" aria-hidden="true">
                            <span className="gc-tank">
                              <svg viewBox="0 0 400 40" preserveAspectRatio="none">
                                <path d="M0 8Q50 0 100 8T200 8T300 8T400 8V40H0Z" />
                              </svg>
                            </span>
                          </span>
                          <Mail size={17} className="gc-ico" aria-hidden="true" />
                          <input
                            ref={emailInputRef}
                            id="login"
                            name="login"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            aria-label="Email address"
                            aria-invalid={!!activeError || undefined}
                            placeholder="you@example.com"
                            className="gc-input"
                            value={emailValue}
                            disabled={loading}
                            onChange={(e) => {
                              setEmailValue(e.target.value)
                              setValue('login', e.target.value)
                              if (fieldError) setFieldError('')
                              triggerKeyPulse(emailInputRef.current)
                            }}
                          />
                        </div>
                      </motion.div>
                    )}

                    {loginMethod === 'phone' && !otpSent && (
                      <motion.div
                        key="phone-step"
                        className="gc-field"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                      >
                        <label htmlFor="nahom-phone-input">Mobile number</label>
                        <div
                          className={`gc-control${activeError ? ' bad' : ''}`}
                          ref={phoneWrapRef}
                        >
                          <span className="gc-tank-clip" aria-hidden="true">
                            <span className="gc-tank">
                              <svg viewBox="0 0 400 40" preserveAspectRatio="none">
                                <path d="M0 8Q50 0 100 8T200 8T300 8T400 8V40H0Z" />
                              </svg>
                            </span>
                          </span>
                          <div className="gc-phone-wrap">
                            <PhoneInput
                              country="in"
                              value={phoneNumber}
                              disabled={loading || otpSent}
                              inputProps={{
                                id: 'nahom-phone-input',
                                name: 'phone',
                                'aria-label': 'Mobile number',
                                autoComplete: 'tel',
                              }}
                              onChange={(phone) => {
                                setPhoneNumber(phone)
                                setValue('phone', phone)
                                if (fieldError) setFieldError('')
                                const telInput =
                                  phoneWrapRef.current?.querySelector('input.form-control')
                                triggerKeyPulse(telInput)
                              }}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {otpSent && (
                      <motion.div
                        key="otp-step"
                        className="gc-otp-wrap"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22 }}
                      >
                        <OtpCells
                          length={otpLength}
                          value={otpCode}
                          onChange={(v) => {
                            setOtpCode(v)
                            if (fieldError) setFieldError('')
                            if (cardRef.current) {
                              const r = cardRef.current.getBoundingClientRect()
                              pulse(r.left + r.width / 2, r.top + r.height / 2, 95, 0.7)
                            }
                          }}
                          onComplete={(completedCode) => {
                            verifyEnteredOtp(completedCode)
                          }}
                          disabled={loading}
                          invalid={!!activeError}
                          label={
                            loginMethod === 'email'
                              ? 'Email verification code'
                              : 'Mobile verification code'
                          }
                        />
                        <div className="gc-otp-actions">
                          <button
                            type="button"
                            className="gc-link"
                            disabled={loading}
                            onClick={() => {
                              clearStatus()
                              setOtpCode('')
                              setFieldError('')
                            }}
                          >
                            {loginMethod === 'email' ? 'Change email' : 'Change number'}
                          </button>
                          <button
                            type="button"
                            className="gc-link"
                            disabled={loading || otpTimer > 0}
                            onClick={() => {
                              const rawPhone = phoneNumber.replace(/[^0-9]/g, '')
                              const isEmail = loginMethod === 'email'
                              setOtpCode('')
                              handleSendOtp(isEmail ? emailValue.trim() : `+${rawPhone}`, isEmail)
                            }}
                          >
                            {otpTimer > 0 ? `Resend OTP in ${otpTimer}s` : 'Resend OTP'}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!otpSent && (
                    <div className="gc-row">
                      <label className="gc-check">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                        />
                        <span className="gc-bubble" />
                        Stay signed in
                      </label>
                    </div>
                  )}

                  <button
                    ref={submitRef}
                    className="gc-submit"
                    type="submit"
                    data-state={effectiveSubmitState}
                    disabled={loading || (otpSent && otpCode.length !== otpLength)}
                    aria-busy={loading}
                  >
                    <span className="gc-btn-wave" aria-hidden="true">
                      <svg viewBox="0 0 400 60" preserveAspectRatio="none">
                        <path d="M0 8Q50 0 100 8T200 8T300 8T400 8V60H0Z" />
                      </svg>
                    </span>
                    <span className="gc-lbl">
                      <span>
                        {loading
                          ? otpSent
                            ? 'Verifying…'
                            : 'Sending…'
                          : otpSent
                            ? 'Verify & Continue'
                            : 'Send OTP'}
                      </span>
                      {!loading && <ArrowRight size={17} aria-hidden="true" />}
                    </span>
                    <span className="gc-state-ico i-ok" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </span>
                    <span className="gc-state-ico i-no" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M7 7l10 10M17 7L7 17" />
                      </svg>
                    </span>
                  </button>

                  {!otpSent && (
                    <>
                      <div className="gc-divider">
                        <span>OR CONTINUE WITH</span>
                      </div>

                      <div className="gc-social-grid">
                        <GoogleSignInButton
                          onSuccess={handleGoogleSuccess}
                          onError={handleGoogleError}
                          theme={theme}
                          disabled={loading}
                        />

                        <button
                          type="button"
                          className="gc-sso-btn"
                          onClick={handleMicrosoftLogin}
                          disabled={loading}
                        >
                          <svg width="17" height="17" viewBox="0 0 23 23" aria-hidden="true">
                            <path fill="#f35325" d="M1 1h10v10H1z" />
                            <path fill="#81bc06" d="M12 1h10v10H12z" />
                            <path fill="#05a6f0" d="M1 12h10v10H1z" />
                            <path fill="#ffba08" d="M12 12h10v10H12z" />
                          </svg>
                          <span>Microsoft</span>
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </section>
            </motion.div>
          </main>

          <div className="gc-scroll-cue" aria-hidden="true">
            <span>Explore NAHOM</span>
            <ChevronDown size={14} />
          </div>
        </section>

        <EstateShowcase />

        <footer className="gc-footer">
          By continuing you agree to our <Link to="/terms">Terms</Link> and{' '}
          <Link to="/privacy-policy">Privacy Policy</Link>. &copy; {new Date().getFullYear()} NAHOM
          · Connect Harmony
        </footer>
      </div>

      <canvas className="gc-fx" ref={fxCanvasRef} aria-hidden="true" />
    </div>
  )
}

export default LoginForm
