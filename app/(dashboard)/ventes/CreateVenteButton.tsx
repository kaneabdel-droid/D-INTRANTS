'use client'

import { useState, useEffect } from 'react'
import { useForm, useFieldArray, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Dictionary } from '@/dictionaries'
import { creerVente } from './actions'
import { executeOfflineSafe } from '@/lib/offline/offline-action-helper'
import { ModalEncaissementDirect } from '@/components/ModalEncaissementDirect'

type Article = { id: string; designation: string; unite: string; prix_vente: number }
type Client = { id: string; nom: string }
type Compte = {
  id: string
  nom: string
  type_compte: string
  fournisseur_electronique?: string | null
  identifiant_marchand?: string | null
  qr_code_url?: string | null
  details_bancaires?: string | null
}

function detecterMethodeDirecte(compte?: Compte | null): 'wave' | 'orange_money' | 'tpe_carte' | null {
  if (!compte || compte.type_compte === 'caisse') return null
  const f = (compte.fournisseur_electronique || '').toLowerCase()
  const n = (compte.nom || '').toLowerCase()
  if (f === 'wave' || n.includes('wave')) return 'wave'
  if (f === 'orange_money' || n.includes('orange') || /\bom\b/.test(n)) return 'orange_money'
  if (compte.type_compte === 'banque' || /tpe|carte|banque|cbao|boa|sgbs|ecobank|lba|cncas|bicis/.test(n)) {
    return 'tpe_carte'
  }
  if (compte.type_compte === 'mobile_money') return 'wave'
  return null
}

const ligneSchema = z.object({
  article_id: z.string().min(1, 'Article requis'),
  quantite: z.coerce.number().positive('Doit être > 0'),
  prix_unitaire: z.coerce.number().nonnegative('Doit être ≥ 0'),
})

const venteSchema = z.object({
  client_id: z.string(),
  mode_paiement: z.enum(['comptant', 'credit', 'mixte']),
  montant_paye: z.coerce.number().nonnegative('Doit être ≥ 0'),
  compte_tresorerie_id: z.string().optional(),
  lignes: z.array(ligneSchema).min(1, 'Ajoutez au moins une ligne'),
})

type VenteForm = z.infer<typeof venteSchema>

