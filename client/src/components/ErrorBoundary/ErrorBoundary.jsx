import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#F7F4ED',
            padding: '24px 16px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 440,
              backgroundColor: '#ffffff',
              border: '1px solid #E4E0D8',
              borderRadius: 12,
              padding: '32px 24px',
              boxShadow: '0 4px 20px rgba(16, 45, 74, 0.06)',
            }}
          >
            <h2 style={{ color: '#102D4A', margin: '0 0 8px', fontSize: '1.4rem' }}>
              Something went wrong
            </h2>
            <p style={{ color: '#586678', fontSize: '0.925rem', margin: '0 0 16px' }}>
              The application encountered an unexpected error while loading.
            </p>
            <div
              style={{
                backgroundColor: '#FEE4E2',
                border: '1px solid #FECDCA',
                color: '#B42318',
                padding: '12px',
                borderRadius: 8,
                fontSize: '0.85rem',
                fontFamily: 'monospace',
                wordBreak: 'break-word',
                marginBottom: 20,
              }}
            >
              {this.state.error?.message || String(this.state.error)}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/login';
                }}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  backgroundColor: '#102D4A',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                Go to Sign in
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  padding: '10px 16px',
                  backgroundColor: '#FFFFFF',
                  color: '#102D4A',
                  border: '1px solid #E4E0D8',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
