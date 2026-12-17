import type { SupabaseClient } from '@supabase/supabase-js'

export const DOMAINE_AUTH_INTERNE = 'auth.dembasolution.internal'

/**
 * Nettoie et normalise un identifiant ou un numéro de téléphone.
 * Retire un éventuel '@' initial (affiché dans l'UI sous la forme @identifiant)
 * et convertit les espaces en tirets bas pour former un identifiant valide.
 */
export function normaliserIdentifiant(input: string): string {
  return input
    .trim()
    .replace(/^@+/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
}

/**
 * Extrait uniquement les chiffres d'un numéro de téléphone.
 */
export function extraireChiffresTelephone(input?: string | null): string {
  if (!input) return ''
  return input.replace(/\D/g, '')
}

/**
 * Génère un e-mail synthétique sécurisé pour Supabase Auth à partir d'un identifiant ou téléphone.
 * Cet e-mail est purement technique et n'est jamais affiché aux utilisateurs finaux.
 */
export function genererEmailSynthetique(identifiantOuTelephone: string, entrepriseId?: string): string {
  const clean = normaliserIdentifiant(identifiantOuTelephone).replace(/[^a-z0-9_.-]/g, '_')
  const suffix = entrepriseId ? `.${entrepriseId.slice(0, 8)}` : ''
  return `${clean}${suffix}@${DOMAINE_AUTH_INTERNE}`
}

/**
 * Détermine si une adresse e-mail est un alias synthétique interne.
 */
export function estEmailSynthetique(email?: string | null): boolean {
  if (!email) return false
  return email.toLowerCase().endsWith(`@${DOMAINE_AUTH_INTERNE}`)
}

/**
 * Résout une chaîne de connexion saisie (e-mail réel, pseudo/identifiant ou téléphone)
 * vers l'adresse e-mail auth correspondante dans Supabase.
 */
export async function resoudreAuthEmail(
  identifiantOuEmail: string,
  supabaseAdmin: SupabaseClient
): Promise<{ email: string; isSynthetic: boolean; userId?: string }> {
  const rawInput = identifiantOuEmail.trim()

  if (rawInput.includes('@') && !estEmailSynthetique(rawInput)) {
    return {
      email: rawInput.toLowerCase(),
      isSynthetic: false,
    }
  }

  const cleanIdentifiant = normaliserIdentifiant(rawInput)
  const phoneDigits = extraireChiffresTelephone(rawInput)

  try {
    let userRow: { id: string } | null = null

    // 1. Recherche par identifiant ou téléphone si la colonne identifiant existe
    try {
      let query = supabaseAdmin
        .from('utilisateurs')
        .select('id, telephone')

      if (phoneDigits.length >= 7) {
        const phoneEnd = phoneDigits.slice(-9)
        query = query.or(`identifiant.ilike.${cleanIdentifiant},telephone.ilike.%${phoneEnd}%`)
      } else {
        query = query.ilike('identifiant', cleanIdentifiant)
      }

      const { data, error: qErr } = await query.limit(1).maybeSingle()
      if (!qErr && data) {
        userRow = data
      }
    } catch {
      // Tolérance si la colonne identifiant n'est pas dans le schéma cache
    }

    // 2. Fallback par téléphone normalisé (ignore espaces, tirets, préfixe +221…)
    if (!userRow && phoneDigits.length >= 7) {
      const targetEnd = phoneDigits.slice(-9)
      const samePhone = (val?: string | null) => {
        const d = extraireChiffresTelephone(val)
        return d.length >= 7 && (d.endsWith(targetEnd) || targetEnd.endsWith(d.slice(-9)))
      }

      // 2a. utilisateurs.telephone (comparaison sur chiffres uniquement)
      try {
        const { data: usersWithPhone } = await supabaseAdmin
          .from('utilisateurs')
          .select('id, telephone')
          .not('telephone', 'is', null)
          .limit(2000)
        const matched = (usersWithPhone ?? []).find((u) => samePhone(u.telephone))
        if (matched) userRow = { id: matched.id }
      } catch {
        // Ignorer
      }

      // 2b. entreprises.telephone -> gérant ou admin de cette entreprise
      if (!userRow) {
        try {
          const { data: entsWithPhone } = await supabaseAdmin
            .from('entreprises')
            .select('id, telephone')
            .not('telephone', 'is', null)
            .limit(2000)
          const matchedEnt = (entsWithPhone ?? []).find((e) => samePhone(e.telephone))
          if (matchedEnt) {
            const { data: gerants } = await supabaseAdmin
              .from('utilisateurs')
              .select('id, role')
              .eq('entreprise_id', matchedEnt.id)
              .in('role', ['gerant', 'admin_entreprise'])
            const preferred =
              (gerants ?? []).find((g) => g.role === 'gerant') ?? (gerants ?? [])[0]
            if (preferred) userRow = { id: preferred.id }
          }
        } catch {
          // Ignorer
        }
      }

      // 2c. auth.users (phone ou user_metadata.telephone)
      if (!userRow) {
        try {
          const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
          const matchedAuth = (listData?.users ?? []).find(
            (u) =>
              samePhone(u.phone) ||
              samePhone(u.user_metadata?.telephone) ||
              samePhone(u.user_metadata?.phone)
          )
          if (matchedAuth?.email) {
            return {
              email: matchedAuth.email,
              isSynthetic: estEmailSynthetique(matchedAuth.email),
              userId: matchedAuth.id,
            }
          }
        } catch {
          // Ignorer
        }
      }
    }

    if (userRow?.id) {
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userRow.id)
      if (authUser?.user?.email) {
        return {
          email: authUser.user.email,
          isSynthetic: estEmailSynthetique(authUser.user.email),
          userId: userRow.id,
        }
      }
    }
  } catch (err) {
    // Fallback en cas d'erreur de requête
  }

  return {
    email: genererEmailSynthetique(cleanIdentifiant),
    isSynthetic: true,
  }
}
