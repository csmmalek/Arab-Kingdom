-- Service-role settlement must also reject a player banned after starting a round.
do $$ declare definition text;begin
 select pg_get_functiondef('public.ak_settle_round(uuid,uuid,boolean,integer,integer,jsonb)'::regprocedure) into definition;
 execute regexp_replace(definition,E'(\nbegin\n)',E'\\1 if not exists(select 1 from public.ak_profiles where uid=p_uid and not banned) then raise exception ''Account unavailable'' using errcode=''42501'';end if;\n');
end $$;
notify pgrst,'reload schema';
