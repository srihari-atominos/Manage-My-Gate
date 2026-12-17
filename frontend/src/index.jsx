import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'

import config from './config/config.js'
import App from './App'
import store from './store/store'
import { injectStore } from './services/apiClient'
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary'
import { installWebCrashHandler } from './utils/crashReporter'

injectStore(store)
installWebCrashHandler()
import { setActiveWorkspace } from './features/workspace/store/workspaceSlice.js'
import './i18n.js'

// Google and Microsoft SSO Providers Setup
import { GoogleOAuthProvider } from '@react-oauth/google'
import { PublicClientApplication } from '@azure/msal-browser'
import { MsalProvider } from '@azure/msal-react'

const msalConfig = {
  auth: {
    clientId: config.microsoftClientId,
    authority: `https://login.microsoftonline.com/${config.microsoftTenantId}`,
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'localStorage',
    storeAuthStateInCookie: true,
  },
}

// MSAL instance initialization
let msalInstance = null
try {
  if (config.microsoftClientId) {
    msalInstance = new PublicClientApplication(msalConfig)
  } else {
    console.warn('MSAL configuration missing client ID. SSO will be disabled.')
  }
} catch (error) {
  console.error('Failed to instantiate MSAL PublicClientApplication:', error)
}

// Retrieve the saved user object from localStorage and hydrate workspace context
try {
  const savedUserStr = localStorage.getItem('user')
  if (savedUserStr) {
    const savedUser = JSON.parse(savedUserStr)
    if (savedUser && savedUser.orgId) {
      const cachedWorkspacesStr = localStorage.getItem('availableWorkspaces')
      const cachedWorkspaces = cachedWorkspacesStr ? JSON.parse(cachedWorkspacesStr) : []
      const matchedOrg = cachedWorkspaces.find((w) => w.orgId === savedUser.orgId)
      store.dispatch(
        setActiveWorkspace({
          activeOrganizationId: savedUser.orgId,
          activeRole: savedUser.role,
          allowedFeatures: savedUser.permissions || [],
          isPlatform: savedUser.isPlatform || false,
          organizationName: matchedOrg ? matchedOrg.name : null,
          availableWorkspaces: cachedWorkspaces,
        }),
      )
    }
  }
} catch (error) {
  console.error('Failed to bootstrap workspace hydration from localStorage:', error)
}

const googleClientId = config.googleClientId

const renderApp = () => (
  <ErrorBoundary>
    <Provider store={store}>
      <GoogleOAuthProvider clientId={googleClientId || 'dummy-client-id'}>
        {msalInstance ? (
          <MsalProvider instance={msalInstance}>
            <App />
          </MsalProvider>
        ) : (
          <App />
        )}
      </GoogleOAuthProvider>
    </Provider>
  </ErrorBoundary>
)

// White is the default look. The old build followed the device setting and could have saved "dark" on its
// own, so that saved value is cleared once; after this, whatever the user picks is kept.
const THEME_KEY = 'coreui-free-react-admin-template-theme'
try {
  if (localStorage.getItem('nahom-theme-default') !== 'light') {
    localStorage.setItem(THEME_KEY, 'light')
    localStorage.setItem('nahom-theme-default', 'light')
  }
  const saved = localStorage.getItem(THEME_KEY)
  document.documentElement.setAttribute('data-coreui-theme', saved === 'dark' ? 'dark' : 'light')
} catch {
  document.documentElement.setAttribute('data-coreui-theme', 'light')
}

// Fade out the boot splash from index.html once React has painted its first frame.
const hideBootLoader = () => {
  const el = document.getElementById('boot-loader')
  if (!el) return
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.classList.add('bl-out')
      setTimeout(() => el.remove(), 500)
    }),
  )
}

// Fast Boot: If URL does not contain an MSAL callback, render immediately to eliminate blank screen latency
const hasMsalCallback =
  typeof window !== 'undefined' &&
  (window.location.hash.includes('code=') ||
    window.location.hash.includes('error=') ||
    window.location.search.includes('code='))

if (msalInstance && hasMsalCallback) {
  msalInstance
    .initialize()
    .then(() => msalInstance.handleRedirectPromise())
    .then(() => {
      createRoot(document.getElementById('root')).render(renderApp())
      hideBootLoader()
    })
    .catch((err) => {
      console.error('MSAL Initialization failed:', err)
      createRoot(document.getElementById('root')).render(renderApp())
      hideBootLoader()
    })
} else {
  // Fast Path: Instant paint first, initialize MSAL asynchronously in background
  createRoot(document.getElementById('root')).render(renderApp())
  hideBootLoader()
  if (msalInstance) {
    msalInstance.initialize().catch((err) => {
      console.warn('Background MSAL initialization warning:', err)
    })
  }
}
