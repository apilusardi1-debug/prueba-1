-- Cobros declarados por el guía desde su app (/guia/:token), en el paseo.
-- Regla (Cristian, 2026-12-15): el guía cobra el saldo en Pix o en efectivo y lo marca "Cobrei" en su
-- app; eso queda como COBRO DECLARADO. Francisco lo compara con el comprobante y lo confirma desde
-- Reservas: recién ahí nace el ingreso en Finanzas (movimientos_caja, origen cobro_paseo) y baja el
-- saldo de la reserva. Si no coincide, lo rechaza o corrige el monto al confirmar.
--
-- Sin ninguna policy de RLS a propósito: nadie lo toca directo con la clave pública. El guía pasa por
-- la Edge Function panel-cobros-guia (la valida con el token de su link) y el equipo por catalogo-interno.

create table if not exists public.cobros_guia (
  id            uuid primary key default gen_random_uuid(),
  reserva_id    uuid not null references public.reservas(id) on delete cascade,
  operacion_id  uuid references public.operaciones(id) on delete set null,
  guia_id       uuid not null references public.guias(id) on delete cascade,
  monto         numeric(12,2) not null check (monto > 0),
  moneda        text not null default 'BRL' check (moneda in ('BRL', 'USD')),
  metodo        text not null check (metodo in ('pix', 'efectivo')),
  estado        text not null default 'declarado' check (estado in ('declarado', 'confirmado', 'rechazado', 'anulado')),
  nota          text,
  created_at    timestamptz not null default now(),
  resuelto_at   timestamptz,
  resuelto_por  text,
  movimiento_id uuid
);

create index if not exists cobros_guia_estado_idx  on public.cobros_guia (estado, created_at desc);
create index if not exists cobros_guia_reserva_idx on public.cobros_guia (reserva_id);
create index if not exists cobros_guia_guia_idx    on public.cobros_guia (guia_id, created_at desc);

alter table public.cobros_guia enable row level security;
