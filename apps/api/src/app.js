import cors from 'cors'
import express from 'express'
import { getAllowedOrigins, isSupabaseConfigured } from './config/env.js'

export function createApp() {
  const app = express()
  const allowedOrigins = getAllowedOrigins()

  app.disable('x-powered-by')
  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  app.get('/health', (_request, response) => {
    response.json({
      status: 'ok',
      service: 'soleil-api',
      databaseConfigured: isSupabaseConfigured(),
    })
  })

  app.use((_request, response) => {
    response.status(404).json({ error: 'Route not found' })
  })

  return app
}
