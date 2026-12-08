'use client'

import { useState, useEffect } from 'react'
import { KeyRound, Copy, Check, ShieldAlert, ShieldCheck, RefreshCw, Laptop, AlertTriangle } from 'lucide-react'

type LocalTier = 'standard' | 'medium' | 'premium' | 'premium_plus'
type LocalPay = 'full' | 'tranche_1' | 'subscription' | 'suspended'

const TIER_PRICES: Record<LocalTier, number> = {
  standard: 220000,
  medium: 350000,
  premium: 450000,
  premium_plus: 600000,
}

export default function LicencesClient({ hasSigningKey = true }: { hasSigningKey?: boolean }) {
  const [tier, setTier] = useState<LocalTier>('standard')
  const [paymentStatus, setPaymentStatus] = useState<LocalPay>('full')
  const [maxDevices, setMaxDevices] = useState<number>(2)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ licenseKey: string; payload: any } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [saasSubscriptions, setSaasSubscriptions] = useState<any[]>([])
  const [history, setHistory] = useState<{ id: string; org: string; tier: string; pay: string; maxDevices: number; due: string | null; key: string; at: string }[]>([])

  useEffect(() => {
    fetch('/api/admin/licences', { credentials: 'same-origin' }).then((r) => r.json()).then((d) => { if (Array.isArray(d?.subscriptions)) setSaasSubscriptions(d.subscriptions) }).catch(() => {})
    try {
      const raw = window.localStorage.getItem('demba_lic_history_d-intrants')
      if (raw) setHistory(JSON.parse(raw))
    } catch {}
  }, [])

  const [updLoading, setUpdLoading] = useState(false)
  const [updCode, setUpdCode] = useState<string | null>(null)
  const [updError, setUpdError] = useState<string | null>(null)
  const [updCopied, setUpdCopied] = useState(false)

  const totalPrice = TIER_PRICES[tier]
  const defaultTranche = Math.round(totalPrice / 2)
  const defaultDueDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  async function postApi(payload: Record<string, unknown>) {
    const res = await fetch('/api/admin/licences', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) return { error: data?.error || `Erreur serveur (${res.status}).` }
    return data
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true); setError(null); setResult(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await postApi({
        kind: 'license',
        companyName: fd.get('companyName'),
        tier,
        maxDevices,
        paymentStatus,
        tranche1Paid: fd.get('tranche1Paid'),
        tranche2DueDate: fd.get('tranche2DueDate'),
        boundDeviceHash: fd.get('boundDeviceHash'),
        licenseId: fd.get('licenseId'),
      })
      if (res?.error) setError(res.error)
      else if (res?.licenseKey) {
        setResult({ licenseKey: res.licenseKey, payload: res.payload })
        const entry = { id: res.payload.id, org: res.payload.gie, tier: res.payload.tier, pay: res.payload.pay, maxDevices: res.payload.maxDevices, due: res.payload.due, key: res.licenseKey, at: new Date().toISOString().slice(0, 10) }
        setHistory((prev) => {
          const next = [entry, ...prev].slice(0, 50)
          try { window.localStorage.setItem('demba_lic_history_d-intrants', JSON.stringify(next)) } catch {}
          return next
        })
      }
    } finally { setLoading(false) }
  }

  async function handleGenerateUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setUpdLoading(true); setUpdError(null); setUpdCode(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await postApi({ kind: 'update', version: fd.get('version'), notes: fd.get('notes') })
      if (res?.error) setUpdError(res.error)
      else if (res?.updateCode) setUpdCode(res.updateCode)
    } finally { setUpdLoading(false) }
  }

  async function copyText(text: string, isUpdate = false) {
    await navigator.clipboard.writeText(text)
    if (isUpdate) { setUpdCopied(true); setTimeout(() => setUpdCopied(false), 2000) }
    else { setCopied(true); setTimeout(() => setCopied(false), 2000) }
  }

  const inputClass = 'mt-1 block w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm text-foreground'

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold font-heading flex items-center gap-2">
          <KeyRound className="h-6 w-6 text-primary" /> Licences Locales D-INTRANTS (ECDSA P-256)
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">Émettez des clés signées <code className="font-mono">DINTR-...</code> (nombre de postes libre, paiement intégral ou 2 tranches avec suspension).</p>
      </div>

      {!hasSigningKey && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 flex items-start gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <p>Ajoutez <code className="font-mono font-bold">DINTRANTS_LICENSE_PRIVATE_KEY_JWK</code> dans Vercel → Settings → Environment Variables puis redéployez.</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleGenerate} className="rounded-xl border border-surface-border bg-surface p-6 space-y-4">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Générer une clé de licence
          </h2>

          <div>
            <label className="text-xs font-semibold text-foreground-muted">Nom de l&apos;entreprise / point de vente *</label>
            <input name="companyName" required placeholder="Ex: Comptoir Agricole de Kaolack" className={inputClass} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground-muted">Palier</label>
              <select value={tier} onChange={(e) => setTier(e.target.value as LocalTier)} className={inputClass}>
                <option value="standard">Standard (220 000 F)</option>
                <option value="medium">Médium (350 000 F)</option>
                <option value="premium">Premium (450 000 F)</option>
                <option value="premium_plus">Premium Plus (600 000 F)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground-muted flex items-center gap-1"><Laptop className="w-3.5 h-3.5" /> Postes autorisés</label>
              <input type="number" min={1} max={500} value={maxDevices} onChange={(e) => setMaxDevices(Math.max(1, Number(e.target.value) || 1))} className={inputClass} />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground-muted">Statut de paiement</label>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as LocalPay)} className={inputClass}>
              <option value="full">Paiement intégral — Illimité à vie ({totalPrice.toLocaleString('fr-FR')} F)</option>
              <option value="tranche_1">1re tranche payée — Échéance 2e tranche</option>
              <option value="subscription">Abonnement annuel / mensuel (avec date d&apos;expiration)</option>
              <option value="suspended">Clé de suspension (révocation)</option>
            </select>
          </div>

          {(paymentStatus === 'tranche_1' || paymentStatus === 'subscription') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground-muted">1re tranche payée (FCFA)</label>
                <input name="tranche1Paid" type="number" defaultValue={defaultTranche} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground-muted">{paymentStatus === 'subscription' ? "Date d'expiration abonnement *" : 'Échéance 2e tranche *'}</label>
                <input name="tranche2DueDate" type="date" defaultValue={defaultDueDate} required className={inputClass} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground-muted">ID Appareil (optionnel)</label>
              <input name="boundDeviceHash" placeholder="DEV-XXXXXXXX" className={inputClass} />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground-muted">ID Licence (optionnel)</label>
              <input name="licenseId" placeholder="Ex: DIN-ABCD1234" className={inputClass} />
            </div>
          </div>

          {error && <p className="text-sm text-danger bg-danger/10 p-3 rounded-lg">{error}</p>}

          <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-primary text-white font-semibold text-sm hover:opacity-90 disabled:opacity-50">
            {loading ? 'Signature en cours…' : 'Générer la clé DINTR-...'}
          </button>

          {result && (
            <div className="rounded-lg border border-success/40 bg-success/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-success">Clé signée ({result.payload.id})</span>
                <button type="button" onClick={() => copyText(result.licenseKey)} className="text-xs font-semibold inline-flex items-center gap-1 text-primary">
                  {copied ? <><Check className="w-3.5 h-3.5" /> Copié</> : <><Copy className="w-3.5 h-3.5" /> Copier</>}
                </button>
              </div>
              <textarea readOnly rows={4} value={result.licenseKey} className="w-full font-mono text-xs bg-background border border-surface-border rounded p-2" />
            </div>
          )}
        </form>

        <form onSubmit={handleGenerateUpdate} className="rounded-xl border border-surface-border bg-surface p-6 space-y-4 h-fit">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-primary" /> Code de mise à jour (DINTRUPD-)
          </h2>
          <div>
            <label className="text-xs font-semibold text-foreground-muted">Version cible *</label>
            <input name="version" required placeholder="Ex: 1.1.0" className={inputClass} />
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground-muted">Notes de version</label>
            <textarea name="notes" rows={3} placeholder="Nouvelles fonctionnalités, correctifs..." className={inputClass} />
          </div>
          {updError && <p className="text-sm text-danger bg-danger/10 p-3 rounded-lg">{updError}</p>}
          <button type="submit" disabled={updLoading} className="w-full py-2.5 rounded-lg bg-primary text-white font-semibold text-sm hover:opacity-90 disabled:opacity-50">
            {updLoading ? 'Signature…' : 'Générer le code MAJ'}
          </button>
          {updCode && (
            <div className="rounded-lg border border-success/40 bg-success/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-success">Code MAJ signé</span>
                <button type="button" onClick={() => copyText(updCode, true)} className="text-xs font-semibold inline-flex items-center gap-1 text-primary">
                  {updCopied ? <><Check className="w-3.5 h-3.5" /> Copié</> : <><Copy className="w-3.5 h-3.5" /> Copier</>}
                </button>
              </div>
              <textarea readOnly rows={3} value={updCode} className="w-full font-mono text-xs bg-background border border-surface-border rounded p-2" />
            </div>
          )}
        </form>
      </div>

      {history.length > 0 && (
        <div className="rounded-xl border border-surface-border bg-surface p-6 space-y-3">
          <h2 className="font-semibold text-base">Historique des licences émises ({history.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-foreground-muted border-b border-surface-border">
                <tr>
                  <th className="text-left py-2">ID</th>
                  <th className="text-left py-2">Organisation</th>
                  <th className="text-left py-2">Palier</th>
                  <th className="text-left py-2">Type</th>
                  <th className="text-left py-2">Postes</th>
                  <th className="text-left py-2">Échéance</th>
                  <th className="text-right py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id + h.at} className="border-b border-surface-border/50">
                    <td className="py-2 font-mono font-semibold">{h.id}</td>
                    <td className="py-2">{h.org}</td>
                    <td className="py-2 uppercase">{h.tier}</td>
                    <td className="py-2">{h.pay}</td>
                    <td className="py-2">{h.maxDevices}</td>
                    <td className="py-2">{h.due || 'Illimité'}</td>
                    <td className="py-2 text-right">
                      <button type="button" onClick={() => copyText(h.key)} className="text-primary font-semibold hover:underline">Copier clé</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-surface-border bg-surface p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base">Abonnements SaaS &amp; Paiements enregistrés ({saasSubscriptions.length})</h2>
          <span className="text-xs text-foreground-muted">Synchronisé avec Supabase</span>
        </div>
        {saasSubscriptions.length === 0 ? (
          <p className="text-xs text-foreground-muted">Aucun abonnement enregistré pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-foreground-muted border-b border-surface-border">
                <tr>
                  <th className="text-left py-2">Date</th>
                  <th className="text-left py-2">Palier / Plan</th>
                  <th className="text-left py-2">Montant</th>
                  <th className="text-left py-2">Statut</th>
                  <th className="text-left py-2">Moyen / Provider</th>
                </tr>
              </thead>
              <tbody>
                {saasSubscriptions.slice(0, 20).map((s: any, idx: number) => (
                  <tr key={String(s.id || idx)} className="border-b border-surface-border/50">
                    <td className="py-2 text-foreground-muted">{String(s.created_at || '').slice(0, 10) || '—'}</td>
                    <td className="py-2 font-semibold uppercase">{String(s.palier || s.plan || s.tier || '—')}</td>
                    <td className="py-2 font-bold">{Number(s.montant_fcfa || s.montant || s.amount || 0).toLocaleString('fr-FR')} F</td>
                    <td className="py-2">{String(s.statut || s.status || '—')}</td>
                    <td className="py-2 text-foreground-muted">{String(s.provider || s.moyen_paiement || '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

