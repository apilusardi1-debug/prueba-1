-- Cierre de RLS, grupo 1 (plata) -- PASO B: cierra las 4 tablas.
-- Correr SOLO después de: paso A corrido, función catalogo-interno desplegada con estas tablas y
-- el frontend nuevo publicado (si no, el panel viejo pierde acceso a caja, pagos, saldos y vendedores).
-- Con RLS prendida y sin policies, la clave pública no puede leer ni escribir nada; el panel sigue
-- por catalogo-interno (service_role) y las funciones por service_role.
drop policy if exists acceso_total_temporal on public.movimientos_caja;
drop policy if exists acceso_total_temporal on public.pagos;
drop policy if exists acceso_total_temporal on public.cliente_saldos;
drop policy if exists acceso_total_temporal on public.vendedores;
