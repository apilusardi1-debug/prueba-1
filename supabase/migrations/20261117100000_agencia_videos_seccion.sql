-- Videos de la agencia en dos lugares del sitio (pedido de Abril, 2026-11-17):
--   'home'       -> "Viví nuestros viajes" de la Home (lo que había hasta ahora)
--   'hospedajes' -> room tours de hospedajes puntuales en la página /hoteles, que deja de
--                   listar hospedajes y pasa a ser la guía de zonas de Porto de Galinhas.
-- Se eligen en Admin > Videos. Todo lo cargado hasta hoy queda en 'home'.
-- Mientras no se corra este SQL el sitio sigue andando igual: la Home muestra todos los
-- videos y la guía no muestra la sección de room tours.

alter table agencia_videos
  add column if not exists seccion text not null default 'home';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'agencia_videos_seccion_check') then
    alter table agencia_videos
      add constraint agencia_videos_seccion_check check (seccion in ('home', 'hospedajes'));
  end if;
end $$;
