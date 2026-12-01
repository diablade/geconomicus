import crypto from 'crypto'
import bcrypt from 'bcrypt'
import env from '#config/env'

export function generateToken() {
    return crypto.randomBytes(32).toString('hex'); // 64 chars
}

const SALT_ROUNDS = 12
export async function hashToken(token) {
    return bcrypt.hash(token, SALT_ROUNDS);
}

export async function verifyToken(token, tokenHash) {
    return bcrypt.compare(token, tokenHash);
}

/** Checks a password against the bcrypt hash in GECO_ADMIN_PASSWORD in production, or against 'admin' elsewhere. */
export async function isAdminPassword(password) {
    if (typeof password !== 'string' || !password) {
        return false;
    }
    if (env.geco_environment === 'production') {
        return !!env.admin_password && bcrypt.compare(password, env.admin_password);
    }
    return password === 'admin';
}

const ADMIN_TOKEN_TTL_SECONDS = 2 * 60 * 60
const ADMIN_TOKEN_SECRET = crypto.randomBytes(32)
const JWT_HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')

/** Computes the HS256 signature of a JWT's header.payload part. */
const signJwt = (headerAndPayload) => crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(headerAndPayload).digest('base64url')

/** Issues a two-hour admin JWT signed with a key drawn at startup, so a restart logs admins out. */
export function signAdminToken() {
    const now = Math.floor(Date.now() / 1000)
    const payload = Buffer.from(JSON.stringify({ role: 'admin', iat: now, exp: now + ADMIN_TOKEN_TTL_SECONDS })).toString('base64url')
    return `${JWT_HEADER}.${payload}.${signJwt(`${JWT_HEADER}.${payload}`)}`
}

/** Tells whether a JWT carries our HS256 header, a valid signature, the admin role and an unexpired exp. */
export function verifyAdminToken(token) {
    const [header, payload, signature, ...rest] = typeof token === 'string' ? token.split('.') : []
    if (header !== JWT_HEADER || !payload || !signature || rest.length) {
        return false
    }
    const expected = Buffer.from(signJwt(`${header}.${payload}`))
    const given = Buffer.from(signature)
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
        return false
    }
    try {
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString())
        return claims.role === 'admin' && Number.isFinite(claims.exp) && claims.exp > Date.now() / 1000
    } catch {
        return false
    }
}
