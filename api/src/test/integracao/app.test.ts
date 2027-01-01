import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { criarApp } from '../../app'
import { criarPrisma } from '@infra/database/banco'

describe('GET /api/health', () => {
  it('responde ok', async () => {
    const app = criarApp({
      // Não conecta: a rota não consulta o banco
      banco: criarPrisma('mysql://ninguem@127.0.0.1:1/nenhum'),
      segredoJwt: 'x'.repeat(32),
      origens: [],
      producao: false,
    })
    const resposta = await request(app).get('/api/health')
    expect(resposta.status).toBe(200)
    expect(resposta.body).toEqual({ status: 'ok' })
  })
})
