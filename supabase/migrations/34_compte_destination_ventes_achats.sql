-- Migration 33 : Compte de destination sur ventes & achats + encaissement/décaissement automatique garanti pour tout règlement comptant

create or replace function public.creer_vente(
  p_magasin_id uuid,
  p_client_id uuid,
  p_mode_paiement varchar,
  p_montant_paye numeric,
  p_lignes jsonb,
  p_compte_tresorerie_id uuid default null
) returns uuid
language plpgsql as $$
declare
  v_vente_id uuid;
  v_montant_total numeric := 0;
  v_montant_paye numeric := 0;
  v_montant_restant numeric;
  v_compte_id uuid;
  v_ligne jsonb;
  v_cout_unitaire numeric;
  v_est_service boolean;
  v_utilisateur_id uuid := auth.uid();
begin
  if not public.can_write_magasin(p_magasin_id) then
    raise exception 'Non autorisé pour ce magasin';
  end if;

  if jsonb_array_length(p_lignes) = 0 then
    raise exception 'Une vente doit comporter au moins une ligne';
  end if;

  select coalesce(sum((l->>'quantite')::numeric * (l->>'prix_unitaire')::numeric), 0)
  into v_montant_total
  from jsonb_array_elements(p_lignes) l;

  -- Règle métier stricte : toute vente comptant est intégralement encaissée
  if p_mode_paiement = 'comptant' then
    v_montant_paye := v_montant_total;
  elsif p_mode_paiement = 'credit' then
    v_montant_paye := 0;
  else
    v_montant_paye := least(greatest(coalesce(p_montant_paye, 0), 0), v_montant_total);
  end if;

  insert into public.ventes (magasin_id, client_id, mode_paiement, montant_total, montant_paye, statut, utilisateur_id)
  values (p_magasin_id, p_client_id, p_mode_paiement, v_montant_total, v_montant_paye, 'validee', v_utilisateur_id)
  returning id into v_vente_id;

  for v_ligne in select * from jsonb_array_elements(p_lignes) loop
    select coalesce(avg(la.prix_unitaire_achat), 0) into v_cout_unitaire
    from public.lignes_achat la
    join public.achats a on a.id = la.achat_id
    where la.article_id = (v_ligne->>'article_id')::uuid
      and la.magasin_id = p_magasin_id
      and a.statut = 'validee';

    insert into public.lignes_vente (vente_id, magasin_id, article_id, quantite, prix_unitaire, cout_unitaire)
    values (
      v_vente_id, p_magasin_id, (v_ligne->>'article_id')::uuid,
      (v_ligne->>'quantite')::numeric, (v_ligne->>'prix_unitaire')::numeric, v_cout_unitaire
    );

    select coalesce(cat.est_service, false) into v_est_service
    from public.articles art
    left join public.categories cat on cat.id = art.categorie_id
    where art.id = (v_ligne->>'article_id')::uuid;

    if not v_est_service then
      insert into public.mouvements_stock (magasin_id, article_id, type_mouvement, quantite, reference_id, reference_type, utilisateur_id)
      values (p_magasin_id, (v_ligne->>'article_id')::uuid, 'sortie_vente', (v_ligne->>'quantite')::numeric, v_vente_id, 'vente', v_utilisateur_id);
    end if;
  end loop;

  v_montant_restant := v_montant_total - v_montant_paye;

  if p_mode_paiement in ('credit', 'mixte') and v_montant_restant > 0 then
    insert into public.creances (magasin_id, client_id, vente_id, montant_initial, montant_restant, statut)
    values (p_magasin_id, p_client_id, v_vente_id, v_montant_restant, v_montant_restant, 'en_cours');
  end if;

  if v_montant_paye > 0 then
    if p_compte_tresorerie_id is not null then
      select ct.id into v_compte_id
      from public.comptes_tresorerie ct
      where ct.id = p_compte_tresorerie_id and ct.magasin_id = p_magasin_id;
    end if;

    if v_compte_id is null then
      select ct.id into v_compte_id
      from public.comptes_tresorerie ct
      where ct.magasin_id = p_magasin_id
      order by (ct.type_compte = 'caisse') desc, ct.id
      limit 1;
    end if;

    if v_compte_id is null then
      insert into public.comptes_tresorerie (magasin_id, nom, type_compte, solde_initial)
      values (p_magasin_id, 'Caisse principale', 'caisse', 0)
      returning id into v_compte_id;
    end if;

    insert into public.journal_tresorerie (magasin_id, compte_tresorerie_id, type_mouvement, montant, categorie, reference_id, reference_type, motif, utilisateur_id)
    values (p_magasin_id, v_compte_id, 'entree', v_montant_paye, 'vente', v_vente_id, 'vente', 'Encaissement vente', v_utilisateur_id);
  end if;

  return v_vente_id;
end;
$$;

create or replace function public.creer_achat(
  p_magasin_id uuid,
  p_fournisseur_id uuid,
  p_mode_paiement varchar,
  p_montant_paye numeric,
  p_lignes jsonb,
  p_compte_tresorerie_id uuid default null
) returns uuid
language plpgsql as $$
declare
  v_achat_id uuid;
  v_montant_total numeric := 0;
  v_montant_paye numeric := 0;
  v_montant_restant numeric;
  v_compte_id uuid;
  v_ligne jsonb;
  v_est_service boolean;
  v_utilisateur_id uuid := auth.uid();
