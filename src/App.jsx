import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Gate from './pages/Gate'
import Shell from './ui/Shell'
import { ToastHost } from './ui/bits'
import Home from './pages/Home'

const L = (f, name = 'default') => { const C = lazy(() => f().then((m) => ({ default: m[name] }))); return <C /> }
const ops = () => import('./pages/Operations'), tech = () => import('./pages/Tech'), clients = () => import('./pages/Clients'), admin = () => import('./pages/Admin'), presta = () => import('./pages/Providers'), money = () => import('./pages/Money'), kbis = () => import('./pages/Kbis')

export default function App() {
  return <ToastHost><BrowserRouter><Gate><Shell><Suspense fallback={<div className="page"><div className="skeleton" /></div>}><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/alertes" element={L(tech, 'Alerts')} />
    <Route path="/clients" element={L(clients, 'Clients')} />
    <Route path="/clients/:kind/:id" element={L(clients, 'Client')} />
    <Route path="/prestataires" element={L(presta, 'Providers')} />
    <Route path="/kbis" element={L(kbis, 'Kbis')} />
    <Route path="/signalements" element={L(presta, 'Reports')} />
    <Route path="/signalements/:id" element={L(presta, 'Report')} />
    <Route path="/contenus" element={L(ops, 'Content')} />
    <Route path="/reservations" element={L(ops, 'Reservations')} />
    <Route path="/boite" element={L(ops, 'Inbox')} />
    <Route path="/boost" element={L(money, 'Boost')} />
    <Route path="/noya-plus" element={L(money, 'NoyaPlus')} />
    <Route path="/noya-plus/:id" element={L(money, 'Appeal')} />
    <Route path="/couts" element={L(money, 'Costs')} />
    <Route path="/technique" element={L(tech, 'Tech')} />
    <Route path="/plantages" element={L(tech, 'Crashes')} />
    <Route path="/plantages/:id" element={L(tech, 'Crash')} />
    <Route path="/reglages" element={L(admin, 'Settings')} />
    <Route path="/journal" element={L(admin, 'Audit')} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense></Shell></Gate></BrowserRouter></ToastHost>
}
