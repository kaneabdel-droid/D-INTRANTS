import { createClient } from '@/utils/supabase/server'
import { requireGerantOuTresorier } from '@/lib/auth/getCurrentUserContext'
import { getDictionary, getLocale } from '@/dictionaries'
import CreateCompteButton from './CreateCompteButton'
import AddEcritureButton from './AddEcritureButton'
import FitAmount from './FitAmount'
import EcritureRowActions from './EcritureRowActions'
import Link from 'next/link'
import PrintJournalButton from '@/components/PrintJournalButton'

function detecterMethodeDirecte(compte: {
  nom?: string | null
  type_compte?: string | null
  fournisseur_electronique?: string | null
}): { methode: 'wave' | 'orange_money' | 'tpe_carte'; label: string } | null {
  if (compte.type_compte === 'caisse') return null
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

export default async function TresoreriePage({ searchParams }: { searchParams: Promise<{ compte_id?: string }> }) {
  const { compte_id } = await searchParams
  const context = await requireGerantOuTresorier('/tresorerie', 'lire')
  const supabase = await createClient()
  const dict = await getDictionary(await getLocale())
  const t = dict.tresorerie
  const c = dict.common

  const { data: entreprise } = await supabase
    .from('entreprises')
    .select('nom, adresse, telephone, identification, logo_url, devise')
    .eq('id', context.entrepriseId)
    .single()

  const { data: comptes } = await supabase
    .from('comptes_tresorerie')
    .select('id, nom, type_compte, solde_initial, fournisseur_electronique, identifiant_marchand')
    .eq('magasin_id', context.magasinId)
    .order('nom')

  const { data: allMouvements } = await supabase
    .from('journal_tresorerie')
    .select('compte_tresorerie_id, type_mouvement, montant')
    .eq('magasin_id', context.magasinId)
    .limit(1000000)

  let mouvementsQuery = supabase
    .from('journal_tresorerie')
    .select('id, compte_tresorerie_id, type_mouvement, montant, categorie, motif, date_mouvement, reference_type, reference_id')
    .eq('magasin_id', context.magasinId)
    .order('date_mouvement', { ascending: false })
    .limit(50)

  if (compte_id) {
    mouvementsQuery = mouvementsQuery.eq('compte_tresorerie_id', compte_id)
  }

  const { data: mouvements } = await mouvementsQuery

  const soldeParCompte = new Map<string, number>()
  for (const c of comptes ?? []) soldeParCompte.set(c.id, 0)
  for (const m of allMouvements ?? []) {
    const courant = soldeParCompte.get(m.compte_tresorerie_id) ?? 0
    soldeParCompte.set(m.compte_tresorerie_id, courant + (m.type_mouvement === 'entree' ? Number(m.montant) : -Number(m.montant)))
  }
  const compteParId = new Map((comptes ?? []).map((c) => [c.id, c]))

  const achatIds = (mouvements ?? []).filter(m => m.reference_type === 'achat').map(m => m.reference_id).filter(Boolean) as string[]
  const venteIds = (mouvements ?? []).filter(m => m.reference_type === 'vente').map(m => m.reference_id).filter(Boolean) as string[]
  const creanceIds = (mouvements ?? []).filter(m => m.reference_type === 'creance').map(m => m.reference_id).filter(Boolean) as string[]
  const detteIds = (mouvements ?? []).filter(m => m.reference_type === 'dette').map(m => m.reference_id).filter(Boolean) as string[]
  const virementRefIds = (mouvements ?? []).filter(m => m.categorie === 'virement' && !m.reference_type && m.reference_id).map(m => m.reference_id) as string[]

  const [achatsRes, ventesRes, creancesRes, dettesRes, virementsLiesRes] = await Promise.all([
    achatIds.length > 0 ? supabase.from('achats').select('id, fournisseurs(nom)').in('id', achatIds) : Promise.resolve({ data: [] }),
    venteIds.length > 0 ? supabase.from('ventes').select('id, clients(nom)').in('id', venteIds) : Promise.resolve({ data: [] }),
    creanceIds.length > 0 ? supabase.from('creances').select('id, clients(nom)').in('id', creanceIds) : Promise.resolve({ data: [] }),
    detteIds.length > 0 ? supabase.from('dettes').select('id, fournisseurs(nom)').in('id', detteIds) : Promise.resolve({ data: [] }),
    virementRefIds.length > 0 ? supabase.from('journal_tresorerie').select('id, compte_tresorerie_id').in('id', virementRefIds) : Promise.resolve({ data: [] as { id: string; compte_tresorerie_id: string }[] }),
  ])

  const compteParEcritureVirementId = new Map<string, string>()
  virementsLiesRes.data?.forEach((v) => compteParEcritureVirementId.set(v.id, v.compte_tresorerie_id))

  const tiersMap = new Map<string, string>()
  achatsRes.data?.forEach(a => tiersMap.set(a.id, (a.fournisseurs as any)?.nom))
  ventesRes.data?.forEach(v => tiersMap.set(v.id, (v.clients as any)?.nom))
  creancesRes.data?.forEach(c => tiersMap.set(c.id, (c.clients as any)?.nom))
  dettesRes.data?.forEach(d => tiersMap.set(d.id, (d.fournisseurs as any)?.nom))
  virementsLiesRes.data?.forEach(v => {
    const nomAutreCompte = compteParId.get(v.compte_tresorerie_id)?.nom
    if (nomAutreCompte) tiersMap.set(v.id, nomAutreCompte)
  })

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto min-w-0">
          <h2 className="text-2xl font-bold font-heading text-foreground">{t.title}</h2>
          <p className="mt-2 text-sm text-foreground-muted">{context.magasinNom}</p>
        </div>
        <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none flex items-center gap-3">
          {entreprise && (
            <PrintJournalButton
              journalType="tresorerie"
              magasinId={context.magasinId}
              entreprise={entreprise}
              compteId={compte_id}
            />
          )}
          <CreateCompteButton dict={dict} />
          <AddEcritureButton comptes={comptes ?? []} dict={dict} />
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {/* Carte "Tous les comptes" */}
        <Link
          href="/tresorerie"
          className={`block min-w-0 rounded-lg bg-surface px-3 py-2 shadow-sm border transition-all ${!compte_id ? 'border-primary ring-1 ring-primary shadow-md bg-primary/5' : 'border-surface-border hover:border-primary/50'}`}
        >
          <p className="text-xs font-semibold leading-tight text-foreground [overflow-wrap:anywhere]">Tous les comptes</p>
          <p className="text-[10px] leading-tight text-foreground-muted">Solde global</p>
          <FitAmount className="mt-1 font-bold leading-tight text-foreground">
            {!compte_id ? Math.round(Array.from(soldeParCompte.values()).reduce((acc, val) => acc + val, 0)).toLocaleString('fr-FR') : '***'}
          </FitAmount>
        </Link>

        {(comptes ?? []).map((compte) => {
          const isActive = compte_id === compte.id
          const shouldShowBalance = !compte_id || isActive
          const directInfo = detecterMethodeDirecte(compte)
          const directParams = directInfo
            ? new URLSearchParams({
                methode: directInfo.methode,
                compte: compte.nom,
                ...(compte.identifiant_marchand ? { identifiant: compte.identifiant_marchand } : {}),
              }).toString()
            : ''
          return (
            <div
              key={compte.id}
              className={`relative min-w-0 rounded-lg bg-surface shadow-sm border transition-all ${isActive ? 'border-primary ring-1 ring-primary shadow-md bg-primary/5' : 'border-surface-border hover:border-primary/50'}`}
            >
              <Link
                href={isActive ? '/tresorerie' : `/tresorerie?compte_id=${compte.id}`}
                className="block px-3 py-2"
              >
                <p className={`text-xs font-semibold leading-tight text-foreground [overflow-wrap:anywhere] ${directInfo ? 'pr-12' : ''}`}>{compte.nom}</p>
                <p className="text-[10px] capitalize leading-tight text-foreground-muted">{compte.type_compte.replace('_', ' ')}</p>
                <FitAmount className="mt-1 font-bold leading-tight text-foreground">
                  {shouldShowBalance ? Math.round(soldeParCompte.get(compte.id) ?? 0).toLocaleString('fr-FR') : '***'}
                </FitAmount>
              </Link>
              {directInfo && (
                <Link
                  href={`/tresorerie/encaissements-directs?${directParams}`}
                  title={`Ouvrir l'encaissement direct (${directInfo.label}) lié à ${compte.nom}`}
                  className="absolute top-1.5 right-1.5 inline-flex items-center rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 text-[9px] font-bold transition-colors"
                >
                  {directInfo.label}
                </Link>
              )}
            </div>
          )
        })}
        {(comptes ?? []).length === 0 && (
          <p className="text-sm text-foreground-muted col-span-full">{t.emptyComptes}</p>
        )}
      </div>

      <h3 className="mt-10 mb-4 text-lg font-semibold text-foreground">{t.journal}</h3>
      <div className="overflow-hidden overflow-x-auto shadow ring-1 ring-surface-border rounded-lg bg-surface">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background/50">
            <tr>
              <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-foreground sm:pl-6">{t.colDate}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCompte}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">Tiers</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCategorie}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colMotif}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">{t.colMontant}</th>
              <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                <span className="sr-only">{c.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {(mouvements ?? []).map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-foreground-muted sm:pl-6">
                  {m.date_mouvement ? new Date(m.date_mouvement).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
                </td>
                <td className="px-3 py-4 text-sm text-foreground">{compteParId.get(m.compte_tresorerie_id)?.nom ?? '-'}</td>
                <td className="px-3 py-4 text-sm text-foreground">{m.reference_id ? (tiersMap.get(m.reference_id) ?? '-') : '-'}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted capitalize">{(m.categorie ?? '-').replace('_', ' ')}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{m.motif || '-'}</td>
                <td className={`px-3 py-4 text-sm text-right font-medium ${m.type_mouvement === 'entree' ? 'text-success' : 'text-danger'}`}>
                  {m.type_mouvement === 'entree' ? '+' : '-'}{Number(m.montant).toLocaleString('fr-FR')}
                </td>
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                  {m.reference_type ? (
                    <span className="text-xs text-foreground-muted capitalize">{m.reference_type.replace('_', ' ')}</span>
                  ) : (
                    <EcritureRowActions
                      ecriture={m}
                      comptes={comptes ?? []}
                      compteContrepartieId={m.reference_id ? compteParEcritureVirementId.get(m.reference_id) ?? null : null}
                      dict={dict}
                    />
                  )}
                </td>
              </tr>
            ))}
            {(mouvements ?? []).length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-sm text-foreground-muted">{t.emptyMouvements}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
