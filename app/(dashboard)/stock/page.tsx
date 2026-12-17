import Link from 'next/link'
import { createClient } from '@/utils/supabase/server'
import { requireGerant } from '@/lib/auth/getCurrentUserContext'
import { AlertTriangle, AlertOctagon, ArrowRight } from 'lucide-react'
import { getDictionary, getLocale } from '@/dictionaries'
import AjustementStockButton from './AjustementStockButton'

export default async function StockPage() {
  const context = await requireGerant('/stock', 'lire')
  const supabase = await createClient()
  const dict = await getDictionary(await getLocale())
  const t = dict.stock

  const { data: articles } = await supabase
    .from('articles')
    .select('id, designation, unite, seuil_alerte')
    .eq('actif', true)
    .order('designation')

  const { data: stocks } = await supabase
    .from('stocks')
    .select('article_id, quantite, updated_at')
    .eq('magasin_id', context.magasinId)

  const { data: mouvements } = await supabase
    .from('mouvements_stock')
    .select('id, article_id, type_mouvement, quantite, motif, created_at')
    .eq('magasin_id', context.magasinId)
    .order('created_at', { ascending: false })
    .limit(20)

  const stockParArticle = new Map((stocks ?? []).map((s) => [s.article_id, s.quantite]))
  const articleParId = new Map((articles ?? []).map((a) => [a.id, a]))

  const libellesMouvement: Record<string, string> = t.movementLabels

  const articlesEnrichis = (articles ?? []).map((a) => {
    const quantite = Number(stockParArticle.get(a.id) ?? 0)
    const seuil = Number(a.seuil_alerte ?? 0)
    const niveau: 'rupture' | 'bas' | 'ok' =
      quantite <= 0 ? 'rupture' : quantite <= seuil ? 'bas' : 'ok'
    return { ...a, quantite, seuil, niveau }
  })
  const articlesRupture = articlesEnrichis.filter((a) => a.niveau === 'rupture')
  const articlesBas = articlesEnrichis.filter((a) => a.niveau === 'bas')
  const ordreNiveau = { rupture: 0, bas: 1, ok: 2 } as const
  const articlesTries = [...articlesEnrichis].sort(
    (a, b) => ordreNiveau[a.niveau] - ordreNiveau[b.niveau] || a.designation.localeCompare(b.designation)
  )

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto min-w-0">
          <h2 className="text-2xl font-bold font-heading text-foreground">{t.title}</h2>
          <p className="mt-2 text-sm text-foreground-muted">{t.subtitle}</p>
        </div>
        <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
          <AjustementStockButton articles={(articles ?? []).map((a) => ({ id: a.id, designation: a.designation, unite: a.unite }))} dict={dict} />
        </div>
      </div>

      {(articlesRupture.length > 0 || articlesBas.length > 0) && (
        <div className="mt-6 rounded-xl border border-danger/30 bg-danger/5 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-5 w-5 text-danger shrink-0" />
              <p className="text-sm font-bold text-foreground">
                Alerte Stock :{' '}
                {articlesRupture.length > 0 && (
                  <span className="text-danger">
                    {articlesRupture.length} rupture{articlesRupture.length > 1 ? 's' : ''} (stock nul)
                  </span>
                )}
                {articlesRupture.length > 0 && articlesBas.length > 0 && ' · '}
                {articlesBas.length > 0 && (
                  <span className="text-warning">
                    {articlesBas.length} stock{articlesBas.length > 1 ? 's' : ''} trop bas
                  </span>
                )}
              </p>
            </div>
            <Link
              href="/achats"
              className="inline-flex items-center gap-1 rounded-md bg-danger px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              Réapprovisionner <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {articlesRupture.slice(0, 12).map((a) => (
              <span
                key={a.id}
                className="inline-flex items-center gap-1 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-0.5 text-xs font-medium text-danger"
              >
                {a.designation} : {a.quantite.toLocaleString('fr-FR')} {a.unite}
              </span>
            ))}
            {articlesBas.slice(0, 12).map((a) => (
              <span
                key={a.id}
                className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning"
              >
                {a.designation} : {a.quantite.toLocaleString('fr-FR')} / seuil {a.seuil} {a.unite}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 overflow-hidden overflow-x-auto shadow ring-1 ring-surface-border rounded-lg bg-surface">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background/50">
            <tr>
              <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-foreground sm:pl-6">{t.colArticle}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">{t.colQuantiteDispo}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">Seuil d&apos;alerte</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colStatut}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {articlesTries.map((article) => (
              <tr
                key={article.id}
                className={`transition-colors ${
                  article.niveau === 'rupture'
                    ? 'bg-danger/5 hover:bg-danger/10'
                    : article.niveau === 'bas'
                      ? 'bg-warning/5 hover:bg-warning/10'
                      : 'hover:bg-background/50'
                }`}
              >
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-foreground sm:pl-6">{article.designation}</td>
                <td className={`px-3 py-4 text-sm text-right font-semibold ${article.niveau === 'rupture' ? 'text-danger' : article.niveau === 'bas' ? 'text-warning' : 'text-foreground'}`}>
                  {article.quantite.toLocaleString('fr-FR')} {article.unite}
                </td>
                <td className="px-3 py-4 text-sm text-right text-foreground-muted">
                  {article.seuil.toLocaleString('fr-FR')} {article.unite}
                </td>
                <td className="px-3 py-4 text-sm">
                  {article.niveau === 'rupture' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 border border-danger/30 px-2.5 py-0.5 text-xs font-bold text-danger">
                      <AlertOctagon className="h-3.5 w-3.5" /> Rupture (stock nul)
                    </span>
                  ) : article.niveau === 'bas' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 border border-warning/30 px-2.5 py-0.5 text-xs font-bold text-warning">
                      <AlertTriangle className="h-3.5 w-3.5" /> {t.lowStock}
                    </span>
                  ) : (
                    <span className="text-success font-medium">{t.ok}</span>
                  )}
                </td>
              </tr>
            ))}
            {articlesTries.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-sm text-foreground-muted">{t.emptyArticles}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3 className="mt-10 mb-4 text-lg font-semibold text-foreground">{t.recentMovements}</h3>
      <div className="overflow-hidden overflow-x-auto shadow ring-1 ring-surface-border rounded-lg bg-surface">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background/50">
            <tr>
              <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-foreground sm:pl-6">{t.colDate}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colArticle}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colType}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">{t.colQuantite}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colMotif}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {(mouvements ?? []).map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-foreground-muted sm:pl-6">
                  {m.created_at ? new Date(m.created_at).toLocaleString('fr-FR') : '-'}
                </td>
                <td className="px-3 py-4 text-sm text-foreground">{articleParId.get(m.article_id)?.designation ?? '-'}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{libellesMouvement[m.type_mouvement] ?? m.type_mouvement}</td>
                <td className="px-3 py-4 text-sm text-right text-foreground">{Number(m.quantite).toLocaleString('fr-FR')}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{m.motif || '-'}</td>
              </tr>
            ))}
            {(mouvements ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sm text-foreground-muted">{t.emptyMovements}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
