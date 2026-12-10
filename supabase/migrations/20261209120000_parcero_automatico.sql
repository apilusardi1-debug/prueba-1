-- Etiqueta de parcero automática (pedido de Cristian, 2026-12-09).
-- Si el primer o el segundo mensaje del contacto nombra a un parcero, se guarda en su lead.
-- Ante la duda queda sin etiqueta: nombra a dos parceros, o dice "Vicky" sin aclarar que viene
-- de su parte (un proveedor escribió "Buen día Vicky"). No pisa un parcero puesto a mano.

create or replace function parcero_de_conversacion(p_conversacion uuid) returns uuid
language plpgsql as $$
declare
  v_texto text;
  v_nombres text[] := '{}';
  v_id uuid;
begin
  select string_agg(coalesce(texto, ''), ' | ') into v_texto from (
    select texto from mensajes
    where conversacion_id = p_conversacion and direccion = 'entrante'
    order by created_at, id
    limit 2
  ) primeros;

  if v_texto ~* '\mvivo\s*porto\M' then v_nombres := array_append(v_nombres, 'vivo porto'); end if;
  if v_texto ~* '\msol\s+(de\s+)?(familia|flia\.?)\s+viajera\M' then v_nombres := array_append(v_nombres, 'sol flia viajera'); end if;
  if v_texto ~* '(recomendaci[oó]n\s+de|parte\s+de|vengo\s+de|vi\s+de)\s+vicky\M' then v_nombres := array_append(v_nombres, 'vicky'); end if;

  if cardinality(v_nombres) <> 1 then return null; end if;
  select id into v_id from parceros where lower(trim(nombre)) = v_nombres[1];
  return v_id;
end $$;

create or replace function mensajes_parcero_automatico() returns trigger
language plpgsql as $$
declare
  v_parcero uuid;
begin
  -- Solo los dos primeros mensajes del contacto
  if (select count(*) from (
        select 1 from mensajes
        where conversacion_id = new.conversacion_id and direccion = 'entrante'
        limit 3
      ) m) > 2 then
    return null;
  end if;

  v_parcero := parcero_de_conversacion(new.conversacion_id);
  if v_parcero is not null then
    update leads set parcero_id = v_parcero
    where parcero_id is null
      and whatsapp = (select whatsapp from conversaciones where id = new.conversacion_id);
  end if;
  return null;
exception when others then
  -- La etiqueta nunca puede hacer perder un mensaje
  raise warning 'parcero automatico: %', sqlerrm;
  return null;
end $$;

drop trigger if exists trg_mensajes_parcero_automatico on mensajes;
create trigger trg_mensajes_parcero_automatico
  after insert on mensajes
  for each row when (new.direccion = 'entrante' and new.conversacion_id is not null)
  execute function mensajes_parcero_automatico();
