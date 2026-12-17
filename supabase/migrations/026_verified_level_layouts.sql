-- Separate endpoint/table: older APKs must never receive an unsupported layout.
create function public.ak_validate_level_layout(p_layout jsonb,p_level int) returns jsonb language plpgsql immutable set search_path='' as $$
declare cells text[];v text;g jsonb;types text[]:='{}';goal_types text[]:='{}';open_count int:=0;r int;c int;h int;w int;y int;x int;clear boolean;has_area boolean:=false;
allowed constant text[]:=array['empty','void','woodcrate','royalice','royalchain','bush','colorbox','royalsafe','honeypot','royalegg','icecube','bubble','potion','cupboard','piggy','mailbox','vault','birdhouse','gargoyle','slime','beehive','magichat','rocketH','rocketV','propeller','tnt','light'];
solids constant text[]:=array['woodcrate','bush','colorbox','royalsafe','honeypot','royalegg','potion','cupboard','piggy','mailbox','vault','birdhouse','gargoyle','beehive','magichat'];
colors constant text[]:=array['lion','hexagon','diamond','pearl','crown'];
begin
 if p_layout is null or jsonb_typeof(p_layout) is distinct from 'object' or octet_length(p_layout::text)>16384 then raise exception 'Invalid layout' using errcode='22023';end if;
 if (select count(*)from jsonb_object_keys(p_layout))<>6 or not(p_layout?&array['version','level','moves','colorCount','cells','gemGoals']) then raise exception 'Invalid layout fields' using errcode='22023';end if;
 if p_layout->'version' is distinct from '1'::jsonb or p_layout->'level' is distinct from to_jsonb(p_level) or p_level is null or p_level not between 1 and 500 then raise exception 'Invalid layout level' using errcode='22023';end if;
 if jsonb_typeof(p_layout->'moves')is distinct from 'number' or(p_layout->>'moves')!~'^[0-9]+$' then raise exception 'Invalid layout moves' using errcode='22023';end if;
 if(p_layout->>'moves')::numeric not between 8 and 45 or p_layout->'colorCount' not in('4'::jsonb,'5'::jsonb)then raise exception 'Invalid layout budget' using errcode='22023';end if;
 if jsonb_typeof(p_layout->'cells')is distinct from 'array' or jsonb_typeof(p_layout->'gemGoals')is distinct from 'array' then raise exception 'Invalid layout arrays' using errcode='22023';end if;
 if jsonb_array_length(p_layout->'cells')<>64 or jsonb_array_length(p_layout->'gemGoals')>4 then raise exception 'Invalid layout size' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(p_layout->'cells')as a(v)where jsonb_typeof(a.v)is distinct from 'string')then raise exception 'Invalid layout cell' using errcode='22023';end if;
 select array_agg(value order by ord)into cells from jsonb_array_elements_text(p_layout->'cells')with ordinality as a(value,ord);
 foreach v in array cells loop
  if not(v=any(allowed))then raise exception 'Invalid layout cell' using errcode='22023';end if;
  if v<>'void'and not(v=any(solids))then open_count:=open_count+1;end if;
  if v not in('empty','void','rocketH','rocketV','propeller','tnt','light')and not(v=any(types))then types:=array_append(types,v);end if;
 end loop;
 for g in select value from jsonb_array_elements(p_layout->'gemGoals')loop
  if jsonb_typeof(g)is distinct from 'object' then raise exception 'Invalid layout goal' using errcode='22023';end if;
  if(select count(*)from jsonb_object_keys(g))<>2 or not(g?&array['type','count'])or jsonb_typeof(g->'type')is distinct from 'string' or jsonb_typeof(g->'count')is distinct from 'number' then raise exception 'Invalid layout goal' using errcode='22023';end if;
  if(g->>'count')!~'^[0-9]+$'then raise exception 'Invalid layout goal' using errcode='22023';end if;
  if(g->>'count')::numeric not between 1 and 300 or not((g->>'type')=any(colors[1:(p_layout->>'colorCount')::int]))or(g->>'type')=any(goal_types)then raise exception 'Invalid layout goal' using errcode='22023';end if;
  goal_types:=array_append(goal_types,g->>'type');
 end loop;
 if cardinality(types)+cardinality(goal_types)not between 1 and 4 or open_count<16 then raise exception 'Invalid layout objectives or playable cells' using errcode='22023';end if;
 for r in 0..7 loop for c in 0..7 loop for h in 2..3 loop
  w:=5-h;if r+h<=8 and c+w<=8 then clear:=true;
   for y in r..r+h-1 loop for x in c..c+w-1 loop if cells[y*8+x+1]not in('empty','rocketH','rocketV','propeller','tnt','light')then clear:=false;end if;end loop;end loop;
   if clear then has_area:=true;end if;
  end if;
 end loop;end loop;end loop;
 if not has_area then raise exception 'No layout matching area' using errcode='22023';end if;
 return p_layout;
