'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Banknote, CheckCircle2, HardDrive, Smartphone, Phone } from 'lucide-react'

type LocalTier = 'standard' | 'medium' | 'premium' | 'premium_plus'
type LocalFormule = 'unlimited_full' | 'unlimited_tranche1' | 'annual' | 'monthly'
type LocalMethod = 'maketou' | 'caisse'

const PLANS: Record<LocalTier, { name: string; unlimited_full: number; unlimited_tranche1: number; annual: number; monthly: number }> = {
  standard: { name: 'Standard Local', unlimited_full: 220000, unlimited_tranche1: 110000, annual: 50000, monthly: 5000 },
  medium: { name: 'Médium Local', unlimited_full: 350000, unlimited_tranche1: 175000, annual: 80000, monthly: 7500 },
  premium: { name: 'Premium Local', unlimited_full: 450000, unlimited_tranche1: 225000, annual: 100000, monthly: 9500 },
  premium_plus: { name: 'Premium Plus Local', unlimited_full: 600000, unlimited_tranche1: 300000, annual: 130000, monthly: 12500 },
}

const FORMULE_LABELS: Record<LocalFormule, string> = {
  unlimited_full: 'Licence illimitée (paiement intégral)',
  unlimited_tranche1: 'Licence illimitée — 1re tranche (50 %)',
  annual: 'Abonnement annuel Local',
  monthly: 'Abonnement mensuel Local',
}

