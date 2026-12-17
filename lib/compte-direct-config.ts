export type CompteDirectConfig = {
  qrCodeDataUrl?: string | null
  detailsBancaires?: string | null
}

const PREFIX = 'DIRECT_CONFIG:'

export function parseCompteDirectConfig(raw?: string | null): CompteDirectConfig {
  if (!raw || !raw.startsWith(PREFIX)) return {}
  try {
    const parsed = JSON.parse(raw.slice(PREFIX.length))
    return {
      qrCodeDataUrl: typeof parsed?.qrCodeDataUrl === 'string' && parsed.qrCodeDataUrl.startsWith('data:image/') ? parsed.qrCodeDataUrl : null,
      detailsBancaires: typeof parsed?.detailsBancaires === 'string' ? parsed.detailsBancaires.trim() || null : null,
    }
  } catch {
    return {}
  }
}

export function serializeCompteDirectConfig(cfg: CompteDirectConfig): string | null {
  const clean: CompteDirectConfig = {}
  if (cfg.qrCodeDataUrl && cfg.qrCodeDataUrl.startsWith('data:image/')) {
    clean.qrCodeDataUrl = cfg.qrCodeDataUrl
  }
  if (cfg.detailsBancaires && cfg.detailsBancaires.trim()) {
    clean.detailsBancaires = cfg.detailsBancaires.trim()
  }
  if (!clean.qrCodeDataUrl && !clean.detailsBancaires) return null
  return `${PREFIX}${JSON.stringify(clean)}`
}

export function detecterMethodeDirecte(compte?: {
  nom?: string | null
  type_compte?: string | null
  fournisseur_electronique?: string | null
} | null): { methode: 'wave' | 'orange_money' | 'tpe_carte'; label: string } | null {
  if (!compte || compte.type_compte === 'caisse') return null
  const f = (compte.fournisseur_electronique || '').toLowerCase()
  const n = (compte.nom || '').toLowerCase()
  if (f === 'wave' || n.includes('wave')) return { methode: 'wave', label: 'Wave 0%' }
  if (f === 'orange_money' || n.includes('orange') || /\bom\b/.test(n)) return { methode: 'orange_money', label: 'OM 0%' }
  if (compte.type_compte === 'banque' || /tpe|carte|banque|cbao|boa|sgbs|ecobank|lba|cncas|bicis/.test(n)) {
    return { methode: 'tpe_carte', label: 'TPE 0%' }
  }
  if (compte.type_compte === 'mobile_money') return { methode: 'wave', label: 'Direct 0%' }
  return null
}

