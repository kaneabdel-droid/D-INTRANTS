'use client'

import { useState, useMemo } from 'react'
import { Search, Filter, X } from 'lucide-react'
import type { Dictionary } from '@/dictionaries'
import ArticleRowActions from './ArticleRowActions'

type Categorie = { id: string; nom: string }
type Article = {
  id: string
  designation: string
  reference: string | null
  categorie_id: string | null
  unite: string
  prix_vente: number
  seuil_alerte: number
  actif: boolean
}

export default function ArticlesListClient({
  articles,
  categories,
  dict,
}: {
  articles: Article[]
  categories: Categorie[]
  dict: Dictionary
}) {
  const t = dict.articles
  const c = dict.common
  const [categorieFiltre, setCategorieFiltre] = useState<string>('')
  const [recherche, setRecherche] = useState<string>('')

  const categorieParId = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.nom])),
    [categories]
  )

  const articlesFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return articles.filter((a) => {
      const matchCategorie =
        !categorieFiltre ||
        (categorieFiltre === '__sans_categorie__'
          ? !a.categorie_id
          : a.categorie_id === categorieFiltre)
      const matchRecherche =
        !q ||
        a.designation.toLowerCase().includes(q) ||
        (a.reference || '').toLowerCase().includes(q)
      return matchCategorie && matchRecherche
    })
  }, [articles, categorieFiltre, recherche])

  const hasSansCategorie = useMemo(() => articles.some((a) => !a.categorie_id), [articles])

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground-muted" />
          <input
            type="text"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un article par désignation ou référence…"
            className="w-full rounded-md bg-surface border border-surface-border pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-3 h-4 w-4 text-foreground-muted" />
            <select
              value={categorieFiltre}
              onChange={(e) => setCategorieFiltre(e.target.value)}
              aria-label="Filtrer par catégorie"
              className="rounded-md bg-surface border border-surface-border pl-9 pr-8 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Toutes les catégories ({articles.length})</option>
              {categories.map((cat) => {
                const count = articles.filter((a) => a.categorie_id === cat.id).length
                return (
                  <option key={cat.id} value={cat.id}>
                    {cat.nom} ({count})
                  </option>
                )
              })}
              {hasSansCategorie && (
                <option value="__sans_categorie__">
                  Sans catégorie ({articles.filter((a) => !a.categorie_id).length})
                </option>
              )}
            </select>
          </div>

          {(categorieFiltre || recherche) && (
            <button
              type="button"
              onClick={() => {
                setCategorieFiltre('')
                setRecherche('')
              }}
              className="inline-flex items-center gap-1 rounded-md border border-surface-border bg-surface px-2.5 py-2 text-xs font-medium text-foreground-muted hover:text-foreground"
              title="Réinitialiser les filtres"
            >
              <X className="h-3.5 w-3.5" />
              <span>Effacer</span>
            </button>
          )}
        </div>
      </div>

      <div className="text-xs text-foreground-muted">
        {articlesFiltres.length} article{articlesFiltres.length > 1 ? 's' : ''} affiché{articlesFiltres.length > 1 ? 's' : ''}
        {categorieFiltre && categorieFiltre !== '__sans_categorie__' && (
          <>
            {' '}dans <span className="font-semibold text-foreground">{categorieParId.get(categorieFiltre)}</span>
          </>
        )}
        {categorieFiltre === '__sans_categorie__' && (
          <>
            {' '}sans catégorie
          </>
        )}
      </div>

      <div className="overflow-hidden overflow-x-auto shadow ring-1 ring-surface-border rounded-lg bg-surface">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background/50">
            <tr>
              <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-foreground sm:pl-6">{t.colDesignation}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colReference}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colCategorie}</th>
              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">{t.colUnite}</th>
              <th scope="col" className="px-3 py-3.5 text-right text-sm font-semibold text-foreground">{t.colPrixVente}</th>
              <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                <span className="sr-only">{c.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {articlesFiltres.map((article) => (
              <tr key={article.id} className="hover:bg-background/50 transition-colors">
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-foreground sm:pl-6">{article.designation}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{article.reference || '-'}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{article.categorie_id ? categorieParId.get(article.categorie_id) : '-'}</td>
                <td className="px-3 py-4 text-sm text-foreground-muted">{article.unite}</td>
                <td className="px-3 py-4 text-sm text-right text-foreground">{Number(article.prix_vente).toLocaleString('fr-FR')}</td>
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                  <ArticleRowActions article={article} categories={categories} dict={dict} />
                </td>
              </tr>
            ))}
            {articlesFiltres.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-sm text-foreground-muted">
                  {articles.length === 0 ? t.empty : 'Aucun article ne correspond à ce filtre.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
