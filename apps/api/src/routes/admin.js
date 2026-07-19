import { Router } from 'express'
import { authenticateUser, requireStaffRole } from '../middleware/auth.js'

export const adminRouter = Router()

adminRouter.get('/session', authenticateUser, requireStaffRole, (request, response) => {
  response.json({
    user: {
      id: request.auth.user.id,
      email: request.auth.user.email,
      fullName: request.auth.profile.full_name,
      role: request.auth.profile.role,
    },
  })
})
