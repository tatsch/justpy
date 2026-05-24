import React from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

function fmtValue(v) {
  const abs = Math.abs(v)
  if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)}B`
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${(v / 1_000).toFixed(0)}K`
  return v.toLocaleString('pt-BR')
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-xs">
      <p className="text-slate-400 mb-2">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-medium">
          {p.name}: R$ {fmtValue(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function TimeSeriesChart({ series = [], metricLabel = '' }) {
  if (!series.length) return <div className="text-slate-500 text-sm text-center py-12">Sem dados</div>

  // Merge all series into a unified timeline keyed by period_end
  const allPeriods = [...new Set(series.flatMap((s) => s.points.map((p) => p.period_end)))].sort()
  const data = allPeriods.map((period) => {
    const point = { period }
    series.forEach((s) => {
      const found = s.points.find((p) => p.period_end === period)
      point[s.company_name] = found ? found.value_scaled : null
    })
    return point
  })

  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 10 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.cnpj} id={`grad${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0.3} />
              <stop offset="95%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis
          dataKey="period"
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          tickFormatter={(v) => format(new Date(v), 'MMM yy', { locale: ptBR })}
        />
        <YAxis
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          tickFormatter={(v) => fmtValue(v)}
          width={70}
        />
        <Tooltip content={<CustomTooltip />} />
        {series.length > 1 && <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />}
        {series.map((s, i) => (
          <Area
            key={s.cnpj}
            type="monotone"
            dataKey={s.company_name}
            stroke={COLORS[i % COLORS.length]}
            fill={`url(#grad${i})`}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
