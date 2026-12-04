import express from "express"
import cors from "cors"
import path from "path"
import { fileURLToPath } from "url"
import authRoutes from "./routes/auth.js"
import userRoutes from "./routes/users.js"
import alertRoutes from "./routes/alerts.js"
import eventRoutes from "./routes/events.js"
import logRoutes from "./routes/logs.js"
import { initializeDatabase } from "./db/db.js"
import { securityHeaders } from "./middleware/security.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3000
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1)
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

// Security and request middleware.
app.disable("x-powered-by")
app.use(securityHeaders)
app.use(cors({
  origin(origin, callback) {
    // Allow non-browser clients and same-origin requests without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error("Origin is not allowed by CORS"))
  },
}))
app.use(express.json({ limit: "32kb" }))
app.use(express.urlencoded({ extended: false, limit: "32kb" }))

// Never expose the repository root: only publish the existing frontend folders.
app.use("/login", express.static(path.join(__dirname, "login"), { dotfiles: "deny", index: false }))
app.use("/admin", express.static(path.join(__dirname, "admin"), { dotfiles: "deny", index: false }))
app.use("/lecturer", express.static(path.join(__dirname, "lecturer"), { dotfiles: "deny", index: false }))
app.use("/student", express.static(path.join(__dirname, "student"), { dotfiles: "deny", index: false }))

// Fail startup if database initialization fails.
await initializeDatabase()

// API routes.
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/alerts", alertRoutes)
app.use("/api/events", eventRoutes)
app.use("/api/logs", logRoutes)

// Serve the login page.
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "login/login.html"))
})

// Consistent error response for malformed JSON and rejected CORS origins.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Invalid JSON request body" })
  }
  if (error.message === "Origin is not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" })
  }
  console.error("Request handling error:", error.message)
  return res.status(500).json({ error: "Internal server error" })
})

app.listen(PORT, () => {
  console.log(`Student Alert System running on port ${PORT}`)
})
