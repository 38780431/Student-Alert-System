import bcrypt from "bcrypt"
import { initializeDatabase, db, dbGet, dbRun } from "../db/db.js"

const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.INITIAL_ADMIN_PASSWORD

function closeDatabase() {
  return new Promise((resolve, reject) => {
    db.close((error) => error ? reject(error) : resolve())
  })
}

try {
  if (!email || !password || password.length < 12) {
    throw new Error("Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (at least 12 characters) in your environment.")
  }

  await initializeDatabase()

  const admin = await dbGet("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")
  if (!admin) throw new Error("No administrator account is available to reset.")

  const hashedPassword = await bcrypt.hash(password, 12)
  await dbRun(
    "UPDATE users SET email = ?, password = ? WHERE id = ?",
    [email, hashedPassword, admin.id],
  )

  console.log("Administrator credentials updated. Remove the one-time password from your local environment file when finished.")
} catch (error) {
  console.error("Administrator credential update failed:", error.message)
  process.exitCode = 1
} finally {
  await closeDatabase()
}
