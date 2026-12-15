begin;
alter table public.scs_drive_oauth_states add column claimed_at timestamptz;
create function public.scs_drive_start_state(p_hash text,p_club uuid,p_tournament uuid,p_actor uuid,p_encrypted text,p_expires timestamptz) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('scs-drive:'||p_club::text||':'||p_tournament::text,0));
 if p_expires<=now() or p_expires>now()+interval '11 minutes' or exists(select 1 from public.scs_drive_connections where club_id=p_club and tournament_id=p_tournament) then return false;end if;
 if not exists(select 1 from public.scs_current_tournaments where id=p_tournament and club_id=p_club and state->>'_scsMainTournament'='true') then return false;end if;
 delete from public.scs_drive_oauth_states where (club_id=p_club and tournament_id=p_tournament) or expires_at<=now();
 insert into public.scs_drive_oauth_states(state_hash,club_id,tournament_id,actor_id,encrypted,expires_at) values(p_hash,p_club,p_tournament,p_actor,p_encrypted,p_expires);
 return true;
end $$;
create function public.scs_drive_claim_state(p_hash text) returns jsonb language sql volatile security invoker set search_path='' as $$
 with claimed as (update public.scs_drive_oauth_states set claimed_at=now() where state_hash=p_hash and claimed_at is null and expires_at>now() returning *) select to_jsonb(claimed) from claimed;
$$;
create function public.scs_drive_finish_state(p_hash text,p_club uuid,p_tournament uuid,p_actor uuid,p_folder text,p_cipher text,p_mode text,p_interval integer,p_retention integer) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('scs-drive:'||p_club::text||':'||p_tournament::text,0));
 if not exists(select 1 from public.scs_drive_oauth_states where state_hash=p_hash and club_id=p_club and tournament_id=p_tournament and actor_id=p_actor and claimed_at is not null and expires_at>now()) then return false;end if;
 if not exists(select 1 from public.scs_current_tournaments where id=p_tournament and club_id=p_club and state->>'_scsMainTournament'='true') then return false;end if;
 if exists(select 1 from public.scs_drive_connections where club_id=p_club and tournament_id=p_tournament) then return false;end if;
 insert into public.scs_drive_connections(club_id,tournament_id,actor_id,folder_id,refresh_cipher,enabled,mode,interval_minutes,retention) values(p_club,p_tournament,p_actor,p_folder,p_cipher,false,p_mode,p_interval,p_retention);
 delete from public.scs_drive_oauth_states where state_hash=p_hash;
 return true;
end $$;
create function public.scs_drive_disconnect(p_club uuid,p_tournament uuid,p_actor uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('scs-drive:'||p_club::text||':'||p_tournament::text,0));
 if exists(select 1 from public.scs_drive_connections where club_id=p_club and tournament_id=p_tournament and actor_id<>p_actor) then return false;end if;
 delete from public.scs_drive_oauth_states where club_id=p_club and tournament_id=p_tournament and actor_id=p_actor;
 delete from public.scs_drive_connections where club_id=p_club and tournament_id=p_tournament and actor_id=p_actor;
 return true;
end $$;
revoke all on function public.scs_drive_start_state(text,uuid,uuid,uuid,text,timestamptz),public.scs_drive_claim_state(text),public.scs_drive_finish_state(text,uuid,uuid,uuid,text,text,text,integer,integer),public.scs_drive_disconnect(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.scs_drive_start_state(text,uuid,uuid,uuid,text,timestamptz),public.scs_drive_claim_state(text),public.scs_drive_finish_state(text,uuid,uuid,uuid,text,text,text,integer,integer),public.scs_drive_disconnect(uuid,uuid,uuid) to service_role;
-- The former delete-on-read RPC is replaced by claim/finish.
revoke execute on function public.scs_drive_take_state(text) from service_role;
commit;
