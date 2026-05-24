import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getCompanySummary, getTimeSeries, getNews, fetchCompanyNews, getMetrics } from '../api/client'
import MetricCard from './MetricCard'
import TimeSeriesChart from './TimeSeriesChart'
import NewsCard from './NewsCard'

export default function CompanyView() {
  const { cnpj } = useParams()
  const qc = useQueryClient()
  const [selectedMetric, setSelectedMetric] = useState('receita_liquida')

  const { data: summary = {}, isLoading: loadingSummary } = useQuery({
    queryKey: ['summary', cnpj],
    queryFn: () => getCompanySummary(cnpj),
  })

  const { data: metrics = [] } = useQuery({
    queryKey: ['metrics'],
    queryFn: getMetrics,
  })

  const { data: series } = useQuery({
    queryKey: ['timeseries', cnpj, selectedMetric],
    queryFn: () => getTimeSeries(cnpj, selectedMetric),
    enabled: !!selectedMetric,
  })

  const { data: news = [] } = useQuery({
    queryKey: ['news', cnpj],
    queryFn: () => getNews({ cnpj, limit: 20 }),
  })

  const fetchMut = useMutation({
    mutationFn: () => fetchCompanyNews(cnpj),
    onSuccess: () => qc.invalidateQueries(['news', cnpj]),
  })

  const companyName = summary[Object.keys(summary)[0]]?.label ? null : Object.values(summary)[0]
  const name = series?.company_name ?? cnpj

  if (loadingSummary) return <div className="text-slate-400 p-8">Carregando...</div>

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{name}</h1>
          <p className="text-slate-500 text-sm font-mono">{cnpj}</p>
        </div>
        <button
          onClick={() => fetchMut.mutate()}
          disabled={fetchMut.isPending}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {fetchMut.isPending ? 'Buscando...' : 'Buscar Notícias'}
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {Object.entries(summary).map(([key, data]) => (
          <MetricCard
            key={key}
            label={data.label}
            value={data.value_scaled}
            unit={data.unit}
            period={data.period_end}
          />
        ))}
      </div>

      {/* Time series */}
      <div className="bg-surface-card rounded-xl border border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h2 className="text-base font-semibold text-slate-100">Evolução Histórica</h2>
          <div className="flex gap-2 flex-wrap">
            {metrics.map((m) => (
              <button
                key={m.key}
                onClick={() => setSelectedMetric(m.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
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
        <TimeSeriesChart series={series ? [series] : []} />
      </div>

      {/* News */}
      <div>
        <h2 className="text-base font-semibold text-slate-100 mb-4">
          Notícias ({news.length})
        </h2>
        {news.length === 0 ? (
          <div className="text-slate-500 text-sm text-center py-8">
            Nenhuma notícia. Clique em "Buscar Notícias" para carregar.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {news.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
