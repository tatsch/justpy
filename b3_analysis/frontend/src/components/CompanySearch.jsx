import React, { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCompanies } from '../api/client'

export default function CompanySearch({ onSelect, placeholder = 'Buscar empresa...', selectedCnpjs = [] }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  const { data: companies = [] } = useQuery({
    queryKey: ['companies', q],
    queryFn: () => getCompanies(q || undefined),
    enabled: open,
  })

  const filtered = companies.filter((c) => !selectedCnpjs.includes(c.cnpj))

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSelect = (company) => {
    onSelect(company)
    setQ('')
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative w-full max-w-sm">
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="w-full bg-surface-card border border-slate-600 rounded-lg px-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full bg-surface-card border border-slate-700 rounded-lg shadow-xl max-h-60 overflow-y-auto">
          {filtered.map((c) => (
            <li
              key={c.cnpj}
              onMouseDown={() => handleSelect(c)}
              className="px-4 py-2 text-sm cursor-pointer hover:bg-surface-hover flex justify-between"
            >
              <span className="text-slate-100">{c.name}</span>
              {c.ticker && <span className="text-blue-400 font-mono text-xs">{c.ticker}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
