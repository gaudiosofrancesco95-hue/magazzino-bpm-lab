-- =====================================================================
-- MAGAZZINO BPM lab — schema database Supabase
-- Eseguire UNA VOLTA in Supabase > SQL Editor > New query > Run.
-- Lo script è idempotente: può essere rieseguito senza perdere dati.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabelle
-- ---------------------------------------------------------------------

create table if not exists public.categories (
  id          bigint generated always as identity primary key,
  name        text not null unique check (length(trim(name)) > 0),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- Codice interno univoco: BPM-00001, BPM-00002, ...
create sequence if not exists public.product_code_seq;

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique
                default 'BPM-' || lpad(nextval('public.product_code_seq')::text, 5, '0'),
  name          text not null check (length(trim(name)) > 0),
  category_id   bigint references public.categories(id) on delete set null,
  brand         text,
  catalog_code  text,
  quantity      int  not null default 0 check (quantity >= 0),
  unit          text not null default 'scatole',
  location      text,
  min_quantity  int  not null default 2 check (min_quantity >= 0),
  notes         text,
  photo_path    text,
  archived      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create index if not exists products_active_idx on public.products (archived, name);

create table if not exists public.movements (
  id            bigint generated always as identity primary key,
  product_id    uuid not null references public.products(id) on delete restrict,
  product_name  text not null,          -- copia del nome al momento del movimento
  product_code  text not null,
  kind          text not null check (kind in ('prelievo','carico','rettifica','creazione')),
  delta         int  not null,
  qty_before    int  not null,
  qty_after     int  not null,
  user_id       uuid,
  user_name     text,
  created_at    timestamptz not null default now()
);

create index if not exists movements_created_idx on public.movements (created_at desc);
create index if not exists movements_product_idx on public.movements (product_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. Funzioni di supporto
-- ---------------------------------------------------------------------

-- Nome leggibile dell'utente corrente (nome indicato in registrazione, altrimenti email)
create or replace function public.current_user_label()
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), u.email)
  from auth.users u where u.id = auth.uid()
$$;

-- updated_at automatico
create or replace function public.touch_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- Registra la quantità iniziale come movimento "creazione"
create or replace function public.log_product_created()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.movements(product_id, product_name, product_code, kind, delta,
                               qty_before, qty_after, user_id, user_name)
  values (new.id, new.name, new.code, 'creazione', new.quantity, 0, new.quantity,
          auth.uid(), public.current_user_label());
  return new;
end $$;

drop trigger if exists products_created_log on public.products;
create trigger products_created_log after insert on public.products
  for each row execute function public.log_product_created();

-- ---------------------------------------------------------------------
-- 3. Movimenti di quantità ATOMICI (unico modo per cambiare la quantità)
-- ---------------------------------------------------------------------

-- Preleva (delta < 0) o aggiunge (delta > 0) unità.
-- L'UPDATE è un'unica istruzione atomica: due prelievi simultanei vengono
-- serializzati dal lock di riga di Postgres e la quantità non può mai
-- scendere sotto zero.
create or replace function public.adjust_quantity(p_product_id uuid, p_delta int)
returns public.products
language plpgsql security definer
set search_path = ''
as $$
declare
  v_row  public.products;
begin
  if auth.uid() is null then
    raise exception 'Accesso richiesto' using errcode = '42501';
  end if;
  if p_delta is null or p_delta = 0 then
    raise exception 'Quantità non valida' using errcode = '22023';
  end if;

  update public.products
     set quantity = quantity + p_delta
   where id = p_product_id
     and archived = false
     and quantity + p_delta >= 0
  returning * into v_row;

  if not found then
    if exists (select 1 from public.products where id = p_product_id and archived = false) then
      raise exception 'Quantità insufficiente: disponibilità non sufficiente per questo prelievo'
        using errcode = 'P0001', hint = 'INSUFFICIENT';
    else
      raise exception 'Prodotto non trovato o archiviato' using errcode = 'P0002';
    end if;
  end if;

  insert into public.movements(product_id, product_name, product_code, kind, delta,
                               qty_before, qty_after, user_id, user_name)
  values (v_row.id, v_row.name, v_row.code,
          case when p_delta < 0 then 'prelievo' else 'carico' end,
          p_delta, v_row.quantity - p_delta, v_row.quantity,
          auth.uid(), public.current_user_label());

  return v_row;
end $$;

