-- Applied by `npm run db:setup`, which is safe to run again. Source tables keep Microsoft's column names exactly.

create table if not exists products (
  "productId" text primary key, name text not null, category text not null, "unitCost" integer not null,
  "leadTimeDays" integer not null, "supplierId" text not null, "baseOnHand" integer not null, "baseWeeklyUnits" integer not null
);
create table if not exists stores (
  "storeId" text primary key, name text not null, city text not null, state text not null, region text not null, type text not null
);
create table if not exists suppliers (
  "supplierId" text primary key, name text not null, region text not null, "reliabilityScore" double precision not null
);
create table if not exists inventory (
  "productId" text not null, "storeId" text not null, "onHand" integer not null,
  "reorderPoint" integer not null, "safetyStock" integer not null, primary key ("productId", "storeId")
);
create table if not exists demandhistory (
  "productId" text not null, "storeId" text not null, "weekStart" text not null, units integer not null,
  primary key ("productId", "storeId", "weekStart")
);
create table if not exists externalsignals (
  "signalId" text primary key, "signalType" text not null, headline text not null, region text not null,
  "affectedCategories" text not null, score double precision not null, source text not null
);
create table if not exists replenishmentorders (
  "orderId" text primary key, type text not null, status text not null, "createdDate" text not null,
  "itemsJson" text not null, "requestedBy" text not null, "approvedBy" text not null
);

-- App tables
create table if not exists runs (
  id uuid primary key, request text not null, source text not null check (source in ('live', 'recorded')),
  stage text not null, revision integer not null default 0, state jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists run_events (
  run_id uuid not null references runs(id) on delete cascade, seq integer not null,
  actor text not null, title text not null, explanation text not null, details jsonb, at timestamptz not null,
  primary key (run_id, seq)
);
create table if not exists proposals (
  run_id uuid not null references runs(id) on delete cascade, version integer not null,
  plan jsonb not null, text jsonb not null, created_at timestamptz not null default now(),
  primary key (run_id, version)
);
create table if not exists decisions (
  run_id uuid not null references runs(id) on delete cascade, version integer not null,
  action text not null check (action in ('approve', 'reject', 'change')), name text not null,
  reason text not null, at timestamptz not null
);
create index if not exists runs_created_at on runs (created_at);

-- Saves one step atomically. Returns false if someone else saved first.
create or replace function save_run(p_state jsonb, p_expected_revision integer) returns boolean
language plpgsql set search_path = public as $$
declare
  v_id uuid := (p_state->>'id')::uuid;
  v_saved_events integer;
begin
  if p_expected_revision = 0 then
    insert into runs (id, request, source, stage, revision, state)
    values (v_id, p_state->>'request', p_state->>'source', p_state->>'stage', 1, jsonb_set(p_state, '{revision}', '1'))
    on conflict (id) do nothing;
    if not found then return false; end if;
  else
    update runs set stage = p_state->>'stage', revision = revision + 1, updated_at = now(),
      state = jsonb_set(p_state, '{revision}', to_jsonb(p_expected_revision + 1))
    where id = v_id and revision = p_expected_revision;
    if not found then return false; end if;
  end if;

  select coalesce(max(seq), 0) into v_saved_events from run_events where run_id = v_id;
  insert into run_events (run_id, seq, actor, title, explanation, details, at)
  select v_id, (e->>'seq')::integer, e->>'actor', e->>'title', e->>'explanation', e->'details', (e->>'at')::timestamptz
  from jsonb_array_elements(p_state->'events') e where (e->>'seq')::integer > v_saved_events;

  if p_state->'proposal' <> 'null'::jsonb then
    insert into proposals (run_id, version, plan, text)
    values (v_id, (p_state->'proposal'->>'version')::integer, p_state->'proposal'->'plan', p_state->'proposal'->'text')
    on conflict (run_id, version) do nothing;
  end if;

  insert into decisions (run_id, version, action, name, reason, at)
  select v_id, (d->>'version')::integer, d->>'action', d->>'name', d->>'reason', (d->>'at')::timestamptz
  from jsonb_array_elements(p_state->'decisions') with ordinality as x(d, n)
  where n > (select count(*) from decisions where run_id = v_id);
  return true;
end;
$$;

-- Visitors never touch the database directly: only the server holds the connection string, and Neon's
-- Data API stays off. Row level security is a second guard in case that API is ever switched on.
alter table products enable row level security;
alter table stores enable row level security;
alter table suppliers enable row level security;
alter table inventory enable row level security;
alter table demandhistory enable row level security;
alter table externalsignals enable row level security;
alter table replenishmentorders enable row level security;
alter table runs enable row level security;
alter table run_events enable row level security;
alter table proposals enable row level security;
alter table decisions enable row level security;
revoke execute on function save_run(jsonb, integer) from public;
