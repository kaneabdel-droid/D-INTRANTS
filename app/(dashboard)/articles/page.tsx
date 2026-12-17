import { createClient } from '@/utils/supabase/server'
import { requireGerant } from '@/lib/auth/getCurrentUserContext'
import { getDictionary, getLocale } from '@/dictionaries'
import CreateArticleButton from './CreateArticleButton'
import ArticlesListClient from './ArticlesListClient'

export default async function ArticlesPage() {
  await requireGerant('/articles', 'lire')
  const supabase = await createClient()
  const dict = await getDictionary(await getLocale())
  const t = dict.articles

  const { data: categories } = await supabase.from('categories').select('id, nom').order('nom')
  const { data: articles } = await supabase
    .from('articles')
    .select('id, designation, reference, categorie_id, unite, prix_vente, seuil_alerte, actif')
    .order('designation')

  return (
    <div>
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto min-w-0">
          <h2 className="text-2xl font-bold font-heading text-foreground">{t.title}</h2>
          <p className="mt-2 text-sm text-foreground-muted">{t.subtitle}</p>
        </div>
        <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
          <CreateArticleButton categories={categories ?? []} dict={dict} />
        </div>
      </div>

      <ArticlesListClient
        articles={articles ?? []}
        categories={categories ?? []}
        dict={dict}
      />
    </div>
  )
}
