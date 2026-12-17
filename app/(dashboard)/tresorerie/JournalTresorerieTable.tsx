'use client'

import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Loader2, X, ReceiptText } from 'lucide-react'
import type { Dictionary } from '@/dictionaries'
import EcritureRowActions from './EcritureRowActions'
import { getDetailOperationTresorerie, type DetailOperationTresorerie } from './actions'

export type JournalRowItem = {
  id: string
  compte_tresorerie_id: string
  compteNom: string
  dateLabel: string
  categorie: string | null
  tiers: string
  motif: string | null
  type_mouvement: string
  montant: number
  reference_id: string | null
  reference_type: string | null
  compteContrepartieId: string | null
  originLabel: string | null
}

export default function JournalTresorerieTable({
  rows,
  comptes,
  dict,
  colOrder = 'categorie_tiers',
}: {
  rows: JournalRowItem[]
  comptes: { id: string; nom: string }[]
  dict: Dictionary
  colOrder?: 'categorie_tiers' | 'tiers_categorie'
}) {
  const t = dict.tresorerie
  const c = dict.common
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [detail, setDetail] = useState<DetailOperationTresorerie | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)

  async function handleRowClick(rowId: string) {
    setLoadingId(rowId)
    setDetailError(null)
    const res = await getDetailOperationTresorerie(rowId)
    setLoadingId(null)
    if (res.error) setDetailError(res.error)
    else if (res.data) setDetail(res.data)
  }

  return (
    <>
      <div className="overflow-hidden overflow-x-auto shadow ring-1 ring-surface-border rounded-lg bg-surface">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background/50">
            <tr>
              <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-foreground sm:pl-6">{t.colDate}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCompte}</th>
              {colOrder === 'tiers_categorie' ? (
                <>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">Tiers</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCategorie}</th>
                </>
              ) : (
                <>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCategorie}</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">Tiers</th>
                </>
              )}
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colMotif}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">{t.colMontant}</th>
              <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                <span className="sr-only">{c.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {rows.map((m) => (
              <tr
                key={m.id}
                onClick={() => handleRowClick(m.id)}
                title="Cliquer pour voir le détail de cette opération"
                className="cursor-pointer hover:bg-primary/5 transition-colors"
              >
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-foreground-muted sm:pl-6">
                  <span className="inline-flex items-center gap-1.5">
                    {loadingId === m.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                    {m.dateLabel}
                  </span>
                </td>
                <td className="px-3 py-4 text-sm text-foreground">{m.compteNom}</td>
                {colOrder === 'tiers_categorie' ? (
                  <>
                    <td className="px-3 py-4 text-sm text-foreground">{m.tiers}</td>
                    <td className="px-3 py-4 text-sm text-foreground-muted capitalize">{(m.categorie ?? '-').replace('_', ' ')}</td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-4 text-sm text-foreground-muted capitalize">{(m.categorie ?? '-').replace('_', ' ')}</td>
                    <td className="px-3 py-4 text-sm text-foreground-muted">{m.tiers}</td>
                  </>
                )}
                <td className="px-3 py-4 text-sm text-foreground-muted">{m.motif || '-'}</td>
                <td className={`px-3 py-4 text-sm text-right font-medium ${m.type_mouvement === 'entree' ? 'text-success' : 'text-danger'}`}>
                  {m.type_mouvement === 'entree' ? '+' : '-'}{Number(m.montant).toLocaleString('fr-FR')}
                </td>
                <td
                  className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6"
                  onClick={(e) => e.stopPropagation()}
                >
                  <EcritureRowActions
                    ecriture={m}
                    comptes={comptes}
                    compteContrepartieId={m.compteContrepartieId}
                    originLabel={m.originLabel}
                    dict={dict}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-sm text-foreground-muted">{t.emptyMouvements}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {detailError && (
        <p className="mt-2 text-xs text-danger">{detailError}</p>
      )}

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto"
          onClick={() => setDetail(null)}
        >
          <div
            className="relative w-full max-w-xl rounded-2xl bg-surface border border-surface-border shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-surface-border">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-xl ${
                    detail.typeMouvement === 'entree'
                      ? 'bg-success/10 text-success'
                      : 'bg-danger/10 text-danger'
                  }`}
                >
                  {detail.typeMouvement === 'entree' ? (
                    <ArrowDownLeft className="h-5 w-5" />
                  ) : (
                    <ArrowUpRight className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        detail.typeMouvement === 'entree'
                          ? 'bg-success/10 text-success'
                          : 'bg-danger/10 text-danger'
                      }`}
                    >
                      {detail.typeMouvement === 'entree' ? 'Encaissement' : 'Décaissement'}
                    </span>
                    {detail.pieceNumero && (
                      <span className="text-xs font-mono text-foreground-muted">
                        N° {detail.pieceNumero}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-foreground mt-0.5">
                    {detail.typeMouvement === 'entree' ? '+' : '-'}
                    {detail.montant.toLocaleString('fr-FR')} FCFA
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-background"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-background/60 border border-surface-border p-3.5 text-xs">
                <div>
                  <span className="text-foreground-muted block">Date &amp; heure</span>
                  <span className="font-semibold text-foreground">
                    {detail.dateMouvement
                      ? new Date(detail.dateMouvement).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-foreground-muted block">Compte de trésorerie</span>
                  <span className="font-semibold text-foreground">{detail.compteNom}</span>
                </div>
                <div>
                  <span className="text-foreground-muted block">Catégorie / Origine</span>
                  <span className="font-semibold text-foreground capitalize">
                    {(detail.referenceType || detail.categorie || 'manuel').replace('_', ' ')}
                  </span>
                </div>
                {detail.tiersNom && (
                  <div>
                    <span className="text-foreground-muted block">
                      {detail.referenceType === 'achat' || detail.referenceType === 'dette' ? 'Fournisseur' : 'Client'}
                    </span>
                    <span className="font-semibold text-foreground">{detail.tiersNom}</span>
                  </div>
                )}
                {detail.modePaiement && (
                  <div>
                    <span className="text-foreground-muted block">Mode de paiement</span>
                    <span className="font-semibold text-foreground capitalize">{detail.modePaiement}</span>
                  </div>
                )}
                {detail.compteContrepartieNom && (
                  <div>
                    <span className="text-foreground-muted block">
                      {detail.typeMouvement === 'sortie' ? 'Compte crédité' : 'Compte débité'}
                    </span>
                    <span className="font-semibold text-foreground">{detail.compteContrepartieNom}</span>
                  </div>
                )}
                <div className="col-span-2">
                  <span className="text-foreground-muted block">Motif / Libellé</span>
                  <span className="font-medium text-foreground">{detail.motif || '-'}</span>
                </div>
              </div>

              {detail.lignes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                    <ReceiptText className="h-3.5 w-3.5 text-primary" />
                    <span>
                      Détail des articles ({detail.lignes.length} ligne{detail.lignes.length > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div className="overflow-hidden overflow-x-auto rounded-xl border border-surface-border">
                    <table className="min-w-full divide-y divide-surface-border text-xs">
                      <thead className="bg-background/60">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-foreground">Article</th>
                          <th className="px-3 py-2 text-right font-semibold text-foreground">Qté</th>
                          <th className="px-3 py-2 text-right font-semibold text-foreground">P.U.</th>
                          <th className="px-3 py-2 text-right font-semibold text-foreground">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-surface-border bg-surface">
                        {detail.lignes.map((l, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-medium text-foreground">{l.designation}</td>
                            <td className="px-3 py-2 text-right text-foreground-muted">
                              {l.quantite.toLocaleString('fr-FR')} {l.unite}
                            </td>
                            <td className="px-3 py-2 text-right text-foreground-muted">
                              {l.prixUnitaire.toLocaleString('fr-FR')}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-foreground">
                              {l.montantLigne.toLocaleString('fr-FR')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {detail.montantTotalDocument !== null && (
                <div className="rounded-xl border border-surface-border bg-background/40 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-foreground-muted">Total pièce :</span>
                    <span className="font-bold text-foreground">
                      {detail.montantTotalDocument.toLocaleString('fr-FR')} FCFA
                    </span>
                  </div>
                  {detail.montantPayeDocument !== null && (
                    <div className="flex justify-between">
                      <span className="text-foreground-muted">Montant payé :</span>
                      <span className="font-semibold text-success">
                        {detail.montantPayeDocument.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                  )}
                  {detail.montantRestantDocument !== null && detail.montantRestantDocument > 0 && (
                    <div className="flex justify-between">
                      <span className="text-foreground-muted">Reste à régler :</span>
                      <span className="font-semibold text-warning">
                        {detail.montantRestantDocument.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end px-5 py-3 border-t border-surface-border bg-background/40">
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
