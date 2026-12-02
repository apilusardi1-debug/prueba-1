-- Tabla del catamarán de Maragogi (pedido de Cristian, 2026-12-01): hora de embarque de cada día. La hora
-- de búsqueda de los clientes se calcula con ella (2 horas antes, entre las 5:00 y las 7:30; ver
-- src/lib/horarios.js). Un día que no figura es un día sin catamarán. Cada mes se agregan las filas nuevas.
--
-- Solo se lee desde el panel (es información que el restaurante ya publica); se carga con SQL.
create table if not exists horarios_catamaran (
  fecha date primary key,
  embarque text not null check (embarque ~ '^[0-2][0-9]:[0-5][0-9]$'),
  created_at timestamptz not null default now()
);

alter table horarios_catamaran enable row level security;
drop policy if exists horarios_catamaran_lectura on horarios_catamaran;
create policy horarios_catamaran_lectura on horarios_catamaran for select using (true);

-- Diciembre 2026 (columna "Hr Embarque" de la tabla del restaurante Sonhos de Maragogi; el 3 y el 19 no hay)
insert into horarios_catamaran (fecha, embarque) values
  ('2026-12-01', '13:30'), ('2026-12-02', '14:30'),
  ('2026-12-04', '06:30'), ('2026-12-05', '07:00'), ('2026-12-06', '07:30'), ('2026-12-07', '08:00'),
  ('2026-12-08', '08:00'), ('2026-12-09', '08:30'), ('2026-12-10', '09:00'), ('2026-12-11', '09:30'),
  ('2026-12-12', '10:00'), ('2026-12-13', '10:30'), ('2026-12-14', '11:00'), ('2026-12-15', '11:30'),
  ('2026-12-16', '12:30'), ('2026-12-17', '14:00'), ('2026-12-18', '14:30'),
  ('2026-12-20', '06:30'), ('2026-12-21', '07:00'), ('2026-12-22', '07:30'), ('2026-12-23', '08:00'),
  ('2026-12-24', '08:30'), ('2026-12-25', '09:00'), ('2026-12-26', '10:00'), ('2026-12-27', '10:30'),
  ('2026-12-28', '11:00'), ('2026-12-29', '12:00'), ('2026-12-30', '13:00'), ('2026-12-31', '14:00')
on conflict (fecha) do update set embarque = excluded.embarque;

select count(*) as dias_cargados from horarios_catamaran;
