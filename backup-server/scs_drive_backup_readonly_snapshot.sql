-- Applied to SCSTDB-V2 on 2026-12-16. Do not reapply to that database.
begin;
create function public.scs_drive_strip_sensitive(p jsonb) returns jsonb
language sql immutable security invoker set search_path = '' as $$
 select case jsonb_typeof(p)
 when 'object' then coalesce((select jsonb_object_agg(key,public.scs_drive_strip_sensitive(value)) from jsonb_each(p)
 where key !~* 'password|token|secret|credential|grant|^(?:_scs)?(?:admin|event|manager|access|match|handover)?pin$|^_scs(?:LocalSync|SyncError|EditorGrant)' and key not in ('__proto__','constructor','prototype')), '{}'::jsonb)
 when 'array' then coalesce((select jsonb_agg(public.scs_drive_strip_sensitive(value) order by ord) from jsonb_array_elements(p) with ordinality as a(value,ord)), '[]'::jsonb)
 else p end;
$$;
create function public.scs_drive_snapshot(p_club uuid,p_tournament uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
 with parent as materialized (
 select id,club_id,public.scs_setup_family_key(club_id,format,state) as family
 from public.scs_current_tournaments where id=p_tournament and club_id=p_club and state->>'_scsMainTournament'='true'
 ), family as materialized (
 select t.* from public.scs_current_tournaments t join parent p on p.club_id=t.club_id
 and p.family=public.scs_setup_family_key(t.club_id,t.format,t.state)
 where t.id=p_tournament or coalesce(t.state->>'_scsMainTournament','false')<>'true'
 ), live as materialized (
 select m.* from public.tournament_live_matches m join family f on m.tournament_id=f.id and m.club_id=f.club_id
 ), a as (
 select count(*) n, max(updated_at) last_at, jsonb_agg(jsonb_build_object('id',id,'club_id',club_id,'format',format,'title',title,'status',status,'updated_at',updated_at,'state',public.scs_drive_strip_sensitive(state)) order by id) rows from family
 ), b as (
 select count(*) n,max(updated_at) last_at,coalesce(jsonb_agg(public.scs_drive_strip_sensitive(to_jsonb(live)) order by id),'[]'::jsonb) matches from live
 )
 select case when a.n between 1 and 5000 and b.n<=100000 and exists(select 1 from parent) then
 jsonb_build_object('schemaVersion',2,'tournamentId',p_tournament,'clubId',p_club,'time',floor(extract(epoch from statement_timestamp())*1000)::bigint,'lastUpdatedAt',greatest(a.last_at,b.last_at),'rows',a.rows,'liveMatches',b.matches)
 else null end from a cross join b;
$$;
revoke all on function public.scs_drive_strip_sensitive(jsonb),public.scs_drive_snapshot(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.scs_drive_strip_sensitive(jsonb),public.scs_drive_snapshot(uuid,uuid) to service_role;
commit;
