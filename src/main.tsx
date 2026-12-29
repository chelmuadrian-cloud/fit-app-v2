import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { bloquerAppuiLong } from './appui-long'
import { demarrerNavigation } from './navigation'
import { ouvrirApp } from './ouverture'
import './style.css'

demarrerNavigation()
bloquerAppuiLong()
ouvrirApp()

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