export default function CreateVenteButton({
  articles,
  clients,
  comptes = [],
  dict,
}: {
  articles: Article[]
  clients: Client[]
  comptes?: Compte[]
  dict: Dictionary
}) {
  const t = dict.ventes
  const c = dict.common
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [encaissementDirect, setEncaissementDirect] = useState<{
    montant: number
    clientNom: string
    commandeRef: string
    initialMethode: 'wave' | 'orange_money' | 'tpe_carte'
    compteNom: string
    identifiantMarchand?: string | null
    qrCodeUrl?: string | null
    detailsBancaires?: string | null
  } | null>(null)

  const defaultCompteId = (comptes.find((co) => co.type_compte === 'caisse') || comptes[0])?.id || ''

  const { register, control, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm<VenteForm>({
    resolver: zodResolver(venteSchema),
    defaultValues: {
      client_id: '',
      mode_paiement: 'comptant',
      montant_paye: 0,
      compte_tresorerie_id: defaultCompteId,
      lignes: [{ article_id: '', quantite: 1, prix_unitaire: 0 }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'lignes' })
  const lignes = watch('lignes')
  const modePaiement = watch('mode_paiement')
  const compteSelectionneId = watch('compte_tresorerie_id')
  const compteSelectionne = comptes.find((co) => co.id === (compteSelectionneId || defaultCompteId))
  const methodeDirecteSelectionnee = detecterMethodeDirecte(compteSelectionne)
  const montantTotal = lignes.reduce((sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix_unitaire) || 0), 0)

  // Force montant_paye to be equal to montantTotal when mode_paiement is 'comptant', and 0 when 'credit'
  useEffect(() => {
    if (modePaiement === 'comptant') {
      setValue('montant_paye', montantTotal, { shouldValidate: true })
    } else if (modePaiement === 'credit') {
      setValue('montant_paye', 0, { shouldValidate: true })
    }
  }, [modePaiement, montantTotal, setValue])

  const close = () => {
    setIsOpen(false)
    setError(null)
    reset()
  }

  const onSubmit = async (values: VenteForm) => {
    setLoading(true)
    setError(null)
    const effectiveMontantPaye =
      values.mode_paiement === 'comptant'
        ? montantTotal
        : values.mode_paiement === 'credit'
          ? 0
          : values.montant_paye
    const compteId = values.compte_tresorerie_id || defaultCompteId || null
    const res = await executeOfflineSafe({
      actionType: 'creer_vente',
      label: `Vente ${values.mode_paiement} (${montantTotal.toLocaleString('fr-FR')} FCFA)`,
      payload: {
        clientId: values.client_id || null,
        modePaiement: values.mode_paiement,
        montantPaye: effectiveMontantPaye,
        compteTresorerieId: compteId,
        lignes: values.lignes
      },
      onlineAction: () => creerVente(
        values.client_id || null,
        values.mode_paiement,
        effectiveMontantPaye,
        values.lignes,
        compteId
      )
    })
    setLoading(false)
    if (res?.error) setError(res.error)
    else if (res?.offline) {
      close()
      toast.info('💾 Vente d\'intrants enregistrée hors-ligne ! Synchronisation automatique dès le retour du réseau.', { duration: 6000 })
    } else {
      const compteChoisi = comptes.find((co) => co.id === compteId)
      const methodeDirecte = effectiveMontantPaye > 0 ? detecterMethodeDirecte(compteChoisi) : null
      const clientNom = clients.find((cl) => cl.id === values.client_id)?.nom || t.walkInClient
      close()
      toast.success(t.saved)
      if (methodeDirecte && compteChoisi) {
        setEncaissementDirect({
          montant: effectiveMontantPaye,
          clientNom,
          commandeRef: `Vente ${values.mode_paiement}`,
          initialMethode: methodeDirecte,
          compteNom: compteChoisi.nom,
          identifiantMarchand: compteChoisi.identifiant_marchand ?? null,
          qrCodeUrl: compteChoisi.qr_code_url ?? null,
          detailsBancaires: compteChoisi.details_bancaires ?? null,
        })
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
      >
        <Plus className="h-4 w-4" /> {t.newButton}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
            <div className="fixed inset-0 bg-black bg-opacity-75 transition-opacity" onClick={close} />

            <div className="relative transform overflow-hidden rounded-lg bg-surface text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-2xl border border-surface-border">
              <div className="bg-surface px-4 pb-4 pt-5 sm:p-6 sm:pb-4 max-h-[75vh] overflow-y-auto">
                <h3 className="text-lg font-semibold leading-6 text-foreground mb-4">{t.newTitle}</h3>
                <form onSubmit={handleSubmit(onSubmit)} id="creer-vente-form" className="space-y-4">
                  {error && <p className="text-xs text-danger">{error}</p>}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-foreground">{t.clientOptional}</label>
                      <select {...register('client_id')} className="mt-1 block w-full rounded-md bg-background border border-surface-border text-foreground px-3 py-2">
                        <option value="">{t.walkInClient}</option>
                        {clients.map((cl) => (
                          <option key={cl.id} value={cl.id}>{cl.nom}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-foreground">{t.modePaiementLabel}</label>
                      <select {...register('mode_paiement')} className="mt-1 block w-full rounded-md bg-background border border-surface-border text-foreground px-3 py-2">
                        <option value="comptant">{t.comptant}</option>
                        <option value="credit">{t.credit}</option>
                        <option value="mixte">{t.mixte}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-foreground">{t.lignesLabel}</label>
                      <button
                        type="button"
                        onClick={() => append({ article_id: '', quantite: 1, prix_unitaire: 0 })}
                        className="text-xs font-medium text-primary hover:text-primary-hover flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" /> {t.addLine}
                      </button>
                    </div>
                    {errors.lignes?.message && <p className="text-xs text-danger mb-2">{errors.lignes.message}</p>}

                    <div className="space-y-2">
                      {fields.map((field, index) => (
                        <div key={field.id} className="grid grid-cols-[1fr_5rem_6rem_auto] gap-2 items-start">
                          <Controller
                            control={control}
                            name={`lignes.${index}.article_id`}
                            render={({ field: f }) => (
                              <select
                                {...f}
                                onChange={(e) => {
                                  f.onChange(e)
                                  const article = articles.find((a) => a.id === e.target.value)
                                  if (article) {
                                    setValue(`lignes.${index}.prix_unitaire`, article.prix_vente)
                                  }
                                }}
                                className="rounded-md bg-background border border-surface-border text-foreground px-2 py-2 text-sm"
                              >
                                <option value="">{t.articlePlaceholder}</option>
                                {articles.map((a) => (
                                  <option key={a.id} value={a.id}>{a.designation}</option>
                                ))}
                              </select>
                            )}
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder={t.quantitePlaceholder}
                            {...register(`lignes.${index}.quantite`)}
                            className="rounded-md bg-background border border-surface-border text-foreground px-2 py-2 text-sm"
                          />
                          <input
                            type="number"
                            step="any"
                            placeholder={t.prixUnitairePlaceholder}
                            {...register(`lignes.${index}.prix_unitaire`)}
                            className="rounded-md bg-background border border-surface-border text-foreground px-2 py-2 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => fields.length > 1 && remove(index)}
                            className="text-foreground-muted hover:text-danger p-2"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-surface-border pt-3">
                    <span className="text-sm text-foreground-muted">{t.totalLabel}</span>
                    <span className="text-lg font-bold text-foreground">{montantTotal.toLocaleString('fr-FR')}</span>
                  </div>

                  {(modePaiement === 'comptant' || modePaiement === 'mixte') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-foreground">{t.montantPayeLabel}</label>
                        <input
                          type="number"
                          step="any"
                          {...register('montant_paye')}
                          className="mt-1 block w-full rounded-md bg-background border border-surface-border text-foreground px-3 py-2 disabled:opacity-50"
                          readOnly={modePaiement === 'comptant'}
                        />
                        {errors.montant_paye && <p className="text-xs text-danger mt-1">{errors.montant_paye.message}</p>}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">Compte de destination</label>
                        <select
                          {...register('compte_tresorerie_id')}
                          className="mt-1 block w-full rounded-md bg-background border border-surface-border text-foreground px-3 py-2"
                        >
                          {comptes.length === 0 && <option value="">Caisse par défaut</option>}
                          {comptes.map((co) => (
                            <option key={co.id} value={co.id}>
                              {co.nom} ({co.type_compte})
                            </option>
                          ))}
                        </select>
                        {methodeDirecteSelectionnee && (
                          <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            Encaissement direct ({methodeDirecteSelectionnee === 'wave' ? 'Wave' : methodeDirecteSelectionnee === 'orange_money' ? 'Orange Money' : 'TPE Carte'} — 0 %) ouvert à la validation.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </form>
              </div>
              <div className="bg-background/50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="submit"
                  form="creer-vente-form"
                  disabled={loading}
                  className="inline-flex w-full justify-center rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover sm:ml-3 sm:w-auto disabled:opacity-50"
                >
                  {loading ? c.saving : t.validate}
                </button>
                <button
                  type="button"
                  onClick={close}
                  className="mt-3 inline-flex w-full justify-center rounded-md bg-surface px-3 py-2 text-sm font-semibold text-foreground shadow-sm ring-1 ring-inset ring-surface-border hover:bg-background sm:mt-0 sm:w-auto"
                >
                  {c.cancel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {encaissementDirect && (
        <ModalEncaissementDirect
          montant={encaissementDirect.montant}
          clientNom={encaissementDirect.clientNom}
          commandeRef={encaissementDirect.commandeRef}
          initialMethode={encaissementDirect.initialMethode}
          compteNom={encaissementDirect.compteNom}
          identifiantMarchand={encaissementDirect.identifiantMarchand}
          qrCodeUrl={encaissementDirect.qrCodeUrl}
          detailsBancaires={encaissementDirect.detailsBancaires}
          onClose={() => setEncaissementDirect(null)}
          onSuccess={() => {
            toast.success('Encaissement direct enregistré (0 % commission)')
          }}
        />
      )}
    </>
  )
}
