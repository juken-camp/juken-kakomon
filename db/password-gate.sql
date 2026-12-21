create schema kakomon_private;
revoke all on schema kakomon_private from public, anon, authenticated;
grant usage on schema kakomon_private to service_role;
create table kakomon_private.access_gate (
  singleton boolean primary key default true check(singleton),
  password_hash text not null,
  attempt_window timestamptz not null default now(),
  attempts integer not null default 0
);
create table kakomon_private.access_tokens (
  token_hash text primary key,
  expires_at timestamptz not null
);
revoke all on all tables in schema kakomon_private from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema kakomon_private to service_role;
grant select on public.kakomon_member_videos to service_role;
create function public.kakomon_password_access(p_password text default null, p_token text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare gate kakomon_private.access_gate%rowtype; t text; catalog jsonb;
begin
  if p_token is not null and length(p_token)=64 and exists(select 1 from kakomon_private.access_tokens where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and expires_at > now()) then
    null;
  elsif p_password is not null and length(p_password) between 1 and 100 then
    select * into gate from kakomon_private.access_gate where singleton for update;
    if not found then return jsonb_build_object('status','unavailable'); end if;
    if gate.attempt_window < now()-interval '1 minute' then
      update kakomon_private.access_gate set attempts=0, attempt_window=now() where singleton;
      gate.attempts:=0;
    end if;
    if gate.attempts >= 40 then return jsonb_build_object('status','rate_limited'); end if;
    if extensions.crypt(p_password,gate.password_hash) <> gate.password_hash then
      update kakomon_private.access_gate set attempts=attempts+1 where singleton;
      return jsonb_build_object('status','denied');
    end if;
    t:=encode(extensions.gen_random_bytes(32),'hex');
    delete from kakomon_private.access_tokens where expires_at<=now();
    insert into kakomon_private.access_tokens values(encode(extensions.digest(t,'sha256'),'hex'),now()+interval '7 days');
  else return jsonb_build_object('status','denied'); end if;
  select coalesce(jsonb_agg(to_jsonb(v) order by sort_order,id),'[]'::jsonb) into catalog from public.kakomon_member_videos v;
  return jsonb_build_object('status','ok','token',t,'videos',catalog);
end $$;
revoke all on function public.kakomon_password_access(text,text) from public, anon, authenticated;
grant execute on function public.kakomon_password_access(text,text) to service_role;
revoke select on public.kakomon_member_videos from authenticated;
drop policy if exists "Signed-in members can read the video catalog" on public.kakomon_member_videos;
