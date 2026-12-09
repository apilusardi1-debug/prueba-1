-- VUELTA ATRÁS de 20261209100000_pasajeros_y_sin_vuelos.sql (no es una migración: no se corre salvo que haga falta).
-- Deja las funciones de avisos como estaban el 2026-12-09. Las columnas nuevas quedan (son inofensivas).

drop trigger if exists trg_leads_sin_vuelos on leads;
drop function if exists leads_sin_vuelos_cambio();

create or replace function lead_alarmas_anfitriona(p_lead uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  l record;
  h record;
begin
  select * into l from leads where id = p_lead;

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

  for h in select nombre, fecha_checkin from anfitriona_hospedajes
            where lead_id = p_lead and fecha_checkin - 47 >= current_date loop
    perform recordatorio_automatico(p_lead, 'Cobrar el saldo del hospedaje ' || h.nombre, h.fecha_checkin - 47);
  end loop;
end $$;

create or replace function leads_recordatorios_vuelos()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_embudo text;
begin
  select embudo into v_embudo from embudo_etapas where clave = new.estado;
  if v_embudo is distinct from 'anfitriona' then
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

create or replace function leads_ejecutar_automatizaciones()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare a record;
begin
  for a in
    select * from embudo_automatizaciones where activa and etapa_clave = new.estado order by created_at
  loop
    if a.tipo = 'recordatorio' then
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

create or replace function leads_bloquear_avance_anfitriona_sin_checkin()
returns trigger language plpgsql as $$
declare
  v_embudo_actual text;
begin
  if new.estado is distinct from old.estado then
    select embudo into v_embudo_actual from embudo_etapas where clave = old.estado;
    if v_embudo_actual = 'anfitriona' and new.estado <> 'anfitriona_perdido' and new.fecha_vuelo_ida is null then
      raise exception 'Cargá la fecha del vuelo de ida antes de mover este lead a otra etapa de Anfitriona.';
    end if;
  end if;
  return new;
end $$;

create or replace function completar_tareas_automaticas_lead(p_lead uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  l leads%rowtype;
begin
  select * into l from leads where id = p_lead;
  if not found then
    return;
  end if;

  if l.fecha_vuelo_ida is not null and l.fecha_vuelo_vuelta is not null
     and (coalesce(l.vuelo_interno, 'no_hay') <> 'recife_noronha'
          or (l.fecha_vuelo_interno_ida is not null and l.fecha_vuelo_interno_vuelta is not null)) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota = 'Completar la fecha de check-in del vuelo';
  end if;

  if exists (select 1 from saldos where lead_id = p_lead and concepto = 'paquetes' and monto > 0)
     and not exists (select 1 from saldos where lead_id = p_lead and concepto = 'paquetes' and monto > pagado) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota = 'Pedir el pago del saldo pendiente';
  end if;

  if exists (select 1 from saldos where lead_id = p_lead and concepto = 'hospedaje' and monto > 0)
     and not exists (select 1 from saldos where lead_id = p_lead and concepto = 'hospedaje' and monto > pagado) then
    update recordatorios set completado = true
     where lead_id = p_lead and not completado
       and nota like 'Cobrar el saldo del hospedaje%';
  end if;
end $$;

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

    update leads set
      fecha_vuelo_ida = coalesce(new.fecha_llegada, fecha_vuelo_ida),
      fecha_vuelo_vuelta = coalesce(new.fecha_regreso, fecha_vuelo_vuelta)
     where id = new.lead_id
       and (fecha_vuelo_ida is distinct from coalesce(new.fecha_llegada, fecha_vuelo_ida)
         or fecha_vuelo_vuelta is distinct from coalesce(new.fecha_regreso, fecha_vuelo_vuelta));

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

    if v_completo and v_embudo = 'paquetes' then
      update leads set estado = 'anfitriona_asignada' where id = new.lead_id;

      if new.fecha_llegada - 2 >= current_date then
        perform recordatorio_automatico(new.lead_id, 'Check in de vuelos + enviar checklist', new.fecha_llegada - 2);
      end if;
      if new.fecha_regreso - 2 >= current_date then
        perform recordatorio_automatico(new.lead_id, 'Check in de vuelos', new.fecha_regreso - 2);
      end if;
      if new.saldo > 0 and new.fecha_llegada - 45 >= current_date then
        perform recordatorio_automatico(new.lead_id, 'Pedir el pago del saldo pendiente', new.fecha_llegada - 45);
      end if;
      if new.saldo > 0 and new.fecha_llegada - 47 >= current_date then
        perform recordatorio_automatico(new.lead_id, 'Cobrar el saldo del hospedaje ' || new.hospedaje, new.fecha_llegada - 47);
      end if;
    end if;
  end if;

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
