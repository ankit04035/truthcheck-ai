import axios from 'axios'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api' })

export const predictNews = (payload) => api.post('/predict', payload)
export const getHistory = () => api.get('/history')
export const saveHistory = (payload) => api.post('/history', payload)
export const deleteHistory = (id) => api.delete(`/history/${id}`)
export const clearHistory = () => api.delete('/history')
export const getMetrics = () => api.get('/metrics')
export const getModelInfo = () => api.get('/model-info')
