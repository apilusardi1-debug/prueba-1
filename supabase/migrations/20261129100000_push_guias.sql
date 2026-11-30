-- Notificaciones push tambien para guias (pedido de Cristian, 2026-11-29). Se usa la misma
-- tabla que ya tenian los choferes (el nombre quedo de entonces): cada suscripcion es de un
-- chofer o de un guia. Solo agrega; no borra ni cambia ningun dato.

alter table chofer_push_subscripciones add column if not exists guia_id uuid references guias(id) on delete cascade;
alter table chofer_push_subscripciones alter column chofer_id drop not null;

alter table chofer_push_subscripciones drop constraint if exists chofer_push_una_persona;
alter table chofer_push_subscripciones add constraint chofer_push_una_persona
  check (num_nonnulls(chofer_id, guia_id) = 1);

create index if not exists idx_chofer_push_guia on chofer_push_subscripciones (guia_id);

-- Mismo aviso automatico que el de choferes (trg_push_aviso_chofer), ahora para los guias
drop trigger if exists trg_push_aviso_guia on operaciones_avisos;
create trigger trg_push_aviso_guia
  after insert on operaciones_avisos
  for each row
  when (new.destinatario = 'guia')
  execute function supabase_functions.http_request(
    'https://przvftnhwwistmcbkeon.supabase.co/functions/v1/enviar-push-chofer',
    'POST',
    '{"Content-Type":"application/json"}',
    '{}',
    '5000'
  );
