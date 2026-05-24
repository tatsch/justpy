import React, { useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Home from './components/Home'
import CompanyView from './components/CompanyView'
import Comparison from './components/Comparison'
import NewsPage from './components/NewsPage'
import SyncPanel from './components/SyncPanel'

const NAV = [
  { to: '/', label: 'Dashboard', exact: true },
  { to: '/comparison', label: 'Comparar' },
  { to: '/news', label: 'Notícias' },
  { to: '/sync', label: 'Sincronizar' },
]

function NavBar() {
  return (
    <nav className="bg-surface-card border-b border-slate-700 px-6 py-3 flex items-center gap-8">
      <span className="font-bold text-blue-400 text-lg tracking-tight">B3 Analysis</span>
      <div className="flex gap-6">
        {NAV.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `text-sm font-medium transition-colors ${
                isActive ? 'text-blue-400' : 'text-slate-400 hover:text-slate-100'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-surface flex flex-col">
        <NavBar />
        <main className="flex-1 p-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/company/:cnpj" element={<CompanyView />} />
            <Route path="/comparison" element={<Comparison />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/sync" element={<SyncPanel />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
