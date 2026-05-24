import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMetrics, getTimeSeries, compareCompanies } from '../api/client'
import CompanySearch from './CompanySearch'
import TimeSeriesChart from './TimeSeriesChart'
import ComparisonBarChart from './ComparisonBarChart'

const CHART_MODES = [
  { key: 'bar', label: 'Comparação atual' },
  { key: 'area', label: 'Evolução histórica' },
]

export default function Comparison() {
  const [companies, setCompanies] = useState([])
  const [selectedMetric, setSelectedMetric] = useState('receita_liquida')
  const [chartMode, setChartMode] = useState('bar')

  const { data: metrics = [] } = useQuery({ queryKey: ['metrics'], queryFn: getMetrics })

  const metricLabel = metrics.find((m) => m.key === selectedMetric)?.label ?? selectedMetric

  // Fetch time series for each selected company
  const seriesQueries = companies.map((c) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useQuery({
      queryKey: ['timeseries', c.cnpj, selectedMetric],
      queryFn: () => getTimeSeries(c.cnpj, selectedMetric),
      enabled: chartMode === 'area',
    })
  )

  const seriesData = seriesQueries.map((q) => q.data).filter(Boolean)

  // Comparison (latest value per company)
  const { data: barData = [] } = useQuery({
    queryKey: ['compare', selectedMetric, companies.map((c) => c.cnpj).join(',')],
    queryFn: () => compareCompanies(selectedMetric, companies.map((c) => c.cnpj)),
    enabled: companies.length > 0 && chartMode === 'bar',
  })

  const addCompany = (c) => {
    if (companies.length >= 6) return
    if (companies.find((x) => x.cnpj === c.cnpj)) return
    setCompanies((prev) => [...prev, c])
  }

  const removeCompany = (cnpj) => setCompanies((prev) => prev.filter((c) => c.cnpj !== cnpj))

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100 mb-1">Comparar Empresas</h1>
        <p className="text-slate-400 text-sm">Selecione até 6 empresas e qualquer métrica para comparar</p>
      </div>

      {/* Controls */}
      <div className="bg-surface-card rounded-xl border border-slate-700 p-5 space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <CompanySearch
            onSelect={addCompany}
            selectedCnpjs={companies.map((c) => c.cnpj)}
            placeholder="Adicionar empresa..."
          />
          <span className="text-slate-500 text-sm">{companies.length}/6 selecionadas</span>
        </div>

        {/* Selected companies */}
        {companies.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {companies.map((c, i) => (
              <span
                key={c.cnpj}
                className="flex items-center gap-2 bg-blue-600/20 border border-blue-500/30 text-blue-300 text-xs px-3 py-1 rounded-full"
              >
                <span className="inline-block w-2 h-2 rounded-full" style={{ background: ['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899'][i] }} />
                {c.name}
                {c.ticker && <span className="text-blue-400 font-mono">({c.ticker})</span>}
                <button onClick={() => removeCompany(c.cnpj)} className="text-blue-400 hover:text-red-400 ml-1">×</button>
              </span>
            ))}
          </div>
        )}

        {/* Metric selector */}
        <div>
          <p className="text-xs text-slate-500 mb-2 uppercase tracking-wide">Métrica</p>
          <div className="flex gap-2 flex-wrap">
            {metrics.map((m) => (
              <button
                key={m.key}
                onClick={() => setSelectedMetric(m.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedMetric === m.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chart mode */}
        <div className="flex gap-2">
          {CHART_MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => setChartMode(m.key)}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                chartMode === m.key
                  ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                  : 'border-slate-600 text-slate-400 hover:border-slate-500'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      {companies.length === 0 ? (
        <div className="bg-surface-card rounded-xl border border-dashed border-slate-600 p-16 text-center">
          <p className="text-slate-400">Adicione ao menos uma empresa para começar a comparar</p>
        </div>
      ) : (
        <div className="bg-surface-card rounded-xl border border-slate-700 p-5">
          <h2 className="text-base font-semibold text-slate-100 mb-5">
            {metricLabel}
            {chartMode === 'bar' && barData[0] && (
              <span className="text-slate-500 font-normal text-sm ml-2">· {barData[0].period_end}</span>
            )}
          </h2>
          {chartMode === 'area' ? (
            <TimeSeriesChart series={seriesData} metricLabel={metricLabel} />
          ) : (
            <ComparisonBarChart data={barData} metricLabel={metricLabel} />
          )}
        </div>
      )}
    </div>
  )
}
