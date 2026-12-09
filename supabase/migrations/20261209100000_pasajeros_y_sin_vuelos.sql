-- Pedido del equipo (2026-12-09):
--  1) Composición del grupo: adultos, menores, bebés y edad de cada menor, en el viaje de paquete
--     (viajes_paquetes) y en las reservas de paseos y traslados (reservas ya tenía adultos y menores).
--  2) "Sin vuelos": una venta de solo hospedaje no genera las tareas de check in de vuelos. En su lugar
--     queda un único aviso 48 hs antes de la llegada para confirmar que el saldo esté pago.
-- Es aditiva: columnas nuevas con valor por defecto y cinco funciones reemplazadas. Los leads existentes
-- quedan con sin_vuelos = false y se comportan igual que hasta hoy.

alter table viajes_paquetes
  add column if not exists adultos integer,
  add column if not exists menores integer,
  add column if not exists bebes integer,
  add column if not exists edades_menores text,
  add column if not exists sin_vuelos boolean not null default false;

alter table reservas
  add column if not exists bebes integer,
  add column if not exists edades_menores text;

alter table leads
  add column if not exists sin_vuelos boolean not null default false;

-- Fecha de llegada de un lead que no viaja en avión: el check in del hospedaje y, si no hay, la
-- fecha de "ida" que la planilla de viajes copia al lead.
create or replace function lead_fecha_llegada(p_lead uuid)
returns date language sql volatile security definer set search_path to 'public' as $$
  select coalesce(
    (select min(fecha_checkin) from anfitriona_hospedajes where lead_id = p_lead and fecha_checkin is not null),
    (select fecha_vuelo_ida from leads where id = p_lead)
  )
$$;

