/**
 * Entry point: mounts <App/> inside the providers every page relies on.
 *
 *   BrowserRouter  - URL-based routing (React Router v6)
 *   AuthProvider   - Supabase session + Mongo profile (Context)
 *   ToastProvider  - app-wide notifications (Context)
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
// Fonts are self-hosted in public/fonts and declared in global.css
// (Instrument Serif + Manrope, the same pair as the landing page).
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
