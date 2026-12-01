-- Memoria de nombres del chat de propuestas (pedido de Cristian, 2026-12-01): cuando un nombre de la
-- receta no se reconoce y se elige el hospedaje correcto, se guarda para cargarlo solo la proxima vez.
-- Solo se lee y escribe con la funcion alias-hospedajes (RLS sin politicas: el navegador no tiene acceso directo).
create table if not exists alias_hospedajes (
  clave text primary key,            -- el nombre leido, sin acentos, mayusculas ni signos
  leido text not null,               -- como se leyo en la hoja
  hospedaje_id uuid not null references hospedajes(id) on delete cascade,
  creado_por text,
  updated_at timestamptz not null default now()
);

alter table alias_hospedajes enable row level security;