-- Correzione manuale (inventario): imposta una quantità assoluta.
-- p_expected = quantità vista dall'utente: se nel frattempo qualcun altro
-- l'ha modificata, l'operazione viene rifiutata (controllo di concorrenza).
create or replace function public.set_quantity(p_product_id uuid, p_new int, p_expected int)
returns public.products
language plpgsql security definer
set search_path = ''
as $$
declare
  v_row public.products;
begin
  if auth.uid() is null then
    raise exception 'Accesso richiesto' using errcode = '42501';
  end if;
  if p_new is null or p_new < 0 then
    raise exception 'La quantità non può essere negativa' using errcode = '22023';
  end if;

  update public.products
     set quantity = p_new
   where id = p_product_id
     and quantity = p_expected
  returning * into v_row;

  if not found then
    raise exception 'La quantità è stata modificata da un altro utente. Ricarica e riprova.'
      using errcode = 'P0001', hint = 'CONFLICT';
  end if;

  if p_new <> p_expected then
    insert into public.movements(product_id, product_name, product_code, kind, delta,
                                 qty_before, qty_after, user_id, user_name)
    values (v_row.id, v_row.name, v_row.code, 'rettifica', p_new - p_expected,
            p_expected, p_new, auth.uid(), public.current_user_label());
  end if;

  return v_row;
end $$;

-- ---------------------------------------------------------------------
-- 4. Permessi e Row Level Security
--    Solo utenti autenticati possono leggere e scrivere.
--    La colonna "quantity" NON è modificabile direttamente: si passa
--    sempre dalle funzioni sopra, che registrano il movimento.
-- ---------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.products   enable row level security;
alter table public.movements  enable row level security;

grant usage on schema public to authenticated;
revoke all on public.categories, public.products, public.movements from anon;
revoke update, delete, truncate on public.products from authenticated;
revoke insert, update, delete, truncate on public.movements from authenticated;

grant select, insert, update, delete on public.categories to authenticated;
grant select, insert on public.products to authenticated;
grant update (name, category_id, brand, catalog_code, unit, location,
              min_quantity, notes, photo_path, archived)
  on public.products to authenticated;
grant select on public.movements to authenticated;
grant usage on sequence public.product_code_seq to authenticated;

revoke execute on function public.adjust_quantity(uuid, int)   from public, anon;
revoke execute on function public.set_quantity(uuid, int, int) from public, anon;
revoke execute on function public.current_user_label()         from public, anon;
grant  execute on function public.adjust_quantity(uuid, int)   to authenticated;
grant  execute on function public.set_quantity(uuid, int, int) to authenticated;

drop policy if exists "categorie lettura"  on public.categories;
drop policy if exists "categorie scrittura" on public.categories;
create policy "categorie lettura"   on public.categories for select to authenticated using (true);
create policy "categorie scrittura" on public.categories for all    to authenticated using (true) with check (true);

drop policy if exists "prodotti lettura"   on public.products;
drop policy if exists "prodotti inserimento" on public.products;
drop policy if exists "prodotti modifica"  on public.products;
create policy "prodotti lettura"     on public.products for select to authenticated using (true);
create policy "prodotti inserimento" on public.products for insert to authenticated with check (true);
create policy "prodotti modifica"    on public.products for update to authenticated using (true) with check (true);

drop policy if exists "movimenti lettura" on public.movements;
create policy "movimenti lettura" on public.movements for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- 5. Aggiornamento in tempo reale tra dispositivi
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.products;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.movements;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.categories;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 6. Archivio fotografie (Supabase Storage)
--    Bucket "product-photos": lettura pubblica tramite URL non indovinabile,
--    caricamento/modifica solo per utenti autenticati. Max 5 MB, solo immagini.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "foto caricamento" on storage.objects;
drop policy if exists "foto modifica"    on storage.objects;
drop policy if exists "foto eliminazione" on storage.objects;
create policy "foto caricamento" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-photos');
create policy "foto modifica" on storage.objects for update to authenticated
  using (bucket_id = 'product-photos');
create policy "foto eliminazione" on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos');

-- ---------------------------------------------------------------------
-- 7. Categorie predefinite (modificabili dall'app)
-- ---------------------------------------------------------------------
insert into public.categories (name, sort_order) values
  ('Reagenti', 1), ('Anticorpi', 2), ('Consumabili', 3), ('Plasticware', 4),
  ('Kit', 5), ('Terreni di coltura', 6), ('Altro', 99)
on conflict (name) do nothing;
