import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { TemaProvider } from './app/TemaContext'
import App from './App.jsx'
import { configurarInterceptorFetch } from './data/apiAuth'
import './assets/styles/index.css'

// Activa el interceptor global para inyectar automáticamente el token JWT y manejar auto-refresh
configurarInterceptorFetch()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TemaProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </TemaProvider>
  </React.StrictMode>,
)