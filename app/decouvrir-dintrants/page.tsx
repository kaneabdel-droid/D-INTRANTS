import Link from 'next/link'
import { ArrowLeft, ArrowRight, Building2, LayoutDashboard, Boxes, ShoppingCart, HandCoins, Wallet, BookOpen, HardDrive, Download, Apple, Smartphone } from 'lucide-react'
import LanguageSelector from '@/components/LanguageSelector'
import { getDictionary, getLocale } from '@/dictionaries'
import { loginDemo } from './actions'

export const metadata = {
  title: 'Découvrir d-intrants — Comment ça marche',
}

export default async function DecouvrirDintrantsPage({
  searchParams,
}: {
  searchParams?: Promise<{ demo_error?: string }>
}) {
  const params = await searchParams
  const demoError = params?.demo_error === '1'
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const d = dict.decouvrir

  const modules = [
    { icon: Boxes, title: d.moduleStock.title, desc: d.moduleStock.desc },
    { icon: ShoppingCart, title: d.moduleVentes.title, desc: d.moduleVentes.desc },
    { icon: HandCoins, title: d.moduleCreances.title, desc: d.moduleCreances.desc },
    { icon: Wallet, title: d.moduleTresorerie.title, desc: d.moduleTresorerie.desc },
    { icon: BookOpen, title: (d as any).moduleComptabilite?.title || 'Comptabilité & États SYSCOHADA', desc: (d as any).moduleComptabilite?.desc || 'Livre-journal, Grand Livre, Balance 6 colonnes, Bilan, Compte de Résultat et Liasse Fiscale certifiée.' },
  ]

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      <main>
        {/* Hero */}
        <section className="py-16 lg:py-24 bg-gradient-to-br from-surface to-background relative">
          <div className="absolute top-4 right-4">
            <LanguageSelector currentLang={locale} />
          </div>
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl text-center">
            <Link href="/" className="text-sm font-medium text-foreground-muted hover:text-primary flex items-center justify-center gap-2 mb-6">
              <ArrowLeft className="w-4 h-4" /> {d.backHome}
            </Link>
            <h1 className="text-4xl md:text-6xl font-bold font-heading tracking-tight mb-6">
              {d.heroTitlePrefix} <span className="text-primary">d-intrants</span> {d.heroTitleSuffix}
            </h1>
            <p className="text-lg md:text-xl text-foreground-muted leading-relaxed">{d.heroSubtitle}</p>
          </div>
        </section>

        {/* Démo en direct */}
        <section className="py-16 bg-primary/5 border-y border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-2xl text-center">
            <h2 className="text-2xl md:text-3xl font-bold font-heading mb-3">{d.demoTitle}</h2>
            <p className="text-foreground-muted mb-8">{d.demoDesc}</p>
            {demoError && (
              <p className="mb-6 text-sm bg-danger/10 text-danger p-3 rounded-md max-w-md mx-auto">
                {d.demoError}
              </p>
            )}
            <div className="grid sm:grid-cols-3 gap-4">
              <form action={loginDemo}>
                <input type="hidden" name="role" value="admin" />
                <button type="submit" className="w-full flex flex-col items-center gap-2 rounded-xl border border-surface-border bg-background p-5 hover:border-primary hover:shadow-md transition-all">
                  <Building2 className="w-6 h-6 text-primary" />
                  <span className="font-semibold">{d.demoAdmin}</span>
                  <span className="text-xs text-foreground-muted">{d.demoAdminRole}</span>
                </button>
              </form>
              <form action={loginDemo}>
                <input type="hidden" name="role" value="gerant1" />
                <button type="submit" className="w-full flex flex-col items-center gap-2 rounded-xl border border-surface-border bg-background p-5 hover:border-primary hover:shadow-md transition-all">
                  <LayoutDashboard className="w-6 h-6 text-primary" />
                  <span className="font-semibold">{d.demoGerant1}</span>
                  <span className="text-xs text-foreground-muted">{d.demoGerant1Role}</span>
                </button>
              </form>
              <form action={loginDemo}>
                <input type="hidden" name="role" value="gerant2" />
                <button type="submit" className="w-full flex flex-col items-center gap-2 rounded-xl border border-surface-border bg-background p-5 hover:border-primary hover:shadow-md transition-all">
                  <LayoutDashboard className="w-6 h-6 text-primary" />
                  <span className="font-semibold">{d.demoGerant2}</span>
                  <span className="text-xs text-foreground-muted">{d.demoGerant2Role}</span>
                </button>
              </form>
            </div>
            <p className="mt-6 text-xs text-foreground-muted">{d.demoNote}</p>
          </div>
        </section>

        {/* Modules */}
        <section className="py-20 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
            <h2 className="text-3xl font-bold font-heading text-center mb-12">{d.modulesTitle}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {modules.map((m, i) => (
                <div key={i} className={`rounded-2xl border border-surface-border bg-surface p-8 ${i === 4 ? 'sm:col-span-2 lg:col-span-1 border-primary/30 shadow-sm' : ''}`}>
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                    <m.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">{m.title}</h3>
                  <p className="text-foreground-muted">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Version Locale 100 % Hors-ligne */}
        <section className="py-16 bg-primary/5 border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl text-center space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary">
              <HardDrive className="w-3.5 h-3.5" /> D-INTRANTS Local · Sans Internet requis
            </span>
            <h2 className="text-2xl md:text-3xl font-bold font-heading">Installez D-INTRANTS Local en 1 clic</h2>
            <p className="text-foreground-muted max-w-2xl mx-auto">
              Essai gratuit de 7 jours inclus à l&apos;installation. Fonctionne sur Windows, macOS, Android &amp; iOS avec synchronisation chiffrée et reçus PDF.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href="/downloads/D-INTRANTS-Local-Setup.exe" download className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow hover:opacity-90">
                <Download className="w-4 h-4" /> Windows (.exe)
              </a>
              <a href="/downloads/D-INTRANTS-Local-Installer-Mac.command" download className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-background px-5 py-3 text-sm font-bold text-foreground hover:border-primary">
                <Apple className="w-4 h-4" /> macOS (.command)
              </a>
                <a href="/downloads/D-INTRANTS-Local-Installer-Linux.sh" download className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:border-primary">
                  Linux (.sh)
                </a>
              <a href="/local-app/index.html" className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-background px-5 py-3 text-sm font-bold text-primary hover:bg-primary/10">
                <Smartphone className="w-4 h-4" /> Mobile (Android / iOS)
              </a>
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="py-16 bg-surface border-t border-surface-border text-center">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Link href="/tarifs" className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-lg font-semibold text-white shadow-lg hover:bg-primary-hover hover:scale-105 transition-all">
              {d.cta} <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-foreground text-background py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-2xl font-bold font-heading text-background mb-4 block">d-intrants</span>
          <p className="text-background/50 text-sm">© {new Date().getFullYear()} Demba Solution.</p>
        </div>
      </footer>
    </div>
  )
}
