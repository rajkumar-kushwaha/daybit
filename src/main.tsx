import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { PolicyPages } from './components/PolicyPages'
import './index.css'
import { registerServiceWorker } from './serviceWorkerRegistration'

const FounderDashboard = lazy(() => import('./components/founder/FounderDashboard').then((module) => ({ default: module.FounderDashboard })))

const page = window.location.pathname.replace(/\/$/, '')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {page === '/privacy' || page === '/terms' ? <PolicyPages page={page === '/privacy' ? 'privacy' : 'terms'} /> : page === '/founder' ? (
      <Suspense fallback={<p role="status" className="p-5">Loading dashboard…</p>}>
        <FounderDashboard />
      </Suspense>
    ) : <App />}
  </React.StrictMode>,
)

// Register Progressive Web App Service Worker for offline support & home screen install
registerServiceWorker()

