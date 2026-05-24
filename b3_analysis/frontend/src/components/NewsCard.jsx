import React from 'react'
import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const SENTIMENT_STYLES = {
  positive: {
    badge: 'bg-green-500/20 text-green-400 border border-green-500/30',
    bar: 'bg-green-500',
    icon: '▲',
    label: 'Positivo',
  },
  negative: {
    badge: 'bg-red-500/20 text-red-400 border border-red-500/30',
    bar: 'bg-red-500',
    icon: '▼',
    label: 'Negativo',
  },
  neutral: {
    badge: 'bg-slate-500/20 text-slate-400 border border-slate-500/30',
    bar: 'bg-slate-500',
    icon: '●',
    label: 'Neutro',
  },
}

function timeAgo(dt) {
  if (!dt) return ''
  try {
    return formatDistanceToNow(new Date(dt), { locale: ptBR, addSuffix: true })
  } catch {
    return ''
  }
}

export default function NewsCard({ item }) {
  const style = SENTIMENT_STYLES[item.sentiment] || SENTIMENT_STYLES.neutral
  const score = item.sentiment_score ?? 0
  const barWidth = Math.min(Math.abs(score) * 100, 100)

  return (
    <a
      href={item.link}
      target="_blank"
      rel="noopener noreferrer"
      className="block bg-surface-card rounded-xl border border-slate-700 hover:border-slate-500 transition-all p-4 group"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="text-sm font-medium text-slate-100 group-hover:text-blue-300 transition-colors leading-snug">
          {item.title}
        </h3>
        <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${style.badge}`}>
          {style.icon} {style.label}
        </span>
      </div>

      {item.summary && (
        <p className="text-xs text-slate-400 mb-3 leading-relaxed">{item.summary}</p>
      )}

      {/* Sentiment intensity bar */}
      <div className="h-1 rounded-full bg-slate-700 mb-3 overflow-hidden">
        <div className={`h-full rounded-full ${style.bar} transition-all`} style={{ width: `${barWidth}%` }} />
      </div>

      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="font-medium text-slate-400">{item.company_name}</span>
        {item.company_ticker && (
          <span className="text-blue-400 font-mono">{item.company_ticker}</span>
        )}
        <span>·</span>
        <span>{item.source}</span>
        <span>·</span>
        <span>{timeAgo(item.published_at)}</span>
      </div>
    </a>
  )
}