export default function LocalCheckoutClient({ initialPlan, hasMaketou }: { initialPlan: string; hasMaketou: boolean }) {
  const validPlan: LocalTier = initialPlan in PLANS ? (initialPlan as LocalTier) : 'standard'
  const [plan, setPlan] = useState<LocalTier>(validPlan)
  const [formule, setFormule] = useState<LocalFormule>('unlimited_full')
  const [method, setMethod] = useState<LocalMethod>(hasMaketou ? 'maketou' : 'caisse')
  const [companyName, setCompanyName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneLocal, setPhoneLocal] = useState('')
  const [maxDevices, setMaxDevices] = useState(2)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [caisseDone, setCaisseDone] = useState<{ reference: string; montant: number } | null>(null)

  const planData = PLANS[plan]
  const montant = planData[formule]

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setIsProcessing(true)
    try {
      const res = await fetch('/api/checkout/local', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, formule, method, companyName, email, phoneLocal, maxDevices }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) { setError(data?.error || `Erreur HTTP ${res.status}.`); setIsProcessing(false); return }
      if (data.caisse) { setCaisseDone({ reference: data.reference, montant: data.montant }); setIsProcessing(false); return }
      if (data.checkoutUrl) { window.location.href = data.checkoutUrl; return }
      setError('Réponse inattendue.'); setIsProcessing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau.'); setIsProcessing(false)
    }
  }

  if (caisseDone) {
    const waText = encodeURIComponent(`Bonjour Demba Solution, commande D-INTRANTS Local (${planData.name} — ${FORMULE_LABELS[formule]}, ${maxDevices} poste(s)) de ${caisseDone.montant.toLocaleString('fr-FR')} FCFA pour « ${companyName} ». Réf : ${caisseDone.reference}.`)
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-surface border border-surface-border p-8 rounded-2xl max-w-lg w-full shadow-lg space-y-5">
          <CheckCircle2 className="w-14 h-14 text-success mx-auto" />
          <div className="text-center">
            <h2 className="text-2xl font-bold font-heading">Commande caisse enregistrée</h2>
            <p className="text-sm text-foreground-muted mt-1">Référence : <code className="font-mono font-bold text-foreground">{caisseDone.reference}</code></p>
          </div>
          <div className="rounded-xl border border-surface-border bg-background p-4 text-sm space-y-1.5">
            <p><strong>Offre :</strong> {planData.name} — {FORMULE_LABELS[formule]}</p>
            <p><strong>Entreprise :</strong> {companyName} ({maxDevices} poste(s))</p>
            <p><strong>Montant :</strong> <span className="font-bold text-primary">{caisseDone.montant.toLocaleString('fr-FR')} FCFA</span></p>
          </div>
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-xs text-foreground-muted space-y-1">
            <p className="font-semibold text-foreground">Paiement direct caisse / Virement / Wave-OM :</p>
            <p>RIB : <span className="font-mono font-semibold text-foreground">SN048 08002 01057183001 43</span> — Tél : <span className="font-semibold text-foreground">+221 70 848 42 98</span></p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <a href={`https://wa.me/221708484298?text=${waText}`} target="_blank" rel="noopener noreferrer" className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 text-sm font-bold text-white"><Phone className="w-4 h-4" /> Confirmer sur WhatsApp</a>
            <Link href="/tarifs" className="flex-1 inline-flex items-center justify-center rounded-xl border border-surface-border bg-background px-4 py-3 text-sm font-semibold">Retour aux tarifs</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Link href="/tarifs" className="text-foreground-muted hover:text-primary flex items-center gap-2 w-fit text-sm font-medium"><ArrowLeft className="w-4 h-4" /> Retour aux tarifs D-INTRANTS</Link>
        </div>
        <div className="bg-surface border border-surface-border rounded-2xl overflow-hidden shadow-sm flex flex-col md:flex-row">
          <div className="bg-primary/5 p-8 md:w-2/5 border-b md:border-b-0 md:border-r border-surface-border space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary"><HardDrive className="w-3.5 h-3.5" /> Option Local</span>
            <h1 className="text-2xl font-bold font-heading">{planData.name}</h1>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-foreground-muted mb-1">Palier</label>
                <select value={plan} onChange={(e) => setPlan(e.target.value as LocalTier)} className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm">
                  <option value="standard">Standard Local</option>
                  <option value="medium">Médium Local</option>
                  <option value="premium">Premium Local</option>
                  <option value="premium_plus">Premium Plus Local</option>
                </select>
              </div>
              <div className="space-y-2">
                {([
                  { id: 'unlimited_full', label: 'Licence illimitée (intégral)', amount: planData.unlimited_full },
                  { id: 'unlimited_tranche1', label: 'Licence illimitée — 1re tranche (50 %)', amount: planData.unlimited_tranche1 },
                  { id: 'annual', label: 'Abonnement annuel Local', amount: planData.annual },
                  { id: 'monthly', label: 'Abonnement mensuel Local', amount: planData.monthly },
                ] as const).map((opt) => (
                  <label key={opt.id} className={`flex items-center justify-between gap-2 rounded-xl border p-3 cursor-pointer text-xs ${formule === opt.id ? 'border-primary bg-primary/10 font-semibold' : 'border-surface-border bg-background'}`}>
                    <span className="flex items-center gap-2"><input type="radio" name="formule" checked={formule === opt.id} onChange={() => setFormule(opt.id)} />{opt.label}</span>
                    <span className="font-bold whitespace-nowrap">{opt.amount.toLocaleString('fr-FR')} F</span>
                  </label>
                ))}
              </div>
              <div className="pt-3 border-t border-surface-border flex justify-between items-baseline">
                <span className="text-xs text-foreground-muted">Total à régler</span>
                <span className="text-2xl font-bold text-primary">{montant.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 md:w-3/5 space-y-4">
            <h2 className="text-lg font-bold font-heading">Vos coordonnées & paiement</h2>
            <div>
              <label className="block text-xs font-semibold text-foreground-muted mb-1">Nom de l&apos;entreprise / magasin *</label>
              <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex: Comptoir Agricole de Kaolack" className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground-muted mb-1">E-mail *</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@entreprise.sn" className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground-muted mb-1">Téléphone / WhatsApp *</label>
                <input required value={phoneLocal} onChange={(e) => setPhoneLocal(e.target.value)} placeholder="77 123 45 67" className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground-muted mb-1">Nombre de postes souhaités</label>
              <input type="number" min={1} max={500} value={maxDevices} onChange={(e) => setMaxDevices(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm" />
            </div>
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-foreground-muted">Moyen de paiement</label>
              <div className="grid sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => setMethod('maketou')} className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs ${method === 'maketou' ? 'border-primary bg-primary/10 font-bold' : 'border-surface-border bg-background'}`}>
                  <Smartphone className="w-4 h-4 text-primary shrink-0" /> Wave / Orange Money (Maketou)
                </button>
                <button type="button" onClick={() => setMethod('caisse')} className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs ${method === 'caisse' ? 'border-primary bg-primary/10 font-bold' : 'border-surface-border bg-background'}`}>
                  <Banknote className="w-4 h-4 text-primary shrink-0" /> Paiement direct caisse
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-danger bg-danger/10 p-3 rounded-lg">{error}</p>}
            <button type="submit" disabled={isProcessing} className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm hover:opacity-90 disabled:opacity-50">
              {isProcessing ? 'Traitement…' : method === 'maketou' ? `Payer ${montant.toLocaleString('fr-FR')} FCFA via Maketou` : 'Enregistrer ma commande caisse'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

