import { configureStore, combineReducers } from '@reduxjs/toolkit'
import uiReducer from './uiSlice.js'
import sampleFeatureReducer from '../features/sampleFeature/store/sampleFeatureSlice.js'
import authReducer from '../features/auth/store/authSlice.js'
import userReducer from '../features/userManagement/store/userSlice.js'
import roleReducer from '../features/roleBuilder/store/roleSlice.js'
import notificationsReducer from '../features/notification/store/notificationSlice.js'
import integrationHubReducer from '../features/integrationHub/store/integrationHubSlice.js'
import workspaceReducer from '../features/workspace/store/workspaceSlice.js'
import organizationReducer from '../features/organization/store/organizationSlice.js'
import auditLogReducer from '../features/auditLog/store/auditLogSlice.js'
import issueReportReducer from '../features/issueReport/store/issueReportSlice.js'
import messageTemplateReducer from '../features/messageTemplate/store/messageTemplateSlice.js'
import villaReducer from '../features/villa/store/villaSlice.js'
import amenityReducer from '../features/amenities/store/amenitySlice.js'
import amenityBookingReducer from '../features/amenities/store/amenityBookingSlice.js'
import dashboardReducer from '../features/amenities/store/dashboardSlice.js'
import securityLogReducer from '../features/amenities/store/securityLogSlice.js'
import visitorPassReducer from '../features/visitorManagement/store/visitorPassSlice.js'
import visitorLogReducer from '../features/visitorManagement/store/visitorLogSlice.js'
import blacklistReducer from '../features/visitorManagement/store/blacklistSlice.js'
import noticeBoardReducer from '../features/noticeBoard/store/noticeBoardSlice.js'
import pollReducer from '../features/poll/store/pollSlice.js'
import complaintReducer from '../features/complaints/store/complaintSlice.js'
import complaintSettingsReducer from '../features/complaints/store/complaintSettingsSlice.js'
import billingReducer from '../features/billing/store/billingSlice.js'
import assessmentReducer from '../features/assessment/store/assessmentSlice.js'
import walletReducer from '../features/billing/store/walletSlice.js'
import crmWorkspaceReducer from '../features/crmWorkspace/store/crmSlice.js'
import onboardingWizardReducer from '../features/onboardingWizard/store/onboardingSlice.js'
import platformBillingReducer from '../features/platformBilling/store/platformBillingSlice.js'
import pricingReducer from '../features/pricing/store/pricingSlice.js'
import platformQuoteReducer from '../features/platformQuote/store/platformQuoteSlice.js'
import platformSubscriptionReducer from '../features/platformSubscription/store/platformSubscriptionSlice.js'
import sosReducer from '../features/sos/store/sosSlice.js'
import serverHealthReducer from '../features/serverHealth/store/serverHealthSlice.js'
import config from '../config/config.js'
import { cancelInFlightRequests } from '../services/apiClient.js'

// Redact sensitive credentials before console logging
const sanitizeStateForLog = (state) => {
  if (!state || typeof state !== 'object') return state
  return {
    ...state,
    auth: state.auth
      ? {
          ...state.auth,
          token: state.auth.token ? '***REDACTED***' : null,
          user: state.auth.user
            ? {
                ...state.auth.user,
                password: state.auth.user.password ? '***REDACTED***' : undefined,
              }
            : null,
        }
      : undefined,
  }
}

// Custom lightweight state logger middleware for development mode
const stateLoggerMiddleware = (store) => (next) => (action) => {
  console.group(`Action: ${action.type}`)
  console.log(
    '%cPrev State:',
    'color: #9E9E9E; font-weight: bold;',
    sanitizeStateForLog(store.getState()),
  )
  console.log('%cAction:', 'color: #03A9F4; font-weight: bold;', action)
  const result = next(action)
  console.log(
    '%cNext State:',
    'color: #4CAF50; font-weight: bold;',
    sanitizeStateForLog(store.getState()),
  )
  console.groupEnd()
  return result
}

const isDev = config.isDev

const appReducer = combineReducers({
  ui: uiReducer,
  sampleFeature: sampleFeatureReducer,
  auth: authReducer,
  userManagement: userReducer,
  roleBuilder: roleReducer,
  notifications: notificationsReducer,
  integrationHub: integrationHubReducer,
  workspace: workspaceReducer,
  organization: organizationReducer,
  auditLog: auditLogReducer,
  issueReport: issueReportReducer,
  messageTemplate: messageTemplateReducer,
  villa: villaReducer,
  amenities: amenityReducer,
  amenityBooking: amenityBookingReducer,
  amenitiesDashboard: dashboardReducer,
  securityLogs: securityLogReducer,
  visitorPass: visitorPassReducer,
  visitorLog: visitorLogReducer,
  blacklist: blacklistReducer,
  noticeBoard: noticeBoardReducer,
  poll: pollReducer,
  complaints: complaintReducer,
  complaintSettings: complaintSettingsReducer,
  billing: billingReducer,
  assessment: assessmentReducer,
  wallet: walletReducer,
  crmWorkspace: crmWorkspaceReducer,
  onboardingWizard: onboardingWizardReducer,
  platformBilling: platformBillingReducer,
  pricing: pricingReducer,
  platformQuote: platformQuoteReducer,
  platformSubscription: platformSubscriptionReducer,
  sos: sosReducer,
  serverHealth: serverHealthReducer,
})

// Root reducer to handle global resets for tenant isolation
const rootReducer = (state, action) => {
  // Wipe all sensitive and tenant state on user logout
  // performLogout dispatches auth/logout itself. Resetting again on its fulfilled action would recreate the module-load auth state.
  if (action.type === 'auth/logout') {
    cancelInFlightRequests('User logged out')
    state = {
      ui: state?.ui,
    }
  } else if (
    // Wipe all tenant-scoped feature data when switching tenant or workspace context
    action.type === 'workspace/setActiveWorkspace' ||
    action.type === 'auth/switchWorkspaceContext/fulfilled' ||
    action.type === 'auth/switchWorkspaceContext/pending' ||
    action.type === 'workspace/clearWorkspace'
  ) {
    cancelInFlightRequests('Tenant context switched')
    // Keep auth state (tokens), ui (theme/sidebar), and workspace metadata, but reset all feature slices to clean initialState
    state = {
      auth: state?.auth,
      ui: state?.ui,
      workspace: state?.workspace,
    }
  }
  return appReducer(state, action)
}

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) => {
    const middlewares = getDefaultMiddleware()
    if (isDev) {
      middlewares.push(stateLoggerMiddleware)
    }
    return middlewares
  },
  devTools: isDev,
})

export default store
