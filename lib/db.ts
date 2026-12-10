// ─── Database connections ──────────────────────────────────────────────────────
import mongoose from 'mongoose'

declare global {
  // eslint-disable-next-line no-var
  var _adminConn: mongoose.Connection | undefined
  // eslint-disable-next-line no-var
  var _adminConnPromise: Promise<mongoose.Connection> | undefined
  // eslint-disable-next-line no-var
  var _tenantConns: Map<string, mongoose.Connection> | undefined
  // eslint-disable-next-line no-var
  var _tenantConnPromises: Map<string, Promise<mongoose.Connection>> | undefined
}

// ── Admin DB ──────────────────────────────────────────────────────────────────
// The shared platform DB — holds the tenants collection.
export async function connectAdminDB(): Promise<mongoose.Connection> {
  if (global._adminConn?.readyState === 1) return global._adminConn
  if (global._adminConnPromise) return global._adminConnPromise

  const uri = process.env.ADMIN_MONGODB_URI
  if (!uri) throw new Error('ADMIN_MONGODB_URI is not set in .env.local')

  global._adminConnPromise = mongoose.createConnection(uri, {
    family: 4,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 3,
  }).asPromise()

  try {
    global._adminConn = await global._adminConnPromise
    return global._adminConn
  } catch (err) {
    global._adminConnPromise = undefined
    throw err
  }
}

// Fixes malformed URIs where the database name is missing or doubled
// e.g. mongodb://host:27017//dbname → mongodb://host:27017/dbname
function repairMongoUri(uri: string): string {
  if (!uri) return uri
  const qIdx     = uri.indexOf('?')
  const hostPart = qIdx >= 0 ? uri.slice(0, qIdx) : uri
  const queryPart = qIdx >= 0 ? uri.slice(qIdx) : ''

  const schemeEnd = hostPart.indexOf('//') + 2
  const pathStart = hostPart.indexOf('/', schemeEnd)
  if (pathStart < 0) return uri

  const authority = hostPart.slice(0, pathStart)
  const rawPath   = hostPart.slice(pathStart).replace(/^\/+/, '')
  if (!rawPath) return uri

  const dbName  = rawPath.split('/').filter(Boolean).pop() || rawPath
  return `${authority}/${dbName}${queryPart}`
}

// ── Tenant DB ─────────────────────────────────────────────────────────────────
// Per-tenant databases — one per shop. Connections are cached by URI.
export async function connectTenantDB(uri: string): Promise<mongoose.Connection> {
  uri = repairMongoUri(uri)

  if (!global._tenantConns)        global._tenantConns        = new Map()
  if (!global._tenantConnPromises) global._tenantConnPromises = new Map()

  const existing = global._tenantConns.get(uri)
  if (existing?.readyState === 1) return existing

  const inFlight = global._tenantConnPromises.get(uri)
  if (inFlight) return inFlight

  const promise = mongoose.createConnection(uri, {
    family: 4,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 2,
  }).asPromise()

  global._tenantConnPromises.set(uri, promise)

  try {
    const conn = await promise
    global._tenantConns.set(uri, conn)
    global._tenantConnPromises.delete(uri)
    return conn
  } catch (err) {
    global._tenantConnPromises.delete(uri)
    throw err
  }
}
