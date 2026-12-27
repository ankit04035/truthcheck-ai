import axios from 'axios'

const DEFAULT_DEV_API_URL = 'http://127.0.0.1:8000/api'
const REQUEST_TIMEOUT_MS = 25000

const isLocalHostname = (hostname) => hostname === 'localhost' || hostname === '127.0.0.1'

/**
 * Resolve and validate the FastAPI base URL from VITE_API_URL.
 * Normalizes trailing slashes and ensures a `/api` suffix when only an origin is provided.
 */
export function resolveApiConfig(
  rawValue = import.meta.env?.VITE_API_URL,
  isProd = Boolean(import.meta.env?.PROD),
) {
  const trimmed = (rawValue || '').trim()
  const pageProtocol = typeof window !== 'undefined' ? window.location.protocol : ''
  const pageHostname = typeof window !== 'undefined' ? window.location.hostname : ''
  const pageOrigin = typeof window !== 'undefined' ? window.location.origin : ''

  if (!trimmed) {
    if (isProd) {
      return {
        baseURL: '',
        rawValue: '',
        error:
          'Backend API URL is not configured (VITE_API_URL is missing). Set VITE_API_URL in your Vercel environment variables (for example, https://your-backend.example.com/api) and redeploy.',
      }
    }
    return { baseURL: DEFAULT_DEV_API_URL, rawValue: '', error: null }
  }

  if (trimmed.startsWith('/')) {
    const cleanPath = trimmed.replace(/\/+$/, '') || '/api'
    const normalizedPath = cleanPath.endsWith('/api') ? cleanPath : `${cleanPath}/api`
    return { baseURL: normalizedPath, rawValue: trimmed, error: null }
  }

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return {
      baseURL: trimmed,
      rawValue: trimmed,
      error: `Invalid VITE_API_URL "${trimmed}". Expected a full http(s):// URL such as https://your-backend.example.com/api.`,
    }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      baseURL: trimmed,
      rawValue: trimmed,
      error: `Invalid VITE_API_URL protocol "${parsed.protocol}". Use https:// in production or http:// locally.`,
    }
  }

  if (isProd && isLocalHostname(parsed.hostname) && pageHostname && !isLocalHostname(pageHostname)) {
    return {
      baseURL: trimmed,
      rawValue: trimmed,
      error: `VITE_API_URL points to "${parsed.hostname}", which cannot be reached from "${pageOrigin}". Set VITE_API_URL to your deployed FastAPI HTTPS URL and redeploy.`,
    }
  }

  if (pageProtocol === 'https:' && parsed.protocol === 'http:' && !isLocalHostname(parsed.hostname)) {
    return {
      baseURL: trimmed,
      rawValue: trimmed,
      error: `Mixed-content error: "${pageOrigin}" uses HTTPS, so VITE_API_URL ("${trimmed}") must also use https://.`,
    }
  }

  const cleanPathname = parsed.pathname.replace(/\/+$/, '')
  const normalizedPathname = cleanPathname.endsWith('/api')
    ? cleanPathname
    : `${cleanPathname}/api`
  const baseURL = `${parsed.origin}${normalizedPathname}`

  return { baseURL, rawValue: trimmed, error: null }
}

export const apiConfig = resolveApiConfig()

const api = axios.create({
  baseURL: apiConfig.baseURL || undefined,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (apiConfig.error) {
    const configError = new Error(apiConfig.error)
    configError.code = 'ERR_API_CONFIG'
    configError.isApiConfigError = true
    return Promise.reject(configError)
  }
  return config
})

/**
 * Format Axios or configuration errors into actionable diagnostics showing
 * whether the failure is config, timeout, HTTP 4xx/5xx, offline, or network/CORS.
 */
export function formatApiError(error, action = 'Request failed') {
  if (!error) return `${action}: Unknown error.`

  if (error.isApiConfigError || error.code === 'ERR_API_CONFIG') {
    return `${action}: ${error.message}`
  }

  const target = apiConfig.baseURL || '(unconfigured VITE_API_URL)'

  if (
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT' ||
    /timeout/i.test(error.message || '')
  ) {
    return `${action}: Request to ${target} timed out after ${REQUEST_TIMEOUT_MS / 1000}s. The backend may be cold-starting or unreachable.`
  }

  if (error.response) {
    const { status, statusText, data } = error.response
    const detail =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((item) => item?.msg || JSON.stringify(item)).join('; ')
          : typeof data?.message === 'string'
            ? data.message
            : ''

    if (status >= 500) {
      return `${action}: Backend server error (HTTP ${status}${statusText ? ` ${statusText}` : ''})${detail ? ` — ${detail}` : ''}.`
    }
    return `${action}: ${detail || `HTTP ${status}${statusText ? ` ${statusText}` : ''}`}`
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return `${action}: Your browser is offline. Check your internet connection and try again.`
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'this origin'
  const reason = error.code ? `${error.code}: ${error.message}` : error.message || 'No response received'
  return `${action}: Network or CORS error reaching ${target} (${reason}). Confirm the FastAPI server is running and TRUSTCHECK_CORS_ORIGINS includes ${origin}.`
}

export const getHealth = () => api.get('/health')
export const predictNews = (payload) => api.post('/predict', payload)
export const getHistory = () => api.get('/history')
export const saveHistory = (payload) => api.post('/history', payload)
export const deleteHistory = (id) => api.delete(`/history/${id}`)
export const clearHistory = () => api.delete('/history')
export const getMetrics = () => api.get('/metrics')
export const getModelInfo = () => api.get('/model-info')
