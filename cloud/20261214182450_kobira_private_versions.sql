create schema kobira;
revoke all on schema kobira from public,anon,authenticated;
create table kobira.versions(owner_id uuid not null,seq bigint generated always as identity, snapshot uuid not null default gen_random_uuid(), created_at timestamptz not null default clock_timestamp(), revision bigint not null check(revision>=0), op text not null check(length(op) between 1 and 120), signature text not null, data text not null check(octet_length(data) between 1 and 20000000), prior uuid, primary key(owner_id,op), unique(owner_id,snapshot));
create index kobira_latest on kobira.versions(owner_id,seq desc);
create table kobira.devices(owner_id uuid not null,device uuid not null,label text not null,seen timestamptz not null default now(),revoked boolean not null default false,primary key(owner_id,device));
alter table kobira.versions enable row level security;
alter table kobira.devices enable row level security;
revoke all on all tables in schema kobira from public,anon,authenticated;
create function public.kobira_sync(p_owner uuid,p_device uuid,q jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text:=q->>'action'; latest kobira.versions; v kobira.versions; result jsonb;
begin
if p_owner is null or p_device is null then raise exception 'missing identity'; end if;
perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
insert into kobira.devices(owner_id,device,label) values(p_owner,p_device,left(coalesce(q->>'label','Browser'),100)) on conflict(owner_id,device) do update set seen=now();
if exists(select 1 from kobira.devices where owner_id=p_owner and device=p_device and revoked) then return '{"error":"revoked"}'; end if;
if a='sessions' then return jsonb_build_object('current',p_device,'list',(select coalesce(jsonb_agg(jsonb_build_object('device',device,'label',label) order by seen desc),'[]') from kobira.devices where owner_id=p_owner and not revoked and exists(select from auth.sessions s where s.id=device and s.user_id=p_owner and (s.not_after is null or s.not_after>now())))); end if;
if a='revoke' then update kobira.devices set revoked=true where owner_id=p_owner and device=(q->>'device')::uuid; return jsonb_build_object('ok',found);end if;
select * into latest from kobira.versions where owner_id=p_owner order by seq desc limit 1;
if a='pull' then return jsonb_build_object('data',latest.data,'snapshots',(select coalesce(jsonb_agg(jsonb_build_object('id',s.snapshot,'at',floor(extract(epoch from s.created_at)*1000)) order by seq desc),'[]') from (select snapshot,created_at,seq from kobira.versions where owner_id=p_owner order by seq desc limit 50)s));end if;
if a='preview' then return jsonb_build_object('data',(select data from kobira.versions where owner_id=p_owner and snapshot=(q->>'snapshot')::uuid));end if;
if a not in ('commit','receipt') or a is null then raise exception 'invalid action';end if;
select * into v from kobira.versions where owner_id=p_owner and op=q->>'id';
if found then if v.signature is distinct from q->>'signature' then return '{"error":"conflict"}';end if;
elsif a='receipt' then return '{}';
else
if coalesce(latest.revision,0) is distinct from (q->>'rev')::bigint or (latest.seq is not null and (q->>'next')::bigint<=latest.revision) then return '{"error":"conflict"}';end if;
insert into kobira.versions(owner_id,revision,op,signature,data,prior) values(p_owner,(q->>'next')::bigint,q->>'id',q->>'signature',q->>'data',latest.snapshot) returning * into v;
end if;
return jsonb_build_object('data',v.data,'snapshot',v.snapshot,'before',v.prior);
end $$;
revoke execute on function public.kobira_sync(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.kobira_sync(uuid,uuid,jsonb) to service_role;