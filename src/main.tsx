import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { MotionLab } from './app/MotionLab'
import './styles/base.css'

const query = new URLSearchParams(location.search)
const FieldLab = lazy(() => import('./app/FieldLab').then(({ FieldLab }) => ({ default: FieldLab })))
const NightApp = lazy(() => import('./app/night/NightApp').then(({NightApp})=>({default:NightApp})))
const Screen = query.has('field') || query.has('sheep') ? FieldLab : query.has('motion') ? MotionLab : query.has('probe') ? App : NightApp
createRoot(document.getElementById('root')!).render(
  <StrictMode><Suspense fallback={null}><Screen /></Suspense></StrictMode>,
)
