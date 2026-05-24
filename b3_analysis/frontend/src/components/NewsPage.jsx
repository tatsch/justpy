import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getNews, getNewsStats } from '../api/client'
import NewsCard from './NewsCard'

const SENTIMENTS = [
  { key: '', label: 'Todas' },
  { key: 'positive', label: '▲ Positivas' },
  { key: 'negative', label: '▼ Negativas' },
  { key: 'neutral', label: '● Neutras' },
]

export default function NewsPage() {
  const [sentiment, setSentiment] = useState('')
  const [company, setCompany] = useState('')

  const { data: stats } = useQuery({ queryKey: ['news-stats'], queryFn: getNewsStats })

  const { data: news = [], isLoading } = useQuery({
    queryKey: ['news', sentiment, company],
    queryFn: () => getNews({ sentiment: sentiment || undefined, limit: 100 }),
  })

  const filtered = company
    ? news.filter((n) => n.company_name.toLowerCase().includes(company.toLowerCase()))
    : news

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Notícias do Mercado</h1>
          <p className="text-slate-400 text-sm">Análise de sentimento automática · Google News</p>
        </div>

        {/* Sentiment summary */}
        {stats && (
          <div className="flex gap-3 text-sm">
            <SentimentPill count={stats.positive} label="Positivas" color="green" />
            <SentimentPill count={stats.negative} label="Negativas" color="red" />
            <SentimentPill count={stats.neutral} label="Neutras" color="slate" />
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex gap-2">
          {SENTIMENTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSentiment(s.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                sentiment === s.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-surface-card border border-slate-600 text-slate-400 hover:border-slate-500'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Filtrar por empresa..."
          className="bg-surface-card border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 w-48"
        />
      </div>

      {/* News grid */}
      {isLoading ? (
        <div className="text-slate-400 text-center py-12">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="text-slate-500 text-center py-12">Nenhuma notícia encontrada.</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <NewsCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}

function SentimentPill({ count, label, color }) {
  const colors = {
    green: 'bg-green-500/10 text-green-400 border-green-500/30',
    red: 'bg-red-500/10 text-red-400 border-red-500/30',
    slate: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
  }
  return (
    <div className={`border rounded-full px-3 py-1 text-xs font-medium ${colors[color]}`}>
      {count} {label}
    </div>
  )
}
