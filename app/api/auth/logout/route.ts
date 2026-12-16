import { audit, clientIp, ok, publicRoute } from '@/lib/server/api'
import { clearSessionCookie, getCurrentUser } from '@/lib/server/auth'

export const POST = publicRoute(async (req) => {
  const user = await getCurrentUser()
  if (user) await audit(user.id, 'logout', 'user', user.id, null, clientIp(req))
  await clearSessionCookie()
  return ok({ redirect: '/login' })
})