begin
  if not public.can_write_magasin(p_magasin_id) then
    raise exception 'Non autorisé pour ce magasin';
  end if;

  if jsonb_array_length(p_lignes) = 0 then
    raise exception 'Un achat doit comporter au moins une ligne';
  end if;

  select coalesce(sum((l->>'quantite')::numeric * (l->>'prix_unitaire_achat')::numeric), 0)
  into v_montant_total
  from jsonb_array_elements(p_lignes) l;

  -- Règle métier stricte : tout achat comptant est intégralement décaissé
  if p_mode_paiement = 'comptant' then
    v_montant_paye := v_montant_total;
  elsif p_mode_paiement = 'credit' then
    v_montant_paye := 0;
  else
    v_montant_paye := least(greatest(coalesce(p_montant_paye, 0), 0), v_montant_total);
  end if;

  insert into public.achats (magasin_id, fournisseur_id, mode_paiement, montant_total, montant_paye, statut, utilisateur_id)
  values (p_magasin_id, p_fournisseur_id, p_mode_paiement, v_montant_total, v_montant_paye, 'validee', v_utilisateur_id)
  returning id into v_achat_id;

  for v_ligne in select * from jsonb_array_elements(p_lignes) loop
    insert into public.lignes_achat (achat_id, magasin_id, article_id, quantite, prix_unitaire_achat)
    values (
      v_achat_id, p_magasin_id, (v_ligne->>'article_id')::uuid,
      (v_ligne->>'quantite')::numeric, (v_ligne->>'prix_unitaire_achat')::numeric
    );

    select coalesce(cat.est_service, false) into v_est_service
    from public.articles art
    left join public.categories cat on cat.id = art.categorie_id
    where art.id = (v_ligne->>'article_id')::uuid;

    if not v_est_service then
      insert into public.mouvements_stock (magasin_id, article_id, type_mouvement, quantite, reference_id, reference_type, utilisateur_id)
      values (p_magasin_id, (v_ligne->>'article_id')::uuid, 'entree_achat', (v_ligne->>'quantite')::numeric, v_achat_id, 'achat', v_utilisateur_id);
    end if;
  end loop;

  v_montant_restant := v_montant_total - v_montant_paye;

  if p_mode_paiement in ('credit', 'mixte') and v_montant_restant > 0 then
    insert into public.dettes (magasin_id, fournisseur_id, achat_id, montant_initial, montant_restant, statut)
    values (p_magasin_id, p_fournisseur_id, v_achat_id, v_montant_restant, v_montant_restant, 'en_cours');
  end if;

  if v_montant_paye > 0 then
    if p_compte_tresorerie_id is not null then
      select ct.id into v_compte_id
      from public.comptes_tresorerie ct
      where ct.id = p_compte_tresorerie_id and ct.magasin_id = p_magasin_id;
    end if;

    if v_compte_id is null then
      select ct.id into v_compte_id
      from public.comptes_tresorerie ct
      where ct.magasin_id = p_magasin_id
      order by (ct.type_compte = 'caisse') desc, ct.id
      limit 1;
    end if;

    if v_compte_id is null then
      insert into public.comptes_tresorerie (magasin_id, nom, type_compte, solde_initial)
      values (p_magasin_id, 'Caisse principale', 'caisse', 0)
      returning id into v_compte_id;
    end if;

    insert into public.journal_tresorerie (magasin_id, compte_tresorerie_id, type_mouvement, montant, categorie, reference_id, reference_type, motif, utilisateur_id)
    values (p_magasin_id, v_compte_id, 'sortie', v_montant_paye, 'achat', v_achat_id, 'achat', 'Paiement achat', v_utilisateur_id);
  end if;

  return v_achat_id;
end;
$$;

-- Rattrapage sûr : toutes les ventes comptant validées dont montant_paye < montant_total ou sans ligne de trésorerie
update public.ventes
set montant_paye = montant_total
where mode_paiement = 'comptant'
  and statut = 'validee'
  and coalesce(montant_paye, 0) < montant_total;

insert into public.journal_tresorerie (magasin_id, compte_tresorerie_id, type_mouvement, montant, categorie, reference_id, reference_type, motif, date_mouvement, utilisateur_id)
select v.magasin_id, ct.id, 'entree', v.montant_total, 'vente', v.id, 'vente', 'Encaissement vente (rattrapage comptant)', coalesce(v.date_vente, now()), v.utilisateur_id
from public.ventes v
join lateral (
  select id from public.comptes_tresorerie
  where magasin_id = v.magasin_id
  order by (type_compte = 'caisse') desc, id
  limit 1
) ct on true
where v.mode_paiement = 'comptant'
  and v.statut = 'validee'
  and v.montant_total > 0
  and not exists (
    select 1 from public.journal_tresorerie jt
    where jt.reference_id = v.id and jt.reference_type = 'vente'
  );

-- Même rattrapage pour les achats comptant validés
update public.achats
set montant_paye = montant_total
where mode_paiement = 'comptant'
  and statut = 'validee'
  and coalesce(montant_paye, 0) < montant_total;

insert into public.journal_tresorerie (magasin_id, compte_tresorerie_id, type_mouvement, montant, categorie, reference_id, reference_type, motif, date_mouvement, utilisateur_id)
select a.magasin_id, ct.id, 'sortie', a.montant_total, 'achat', a.id, 'achat', 'Paiement achat (rattrapage comptant)', coalesce(a.date_achat, now()), a.utilisateur_id
from public.achats a
join lateral (
  select id from public.comptes_tresorerie
  where magasin_id = a.magasin_id
  order by (type_compte = 'caisse') desc, id
  limit 1
) ct on true
where a.mode_paiement = 'comptant'
  and a.statut = 'validee'
  and a.montant_total > 0
  and not exists (
    select 1 from public.journal_tresorerie jt
    where jt.reference_id = a.id and jt.reference_type = 'achat'
  );

