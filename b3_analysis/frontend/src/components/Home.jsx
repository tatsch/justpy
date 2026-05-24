import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { getCompanies, getNewsStats, getNews } from '../api/client'
import CompanySearch from './CompanySearch'
import NewsCard from './NewsCard'

export default function Home() {
  const navigate = useNavigate()

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => getCompanies(),
  })

  const { data: stats } = useQuery({
    queryKey: ['news-stats'],
    queryFn: getNewsStats,
  })

  const { data: latestNews = [] } = useQuery({
    queryKey: ['news', 'latest'],
    queryFn: () => getNews({ limit: 6 }),
  })

  const handleCompanySelect = (company) => {
    navigate(`/company/${company.cnpj}`)
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Hero */}
      <div className="text-center py-8">
        <h1 className="text-3xl font-bold text-slate-100 mb-2">Análise Financeira B3</h1>
        <p className="text-slate-400">Dados oficiais da CVM · Notícias com análise de sentimento</p>
      </div>

      {/* Search */}
      <div className="flex justify-center">
        <CompanySearch onSelect={handleCompanySelect} placeholder="Buscar empresa na B3..." />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Empresas" value={companies.length} color="blue" />
        <StatCard label="Notícias" value={stats?.total ?? 0} color="purple" />
        <StatCard label="Positivas" value={stats?.positive ?? 0} color="green" />
        <StatCard label="Negativas" value={stats?.negative ?? 0} color="red" />
      </div>

      {/* Recent news */}
      {latestNews.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-100">Últimas Notícias</h2>
            <Link to="/news" className="text-sm text-blue-400 hover:text-blue-300">Ver todas →</Link>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {latestNews.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Company list */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-100">Empresas Disponíveis</h2>
          <Link to="/comparison" className="text-sm text-blue-400 hover:text-blue-300">Comparar →</Link>
        </div>
        {companies.length === 0 ? (
          <div className="bg-surface-card rounded-xl border border-dashed border-slate-600 p-8 text-center">
            <p className="text-slate-400 mb-3">Nenhum dado carregado ainda.</p>
            <Link to="/sync" className="text-blue-400 text-sm hover:underline">Sincronize os dados da CVM →</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {companies.slice(0, 20).map((c) => (
              <Link
                key={c.cnpj}
                to={`/company/${c.cnpj}`}
                className="bg-surface-card rounded-lg border border-slate-700 hover:border-blue-500/50 p-3 transition-all"
              >
                <p className="text-sm font-medium text-slate-100 truncate">{c.name}</p>
                {c.ticker && <p className="text-xs text-blue-400 font-mono">{c.ticker}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function StatCard({ label, value, color }) {
  const colors = {
    blue: 'text-blue-400',
    green: 'text-green-400',
    red: 'text-red-400',
    purple: 'text-purple-400',
  }
  return (
    <div className="bg-surface-card rounded-xl border border-slate-700 p-4 text-center">
      <p className={`text-2xl font-bold ${colors[color]}`}>{value.toLocaleString('pt-BR')}</p>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
    </div>
  )
}