-- Alarmas de Anfitriona (se crean al entrar a la etapa y al cargar fechas)
create or replace function lead_alarmas_anfitriona(p_lead uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  l record;
  h record;
  v_llegada date;
begin
  select * into l from leads where id = p_lead;

  if l.sin_vuelos then
    -- Solo hospedaje: un único aviso 48 hs antes de la llegada
    v_llegada := lead_fecha_llegada(p_lead);
    if v_llegada is not null and v_llegada - 2 >= current_date then
      perform recordatorio_automatico(p_lead, 'Confirmar que el saldo esté pago (llegada en 48 hs)', v_llegada - 2);
    end if;
  else
    if l.fecha_vuelo_ida is not null then
      if l.fecha_vuelo_ida - 45 >= current_date then
        perform recordatorio_automatico(p_lead, 'Pedir el pago del saldo pendiente', l.fecha_vuelo_ida - 45);
      end if;
      if l.fecha_vuelo_ida - 2 >= current_date then
        perform recordatorio_automatico(p_lead, 'Check in de vuelos + enviar checklist', l.fecha_vuelo_ida - 2);
      end if;
    end if;

    if l.fecha_vuelo_vuelta is not null and l.fecha_vuelo_vuelta - 2 >= current_date then
      perform recordatorio_automatico(p_lead, 'Check in de vuelos', l.fecha_vuelo_vuelta - 2);
    end if;
  end if;

  for h in select nombre, fecha_checkin from anfitriona_hospedajes
            where lead_id = p_lead and fecha_checkin - 47 >= current_date loop
    perform recordatorio_automatico(p_lead, 'Cobrar el saldo del hospedaje ' || h.nombre, h.fecha_checkin - 47);
  end loop;
end $$;

-- Al cambiar las fechas de vuelo de un lead que ya está en Anfitriona
create or replace function leads_recordatorios_vuelos()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_embudo text;
begin
  select embudo into v_embudo from embudo_etapas where clave = new.estado;
  if v_embudo is distinct from 'anfitriona' then
    return new;
  end if;

  if new.sin_vuelos then
    -- Sin vuelos no hay check in: solo se recalcula el aviso de la llegada
    perform lead_alarmas_anfitriona(new.id);
    return new;
  end if;

  if new.fecha_vuelo_ida is not null and new.fecha_vuelo_ida is distinct from old.fecha_vuelo_ida then
    perform recordatorio_automatico(new.id, 'Pedir el pago del saldo pendiente', new.fecha_vuelo_ida - 45);
    perform recordatorio_automatico(new.id, 'Check in de vuelos + enviar checklist', new.fecha_vuelo_ida - 2);
  end if;

  if new.fecha_vuelo_vuelta is not null and new.fecha_vuelo_vuelta is distinct from old.fecha_vuelo_vuelta then
    perform recordatorio_automatico(new.id, 'Check in de vuelos', new.fecha_vuelo_vuelta - 2);
  end if;

  return new;
end $$;

-- Al marcar o desmarcar "Sin vuelos": se sacan (o se vuelven a crear) las tareas de vuelos que
-- pusieron las automatizaciones. Las que escribió una persona no se tocan.
create or replace function leads_sin_vuelos_cambio()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.sin_vuelos then
    delete from recordatorios
     where lead_id = new.id and not completado and creado_por = 'Automatización'
       and nota in ('Pedir el pago del saldo pendiente', 'Check in de vuelos + enviar checklist',
                    'Check in de vuelos', 'Completar la fecha de check-in del vuelo');
  else
    delete from recordatorios
     where lead_id = new.id and not completado and creado_por = 'Automatización'
       and nota = 'Confirmar que el saldo esté pago (llegada en 48 hs)';
  end if;
  if (select embudo from embudo_etapas where clave = new.estado) is not distinct from 'anfitriona' then
    perform lead_alarmas_anfitriona(new.id);
  end if;
  return new;
end $$;

drop trigger if exists trg_leads_sin_vuelos on leads;
create trigger trg_leads_sin_vuelos
  after update of sin_vuelos on leads
  for each row when (old.sin_vuelos is distinct from new.sin_vuelos)
  execute function leads_sin_vuelos_cambio();

-- Al entrar a una etapa, las automatizaciones crean recordatorios. Si el lead es solo hospedaje, la
-- tarea de completar la fecha del vuelo no corresponde.
create or replace function leads_ejecutar_automatizaciones()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare a record;
begin
  for a in
    select * from embudo_automatizaciones where activa and etapa_clave = new.estado order by created_at
  loop
    if a.tipo = 'recordatorio' then
      continue when coalesce(new.sin_vuelos, false) and a.nota ilike '%vuelo%';
      insert into recordatorios (lead_id, fecha, nota, creado_por)
      select new.id, (now() at time zone 'America/Bahia')::date + a.dias, trim(a.nota), 'Automatización'
       where not exists (
         select 1 from recordatorios r
          where r.lead_id = new.id and r.nota = trim(a.nota) and not r.completado
       );
    elsif a.tipo = 'asignar' then
      update leads set responsable_id = a.usuario_id
       where id = new.id and responsable_id is distinct from a.usuario_id;
    end if;
  end loop;
  return null;
end $$;

-- Un lead de Anfitriona sin vuelos no necesita fecha de vuelo de ida para cambiar de etapa
create or replace function leads_bloquear_avance_anfitriona_sin_checkin()
returns trigger language plpgsql as $$
declare
  v_embudo_actual text;
begin
  if new.estado is distinct from old.estado then
    select embudo into v_embudo_actual from embudo_etapas where clave = old.estado;
    if v_embudo_actual = 'anfitriona' and new.estado <> 'anfitriona_perdido'
       and new.fecha_vuelo_ida is null and not coalesce(new.sin_vuelos, false) then
      raise exception 'Cargá la fecha del vuelo de ida antes de mover este lead a otra etapa de Anfitriona.';
    end if;
  end if;
  return new;
end $$;

-- Tarea de completar la fecha de check in del vuelo: se da por hecha si no hay vuelos
create or replace function completar_tareas_automaticas_lead(p_lead uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  l leads%rowtype;
begin
  select * into l from leads where id = p_lead;
  if not found then
    return;
  end if;

  -- 1) Fechas de vuelo
  if l.sin_vuelos
     or (l.fecha_vuelo_ida is not null and l.fecha_vuelo_vuelta is not null
         and (coalesce(l.vuelo_interno, 'no_hay') <> 'recife_noronha'
              or (l.fecha_vuelo_interno_ida is not null and l.fecha_vuelo_interno_vuelta is not null))) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota = 'Completar la fecha de check-in del vuelo';
  end if;

  -- 2) Saldo del paquete pagado
  if exists (select 1 from saldos where lead_id = p_lead and concepto = 'paquetes' and monto > 0)
     and not exists (select 1 from saldos where lead_id = p_lead and concepto = 'paquetes' and monto > pagado) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota = 'Pedir el pago del saldo pendiente';
  end if;

  -- 3) Saldo de hospedaje pagado
  if exists (select 1 from saldos where lead_id = p_lead and concepto = 'hospedaje' and monto > 0)
     and not exists (select 1 from saldos where lead_id = p_lead and concepto = 'hospedaje' and monto > pagado) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota like 'Cobrar el saldo del hospedaje%';
  end if;

  -- 4) Aviso de la llegada (solo hospedaje): con el saldo del paquete y el del hospedaje pagados
  if l.sin_vuelos
     and exists (select 1 from saldos where lead_id = p_lead and monto > 0)
     and not exists (select 1 from saldos where lead_id = p_lead and monto > pagado) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota = 'Confirmar que el saldo esté pago (llegada en 48 hs)';
  end if;
end $$;

-- Planilla de viajes: pasa "Sin vuelos" a la ficha y, al llegar a Anfitriona, crea el aviso que corresponde
create or replace function viajes_paquetes_sincronizar()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_embudo text;
  v_completo boolean := new.fecha_llegada is not null and new.fecha_regreso is not null
    and new.hora_llegada ~ '^\d{2}:\d{2}$' and new.hora_regreso ~ '^\d{2}:\d{2}$'
    and coalesce(trim(new.hospedaje), '') <> '' and new.saldo is not null;
  v_saldo saldos%rowtype;
