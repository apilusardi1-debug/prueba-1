-- Filtros para Paquetes (pedido de Cristian, 2026-11-30): los filtros que Abril mandaba por un
-- grupo de WhatsApp se cargan en el panel (pega su texto y se separa en uno por cliente) y
-- Paquetes los marca como "propuesta enviada". Solo se lee y escribe con la funcion
-- filtros-paquetes (RLS sin politicas: el navegador no tiene acceso directo).
create table if not exists filtros_paquetes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text,
  whatsapp text,
  texto text not null,
  prioridad boolean not null default false,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviada')),
  creado_por text,
  created_at timestamptz not null default now(),
  enviada_por text,
  enviada_at timestamptz
);

create index if not exists filtros_paquetes_estado_idx on filtros_paquetes (estado, created_at);

alter table filtros_paquetes enable row level security;

-- El embudo se mueve solo, igual que con las propuestas: al cargar el filtro el lead pasa a
-- "Filtrado" y al marcarlo enviado a "Propuesta enviada". Solo avanza, nunca retrocede.
create or replace function filtros_mover_lead() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_clave_destino text;
  v_orden_destino integer;
begin
  v_clave_destino := case new.estado
    when 'pendiente' then 'contactado'
    when 'enviada'   then 'propuesta_enviada'
    else null
  end;

  if v_clave_destino is null or new.whatsapp is null then
    return new;
  end if;

  select orden into v_orden_destino from embudo_etapas where clave = v_clave_destino;
  if v_orden_destino is null then
    return new;
  end if;

  update leads l
     set estado = v_clave_destino
    from embudo_etapas e
   where e.clave = l.estado
     and l.whatsapp = new.whatsapp
     and e.embudo = 'paquetes'
     and e.tipo = 'abierta'
     and e.orden < v_orden_destino;

  return new;
end $$;

drop trigger if exists trg_filtros_mover_lead on filtros_paquetes;
create trigger trg_filtros_mover_lead after insert or update of estado on filtros_paquetes
  for each row execute function filtros_mover_lead();
