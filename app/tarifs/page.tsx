import Link from 'next/link'
import { ArrowLeft, HardDrive, Download, Smartphone, CheckCircle2, Apple } from 'lucide-react'
import LanguageSelector from '@/components/LanguageSelector'
import { getDictionary, getLocale } from '@/dictionaries'
import InscriptionForm from './InscriptionForm'

export const metadata = {
  title: 'Tarifs — d-intrants',
}

export default async function TarifsPage() {
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const t = dict.tarifs

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      <main>
        <section className="py-16 lg:py-20 bg-gradient-to-br from-surface to-background relative">
          <div className="absolute top-4 right-4">
            <LanguageSelector currentLang={locale} />
          </div>
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl text-center">
            <Link href="/decouvrir-dintrants" className="text-sm font-medium text-foreground-muted hover:text-primary flex items-center justify-center gap-2 mb-6">
              <ArrowLeft className="w-4 h-4" /> {t.back}
            </Link>
            <h1 className="text-4xl md:text-6xl font-bold font-heading tracking-tight mb-6">
              {t.title}
            </h1>
            <p className="text-lg md:text-xl text-foreground-muted leading-relaxed">
              {t.subtitle}
            </p>
          </div>
        </section>

        <section className="py-16 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
            <InscriptionForm t={t} locale={locale} />
          </div>
        </section>

        {/* Option Local — Autonome sans Internet */}
        <section id="local" className="py-16 bg-surface border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl space-y-10">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary">
                <HardDrive className="w-3.5 h-3.5" /> Option Local · 100 % Hors-ligne
              </span>
              <h2 className="text-3xl md:text-4xl font-bold font-heading">D-INTRANTS Local — Installez sur PC, Mac & Mobile</h2>
              <p className="text-foreground-muted">
                Travaillez sans connexion Internet avec vos données locales chiffrées, essai gratuit 7 jours inclus puis licence illimitée ou abonnement annuel/mensuel.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <a href="/downloads/D-INTRANTS-Local-Setup.exe" download className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90">
                  <Download className="w-4 h-4" /> Installer sur Windows (.exe)
                </a>
                <a href="/downloads/D-INTRANTS-Local-Installer-Mac.command" download className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-background px-5 py-2.5 text-sm font-bold text-foreground hover:border-primary">
                  <Apple className="w-4 h-4" /> Installer sur Mac (.command)
                </a>
                <a href="/downloads/D-INTRANTS-Local-Installer-Linux.sh" download className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-background px-4 py-2.5 text-sm font-bold text-foreground hover:border-primary">
                  Linux (.sh)
                </a>
                <a href="/local-app/index.html" className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-5 py-2.5 text-sm font-bold text-primary hover:bg-primary/20">
                  <Smartphone className="w-4 h-4" /> Ouvrir / Installer sur Mobile
                </a>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { id: 'standard', name: 'Standard Local', sub: '1 magasin · 2 utilisateurs', unlimited: '220 000 F', tranche: '2 × 110 000 F', annual: '50 000 F/an', monthly: '5 000 F/mois' },
                { id: 'medium', name: 'Médium Local', sub: '2 magasins · 5 utilisateurs', unlimited: '350 000 F', tranche: '2 × 175 000 F', annual: '80 000 F/an', monthly: '7 500 F/mois' },
                { id: 'premium', name: 'Premium Local', sub: '3 magasins · 10 utilisateurs', unlimited: '450 000 F', tranche: '2 × 225 000 F', annual: '100 000 F/an', monthly: '9 500 F/mois' },
                { id: 'premium_plus', name: 'Premium Plus Local', sub: '5 magasins · Illimité + SYSCOHADA', unlimited: '600 000 F', tranche: '2 × 300 000 F', annual: '130 000 F/an', monthly: '12 500 F/mois' },
              ].map((p) => (
                <div key={p.id} className="rounded-2xl border border-surface-border bg-background p-6 flex flex-col justify-between space-y-5 shadow-sm">
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold font-heading">{p.name}</h3>
                    <p className="text-xs text-foreground-muted">{p.sub}</p>
                    <div className="rounded-xl bg-primary/5 border border-primary/20 p-3 space-y-1">
                      <p className="text-[11px] uppercase font-bold text-primary">Licence illimitée (à vie)</p>
                      <p className="text-2xl font-bold text-foreground">{p.unlimited}</p>
                      <p className="text-xs text-foreground-muted">ou {p.tranche}</p>
                    </div>
                    <div className="text-xs space-y-1.5 pt-1 text-foreground-muted">
                      <p className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" /> Abonnement annuel : <strong className="text-foreground">{p.annual}</strong></p>
                      <p className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" /> Option mensuelle : <strong className="text-foreground">{p.monthly}</strong></p>
                      <p className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" /> Essai gratuit 7 jours inclus</p>
                    </div>
                  </div>
                  <Link href={`/checkout-local?plan=${p.id}`} className="w-full text-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:opacity-90">
                    Commander {p.name.replace(' Local', '')}
                  </Link>
                </div>
              ))}
            </div>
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
