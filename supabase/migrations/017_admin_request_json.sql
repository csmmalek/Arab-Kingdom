-- Repair an invalid escaped JSON literal found in the deployed wrapper.
-- This does NOT grant administrator privileges or change authorization.
do $repair$
declare definition text;
begin
 select pg_get_functiondef('public.ak_community(text,jsonb)'::regprocedure) into definition;
 if strpos(definition, $old$return '{\"status\":\"pending\"}';$old$)>0 then
  definition:=replace(definition,$old$return '{\"status\":\"pending\"}';$old$,$new$return jsonb_build_object('status','pending');$new$);
  execute definition;
 end if;
end $repair$;
notify pgrst,'reload schema';
