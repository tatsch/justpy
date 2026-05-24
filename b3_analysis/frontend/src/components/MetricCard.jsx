import React from 'react'

function fmt(value) {
  if (value == null) return '—'
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return value.toLocaleString('pt-BR')
}

export default function MetricCard({ label, value, unit, period, trend }) {
  const isPositive = trend > 0
  const isNegative = trend < 0
  return (
    <div className="bg-surface-card rounded-xl p-4 border border-slate-700">
      <p className="text-slate-400 text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-100">
        R$ {fmt(value)}
        <span className="text-xs text-slate-500 font-normal ml-1">{unit}</span>
      </p>
      {period && <p className="text-slate-500 text-xs mt-1">{period}</p>}
      {trend != null && (
        <p className={`text-xs mt-1 font-medium ${isPositive ? 'text-green-400' : isNegative ? 'text-red-400' : 'text-slate-400'}`}>
          {isPositive ? '▲' : isNegative ? '▼' : '—'} {Math.abs(trend).toFixed(1)}% vs anterior
        </p>
      )}
    </div>
  )
}
