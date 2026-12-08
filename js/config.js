// Zugangsdaten des Supabase-Projekts (Dashboard → Project Settings → API).
// Der "anon public" Key darf öffentlich sein: Ohne Login gibt die Datenbank
// dank Row Level Security keine Daten heraus.
//
// Bleiben beide Werte leer, läuft die App im Demo-Modus und speichert nur
// lokal im Browser (praktisch zum Ausprobieren).
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';