end $$;
revoke all on function public.ak_validate_level_layout(jsonb,int)from public,anon,authenticated;
create table public.ak_level_layouts(level int primary key check(level between 1 and 500),revision int not null check(revision>0),layout jsonb,updated_by uuid not null references public.ak_profiles(uid),updated_at timestamptz not null default now(),check(layout is null or public.ak_validate_level_layout(layout,level)=layout));
alter table public.ak_level_layouts enable row level security;
revoke all on public.ak_level_layouts from public,anon,authenticated;
create function public.ak_layout_admin(p_op text,p_data jsonb default '{}')returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();n int;r public.ak_level_layouts%rowtype;receipt public.ak_admin_audit%rowtype;request_id uuid;reason text;value jsonb;v_revision int;
begin
 perform public.ak_require_active();if not exists(select 1 from public.ak_admins where uid=u)then raise exception 'Owner required' using errcode='42501';end if;
 n:=(p_data->>'level')::int;if n is null or n not between 1 and 500 then raise exception 'Invalid level' using errcode='22023';end if;
 if p_op='state' then select * into r from public.ak_level_layouts where level=n;return jsonb_build_object('level',n,'revision',coalesce(r.revision,0),'layout',r.layout,'moves',(select moves from public.ak_level_configs where level=n));end if;
 if p_op is distinct from 'save' then raise exception 'Invalid operation' using errcode='22023';end if;
 request_id:=nullif(p_data->>'id','')::uuid;reason:=trim(p_data->>'reason');v_revision:=(p_data->>'revision')::int;
 if request_id is null or reason is null or char_length(reason)not between 3 and 160 or not(p_data?'layout')or v_revision is null or v_revision<0 then raise exception 'Invalid layout request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,28));select * into receipt from public.ak_admin_audit where id=request_id;
 if found then if receipt.actor is distinct from u or receipt.operation is distinct from 'layouts:save' or receipt.data is distinct from p_data then raise exception 'Request conflict' using errcode='22023';end if;return jsonb_build_object('id',request_id,'duplicate',true);end if;
 value:=case when p_data->'layout'='null'::jsonb then null else public.ak_validate_level_layout(p_data->'layout',n)end;
 perform pg_advisory_xact_lock(hashtextextended(n::text,29));select * into r from public.ak_level_layouts where level=n for update;
 if coalesce(r.revision,0)is distinct from v_revision then raise exception 'Layout changed' using errcode='40001';end if;
 insert into public.ak_level_layouts(level,revision,layout,updated_by)values(n,coalesce(r.revision,0)+1,value,u)on conflict(level)do update set revision=excluded.revision,layout=excluded.layout,updated_by=u,updated_at=now();
 insert into public.ak_admin_audit(id,actor,target,operation,data,created_at)values(request_id,u,null,'layouts:save',p_data,now());
 return jsonb_build_object('id',request_id,'duplicate',false,'revision',coalesce(r.revision,0)+1);
end $$;
revoke all on function public.ak_layout_admin(text,jsonb)from public,anon;
grant execute on function public.ak_layout_admin(text,jsonb)to authenticated;
-- A downgraded/old client may retry a request ID made by the new client.
-- Reject it explicitly rather than handing schema2 to an incapable APK.
alter function public.ak_begin_configured_round(int,uuid)rename to ak_begin_configured_before_layouts;
revoke all on function public.ak_begin_configured_before_layouts(int,uuid)from public,anon,authenticated;
create function public.ak_begin_configured_round(p_level int,p_request_id uuid)returns jsonb language plpgsql security definer set search_path=''as $$
declare answer jsonb;
begin
 answer:=public.ak_begin_configured_before_layouts(p_level,p_request_id);
 if answer->'levelConfig'->>'schema'='2'then raise exception 'Round requires a layout-capable client' using errcode='22023';end if;
 return answer;
end $$;
revoke all on function public.ak_begin_configured_round(int,uuid)from public,anon;
grant execute on function public.ak_begin_configured_round(int,uuid)to authenticated;
create function public.ak_begin_layout_round(p_level int,p_request_id uuid)returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;already_started boolean;r public.ak_rounds%rowtype;l public.ak_level_layouts%rowtype;
begin
 perform public.ak_require_active();perform 1 from public.ak_wallets where uid=auth.uid()for update;
 select exists(select 1 from public.ak_rounds where uid=auth.uid()and request_id=p_request_id)into already_started;
 answer:=public.ak_begin_configured_before_layouts(p_level,p_request_id);
 if not already_started then
  select * into l from public.ak_level_layouts where level=p_level;
  if found and l.layout is not null then update public.ak_rounds set config_revision=l.revision,level_config=jsonb_build_object('schema',2,'layout',l.layout)where id=(answer->>'id')::uuid and uid=auth.uid();end if;
 end if;
 select * into r from public.ak_rounds where id=(answer->>'id')::uuid and uid=auth.uid();
 return answer||jsonb_build_object('configRevision',r.config_revision,'levelConfig',r.level_config);
end $$;
revoke all on function public.ak_begin_layout_round(int,uuid)from public,anon;
grant execute on function public.ak_begin_layout_round(int,uuid)to authenticated;
notify pgrst,'reload schema';
