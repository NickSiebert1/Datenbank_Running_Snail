-- Halbzeug-Lagerdatenbank – Running Snail Racing Team
-- Einmal im Supabase-Dashboard unter "SQL Editor" komplett ausführen.
-- Das Skript darf mehrfach ausgeführt werden (Tabellen bleiben erhalten).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

create table if not exists public.halbzeug (
  id            uuid primary key default gen_random_uuid(),
  nummer        bigint generated always as identity unique,   -- kurze Nummer fürs Etikett (HZ-0001)
  bezeichnung   text not null,
  werkstoff     text not null,
  form          text not null,          -- Rundstab, Rohr, Vierkantstab, Vierkantrohr, Flachstab, Platte, Sechskant, Profil, Sonstiges
  durchmesser   numeric,                -- mm (Rundstab, Rohr: Außendurchmesser)
  breite        numeric,                -- mm (Vierkant, Flach, Platte, Sechskant = Schlüsselweite)
  hoehe         numeric,                -- mm (Rechteck-/Vierkantrohr)
  dicke         numeric,                -- mm (Flachstab, Platte)
  wandstaerke   numeric,                -- mm (Rohre)
  laenge        numeric,                -- mm (Plattenlänge; bei Stangen steht die Länge im Bestand)
  abmessung_text text,                  -- freie Angabe für Profile/Sonstiges
  bestand       numeric not null default 0 check (bestand >= 0),
  einheit       text not null default 'mm' check (einheit in ('mm', 'Stück')),
  lagerort      text,
  notiz         text,
  erstellt_am   timestamptz not null default now(),
  erstellt_von  text default (auth.jwt() ->> 'email'),
  geaendert_am  timestamptz not null default now()
);

create table if not exists public.buchungen (
  id             bigint generated always as identity primary key,
  halbzeug_id    uuid not null references public.halbzeug(id) on delete cascade,
  art            text not null check (art in ('anlage', 'entnahme', 'zugang', 'korrektur')),
  menge          numeric not null,       -- entnahme/zugang: Menge; korrektur/anlage: neuer Bestand
  bestand_danach numeric not null,
  notiz          text,
  person         text,
  zeitpunkt      timestamptz not null default now()
);

create index if not exists buchungen_halbzeug_idx on public.buchungen (halbzeug_id, zeitpunkt desc);

-- ---------------------------------------------------------------------------
-- Buchung (Entnahme, Zugang, Korrektur) – atomar, damit zwei gleichzeitige
-- Entnahmen sich nicht gegenseitig überschreiben.
-- ---------------------------------------------------------------------------

create or replace function public.buchen(
  p_halbzeug uuid,
  p_art      text,
  p_menge    numeric,
  p_notiz    text default null
) returns numeric
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_alt numeric;
  v_neu numeric;
begin
  if p_menge is null or p_menge < 0 or (p_art in ('entnahme', 'zugang') and p_menge = 0) then
    raise exception 'Ungültige Menge';
  end if;

  select bestand into v_alt from public.halbzeug where id = p_halbzeug for update;
  if not found then
    raise exception 'Halbzeug nicht gefunden';
  end if;

  v_neu := case p_art
    when 'entnahme'  then v_alt - p_menge
    when 'zugang'    then v_alt + p_menge
    when 'korrektur' then p_menge
    when 'anlage'    then p_menge
  end;

  if v_neu is null then
    raise exception 'Unbekannte Buchungsart: %', p_art;
  end if;
  if v_neu < 0 then
    raise exception 'Entnahme (%) ist größer als der Bestand (%)', p_menge, v_alt;
  end if;

  update public.halbzeug set bestand = v_neu, geaendert_am = now() where id = p_halbzeug;

  insert into public.buchungen (halbzeug_id, art, menge, bestand_danach, notiz, person)
  values (p_halbzeug, p_art, p_menge, v_neu, nullif(trim(p_notiz), ''),
          coalesce(auth.jwt() ->> 'email', 'unbekannt'));

  return v_neu;
end;
$$;

-- ---------------------------------------------------------------------------
-- Zugriff: nur angemeldete Teammitglieder. Ohne Login sieht niemand etwas,
-- auch wenn der Code öffentlich auf GitHub liegt.
-- ---------------------------------------------------------------------------

alter table public.halbzeug  enable row level security;
alter table public.buchungen enable row level security;

revoke all on public.halbzeug, public.buchungen from anon;
revoke execute on function public.buchen(uuid, text, numeric, text) from public, anon;

grant select, insert, update, delete on public.halbzeug to authenticated;
grant select on public.buchungen to authenticated;
grant execute on function public.buchen(uuid, text, numeric, text) to authenticated;

drop policy if exists "team liest halbzeug"     on public.halbzeug;
drop policy if exists "team legt halbzeug an"   on public.halbzeug;
drop policy if exists "team ändert halbzeug"    on public.halbzeug;
drop policy if exists "team löscht halbzeug"    on public.halbzeug;
drop policy if exists "team liest buchungen"    on public.buchungen;
drop policy if exists "team bucht"              on public.buchungen;

create policy "team liest halbzeug"   on public.halbzeug  for select to authenticated using (true);
create policy "team legt halbzeug an" on public.halbzeug  for insert to authenticated with check (true);
create policy "team ändert halbzeug"  on public.halbzeug  for update to authenticated using (true) with check (true);
create policy "team löscht halbzeug"  on public.halbzeug  for delete to authenticated using (true);
create policy "team liest buchungen"  on public.buchungen for select to authenticated using (true);
-- Buchungen entstehen nur über die Funktion buchen() (läuft mit den Rechten des Nutzers).
grant insert on public.buchungen to authenticated;
create policy "team bucht"            on public.buchungen for insert to authenticated with check (true);
