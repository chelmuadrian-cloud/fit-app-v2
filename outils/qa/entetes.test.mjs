import { expect, it } from 'vitest'
import { ecarts } from './entetes.mjs'

it('SEC-07 — vérifie un relevé HTTP sans restituer les valeurs', () => {
  const ok = [
    "Content-Security-Policy: frame-ancestors 'none'; object-src 'none'",
    'Strict-Transport-Security: max-age=86400; includeSubDomains',
    'Referrer-Policy: no-referrer',
    'X-Content-Type-Options: nosniff',
    'Permissions-Policy: camera=(), geolocation=(), microphone=()',
  ].join('\r\n')
  expect(ecarts(ok)).toEqual([])
  expect(ecarts(ok.replace("frame-ancestors 'none'", "frame-ancestors 'self'") + '\r\nX-Frame-Options: DENY')).toEqual([])
  expect(ecarts('')).toHaveLength(7)
  expect(ecarts(ok.replace('86400', '0').replace('geolocation=()', 'geolocation=(self)').replace("frame-ancestors 'none'", "frame-src 'none'")))
    .toEqual(['Protection contre les cadres', 'Strict-Transport-Security', 'Permissions-Policy geolocation'])
})
