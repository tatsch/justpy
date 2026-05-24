import React, { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { syncCVM, syncNews } from '../api/client'

const CURRENT_YEAR = new Date().getFullYear()
const DEFAULT_YEARS = [CURRENT_YEAR - 2, CURRENT_YEAR - 1, CURRENT_YEAR]

export default function SyncPanel() {
  const [years, setYears] = useState(DEFAULT_YEARS)
  const [reportType, setReportType] = useState('DFP')
  const [messages, setMessages] = useState([])

  const addMsg = (text, type = 'info') =>
    setMessages((prev) => [...prev, { text, type, ts: Date.now() }])

  const cvmMut = useMutation({
    mutationFn: () => syncCVM(years, reportType),
    onSuccess: (d) => addMsg(`CVM sync iniciado para ${d.years.join(', ')} (${d.report_type}). Processando em background...`, 'success'),
    onError: (e) => addMsg(`Erro: ${e.message}`, 'error'),
  })

  const newsMut = useMutation({
    mutationFn: syncNews,
    onSuccess: () => addMsg('Sync de notícias iniciado. Pode levar alguns minutos...', 'success'),
    onError: (e) => addMsg(`Erro: ${e.message}`, 'error'),
  })

  const toggleYear = (y) =>
    setYears((prev) => prev.includes(y) ? prev.filter((x) => x !== y) : [...prev, y].sort())

  const availableYears = Array.from({ length: 8 }, (_, i) => CURRENT_YEAR - i)

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Sincronizar Dados</h1>
        <p className="text-slate-400 text-sm mt-1">Baixe os dados financeiros da CVM e busque notícias</p>
      </div>

      {/* CVM Sync */}
      <div className="bg-surface-card rounded-xl border border-slate-700 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-100">Dados CVM (Balanços)</h2>
        <p className="text-xs text-slate-400">Fonte oficial: dados.cvm.gov.br · Demonstrações financeiras padronizadas</p>

        <div>
          <p className="text-xs text-slate-500 mb-2 uppercase tracking-wide">Tipo de Relatório</p>
          <div className="flex gap-2">
            {['DFP', 'ITR'].map((t) => (
              <button
                key={t}
                onClick={() => setReportType(t)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
                  reportType === t
                    ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                    : 'border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                {t === 'DFP' ? 'DFP — Anual' : 'ITR — Trimestral'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs text-slate-500 mb-2 uppercase tracking-wide">Anos</p>
          <div className="flex gap-2 flex-wrap">
            {availableYears.map((y) => (
              <button
                key={y}
                onClick={() => toggleYear(y)}
                className={`px-3 py-1 rounded-lg text-sm transition-colors border ${
                  years.includes(y)
                    ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                    : 'border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => cvmMut.mutate()}
          disabled={cvmMut.isPending || years.length === 0}
          className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-lg transition-colors"
        >
          {cvmMut.isPending ? 'Iniciando...' : `Baixar ${reportType} (${years.join(', ')})`}
        </button>
      </div>

      {/* News Sync */}
      <div className="bg-surface-card rounded-xl border border-slate-700 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-100">Notícias</h2>
        <p className="text-xs text-slate-400">Busca notícias de todas as empresas com ticker cadastrado · Google News RSS</p>
        <p className="text-xs text-slate-500">O sync automático ocorre todos os dias às 08:00.</p>

        <button
          onClick={() => newsMut.mutate()}
          disabled={newsMut.isPending}
          className="w-full py-2.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 font-medium rounded-lg transition-colors"
        >
          {newsMut.isPending ? 'Iniciando...' : 'Buscar Notícias Agora'}
        </button>
      </div>

      {/* Log */}
      {messages.length > 0 && (
        <div className="bg-surface-card rounded-xl border border-slate-700 p-4 space-y-2">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Log</p>
          {messages.map((m) => (
            <p
              key={m.ts}
              className={`text-sm ${
                m.type === 'success' ? 'text-green-400' : m.type === 'error' ? 'text-red-400' : 'text-slate-400'
              }`}
            >
              {m.text}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
