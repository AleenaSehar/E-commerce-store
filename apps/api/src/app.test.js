import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'

describe('API application', () => {
  it('reports service health without exposing implementation headers', async () => {
    const response = await request(createApp()).get('/health').expect(200)

    expect(response.headers).not.toHaveProperty('x-powered-by')
    expect(response.body).toEqual({
      status: 'ok',
      service: 'soleil-api',
      databaseConfigured: false,
    })
  })

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await request(createApp()).get('/does-not-exist').expect(404)

    expect(response.body).toEqual({ error: 'Route not found' })
  })
})
