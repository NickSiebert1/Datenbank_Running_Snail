import { db, DEMO } from './db.js';

// Welche Maße gehören zu welcher Form (Reihenfolge = Anzeige- und Sortierreihenfolge)
export const FORMEN = {
  Rundstab:     { masse: ['durchmesser'],                   einheit: 'mm' },
  Rohr:         { masse: ['durchmesser', 'wandstaerke'],    einheit: 'mm' },
  Vierkantstab: { masse: ['breite'],                        einheit: 'mm' },
  Vierkantrohr: { masse: ['breite', 'hoehe', 'wandstaerke'], einheit: 'mm' },
  Flachstab:    { masse: ['breite', 'dicke'],               einheit: 'mm' },
  Sechskant:    { masse: ['breite'],                        einheit: 'mm' },
  Platte:       { masse: ['dicke', 'breite', 'laenge'],     einheit: 'Stück' },
  Profil:       { masse: ['abmessung_text'],                einheit: 'mm' },
  Sonstiges:    { masse: ['abmessung_text'],                einheit: 'Stück' },
};

export const MASS_LABEL = {
  durchmesser: 'Ø Außen (mm)',
  breite: 'Breite (mm)',
  hoehe: 'Höhe (mm)',
  dicke: 'Dicke (mm)',
  wandstaerke: 'Wandstärke (mm)',
  laenge: 'Länge (mm)',
  abmessung_text: 'Abmessung (frei, z. B. 40×40×4 L-Profil)',
};

export const WERKSTOFF_VORSCHLAEGE = [
  'EN AW-6082 (AlSi1MgMn)', 'EN AW-7075 (AlZn5,5MgCu)', 'EN AW-5083 (AlMg4,5Mn)', 'EN AW-2007 (AlCuMgPb)',
  '1.4301 (X5CrNi18-10)', '1.4305 (X8CrNiS18-9)', '1.0037 (S235JR)', '1.0503 (C45)',
  '1.7218 (25CrMo4)', '1.7225 (42CrMo4)', '1.0718 (11SMnPb30)', 'Messing CuZn39Pb3',
  'Titan Grade 5 (Ti6Al4V)', 'POM-C', 'PA6', 'PTFE', 'CFK', 'GFK',
];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function zahl(n) {
  if (n === null || n === undefined || n === '') return '';
  return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

export function nummer(h) {
  return 'HZ-' + String(h.nummer).padStart(4, '0');
}

export function abmessung(h) {
  const z = (n) => zahl(n);
  switch (h.form) {
    case 'Rundstab':     return h.durchmesser ? `Ø${z(h.durchmesser)}` : '';
    case 'Rohr':         return `Ø${z(h.durchmesser)} × ${z(h.wandstaerke)}`;
    case 'Vierkantstab': return `□${z(h.breite)}`;
    case 'Vierkantrohr': return `□${z(h.breite)} × ${z(h.hoehe)} × ${z(h.wandstaerke)}`;
    case 'Flachstab':    return `${z(h.breite)} × ${z(h.dicke)}`;
    case 'Sechskant':    return `SW${z(h.breite)}`;
    case 'Platte':       return [h.dicke, h.breite, h.laenge].filter((x) => x != null && x !== '').map(z).join(' × ');
    default:             return h.abmessung_text || '';
  }
}

export function bestandText(h) {
  return `${zahl(h.bestand)} ${h.einheit === 'Stück' ? 'Stk.' : 'mm'}`;
}

// Sortierung: Werkstoff → Form → Maße aufsteigend
const kollator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
export function vergleich(a, b) {
  let c = kollator.compare(a.werkstoff, b.werkstoff) || kollator.compare(a.form, b.form);
  if (c) return c;
  const masse = (FORMEN[a.form] || FORMEN.Sonstiges).masse;
  for (const m of masse) {
    if (m === 'abmessung_text') {
      c = kollator.compare(a[m] || '', b[m] || '');
    } else {
      c = (Number(a[m]) || 0) - (Number(b[m]) || 0);
    }
    if (c) return c;
  }
  return kollator.compare(a.bezeichnung, b.bezeichnung) || a.nummer - b.nummer;
}

export function suchtext(h) {
  return [nummer(h), h.nummer, h.bezeichnung, h.werkstoff, h.form, abmessung(h), h.abmessung_text, h.lagerort, h.notiz]
    .join(' ').toLowerCase().replace(/[×*]/g, 'x').replace(/\s+/g, ' ');
}

export function passtZuSuche(h, suche) {
  const tokens = suche.toLowerCase().replace(/[×*]/g, 'x').split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const t = suchtext(h);
  const ohneLeer = t.replace(/\s/g, '');
  return tokens.every((tok) => t.includes(tok) || ohneLeer.includes(tok));
}

export function detailUrl(id) {
  return new URL(`halbzeug.html?id=${encodeURIComponent(id)}`, location.href).href;
}

// QR-Code als SVG (Bibliothek qrcode-generator, js/vendor/qrcode.js, MIT)
export function qrSvg(text, zellGroesse = 4) {
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: zellGroesse, margin: 2, scalable: true });
}

export function meldung(text, art = 'ok') {
  let el = document.getElementById('meldung');
  if (!el) {
    el = document.createElement('div');
    el.id = 'meldung';
    document.body.appendChild(el);
  }
  el.className = 'meldung ' + art;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.hidden = true; }, art === 'fehler' ? 7000 : 3500);
}

// Kopfzeile + Login-Prüfung. Gibt die E-Mail des angemeldeten Nutzers zurück.
export async function seiteStarten() {
  const kopf = document.getElementById('kopf');
  const nutzer = await db.benutzer();
  if (!nutzer) {
    location.replace('login.html?weiter=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
    return new Promise(() => {}); // Seite wird verlassen
  }
  if (kopf) {
    kopf.innerHTML = `
      <a class="logo" href="index.html">🐌 Halbzeuglager</a>
      <nav>
        <a href="index.html">Bestand</a>
        <a href="neu.html" class="knopf klein">+ Neu</a>
        ${DEMO ? '' : '<button id="abmelden" class="link">Abmelden</button>'}
      </nav>`;
    const ab = document.getElementById('abmelden');
    if (ab) ab.onclick = async () => { await db.abmelden(); location.href = 'login.html'; };
  }
  if (DEMO) {
    const b = document.createElement('div');
    b.className = 'demo-hinweis';
    b.textContent = 'Demo-Modus: Daten werden nur in diesem Browser gespeichert. Supabase in js/config.js eintragen, um die echte Datenbank zu nutzen.';
    document.body.prepend(b);
  }
  return nutzer;
}
