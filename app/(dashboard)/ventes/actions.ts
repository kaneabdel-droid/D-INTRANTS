'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireGerant } from '@/lib/auth/getCurrentUserContext'

type ActionResult = { success?: true; venteId?: string; error?: string }

type Ligne = { article_id: string; quantite: number; prix_unitaire: number }

export async function creerVente(
  clientId: string | null,
  modePaiement: 'comptant' | 'credit' | 'mixte',
  montantPaye: number,
  lignes: Ligne[],
  compteTresorerieId?: string | null
): Promise<ActionResult> {
  const context = await requireGerant('/ventes', 'ecrire')
  const supabase = await createClient()

  if (lignes.length === 0) return { error: 'Ajoutez au moins une ligne' }

  const montantTotal = lignes.reduce(
    (sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix_unitaire) || 0),
    0
  )
  // Toute vente comptant est toujours intégralement encaissée
  const effectiveMontantPaye =
    modePaiement === 'comptant'
      ? montantTotal
      : modePaiement === 'credit'
        ? 0
        : Math.min(Math.max(Number(montantPaye) || 0, 0), montantTotal)

  let venteId: string | null = null
  const rpcWithCompte = await supabase.rpc('creer_vente', {
    p_magasin_id: context.magasinId,
    p_client_id: clientId,
    p_mode_paiement: modePaiement,
    p_montant_paye: effectiveMontantPaye,
    p_lignes: lignes,
    p_compte_tresorerie_id: compteTresorerieId || null,
  })

  if (rpcWithCompte.error) {
    // Rétrocompatibilité si la migration 33 (paramètre p_compte_tresorerie_id) n'est pas encore appliquée
    const isSigMismatch = /creer_vente|function|parameter|p_compte_tresorerie_id/i.test(
      rpcWithCompte.error.message || ''
    )
    if (!isSigMismatch) return { error: rpcWithCompte.error.message }

    const fallback = await supabase.rpc('creer_vente', {
      p_magasin_id: context.magasinId,
      p_client_id: clientId,
      p_mode_paiement: modePaiement,
      p_montant_paye: effectiveMontantPaye,
      p_lignes: lignes,
    })
    if (fallback.error) return { error: fallback.error.message }
    venteId = fallback.data as string
  } else {
    venteId = rpcWithCompte.data as string
  }

  // Garantie supplémentaire : s'assurer que le mouvement de trésorerie existe et pointe sur le bon compte de destination
  if (venteId && effectiveMontantPaye > 0) {
    let targetCompteId = compteTresorerieId || null
    if (!targetCompteId) {
      const { data: comptes } = await supabase
        .from('comptes_tresorerie')
        .select('id, type_compte')
        .eq('magasin_id', context.magasinId)
      const caisse = (comptes ?? []).find((c) => c.type_compte === 'caisse') || (comptes ?? [])[0]
      targetCompteId = caisse?.id ?? null
    }
    if (targetCompteId) {
      const { data: existingTx } = await supabase
        .from('journal_tresorerie')
        .select('id, compte_tresorerie_id')
        .eq('reference_id', venteId)
        .eq('reference_type', 'vente')
        .maybeSingle()

      if (existingTx) {
        if (compteTresorerieId && existingTx.compte_tresorerie_id !== targetCompteId) {
          await supabase
            .from('journal_tresorerie')
            .update({ compte_tresorerie_id: targetCompteId })
            .eq('id', existingTx.id)
        }
      } else {
        await supabase.from('journal_tresorerie').insert({
          magasin_id: context.magasinId,
          compte_tresorerie_id: targetCompteId,
          type_mouvement: 'entree',
          montant: effectiveMontantPaye,
          categorie: 'vente',
          reference_id: venteId,
          reference_type: 'vente',
          motif: 'Encaissement vente',
          utilisateur_id: context.userId,
        })
      }
    }
  }

  revalidatePath('/ventes')
  revalidatePath('/stock')
  revalidatePath('/creances')
  revalidatePath('/tresorerie')
  revalidatePath('/dashboard')
  return { success: true, venteId: venteId ?? undefined }
}

export async function annulerVente(venteId: string): Promise<ActionResult> {
  await requireGerant('/ventes', 'modifier')
  const supabase = await createClient()

  // Toute la logique de réconciliation (stock, créance, trésorerie) vit dans
  // la RPC annuler_vente (migration 18) — jamais un simple changement de
  // statut, qui laisserait le stock/la trésorerie/les créances faussés.
  const { error } = await supabase.rpc('annuler_vente', { p_vente_id: venteId })
  if (error) return { error: error.message }

  revalidatePath('/ventes')
  revalidatePath('/stock')
  revalidatePath('/creances')
  revalidatePath('/tresorerie')
  revalidatePath('/comparatif')
  revalidatePath('/rentabilite')
  revalidatePath('/dashboard')
  return { success: true }
}
