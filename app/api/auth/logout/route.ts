import { audit, clientIp, ok, publicRoute } from '@/lib/server/api'
import { getCurrentUser, revokeCurrentSession } from '@/lib/server/auth'

export const POST = publicRoute(async (req) => {
  const user = await getCurrentUser()
  if (user) await audit(user.id, 'logout', 'user', user.id, null, clientIp(req))
  await revokeCurrentSession()
  return ok({ redirect: '/login' })
})
