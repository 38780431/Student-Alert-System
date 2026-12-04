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
