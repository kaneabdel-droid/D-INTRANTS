import crypto from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type LocalTier = 'standard' | 'medium' | 'premium' | 'premium_plus'
type LocalFormule = 'unlimited_full' | 'unlimited_tranche1' | 'annual' | 'monthly'
type LocalMethod = 'maketou' | 'caisse'

const LOCAL_PRICES: Record<LocalTier, Record<LocalFormule, number>> = {
  standard: { unlimited_full: 220000, unlimited_tranche1: 110000, annual: 50000, monthly: 5000 },
  medium: { unlimited_full: 350000, unlimited_tranche1: 175000, annual: 80000, monthly: 7500 },
  premium: { unlimited_full: 450000, unlimited_tranche1: 225000, annual: 100000, monthly: 9500 },
  premium_plus: { unlimited_full: 600000, unlimited_tranche1: 300000, annual: 130000, monthly: 12500 },
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'Requête JSON invalide.' }, { status: 400 })

    const plan = String(body.plan || 'standard') as LocalTier
    const formule = String(body.formule || 'unlimited_full') as LocalFormule
    const method = String(body.method || 'maketou') as LocalMethod
    const companyName = String(body.companyName || '').trim()
    const email = String(body.email || '').trim()
    const phoneLocal = String(body.phoneLocal || '').trim()
    const maxDevices = Math.max(1, Math.min(500, parseInt(String(body.maxDevices || '2'), 10) || 2))

    if (!(plan in LOCAL_PRICES)) return NextResponse.json({ ok: false, error: 'Palier invalide.' }, { status: 400 })
    if (!['unlimited_full', 'unlimited_tranche1', 'annual', 'monthly'].includes(formule)) return NextResponse.json({ ok: false, error: 'Formule invalide.' }, { status: 400 })
    if (!['maketou', 'caisse'].includes(method)) return NextResponse.json({ ok: false, error: 'Moyen de paiement invalide.' }, { status: 400 })
    if (!companyName) return NextResponse.json({ ok: false, error: "Veuillez indiquer le nom de l'entreprise." }, { status: 400 })
    if (!email || !email.includes('@')) return NextResponse.json({ ok: false, error: 'Adresse e-mail invalide.' }, { status: 400 })
    if (!phoneLocal) return NextResponse.json({ ok: false, error: 'Veuillez renseigner votre numéro de téléphone.' }, { status: 400 })

    const montant = LOCAL_PRICES[plan][formule]
    const reference = `DINLOC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`

    if (method === 'caisse') {
      return NextResponse.json({ ok: true, caisse: true, reference, montant, plan, formule, companyName, maxDevices })
    }

    const maketouApiKey = process.env.MAKETOU_API_KEY
    const maketouApiUrl = process.env.MAKETOU_API_URL || 'https://api.maketou.net'
    if (!maketouApiKey) {
      return NextResponse.json({ ok: false, error: 'Maketou non configuré sur ce serveur. Utilisez Paiement direct caisse.' }, { status: 400 })
    }

    let maketouProductId: string | null = null
    try {
      const { data: produit } = await createAdminClient().from('maketou_produits').select('product_id').eq('montant', montant).maybeSingle()
      maketouProductId = produit?.product_id || null
    } catch { /* ignore */ }
    maketouProductId = maketouProductId || process.env.MAKETOU_PRODUCT_ID || null

    if (!maketouProductId) {
      return NextResponse.json(
        { ok: false, error: `Aucun produit Maketou configuré pour ${montant.toLocaleString('fr-FR')} FCFA. Choisissez Paiement direct caisse ou configurez ce montant sur Maketou.` },
        { status: 400 }
      )
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://d-intrants.dembasolution.com'
    const res = await fetch(`${maketouApiUrl}/api/v1/stores/cart/checkout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${maketouApiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productDocumentId: maketouProductId,
        email,
        firstName: companyName,
        lastName: 'D-INTRANTS',
        phone: phoneLocal,
        redirectURL: `${siteUrl}/tarifs?local_ref=${encodeURIComponent(reference)}`,
        meta: { paymentId: reference },
      }),
      signal: AbortSignal.timeout(15000),
    })
    const parsed = await res.json().catch(() => null)
    if (!res.ok || !parsed?.redirectUrl) {
      return NextResponse.json({ ok: false, error: parsed?.message || `Maketou a répondu ${res.status}` }, { status: 400 })
    }

    return NextResponse.json({ ok: true, checkoutUrl: parsed.redirectUrl, reference })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Erreur serveur.' }, { status: 500 })
  }
}

