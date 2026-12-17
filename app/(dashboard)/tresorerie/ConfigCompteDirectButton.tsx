'use client'

import { useState, useRef } from 'react'
import { Settings2, Copy, Check, Upload, Trash2, QrCode, X } from 'lucide-react'
import { toast } from 'sonner'
import { configurerCompteEncaissementDirect } from './actions'

interface ConfigCompteDirectButtonProps {
  compteId: string
  compteNom: string
  typeCompte: string
  fournisseur: string | null
  identifiantMarchand: string | null
  detailsBancaires: string | null
  qrCodeDataUrl: string | null
}

function resizeQrImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxDim = 420
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas indisponible'))
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => reject(new Error('Image QR invalide'))
      img.src = String(reader.result)
    }
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'))
    reader.readAsDataURL(file)
  })
}

export default function ConfigCompteDirectButton({
  compteId,
  compteNom,
  typeCompte,
  fournisseur,
  identifiantMarchand,
  detailsBancaires,
  qrCodeDataUrl,
}: ConfigCompteDirectButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<'id' | 'rib' | null>(null)

  const [fournisseurVal, setFournisseurVal] = useState(
    fournisseur || (typeCompte === 'banque' ? 'generique' : /orange|\bom\b/i.test(compteNom) ? 'orange_money' : 'wave')
  )
  const [identifiantVal, setIdentifiantVal] = useState(identifiantMarchand || '')
  const [detailsVal, setDetailsVal] = useState(detailsBancaires || '')
  const [qrPreview, setQrPreview] = useState<string | null>(qrCodeDataUrl)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleCopy = async (text: string, which: 'id' | 'rib') => {
    if (!text.trim() || !navigator.clipboard) return
    await navigator.clipboard.writeText(text.trim())
    setCopied(which)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    try {
      const dataUrl = await resizeQrImage(file)
      setQrPreview(dataUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement du QR Code')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const fd = new FormData()
    fd.set('compte_tresorerie_id', compteId)
    fd.set('fournisseur_electronique', fournisseurVal)
    fd.set('identifiant_marchand', identifiantVal)
    fd.set('details_bancaires', detailsVal)
    fd.set('qr_code_data_url', qrPreview || '')

    const res = await configurerCompteEncaissementDirect(fd)
    setLoading(false)
    if (res?.error) {
      setError(res.error)
    } else {
      toast.success(`Configuration enregistrée pour ${compteNom}`)
      setIsOpen(false)
    }
  }

  const isConfigured = Boolean(identifiantMarchand || qrCodeDataUrl || detailsBancaires)

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setIsOpen(true)
        }}
        title={`Configurer l'encaissement direct pour ${compteNom}`}
        className={`absolute bottom-1.5 right-1.5 inline-flex items-center justify-center rounded-md p-1 border transition-colors ${
          isConfigured
            ? 'bg-primary/10 border-primary/30 text-primary hover:bg-primary/20'
            : 'bg-background border-surface-border text-foreground-muted hover:text-foreground hover:border-primary/40'
        }`}
      >
        <Settings2 className="h-3.5 w-3.5" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-surface border border-surface-border shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Configurer « {compteNom} »
                </h3>
                <p className="text-xs text-foreground-muted mt-0.5">
                  Encaissement direct 0 % commission — synchronisé sur tous vos appareils.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-background"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="p-2.5 rounded-lg bg-danger/10 border border-danger/20 text-xs text-danger">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Opérateur / Canal d&apos;encaissement
                </label>
                <select
                  value={fournisseurVal}
                  onChange={(e) => setFournisseurVal(e.target.value)}
                  className="block w-full rounded-lg bg-background border border-surface-border text-foreground px-3 py-2 text-sm"
                >
                  {typeCompte === 'banque' ? (
                    <>
                      <option value="generique">Banque / TPE Carte bancaire</option>
                      <option value="wave">Wave Business</option>
                      <option value="orange_money">Orange Money Marchand</option>
                    </>
                  ) : (
                    <>
                      <option value="wave">Wave Business</option>
                      <option value="orange_money">Orange Money Marchand</option>
                      <option value="generique">Free Money / Autre Mobile Money</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  {typeCompte === 'banque'
                    ? 'Identifiant TPE ou N° de compte'
                    : fournisseurVal === 'orange_money'
                      ? 'Code marchand Orange Money (ou numéro téléphone)'
                      : 'Numéro de téléphone marchand'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={identifiantVal}
                    onChange={(e) => setIdentifiantVal(e.target.value)}
                    placeholder={
                      typeCompte === 'banque'
                        ? 'Ex: TPE-LBA-01 ou SN012 01201...'
                        : fournisseurVal === 'orange_money'
                          ? 'Ex: 781045 ou +221 77 000 00 00'
                          : 'Ex: +221 77 000 00 00'
                    }
                    className="flex-1 rounded-lg bg-background border border-surface-border text-foreground px-3 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(identifiantVal, 'id')}
                    disabled={!identifiantVal.trim()}
                    title="Copier"
                    className="px-3 rounded-lg border border-surface-border bg-background text-foreground-muted hover:text-foreground disabled:opacity-40"
                  >
                    {copied === 'id' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  {typeCompte === 'banque'
                    ? 'RIB / IBAN / Nom de la banque (optionnel)'
                    : 'Nom titulaire / Instructions comptoir (optionnel)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={detailsVal}
                    onChange={(e) => setDetailsVal(e.target.value)}
                    placeholder={
                      typeCompte === 'banque'
                        ? 'Ex: LBA — SN08 SN012 01201 036123456789 45'
                        : 'Ex: Magasin Intrants — Compte Wave principal'
                    }
                    className="flex-1 rounded-lg bg-background border border-surface-border text-foreground px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(detailsVal, 'rib')}
                    disabled={!detailsVal.trim()}
                    title="Copier"
                    className="px-3 rounded-lg border border-surface-border bg-background text-foreground-muted hover:text-foreground disabled:opacity-40"
                  >
                    {copied === 'rib' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-surface-border bg-background/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-semibold text-foreground">
                      Image de votre QR Code marchand officiel (optionnel)
                    </span>
                  </div>
                  {qrPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setQrPreview(null)
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-danger hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Retirer
                    </button>
                  )}
                </div>

                {qrPreview ? (
                  <div className="flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrPreview}
                      alt={`QR Code ${compteNom}`}
                      className="h-28 w-28 rounded-xl border border-surface-border bg-white p-1.5 object-contain"
                    />
                    <div className="text-xs text-foreground-muted space-y-1">
                      <p className="font-medium text-emerald-600 dark:text-emerald-400">
                        QR Code marchand prêt !
                      </p>
                      <p>
                        Ce QR Code sera affiché automatiquement au client lors des encaissements vers ce compte.
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 mt-1 text-primary font-semibold hover:underline"
                      >
                        <Upload className="h-3.5 w-3.5" /> Remplacer l&apos;image
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-foreground-muted">
                      Importez la photo/capture de votre autocollant QR Wave ou Orange Money. Sans image, un QR Code dynamique est généré depuis le numéro ci-dessus.
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface px-3 py-2 text-xs font-semibold text-foreground hover:bg-background"
                    >
                      <Upload className="h-3.5 w-3.5" /> Importer QR
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-surface-border">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg border border-surface-border bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:bg-background"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                >
                  {loading ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

