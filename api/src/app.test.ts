import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { criarApp } from './app'

describe('GET /api/health', () => {
  it('responde ok', async () => {
    const resposta = await request(criarApp()).get('/api/health')
    expect(resposta.status).toBe(200)
    expect(resposta.body).toEqual({ status: 'ok' })
  })
})
