import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h"

if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, "utf8") < 32 ||
    /replace_with|change_me|your_secret/i.test(JWT_SECRET)) {
  throw new Error("JWT_SECRET must be configured with at least 32 bytes of random data before starting the server.")
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN, algorithm: "HS256" },
  )
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] })
  } catch {
    throw new Error("Invalid token")
  }
}

// Middleware to authenticate JWT bearer tokens.
export async function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization
  const match = typeof authHeader === "string" ? authHeader.match(/^Bearer\s+(.+)$/i) : null
  const token = match?.[1]

  if (!token) {
    return res.status(401).json({ error: "Access token required" })
  }

  try {
    const decoded = verifyToken(token)
    // Load the current account so deleted or demoted users cannot keep old privileges.
    const { dbGet } = await import("../db/db.js")
    const user = await dbGet(
      "SELECT id, email, name, role FROM users WHERE id = ?",
      [decoded.id],
    )
    if (!user) {
      return res.status(401).json({ error: "User account is no longer available" })
    }

    req.user = user
    return next()
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" })
  }
}

// Middleware to authorize specific roles.
export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" })
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" })
    }

    next()
  }
}
