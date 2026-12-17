'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireGerant } from '@/lib/auth/getCurrentUserContext'

type ActionResult = { success?: true; achatId?: string; error?: string }

type Ligne = { article_id: string; quantite: number; prix_unitaire_achat: number }

export async function creerAchat(
  fournisseurId: string | null,
  modePaiement: 'comptant' | 'credit' | 'mixte',
  montantPaye: number,
  lignes: Ligne[],
  compteTresorerieId?: string | null
): Promise<ActionResult> {
  const context = await requireGerant('/achats', 'ecrire')
  const supabase = await createClient()

  if (lignes.length === 0) return { error: 'Ajoutez au moins une ligne' }

  const montantTotal = lignes.reduce(
    (sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix_unitaire_achat) || 0),
    0
  )
  // Tout achat comptant est toujours intégralement payé / décaissé
  const effectiveMontantPaye =
    modePaiement === 'comptant'
      ? montantTotal
      : modePaiement === 'credit'
        ? 0
        : Math.min(Math.max(Number(montantPaye) || 0, 0), montantTotal)

  let achatId: string | null = null
  const rpcWithCompte = await supabase.rpc('creer_achat', {
    p_magasin_id: context.magasinId,
    p_fournisseur_id: fournisseurId,
    p_mode_paiement: modePaiement,
    p_montant_paye: effectiveMontantPaye,
    p_lignes: lignes,
    p_compte_tresorerie_id: compteTresorerieId || null,
  })

  if (rpcWithCompte.error) {
    const isSigMismatch = /creer_achat|function|parameter|p_compte_tresorerie_id/i.test(
      rpcWithCompte.error.message || ''
    )
    if (!isSigMismatch) return { error: rpcWithCompte.error.message }

    const fallback = await supabase.rpc('creer_achat', {
      p_magasin_id: context.magasinId,
      p_fournisseur_id: fournisseurId,
      p_mode_paiement: modePaiement,
      p_montant_paye: effectiveMontantPaye,
      p_lignes: lignes,
    })
    if (fallback.error) return { error: fallback.error.message }
    achatId = fallback.data as string
  } else {
    achatId = rpcWithCompte.data as string
  }

  // Garantie supplémentaire : s'assurer que le décaissement existe et pointe sur le compte choisi
  if (achatId && effectiveMontantPaye > 0) {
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
        .eq('reference_id', achatId)
        .eq('reference_type', 'achat')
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
          type_mouvement: 'sortie',
          montant: effectiveMontantPaye,
          categorie: 'achat',
          reference_id: achatId,
          reference_type: 'achat',
          motif: 'Paiement achat',
          utilisateur_id: context.userId,
        })
      }
    }
  }

  revalidatePath('/achats')
  revalidatePath('/stock')
  revalidatePath('/dettes')
  revalidatePath('/tresorerie')
  revalidatePath('/dashboard')
  return { success: true, achatId: achatId ?? undefined }
}

export async function annulerAchat(achatId: string): Promise<ActionResult> {
  await requireGerant('/achats', 'modifier')
  const supabase = await createClient()

  // Réconciliation complète (stock, dette, trésorerie) dans la RPC
  // annuler_achat (migration 18) — voir son commentaire pour le détail des
  // garde-fous (dette déjà réglée, stock déjà revendu).
  const { error } = await supabase.rpc('annuler_achat', { p_achat_id: achatId })
  if (error) return { error: error.message }

  revalidatePath('/achats')
  revalidatePath('/stock')
  revalidatePath('/dettes')
  revalidatePath('/tresorerie')
  revalidatePath('/comparatif')
  revalidatePath('/rentabilite')
  revalidatePath('/dashboard')
  return { success: true }
}
