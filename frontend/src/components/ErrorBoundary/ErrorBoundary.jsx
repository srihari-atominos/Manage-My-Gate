import React from 'react'
import logger from '../../utils/logger.js'
import config from '../../config/config.js'
import { reportWebCrash } from '../../utils/crashReporter.js'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo })
    // Log crash details using the environment-aware logger
    logger.error('React Component Crash:', error, errorInfo)
    reportWebCrash(error, { source: 'error_boundary', fatal: true })
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={styles.container}>
          <div style={styles.glassCard}>
            <div style={styles.iconContainer}>
              <svg
                style={styles.icon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>

            <h1 style={styles.title}>Oops! Something went wrong</h1>
            <p style={styles.subtitle}>
              The application encountered an unexpected error. We have logged this issue and our
              team is investigating.
            </p>

            <div style={styles.buttonContainer}>
              <button onClick={this.handleReload} style={styles.reloadButton}>
                Reload Application
              </button>
            </div>

            {/* Developer Details Accordion */}
            {config.isDev && (
              <details style={styles.details}>
                <summary style={styles.summary}>Technical details for developers</summary>
                <div style={styles.detailsContent}>
                  <p style={styles.errorText}>
                    <strong>Error:</strong> {this.state.error && this.state.error.toString()}
                  </p>
                  {this.state.errorInfo && (
                    <pre style={styles.stackTrace}>{this.state.errorInfo.componentStack}</pre>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Theme colours with fixed fallbacks, because the theme itself may be what failed to load.
const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    padding: '24px',
    backgroundColor: 'var(--nahom-canvas, #fffaf6)',
    color: 'var(--nahom-text, #252b35)',
    fontFamily: "Outfit, system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
  glassCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '100%',
    maxWidth: '480px',
    padding: '32px 28px',
    border: '1px solid var(--nahom-border, #f0e5dc)',
    borderRadius: '18px',
    backgroundColor: 'var(--nahom-surface, #ffffff)',
    boxShadow: '0 28px 56px -22px rgba(16, 29, 53, 0.26)',
    textAlign: 'center',
  },
  iconContainer: {
    display: 'grid',
    placeItems: 'center',
    width: '52px',
    height: '52px',
    marginBottom: '16px',
    borderRadius: '16px',
    backgroundColor: 'var(--nahom-primary-tint, #fdf1ea)',
  },
  icon: { width: '26px', height: '26px', color: '#d66b32' },
  title: {
    margin: '0 0 8px',
    color: 'var(--nahom-heading, #101d35)',
    fontSize: '22px',
    fontWeight: 600,
  },
  subtitle: {
    margin: '0 0 20px',
    color: 'var(--nahom-text-muted, #666d7a)',
    fontSize: '15px',
    lineHeight: 1.6,
  },
  buttonContainer: { marginBottom: '12px' },
  reloadButton: {
    padding: '10px 20px',
    border: 0,
    borderRadius: '10px',
    backgroundColor: '#d66b32',
    color: '#ffffff',
    font: 'inherit',
    fontSize: '15px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  details: {
    width: '100%',
    marginTop: '8px',
    border: '1px solid var(--nahom-border, #f0e5dc)',
    borderRadius: '10px',
    textAlign: 'left',
  },
  summary: {
    padding: '10px 14px',
    color: 'var(--nahom-text-muted, #666d7a)',
    fontSize: '13px',
    cursor: 'pointer',
  },
  detailsContent: { padding: '0 14px 14px', fontSize: '13px' },
  errorText: { margin: '8px 0', color: 'var(--nahom-error, #c0362c)', wordBreak: 'break-word' },
  stackTrace: {
    maxHeight: '160px',
    margin: 0,
    padding: '10px',
    overflow: 'auto',
    borderRadius: '8px',
    backgroundColor: 'var(--nahom-surface-muted, #fdf7f2)',
    color: 'var(--nahom-text, #252b35)',
    fontSize: '12px',
    whiteSpace: 'pre-wrap',
  },
}

export default ErrorBoundary
