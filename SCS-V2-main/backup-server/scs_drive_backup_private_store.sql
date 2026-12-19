-- Applied to SCSTDB-V2 on 2026-12-16. Do not reapply to that database.
begin;
create table public.scs_drive_connections (
 club_id uuid not null, tournament_id uuid not null, actor_id uuid not null,
 generation uuid not null default gen_random_uuid(),
 folder_id text not null check (folder_id ~ '^[A-Za-z0-9_-]{1,120}$'),
 refresh_cipher text not null check (refresh_cipher ~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
 enabled boolean not null default false, mode text not null default 'auto' check(mode in ('auto','manual')),
 interval_minutes integer not null default 1 check(interval_minutes between 1 and 1440),
 retention integer not null default 10 check(retention between 1 and 10000),
 connected_at timestamptz not null default now(), last_success_at timestamptz,
 primary key(club_id,tournament_id), unique(club_id,tournament_id,generation)
);
create table public.scs_drive_oauth_states (
 state_hash text primary key check(state_hash ~ '^[A-Za-z0-9_-]{43}$'),
 club_id uuid not null, tournament_id uuid not null, actor_id uuid not null,
 encrypted text not null check(encrypted ~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
 expires_at timestamptz not null, created_at timestamptz not null default now()
);
create index scs_drive_oauth_expiry on public.scs_drive_oauth_states(expires_at);
create table public.scs_drive_backup_history (
 id uuid primary key default gen_random_uuid(), club_id uuid not null, tournament_id uuid not null,
 generation uuid not null, folder_id text not null check(folder_id ~ '^[A-Za-z0-9_-]{1,120}$'),
 file_id text not null unique check(file_id ~ '^[A-Za-z0-9_-]{1,120}$'),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 size_bytes bigint not null check(size_bytes>0), row_count integer not null check(row_count>0),
 created_at timestamptz not null default now(), source_updated_at timestamptz,
 final boolean not null default false
);
create index scs_drive_history_scope on public.scs_drive_backup_history(club_id,tournament_id,generation,created_at desc);
alter table public.scs_drive_connections enable row level security;
alter table public.scs_drive_oauth_states enable row level security;
alter table public.scs_drive_backup_history enable row level security;
revoke all on public.scs_drive_connections,public.scs_drive_oauth_states,public.scs_drive_backup_history from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.scs_drive_connections,public.scs_drive_oauth_states,public.scs_drive_backup_history to service_role;
create function public.scs_drive_take_state(p_hash text) returns jsonb
language sql volatile security invoker set search_path = '' as $$
 with removed as (delete from public.scs_drive_oauth_states where state_hash=p_hash returning *)
 select to_jsonb(removed) from removed where expires_at>now();
$$;
revoke all on function public.scs_drive_take_state(text) from public,anon,authenticated,service_role;
grant execute on function public.scs_drive_take_state(text) to service_role;
commit;
