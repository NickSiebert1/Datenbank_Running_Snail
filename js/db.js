// Datenzugriff: Supabase, oder Demo-Modus (localStorage), wenn config.js leer ist.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

const FELDER = ['bezeichnung', 'werkstoff', 'form', 'durchmesser', 'breite', 'hoehe', 'dicke',
  'wandstaerke', 'laenge', 'abmessung_text', 'einheit', 'lagerort', 'notiz'];

function nurFelder(obj) {
  const out = {};
  for (const f of FELDER) if (f in obj) out[f] = obj[f];
  return out;
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

let clientPromise = null;
function client() {
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
  }
  return clientPromise;
}

function pruefe({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

const supabaseDb = {
  async benutzer() {
    const sb = await client();
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.user.email : null;
  },
  async anmelden(email, passwort) {
    const sb = await client();
    pruefe(await sb.auth.signInWithPassword({ email, password: passwort }));
  },
  async abmelden() {
    const sb = await client();
    await sb.auth.signOut();
  },
  async alle() {
    const sb = await client();
    return pruefe(await sb.from('halbzeug').select('*'));
  },
  async eins(id) {
    const sb = await client();
    return pruefe(await sb.from('halbzeug').select('*').eq('id', id).maybeSingle());
  },
  async anlegen(obj, bestand) {
    const sb = await client();
    const neu = pruefe(await sb.from('halbzeug').insert(nurFelder(obj)).select().single());
    pruefe(await sb.rpc('buchen', { p_halbzeug: neu.id, p_art: 'anlage', p_menge: bestand, p_notiz: null }));
    return neu.id;
  },
  async aendern(id, obj) {
    const sb = await client();
    pruefe(await sb.from('halbzeug').update({ ...nurFelder(obj), geaendert_am: new Date().toISOString() }).eq('id', id));
  },
  async loeschen(id) {
    const sb = await client();
    pruefe(await sb.from('halbzeug').delete().eq('id', id));
  },
  async buchen(id, art, menge, notiz) {
    const sb = await client();
    return pruefe(await sb.rpc('buchen', { p_halbzeug: id, p_art: art, p_menge: menge, p_notiz: notiz || null }));
  },
  async buchungen(id) {
    const sb = await client();
    return pruefe(await sb.from('buchungen').select('*').eq('halbzeug_id', id)
      .order('zeitpunkt', { ascending: false }).limit(100));
  },
};

// ---------------------------------------------------------------------------
// Demo-Modus: alles im localStorage dieses Browsers
// ---------------------------------------------------------------------------

const KEY = 'rs-halbzeug-demo';
function laden() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { seq: 0, halbzeug: [], buchungen: [] };
  } catch {
    return { seq: 0, halbzeug: [], buchungen: [] };
  }
}
function speichern(s) { localStorage.setItem(KEY, JSON.stringify(s)); }

const demoDb = {
  async benutzer() { return 'demo@lokal'; },
  async anmelden() {},
  async abmelden() {},
  async alle() { return laden().halbzeug; },
  async eins(id) { return laden().halbzeug.find((h) => h.id === id) || null; },
  async anlegen(obj, bestand) {
    const s = laden();
    const jetzt = new Date().toISOString();
    const h = { einheit: 'mm', ...nurFelder(obj), id: crypto.randomUUID(), nummer: ++s.seq, bestand: 0,
      erstellt_am: jetzt, geaendert_am: jetzt, erstellt_von: 'demo@lokal' };
    s.halbzeug.push(h);
    speichern(s);
    await this.buchen(h.id, 'anlage', bestand, null);
    return h.id;
  },
  async aendern(id, obj) {
    const s = laden();
    const h = s.halbzeug.find((x) => x.id === id);
    if (!h) throw new Error('Halbzeug nicht gefunden');
    Object.assign(h, nurFelder(obj), { geaendert_am: new Date().toISOString() });
    speichern(s);
  },
  async loeschen(id) {
    const s = laden();
    s.halbzeug = s.halbzeug.filter((h) => h.id !== id);
    s.buchungen = s.buchungen.filter((b) => b.halbzeug_id !== id);
    speichern(s);
  },
  async buchen(id, art, menge, notiz) {
    const s = laden();
    const h = s.halbzeug.find((x) => x.id === id);
    if (!h) throw new Error('Halbzeug nicht gefunden');
    if (!(menge >= 0) || ((art === 'entnahme' || art === 'zugang') && menge === 0)) throw new Error('Ungültige Menge');
    const neu = art === 'entnahme' ? h.bestand - menge : art === 'zugang' ? h.bestand + menge : menge;
    if (neu < 0) throw new Error(`Entnahme (${menge}) ist größer als der Bestand (${h.bestand})`);
    h.bestand = neu;
    h.geaendert_am = new Date().toISOString();
    s.buchungen.push({ id: s.buchungen.length + 1, halbzeug_id: id, art, menge, bestand_danach: neu,
      notiz: notiz || null, person: 'demo@lokal', zeitpunkt: new Date().toISOString() });
    speichern(s);
    return neu;
  },
  async buchungen(id) {
    return laden().buchungen.filter((b) => b.halbzeug_id === id).reverse();
  },
};

export const db = DEMO ? demoDb : supabaseDb;
