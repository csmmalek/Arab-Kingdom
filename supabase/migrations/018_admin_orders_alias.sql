-- PL/pgSQL row variable `o` conflicts with the same SQL table alias in
-- ak_community_v3. Qualify using a distinct alias; retain all authorization.
do $repair$
declare definition text;
begin
 select pg_get_functiondef('public.ak_community_v3(text,jsonb)'::regprocedure) into definition;
 definition:=replace(definition,
 $old$select o.*,p.name from public.ak_gem_orders o join public.ak_profiles p using(uid) where p_op='adminOrders' or o.uid=u order by o.created_at desc limit 50$old$,
 $new$select orders_row.*,p.name from public.ak_gem_orders orders_row join public.ak_profiles p on p.uid=orders_row.uid where p_op='adminOrders' or orders_row.uid=u order by orders_row.created_at desc limit 50$new$);
 execute definition;
end $repair$;
notify pgrst,'reload schema';
