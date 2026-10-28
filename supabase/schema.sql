-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Dashboard: Authentication -> Providers -> Email -> turn OFF "Confirm email".

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$')
);

create table trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  invite_code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  created_by uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now()
);

create table trip_members (
  trip_id uuid references trips on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (trip_id, user_id)
);

create table trip_currencies (
  trip_id uuid references trips on delete cascade,
  code text check (code ~ '^[A-Z]{3}$'),
  rate_to_base numeric not null check (rate_to_base > 0),
  primary key (trip_id, code)
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  spent_on date not null,
  title text not null check (length(title) between 1 and 120),
  currency text not null,
  amount_minor bigint not null check (amount_minor > 0),
  rate numeric not null,
  amount_base_minor bigint not null check (amount_base_minor > 0),
  paid_by uuid not null references profiles,
  created_by uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now()
);

create table expense_shares (
  expense_id uuid references expenses on delete cascade,
  user_id uuid references profiles,
  share_base_minor bigint not null check (share_base_minor >= 0),
  primary key (expense_id, user_id)
);

-- Kept apart from expenses on purpose; any positive amount is a valid (partial) payment.
create table settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  from_user uuid not null references profiles,
  to_user uuid not null references profiles,
  amount_base_minor bigint not null check (amount_base_minor > 0),
  paid_on date not null default current_date,
  note text,
  created_by uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

-- helpers (security definer so RLS policies on trip_members don't recurse)
create function is_member(t uuid, u uuid default auth.uid()) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from trip_members where trip_id = t and user_id = u) $$;

create function shares_trip(u uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from trip_members a join trip_members b using (trip_id)
                    where a.user_id = auth.uid() and b.user_id = u) $$;

create function handle_new_user() returns trigger
  language plpgsql security definer set search_path = public as
  $$ begin
       insert into profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
       return new;
     end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- RLS
alter table profiles enable row level security;
alter table trips enable row level security;
alter table trip_members enable row level security;
alter table trip_currencies enable row level security;
alter table expenses enable row level security;
alter table expense_shares enable row level security;
alter table settlements enable row level security;

create policy "profiles read" on profiles for select using (id = auth.uid() or shares_trip(id));
create policy "trips read" on trips for select using (is_member(id));
create policy "members read" on trip_members for select using (is_member(trip_id));
create policy "currencies read" on trip_currencies for select using (is_member(trip_id));
create policy "currencies write" on trip_currencies for all
  using (exists (select 1 from trips where id = trip_id and created_by = auth.uid()))
  with check (exists (select 1 from trips where id = trip_id and created_by = auth.uid()));
create policy "expenses read" on expenses for select using (is_member(trip_id));
create policy "expenses delete" on expenses for delete using (is_member(trip_id) and created_by = auth.uid());
create policy "shares read" on expense_shares for select
  using (exists (select 1 from expenses e where e.id = expense_id and is_member(e.trip_id)));
create policy "settlements read" on settlements for select using (is_member(trip_id));
create policy "settlements insert" on settlements for insert
  with check (is_member(trip_id) and created_by = auth.uid() and is_member(trip_id, from_user) and is_member(trip_id, to_user));
create policy "settlements delete" on settlements for delete using (created_by = auth.uid());

-- RPCs
create function create_trip(p_name text, p_base text, p_currencies jsonb) returns uuid
  language plpgsql security definer set search_path = public as $$
declare t uuid; c jsonb;
begin
  insert into trips (name, base_currency, created_by) values (p_name, p_base, auth.uid()) returning id into t;
  insert into trip_members values (t, auth.uid());
  insert into trip_currencies values (t, p_base, 1);
  for c in select * from jsonb_array_elements(coalesce(p_currencies, '[]')) loop
    if c->>'code' <> p_base then
      insert into trip_currencies values (t, c->>'code', (c->>'rate')::numeric);
    end if;
  end loop;
  return t;
end $$;

create function join_trip(p_code text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  select id into t from trips where invite_code = upper(trim(p_code));
  if t is null then raise exception 'Invalid invite code'; end if;
  insert into trip_members values (t, auth.uid()) on conflict do nothing;
  return t;
end $$;

-- p_shares: {"<user_id>": base_minor, ...}. Creates when p_id is null, else edits (creator only).
create function save_expense(p_id uuid, p_trip uuid, p_date date, p_title text, p_currency text,
                             p_amount bigint, p_paid_by uuid, p_shares jsonb) returns uuid
  language plpgsql security definer set search_path = public as $$
declare r numeric; total bigint; e uuid := p_id; s record;
begin
  if not is_member(p_trip) then raise exception 'Not a member of this trip'; end if;
  if not is_member(p_trip, p_paid_by) then raise exception 'Payer is not a member'; end if;
  select rate_to_base into r from trip_currencies where trip_id = p_trip and code = p_currency;
  if r is null then raise exception 'Currency not enabled for this trip'; end if;
  select coalesce(sum(value::bigint), 0) into total from jsonb_each_text(p_shares);
  -- client and server round independently; tolerate 1 minor unit
  if abs(total - round(p_amount * r)) > 1 then raise exception 'Shares do not add up to the amount'; end if;
  for s in select key from jsonb_each_text(p_shares) loop
    if not is_member(p_trip, s.key::uuid) then raise exception 'Sharer is not a member'; end if;
  end loop;
  if e is null then
    insert into expenses (trip_id, spent_on, title, currency, amount_minor, rate, amount_base_minor, paid_by)
      values (p_trip, p_date, p_title, p_currency, p_amount, r, total, p_paid_by) returning id into e;
  else
    update expenses set spent_on = p_date, title = p_title, currency = p_currency, amount_minor = p_amount,
      rate = r, amount_base_minor = total, paid_by = p_paid_by
      where id = e and trip_id = p_trip and created_by = auth.uid();
    if not found then raise exception 'Only the creator can edit this expense'; end if;
    delete from expense_shares where expense_id = e;
  end if;
  insert into expense_shares select e, key::uuid, value::bigint from jsonb_each_text(p_shares);
  return e;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
