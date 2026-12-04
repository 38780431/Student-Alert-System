const loginAttempts = new Map()
const WINDOW_MS = 15 * 60 * 1000
const MAX_LOGIN_ATTEMPTS = 10

export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("X-Frame-Options", "DENY")
  res.setHeader("Referrer-Policy", "no-referrer")
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin")
  next()
}

export function loginRateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || "unknown"
  const now = Date.now()
  // Bound memory use when the application receives requests from many IPs.
  if (loginAttempts.size > 1000) {
    for (const [ip, attempt] of loginAttempts) {
      if (now - attempt.startedAt >= WINDOW_MS) loginAttempts.delete(ip)
    }
  }
  const current = loginAttempts.get(key)

  if (!current || now - current.startedAt >= WINDOW_MS) {
    loginAttempts.set(key, { startedAt: now, count: 1 })
    return next()
  }

  if (current.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfter = Math.ceil((WINDOW_MS - (now - current.startedAt)) / 1000)
    res.setHeader("Retry-After", String(retryAfter))
    return res.status(429).json({ error: "Too many login attempts. Please try again later." })
  }

  current.count += 1
  next()
}
