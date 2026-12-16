import fs from 'fs'
import path from 'path'
import os from 'os'
import crypto from 'crypto'

export type LocalDatabase = {
  version: number
  updatedAt: string
  activeUserId: string
  activeGieId: string
  saasMeta?: {
    lastPullAt?: string
    lastPushAt?: string
    organizationName?: string
    userEmail?: string
  }
  tables: Record<string, Record<string, any>[]>
}

const DEFAULT_GIE_ID = '00000000-0000-4000-8000-000000000001'
const DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000002'

export function getLocalDataDir(): string {
  const dir = process.env.DEMBA_LOCAL_DATA_DIR?.trim() || path.join(os.homedir(), '.d-intrants-local')
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true })
  }
  return dir
}

export function getLocalUploadsDir(): string {
  const dir = path.join(getLocalDataDir(), 'uploads')
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true })
  }
  return dir
}

function getDbFilePath(): string {
  return path.join(getLocalDataDir(), 'd-intrants-local-db.json')
}

function createInitialDb(): LocalDatabase {
  const now = new Date().toISOString()
  return {
    version: 1,
    updatedAt: now,
    activeUserId: DEFAULT_USER_ID,
    activeGieId: DEFAULT_GIE_ID,
    tables: {
      entreprises: [
        {
          id: DEFAULT_GIE_ID,
          nom: 'D-INTRANTS (Mode Local)',
          statut: 'actif',
          palier: 'premium_plus',
          abonnement_statut: 'actif',
          subscription_tier: 'premium',
          devise: 'XOF',
          pays: 'SN',
          compte_verrouille: false,
          essai_expire_le: null,
          created_at: now,
        },
      ],
      utilisateurs: [
        {
          id: DEFAULT_USER_ID,
          entreprise_id: DEFAULT_GIE_ID,
          role: 'admin_entreprise',
          identifiant: 'admin',
          nom_complet: 'Administrateur Local',
          email: 'local@d-intrants.app',
          permissions: null,
          created_at: now,
        },
      ],
    },
  }
}

let cachedDb: LocalDatabase | null = null
let cachedMtime = 0

export function readLocalDb(): LocalDatabase {
  const filePath = getDbFilePath()
  if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    try {
      const stat = fs.statSync(/*turbopackIgnore: true*/ filePath)
      if (cachedDb && stat.mtimeMs === cachedMtime) {
        return cachedDb
      }
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8')
      const parsed = JSON.parse(raw) as LocalDatabase
      if (parsed && typeof parsed === 'object' && parsed.tables) {
        let migrated = false
        for (const u of parsed.tables.utilisateurs || []) {
          if (u && u.role === 'admin') {
            u.role = 'admin_entreprise'
            migrated = true
          }
        }
        for (const e of parsed.tables.entreprises || []) {
          if (e && !e.statut) { e.statut = 'actif'; migrated = true }
          if (e && !e.palier) { e.palier = 'premium_plus'; migrated = true }
        }
        if (migrated) {
          writeLocalDb(parsed)
        } else {
          cachedDb = parsed
          cachedMtime = stat.mtimeMs
        }
        return parsed
      }
    } catch {
      // Fall through to recreate if corrupted
    }
  }
  const initial = createInitialDb()
  writeLocalDb(initial)
  return initial
}

export function writeLocalDb(db: LocalDatabase): void {
  const filePath = getDbFilePath()
  db.updatedAt = new Date().toISOString()
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, JSON.stringify(db, null, 2), 'utf8')
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ filePath)
  cachedDb = db
  try {
    cachedMtime = fs.statSync(/*turbopackIgnore: true*/ filePath).mtimeMs
  } catch {
    cachedMtime = Date.now()
  }
}

export function getTableRows(db: LocalDatabase, table: string): Record<string, any>[] {
  if (!db.tables[table]) db.tables[table] = []
  return db.tables[table]
}

export function replaceAllTablesFromSaas(payload: {
  rawTables: Record<string, any[]>
  tenantId?: string | null
  organizationName?: string
  userEmail?: string
  userId?: string | null
}): { totalRows: number; tableCounts: Record<string, number> } {
  const db = readLocalDb()
  const tableCounts: Record<string, number> = {}
  let totalRows = 0

  for (const [tbl, rows] of Object.entries(payload.rawTables || {})) {
    if (!Array.isArray(rows)) continue
    db.tables[tbl] = rows
    tableCounts[tbl] = rows.length
    totalRows += rows.length
  }

  // Ensure active GIE and active User point to the imported SaaS tenant
  const gies = db.tables['entreprises'] || []
  const users = db.tables['utilisateurs'] || []

  let activeGieId = payload.tenantId || gies[0]?.id || db.activeGieId || DEFAULT_GIE_ID
  if (!gies.some((g) => g.id === activeGieId)) {
    gies.unshift({
      id: activeGieId,
      nom: payload.organizationName || 'Mon GIE',
      statut: 'actif',
      palier: 'premium_plus',
      abonnement_statut: 'actif',
      subscription_tier: 'premium',
      devise: 'XOF',
      pays: 'SN',
      compte_verrouille: false,
      essai_expire_le: null,
      created_at: new Date().toISOString(),
    })
    db.tables['entreprises'] = gies
  } else {
    // Never lock local mode based on SaaS trial expiration
    for (const g of gies) {
      if (g.id === activeGieId) {
        g.compte_verrouille = false
        g.essai_expire_le = null
        if (!g.statut) g.statut = 'actif'
        if (!g.palier) g.palier = 'premium_plus'
        if (!g.subscription_tier) g.subscription_tier = 'premium'
      }
    }
  }

  let activeUser =
    (payload.userId && users.find((u) => u.id === payload.userId)) ||
    users.find((u) => String(u.role || '').toLowerCase() === 'admin_entreprise' && u.entreprise_id === activeGieId) ||
    users.find((u) => u.entreprise_id === activeGieId) ||
    users[0]

  if (!activeUser) {
    activeUser = {
      id: payload.userId || DEFAULT_USER_ID,
      entreprise_id: activeGieId,
      role: 'admin_entreprise',
      identifiant: payload.userEmail?.split('@')[0] || 'admin',
      nom_complet: payload.organizationName || 'Administrateur',
      email: payload.userEmail || 'local@d-intrants.app',
      permissions: null,
      created_at: new Date().toISOString(),
    }
    users.unshift(activeUser)
    db.tables['utilisateurs'] = users
  } else {
    // Ensure local user has full access in offline mode
    if (!activeUser.entreprise_id) activeUser.entreprise_id = activeGieId
  }

  db.activeGieId = activeGieId
  db.activeUserId = activeUser.id
  db.saasMeta = {
    ...(db.saasMeta || {}),
    lastPullAt: new Date().toISOString(),
    organizationName: payload.organizationName || gies.find((g) => g.id === activeGieId)?.nom || 'D-INTRANTS',
    userEmail: payload.userEmail || activeUser.email || '',
  }

  writeLocalDb(db)
  return { totalRows, tableCounts }
}

