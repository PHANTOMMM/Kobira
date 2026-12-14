begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); device uuid:=gen_random_uuid(); req jsonb; first_result jsonb; res jsonb;
begin
if has_function_privilege('authenticated','public.kobira_sync(uuid,uuid,jsonb)','execute') or has_function_privilege('anon','public.kobira_sync(uuid,uuid,jsonb)','execute') then raise exception 'exposed';end if;
req:=jsonb_build_object('action','commit','rev',0,'id','first','signature','test','data','fixture-one','next',1);
first_result:=public.kobira_sync(a,device,req);
if first_result->>'data' is distinct from 'fixture-one' or public.kobira_sync(a,device,req)<>first_result then raise exception 'retry';end if;
if public.kobira_sync(b,device,jsonb_build_object('action','preview','snapshot',first_result->>'snapshot'))->>'data' is not null then raise exception 'leak';end if;
if public.kobira_sync(a,device,req||'{"id":"late"}'::jsonb)->>'error' is distinct from 'conflict' then raise exception 'stale';end if;
res:=public.kobira_sync(a,device,req||'{"id":"second","rev":1,"next":2,"data":"fixture-two"}'::jsonb);
if res->>'before' is distinct from first_result->>'snapshot' then raise exception 'safety copy'; end if;
if public.kobira_sync(a,device,jsonb_build_object('action','preview','snapshot',first_result->>'snapshot'))->>'data' is distinct from 'fixture-one' then raise exception 'restore';end if;
if (select count(*) from kobira.versions where owner_id=a)<>2 then raise exception 'duplicates';end if;
end $$;
select true as passed;
rollback;