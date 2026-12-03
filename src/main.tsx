import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { MotionLab } from './app/MotionLab'
import './styles/base.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{new URLSearchParams(location.search).has('motion') ? <MotionLab /> : <App />}</StrictMode>,
)
