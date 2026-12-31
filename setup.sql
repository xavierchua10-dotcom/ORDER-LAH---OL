-- Order Lah database. Paste into Supabase > SQL Editor > Run (run once).

create table menu (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price int not null check (price > 0),   -- in sen
  drink boolean not null default false,
  out boolean not null default false,
  created_at timestamptz not null default now()
);

create table items (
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

-- TEST SETUP: anyone who has your app link can read and change this data.
-- Fine for trying it out. Add staff login before a real shop uses it.
alter table menu enable row level security;
alter table items enable row level security;
create policy "test access" on menu for all to anon using (true) with check (true);
create policy "test access" on items for all to anon using (true) with check (true);

alter publication supabase_realtime add table menu, items;

insert into menu (name, price, drink) values
  ('Kopi O', 220, true), ('Teh Tarik', 280, true), ('Milo Ais', 350, true),
  ('Kaya Toast', 350, false), ('Nasi Lemak', 650, false), ('Curry Mee', 800, false);
