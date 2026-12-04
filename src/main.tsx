import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { PolicyPages } from './components/PolicyPages'
import './index.css'
import { registerServiceWorker } from './serviceWorkerRegistration'

const page = window.location.pathname.replace(/\/$/, '')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {page === '/privacy' || page === '/terms' ? <PolicyPages page={page === '/privacy' ? 'privacy' : 'terms'} /> : <App />}
  </React.StrictMode>,
)

// Register Progressive Web App Service Worker for offline support & home screen install
registerServiceWorker()

