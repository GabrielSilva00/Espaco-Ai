-- EspaçoAI — Reorganização dos tipos de evento (Fase 19)
-- Remove PHOTOSHOOT/BABY_SHOWER/QUINCEANERA, e o rótulo de CORPORATE passa a
-- "Palestra" (apenas no frontend). Adiciona o tipo ANY ("Qualquer").
-- As colunas são text/text[] sem CHECK — apenas remapeamos os dados existentes.
-- Idempotente.

update public.spaces set event_types = (
  select array_agg(distinct case x
    when 'QUINCEANERA' then 'BIRTHDAY'
    when 'BABY_SHOWER' then 'PARTY'
    when 'PHOTOSHOOT'  then 'ANY'
    else x end)
  from unnest(event_types) as x
) where event_types && array['QUINCEANERA', 'BABY_SHOWER', 'PHOTOSHOOT'];

update public.bookings set event_type = case event_type
    when 'QUINCEANERA' then 'BIRTHDAY'
    when 'BABY_SHOWER' then 'PARTY'
    when 'PHOTOSHOOT'  then 'ANY'
    else event_type end
  where event_type in ('QUINCEANERA', 'BABY_SHOWER', 'PHOTOSHOOT');
