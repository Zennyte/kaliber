-- Kalibër Motors. Everything lives in the schema "kb", so this site can also share one database with another site.
-- Rules that matter most: one car is never in two test drives at once, and one advisor is never in two either.
-- The database enforces both, so two people pressing the button at the same moment cannot both win.
create schema if not exists kb;
create extension if not exists btree_gist;

create table if not exists kb.settings (key text primary key, value jsonb not null);
create table if not exists kb.content (key text primary key, sq text not null default '', en text not null default '', de text not null default '', updated_at timestamptz not null default now());

create table if not exists kb.cars (
  id serial primary key, slug text unique not null,
  make text not null, model text not null, gen text not null default '', year int not null check (year between 1950 and 2100),
  km int not null default 0 check (km >= 0),
  body text not null check (body in ('coupe','sedan','suv','wagon','cabrio','hatch','van')),
  fuel text not null check (fuel in ('petrol','diesel','hybrid','electric')),
  gearbox text not null default 'automatic' check (gearbox in ('manual','automatic')), gear_note text not null default '',
  drive text not null default 'RWD' check (drive in ('RWD','FWD','AWD')),
  hp int not null default 0, acc numeric(4,1), engine text not null default '', seats int not null default 4, owners int not null default 1,
  color_sq text not null default '', color_en text not null default '', color_de text not null default '',
  service_sq text not null default '', service_en text not null default '', service_de text not null default '',
  desc_sq text not null default '', desc_en text not null default '', desc_de text not null default '',
  equipment text not null default '',                      -- codes, comma separated (see EQUIPMENT in lib/stock.ts)
  checks jsonb not null default '{}',                      -- the 160-point check: { "engine": {"s":"ok","n":"note"}, … }
  price int not null check (price > 0), old_price int,
  warranty int not null default 12,                        -- months
  status text not null default 'available' check (status in ('draft','available','reserved','sold')),
  reserved_until timestamptz, featured boolean not null default false, sort int not null default 100,
  -- only for the owner, never shown on the site
  vin text not null default '', plate text not null default '', bought_at date, buy_price int, extra_costs int, private_note text not null default '',
  sold_at timestamptz, sold_price int,
  published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists kb.car_photos (id serial primary key, car_id int not null references kb.cars(id) on delete cascade, url text not null, sort int not null default 0);
create index if not exists car_photos_idx on kb.car_photos (car_id, sort);

create table if not exists kb.hours (weekday int primary key check (weekday between 0 and 6), open_at text, close_at text);
create table if not exists kb.special_days (day date primary key, open_at text, close_at text, note text not null default '');
create table if not exists kb.advisors (id serial primary key, name text not null, phone text not null default '', active boolean not null default true, sort int not null default 0);

create table if not exists kb.admins (id serial primary key, email text unique not null, name text not null default '', password_hash text not null, role text not null default 'owner' check (role in ('owner','staff')), created_at timestamptz not null default now());

-- one table for everyone who gets in touch: test drives, holds, questions, cars offered to us, and "tell me when" wishes
create table if not exists kb.requests (
  id uuid primary key default gen_random_uuid(), ref text unique not null, manage_token text not null,
  kind text not null check (kind in ('drive','hold','question','tradein','alert')),
  status text not null default 'new' check (status in ('new','contacted','confirmed','done','cancelled','no_show')),
  car_id int references kb.cars(id) on delete set null, car_name text not null default '',
  start_at timestamptz, end_at timestamptz, period tstzrange, advisor_id int references kb.advisors(id) on delete set null,
  name text not null default '', phone text not null default '', email text not null default '', message text not null default '',
  data jsonb not null default '{}',
  lang text not null default 'sq' check (lang in ('sq','en','de')), source text not null default 'web' check (source in ('web','phone','office')),
  admin_note text not null default '', seen boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (kind <> 'drive' or (start_at is not null and end_at > start_at and period is not null)),
  constraint one_drive_per_car exclude using gist (car_id with =, period with &&) where (kind = 'drive' and status = 'confirmed'),
  constraint one_drive_per_advisor exclude using gist (advisor_id with =, period with &&) where (kind = 'drive' and status = 'confirmed')
);
create index if not exists requests_created_idx on kb.requests (created_at desc);
create index if not exists requests_start_idx on kb.requests (start_at) where kind = 'drive';

-- every message waits here until it is really sent, so a mail server problem never loses an alert
create table if not exists kb.outbox (
  id bigserial primary key, request_id uuid references kb.requests(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')), kind text not null, recipient text not null, payload jsonb not null,
  status text not null default 'waiting' check (status in ('waiting','sending','sent','failed')),
  tries int not null default 0, last_error text not null default '', next_at timestamptz not null default now(),
  created_at timestamptz not null default now(), sent_at timestamptz
);
create index if not exists outbox_due_idx on kb.outbox (next_at) where status in ('waiting','sending');
create index if not exists outbox_request_idx on kb.outbox (request_id);

create table if not exists kb.password_resets (token_hash text primary key, admin_id int not null references kb.admins(id) on delete cascade, purpose text not null default 'reset' check (purpose in ('reset','login')), expires_at timestamptz not null);
create table if not exists kb.hits (key text not null, at timestamptz not null default now()); -- rate limits
create index if not exists hits_idx on kb.hits (key, at desc);
create table if not exists kb.activity (id bigserial primary key, admin_id int references kb.admins(id) on delete set null, action text not null, detail text not null default '', at timestamptz not null default now());
create table if not exists kb.images (id uuid primary key default gen_random_uuid(), mime text not null, data bytea not null, created_at timestamptz not null default now());

-- The site talks to Postgres directly from the server. Supabase's public API must see nothing of this schema.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'kb' loop execute format('alter table kb.%I enable row level security', t); end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema kb from anon, authenticated'; execute 'revoke all on all tables in schema kb from anon, authenticated'; execute 'revoke all on all sequences in schema kb from anon, authenticated';
  end if;
end $$;
