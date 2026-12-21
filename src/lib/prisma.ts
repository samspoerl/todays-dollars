import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { attachDatabasePool } from '@vercel/functions'
import { Pool } from 'pg'

/**
 * One pg pool per instance, created here so `attachDatabasePool` can release
 * its idle clients before Vercel's Fluid compute suspends the instance.
 * Without it, a connection Neon dropped while the instance was suspended can
 * be handed to the next request, which then hangs on the dead socket. The
 * connect timeout (pg's default is none) and TCP keepalive are the backstop.
 * `attachDatabasePool` does nothing off Vercel, and plain TCP works for both
 * Neon and a local Postgres.
 */
function createPrismaClient() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL!,
    connectionTimeoutMillis: 5_000,
    keepAlive: true,
  })
  attachDatabasePool(pool)
  return new PrismaClient({ adapter: new PrismaPg(pool) })
}

const globalForPrisma = global as unknown as {
  prisma: PrismaClient
}

const prisma = globalForPrisma.prisma || createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma
