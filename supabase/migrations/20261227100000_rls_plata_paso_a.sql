-- Cierre de RLS, grupo 1 (plata) -- PASO A: se puede correr ANTES de cerrar nada, no cambia nada visible.
-- El formulario público de reserva (Reservar.jsx) validaba el código de vendedor leyendo la tabla
-- `vendedores` con la clave pública. Al cerrar la tabla ya no podrá; esta función devuelve solo
-- id, nombre y código del vendedor activo que coincide, nada más.
create or replace function public.vendedor_por_codigo(p_codigo text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select to_jsonb(v)
  from (
    select id, nombre, codigo_referido
    from public.vendedores
    where activo and codigo_referido = upper(btrim(p_codigo))
    limit 1
  ) v
$$;

revoke all on function public.vendedor_por_codigo(text) from public;
grant execute on function public.vendedor_por_codigo(text) to anon, authenticated;
