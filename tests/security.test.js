import test from "node:test"
import assert from "node:assert/strict"
import { loginRateLimit, securityHeaders } from "../middleware/security.js"

function responseMock() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(value) { this.body = value; return this },
  }
}

test("securityHeaders adds browser security headers", () => {
  const req = {}
  const res = responseMock()
  let called = false

  securityHeaders(req, res, () => { called = true })

  assert.equal(called, true)
  assert.equal(res.headers["X-Content-Type-Options"], "nosniff")
  assert.equal(res.headers["X-Frame-Options"], "DENY")
  assert.equal(res.headers["Referrer-Policy"], "no-referrer")
})

test("loginRateLimit allows the configured first ten attempts", () => {
  const ip = "security-test-allowed-" + process.pid
  for (let i = 0; i < 10; i += 1) {
    const req = { ip }
    const res = responseMock()
    let called = false
    loginRateLimit(req, res, () => { called = true })
    assert.equal(called, true)
  }
})

test("loginRateLimit blocks attempts above the threshold", () => {
  const ip = "security-test-blocked-" + process.pid
  for (let i = 0; i < 10; i += 1) {
    loginRateLimit({ ip }, responseMock(), () => {})
  }

  const res = responseMock()
  let called = false
  loginRateLimit({ ip }, res, () => { called = true })

  assert.equal(called, false)
  assert.equal(res.statusCode, 429)
  assert.ok(Number(res.headers["Retry-After"]) > 0)
})

test("JWT signing and verification use the configured secret and role claim", async () => {
  process.env.JWT_SECRET = "test-only-secret-material-that-is-not-used-in-production-123456"
  const { generateToken, verifyToken } = await import("../config/jwtConfig.js")
  const token = generateToken({ id: 7, email: "student@example.test", role: "student", name: "Test Student" })
  const decoded = verifyToken(token)
  assert.equal(decoded.id, 7)
  assert.equal(decoded.role, "student")
  assert.throws(() => verifyToken("not-a-valid-token"), /Invalid token/)
})

test("email templates escape user-controlled HTML", async () => {
  const { generateAlertEmailTemplate, generateEventEmailTemplate } = await import("../config/nodemailerConfig.js")
  const alertHtml = generateAlertEmailTemplate(
    { subject: "<script>alert(1)</script>", message: "<img src=x onerror=alert(1)>", sent_at: new Date() },
    "<b>Recipient</b>",
  )
  const eventHtml = generateEventEmailTemplate(
    { title: "<script>alert(1)</script>", date: new Date(), location: "<svg onload=alert(1)>", description: "<iframe></iframe>" },
    "<b>Recipient</b>",
  )
  assert.equal(alertHtml.includes("<script>alert(1)</script>"), false)
  assert.equal(alertHtml.includes("&lt;script&gt;"), true)
  assert.equal(eventHtml.includes("<svg onload="), false)
  assert.equal(eventHtml.includes("&lt;iframe&gt;"), true)
})
