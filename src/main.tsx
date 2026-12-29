import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { demarrerNavigation } from './navigation'
import { ouvrirApp } from './ouverture'
import './style.css'

demarrerNavigation()
ouvrirApp()

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
