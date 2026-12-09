/* Stockage des données du site (remplace Vercel Blob).
   - public.documents : les documents JSON (espace/etat.json, espace/boite.json, journal/AAAA-MM.json…).
     « version » est un jeton opaque renouvelé à chaque écriture : l'écriture conditionnelle
     (UPDATE … WHERE nom = … AND version = …) joue le rôle de l'ETag de Blob.
     Type « json » (et non « jsonb ») : le document ressort exactement tel qu'il est entré, ordre des clés compris.
   - bucket « donnees » (privé) : les fichiers (photos/, avatars/, pieces/, evenements/, partenaires/).
   Tout est fermé au public : RLS activé, aucune politique, droits retirés à anon et authenticated.
   Seule la clé secrète du serveur (SUPABASE_SECRET_KEY, rôle service_role) y accède. */

create table if not exists public.documents (
  nom        text        primary key,
  valeur     json        not null,
  version    text        not null default gen_random_uuid()::text,
  modifie_le timestamptz not null default now()
);

comment on table public.documents is 'Documents JSON du site (état de l''espace bénévoles, messages, journal…). Accès réservé au serveur (clé secrète).';

alter table public.documents enable row level security;
revoke all on table public.documents from anon, authenticated;
grant select, insert, update, delete on table public.documents to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('donnees', 'donnees', false, 5242880)   -- privé ; 5 Mo au plus (la plus grosse pièce jointe acceptée par le site)
on conflict (id) do nothing;
