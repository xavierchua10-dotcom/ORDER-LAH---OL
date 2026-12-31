-- Order Lah database. Paste into Supabase > SQL Editor > Run.
-- Safe to run again after an update.

create table if not exists menu (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price int not null check (price > 0),   -- in sen
  drink boolean not null default false,
  out boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  batch uuid not null,                     -- one "send to kitchen"
  place text not null,                     -- "3" = table 3, "T1" = takeaway 1
  name text not null,
  price int not null,
  note text not null default '',
  stage text not null default 'new' check (stage in ('new','ready','served')),
  paid_how text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
alter table items add column if not exists cancelled boolean not null default false;
alter table items add column if not exists seen boolean not null default false;  -- kitchen saw the cancel
alter table items add column if not exists changed boolean not null default false;  -- note changed after sending

create table if not exists settings (     -- one row, changed from Owner > Settings
  id int primary key check (id = 1),
  tables int check (tables between 1 and 40),
  pin text
);

-- TEST SETUP: anyone who has your app link can read and change this data.
-- Fine for trying it out. Add staff login before a real shop uses it.
alter table menu enable row level security;
alter table items enable row level security;
drop policy if exists "test access" on menu;
drop policy if exists "test access" on items;
create policy "test access" on menu for all to anon using (true) with check (true);
create policy "test access" on items for all to anon using (true) with check (true);
alter table settings enable row level security;
drop policy if exists "test access" on settings;
create policy "test access" on settings for all to anon using (true) with check (true);

do $$ begin
  alter publication supabase_realtime add table menu, items;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table settings;
exception when duplicate_object then null;
end $$;

insert into menu (name, price, drink)
select * from (values
  ('Kopi O', 220, true), ('Teh Tarik', 280, true), ('Milo Ais', 350, true),
  ('Kaya Toast', 350, false), ('Nasi Lemak', 650, false), ('Curry Mee', 800, false)
) as start(name, price, drink)
where not exists (select 1 from menu);
