import assert from 'node:assert/strict'
import test from 'node:test'
import { formatApiError, resolveApiConfig } from '../src/services/api.js'

test('resolveApiConfig falls back to local FastAPI in dev when VITE_API_URL is unset', () => {
  const cfg = resolveApiConfig('', false)
  assert.equal(cfg.baseURL, 'http://127.0.0.1:8000/api')
  assert.equal(cfg.error, null)
})

test('resolveApiConfig requires VITE_API_URL in production', () => {
  const cfg = resolveApiConfig('', true)
  assert.ok(cfg.error)
  assert.match(cfg.error, /VITE_API_URL is missing/)
})

test('resolveApiConfig normalizes origin-only and trailing-slash URLs', () => {
  assert.equal(
    resolveApiConfig('https://truthcheck-api.onrender.com/', true).baseURL,
    'https://truthcheck-api.onrender.com/api',
  )
  assert.equal(
    resolveApiConfig('https://truthcheck-api.onrender.com/api/', true).baseURL,
    'https://truthcheck-api.onrender.com/api',
  )
  assert.equal(resolveApiConfig('/api/', true).baseURL, '/api')
})

test('resolveApiConfig rejects invalid URLs', () => {
  const cfg = resolveApiConfig('not-a-valid-url', true)
  assert.ok(cfg.error)
  assert.match(cfg.error, /Invalid VITE_API_URL/)
})

test('formatApiError classifies config, timeout, 5xx, 4xx, and network/CORS errors', () => {
  const configErr = Object.assign(new Error('VITE_API_URL missing'), { isApiConfigError: true })
  assert.match(formatApiError(configErr, 'Analyze'), /Analyze: VITE_API_URL missing/)

  const timeoutErr = Object.assign(new Error('timeout of 25000ms exceeded'), { code: 'ECONNABORTED' })
  assert.match(formatApiError(timeoutErr, 'Analyze'), /timed out/)

  const serverErr = { response: { status: 502, statusText: 'Bad Gateway', data: {} } }
  assert.match(formatApiError(serverErr, 'Analyze'), /HTTP 502 Bad Gateway/)

  const validationErr = { response: { status: 422, statusText: 'Unprocessable Entity', data: { detail: 'Too short' } } }
  assert.match(formatApiError(validationErr, 'Analyze'), /Analyze: Too short/)

  const networkErr = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })
  assert.match(formatApiError(networkErr, 'Analyze'), /Network or CORS error/)
})
