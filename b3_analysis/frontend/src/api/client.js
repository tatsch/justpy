import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getCompanies = (q) =>
  api.get('/companies', { params: { q, limit: 100 } }).then((r) => r.data)

export const getMetrics = () =>
  api.get('/financials/metrics').then((r) => r.data)

export const getTimeSeries = (cnpj, metric) =>
  api.get(`/financials/timeseries/${cnpj}/${metric}`).then((r) => r.data)

export const compareCompanies = (metric, cnpjs) =>
  api.get(`/financials/compare/${metric}`, { params: { cnpjs: cnpjs.join(',') } }).then((r) => r.data)

export const getCompanySummary = (cnpj) =>
  api.get(`/financials/summary/${cnpj}`).then((r) => r.data)

export const getNews = (params) =>
  api.get('/news', { params }).then((r) => r.data)

export const fetchCompanyNews = (cnpj) =>
  api.post(`/news/fetch/${cnpj}`).then((r) => r.data)

export const getNewsStats = () =>
  api.get('/news/stats').then((r) => r.data)

export const syncCVM = (years, report_type = 'DFP') =>
  api.post('/sync/cvm', { years, report_type }).then((r) => r.data)

export const syncNews = () =>
  api.post('/sync/news').then((r) => r.data)
