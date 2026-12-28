-- Marcha atrás del cierre de RLS del grupo 1 (plata): vuelve a abrir las 4 tablas como estaban.
create policy acceso_total_temporal on public.movimientos_caja for all using (true) with check (true);
create policy acceso_total_temporal on public.pagos for all using (true) with check (true);
create policy acceso_total_temporal on public.cliente_saldos for all using (true) with check (true);
create policy acceso_total_temporal on public.vendedores for all using (true) with check (true);
