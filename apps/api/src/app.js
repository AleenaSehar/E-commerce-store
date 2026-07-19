import cors from 'cors'
import express from 'express'
import { getAllowedOrigins, isSupabaseConfigured } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errors.js'
import { adminRouter } from './routes/admin.js'
import { catalogRouter } from './routes/catalog.js'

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

  app.use('/api/catalog', catalogRouter)
  app.use('/api/admin', adminRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