begin
  if new.lead_id is not null then
    select e.embudo into v_embudo from leads l join embudo_etapas e on e.clave = l.estado where l.id = new.lead_id;

    -- Sin vuelos: la ficha lo toma del viaje. Un viaje nuevo solo lo activa; no lo apaga.
    if (tg_op = 'INSERT' and new.sin_vuelos) or (tg_op = 'UPDATE' and new.sin_vuelos is distinct from old.sin_vuelos) then
      update leads set sin_vuelos = new.sin_vuelos where id = new.lead_id and sin_vuelos is distinct from new.sin_vuelos;
    end if;

    -- Vuelos
    update leads set
      fecha_vuelo_ida = coalesce(new.fecha_llegada, fecha_vuelo_ida),
      fecha_vuelo_vuelta = coalesce(new.fecha_regreso, fecha_vuelo_vuelta)
     where id = new.lead_id
       and (fecha_vuelo_ida is distinct from coalesce(new.fecha_llegada, fecha_vuelo_ida)
         or fecha_vuelo_vuelta is distinct from coalesce(new.fecha_regreso, fecha_vuelo_vuelta));

    -- Hospedaje de la ficha
    if coalesce(trim(new.hospedaje), '') <> '' then
      insert into anfitriona_hospedajes (lead_id, viaje_id, nombre, contacto, pix, fecha_checkin, fecha_checkout)
      values (new.lead_id, new.id, new.hospedaje, new.contacto_hospedaje, new.llave_pix, new.fecha_llegada, new.fecha_regreso)
      on conflict (viaje_id) where viaje_id is not null do update set
        lead_id = excluded.lead_id, nombre = excluded.nombre, contacto = excluded.contacto, pix = excluded.pix,
        fecha_checkin = excluded.fecha_checkin, fecha_checkout = excluded.fecha_checkout
      where (anfitriona_hospedajes.lead_id, anfitriona_hospedajes.nombre, anfitriona_hospedajes.contacto, anfitriona_hospedajes.pix,
             anfitriona_hospedajes.fecha_checkin, anfitriona_hospedajes.fecha_checkout)
        is distinct from (excluded.lead_id, excluded.nombre, excluded.contacto, excluded.pix, excluded.fecha_checkin, excluded.fecha_checkout);
    end if;

    -- Embudo: de Paquetes a Anfitriona solo con todos los datos. Va después de cargar vuelos y
    -- hospedaje a propósito: así las alarmas de este pase las crea el bloque de abajo, que
    -- saltea las que ya quedaron en el pasado (viajes cercanos) y las de cobro si no hay saldo,
    -- en vez de los disparadores de siempre.
    if v_completo and v_embudo = 'paquetes' then
      update leads set estado = 'anfitriona_asignada' where id = new.lead_id;

      if new.sin_vuelos then
        if new.fecha_llegada - 2 >= current_date then
          perform recordatorio_automatico(new.lead_id, 'Confirmar que el saldo esté pago (llegada en 48 hs)', new.fecha_llegada - 2);
        end if;
      else
        if new.fecha_llegada - 2 >= current_date then
          perform recordatorio_automatico(new.lead_id, 'Check in de vuelos + enviar checklist', new.fecha_llegada - 2);
        end if;
        if new.fecha_regreso - 2 >= current_date then
          perform recordatorio_automatico(new.lead_id, 'Check in de vuelos', new.fecha_regreso - 2);
        end if;
        if new.saldo > 0 and new.fecha_llegada - 45 >= current_date then
          perform recordatorio_automatico(new.lead_id, 'Pedir el pago del saldo pendiente', new.fecha_llegada - 45);
        end if;
      end if;
      if new.saldo > 0 and new.fecha_llegada - 47 >= current_date then
        perform recordatorio_automatico(new.lead_id, 'Cobrar el saldo del hospedaje ' || new.hospedaje, new.fecha_llegada - 47);
      end if;
    end if;
  end if;

  -- Saldo de la ficha (con lead o con cliente). El saldo de la planilla es lo que falta
  -- pagar: si baja, se anota como pagado; si sube, sube el monto.
  if (new.lead_id is not null or new.cliente_id is not null) and new.saldo is not null then
    select * into v_saldo from saldos where viaje_id = new.id;
    if not found and new.saldo > 0 then
      insert into saldos (lead_id, cliente_id, viaje_id, concepto, descripcion, monto, pagado)
      values (new.lead_id, new.cliente_id, new.id, 'paquetes', 'Saldo del viaje (planilla)', greatest(new.saldo, 0), 0);
    elsif found and (v_saldo.monto - v_saldo.pagado is distinct from new.saldo
       or v_saldo.lead_id is distinct from new.lead_id or v_saldo.cliente_id is distinct from new.cliente_id) then
      update saldos set
        lead_id = new.lead_id, cliente_id = new.cliente_id,
        monto = case when new.saldo <= v_saldo.monto then v_saldo.monto else greatest(new.saldo, 0) + v_saldo.pagado end,
        pagado = case when new.saldo <= v_saldo.monto then v_saldo.monto - greatest(new.saldo, 0) else v_saldo.pagado end
       where id = v_saldo.id;
    end if;
  end if;
  return new;
end $$;
