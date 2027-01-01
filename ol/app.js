// Øl 2027: registrering, lagring og knapper. Haugen ligger i haug.js og etikettene i merker.js.
import {MERKER, FARGER, merkeFor, undertekst, skrifter} from './merker.js';

const $ = id => document.getElementById(id);
const lag = (tagg, egenskaper = {}, ...barn) => { const e = Object.assign(document.createElement(tagg), egenskaper); e.append(...barn); return e; };

/* ---------- Lagring ----------
   {ol: {id: {merke, dato, tid, navn?, farge?}}, venter: {id: 'lagre' | 'slett'}}. Plassene i haugen lagres for seg, bare på enheten. */
const KEY = 'ol2027', SIST = 'ol2027.sist';
const les = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch(e){ return f; } };
const skriv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } };
const lesData = id => { const d = les(KEY + id, null); return d && d.ol && d.venter ? d : {ol:{}, venter:{}}; };
// Var noen logget inn sist, vises haugen deres med en gang, før innloggingen er sjekket.
let bruker = les(SIST, null); if (bruker && !localStorage.getItem(KEY + '.' + bruker)) bruker = null;
let data = lesData(bruker ? '.' + bruker : ''), lager = null, kontofeil = false;
const nokkel = n => KEY + n + (bruker ? '.' + bruker : '');
const lagre = () => { if (!skriv(nokkel(''), data)) si('Nettleseren lar ikke siden lagre. Boksene blir borte når du lukker den.'); };
const rekke = () => Object.entries(data.ol).map(([id, o]) => ({...o, id})).sort((a, b) => a.dato < b.dato ? -1 : a.dato > b.dato ? 1 : (a.tid || 0) - (b.tid || 0));

function send(id){
  if (!lager) return;
  const hva = data.venter[id], mitt = data;
  (hva === 'slett' ? lager.slett(id) : lager.lagre(id, data.ol[id])).then(() => {
    if (mitt === data && data.venter[id] === hva) { delete data.venter[id]; lagre(); }
  }, () => { kontofeil = true; });
}
function endre(id, ol){
  if (ol) data.ol[id] = ol; else delete data.ol[id];
  if (bruker) data.venter[id] = ol ? 'lagre' : 'slett';
  lagre(); send(id);
}

/* ---------- Haugen ---------- */
let haug = null;
const medMerke = o => ({id:o.id, merke:merkeFor(o)});
const synk = () => { haug?.sett(rekke().map(medMerke), les(nokkel('.pos'), {})); vis(); };
const ider = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
function idag(){ const d = new Date(), s = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); return s < '2027-01-01' ? '2027-01-01' : s > '2027-12-31' ? '2027-12-31' : s; }
const datotekst = s => new Date(s + 'T12:00').toLocaleDateString('nb-NO', {weekday:'long', day:'numeric', month:'long'});

// Den første boksen åpnes og drikkes. Resten av bunken, og det du trykker på imens, kastes raskt etter.
const koe = [], MAKS = 24; let jobber = false;
async function registrer(merke, dato = idag(), antall = 1){
  const nye = Array.from({length:antall}, (_, i) => {
    const ol = {merke:merke.eget ? 'eget' : merke.id, dato, tid:Date.now() + i};
    if (merke.eget) Object.assign(ol, {navn:merke.navn, farge:merke.farge});
    return {id:ider(), ol, merke};
  });
  for (const j of nye) { haug.reserver(j.id); endre(j.id, j.ol); }   // alt lagres med en gang, også om siden lukkes midt i
  koe.push(...nye); vis();
  if (jobber) return;
  jobber = true; $('naer').hidden = true; $('bunn').hidden = false;
  const kastet = [];
  while (koe.length) {
    const j = koe.shift(); if (!data.ol[j.id]) { haug.fjern(j.id); continue; }
    if (!kastet.length) await haug.drikk(j.merke, j.id);
    else { haug.kast(j.merke, j.id); await new Promise(ok => setTimeout(ok, 190)); }
    kastet.push(j); if (!data.ol[j.id]) haug.fjern(j.id);
  }
  jobber = false; if (!kastet.length) return haug.lukk();
  const n = kastet.length, like = kastet.every(j => j.merke === kastet[0].merke);
  si((n > 1 ? n + ' ' : '') + (like ? kastet[0].merke.navn : 'bokser') + ' lagt på haugen.', () => { for (const j of kastet) if (data.ol[j.id]) { haug.fjern(j.id); endre(j.id, null); } vis(); });
}

/* ---------- Visning ---------- */
function vis(){
  const l = rekke(), n = l.length, cm = haug ? Math.round(haug.hoyde * 10) : 0;
  if (haug) $('status').textContent = n ? `${n} ${n === 1 ? 'boks' : 'bokser'}` + (cm ? `, haugen er ${cm >= 100 ? (cm / 100).toFixed(2).replace('.', ',') + ' m' : cm + ' cm'} høy` : '') : 'Haugen starter her';
  $('tom').hidden = !haug || n > 0;
  if (!haug) return;
  const sett = new Map(); for (const o of l.slice().sort((a, b) => b.tid - a.tid)) { const m = merkeFor(o); if (sett.size < 4) sett.set(m.id, m); }
  const ny = [...sett.keys()].join('|');
  if ($('igjen').dataset.n !== ny) { $('igjen').dataset.n = ny; $('igjen').replaceChildren(...[...sett.values()].map(m => {
    const k = lag('button', {type:'button', title:m.navn + ' igjen', onclick:() => registrer(m)}, lag('img', {src:haug.smabilde(m), alt:''})); k.setAttribute('aria-label', m.navn + ' igjen'); return k; })); }
}
let bTid;
function si(tekst, angre){
  const b = $('beskjed'); clearTimeout(bTid); (document.querySelector('dialog[open]') || document.body).append(b); b.hidden = false; b.children[0].textContent = tekst; b.children[1].hidden = !angre;
  b.children[1].onclick = () => { b.hidden = true; angre(); }; bTid = setTimeout(() => { b.hidden = true; }, 6000);
}

/* ---------- Én boks på nært hold ---------- */
let valgt = null, antall = 1;
function settAntall(n){
  antall = Math.min(MAKS, Math.max(1, n)); $('nAntall').textContent = antall; $('nMinus').disabled = antall === 1; $('nPluss').disabled = antall === MAKS;
  $('nDrikk').textContent = antall > 1 ? `Åpne og drikk ${antall}` : 'Åpne og drikk';
}
$('nMinus').onclick = () => settAntall(antall - 1); $('nPluss').onclick = () => settAntall(antall + 1);
function apneNaer(merke, id){
  valgt = {merke, id}; $('beskjed').hidden = true;
  $('nNavn').textContent = merke.navn; $('nOm').textContent = id ? 'Drukket ' + datotekst(data.ol[id].dato) : undertekst(merke);
  $('nDatoFelt').hidden = $('nAntallFelt').hidden = $('nDrikk').hidden = !!id; settAntall(1); $('nFjern').hidden = !id; $('nLukk').textContent = id ? 'Legg tilbake' : 'Bytt merke';
  $('nDato').value = idag(); $('bunn').hidden = true; $('naer').hidden = false; $('nNavn').focus({preventScroll:true});
}
function lukkNaer(){ $('naer').hidden = true; $('bunn').hidden = false; haug.lukk(); }
$('nDrikk').onclick = () => { if (!$('nDato').reportValidity()) return; registrer(valgt.merke, $('nDato').value, antall); };
$('nLukk').onclick = () => { const tilbake = !valgt.id; lukkNaer(); if (tilbake) apneVelg(); };
$('nFjern').onclick = () => { const {id} = valgt; $('naer').hidden = true; $('bunn').hidden = false; fjern(id); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('naer').hidden) lukkNaer(); });
function fjern(id){
  const o = data.ol[id]; if (!o) return; haug.fjern(id); endre(id, null); vis();
  si(merkeFor(o).navn + ' er fjernet.', () => { endre(id, o); synk(); if ($('tall').open) visTall(); });
}

/* ---------- Velge merke ---------- */
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae');
const bildeko = []; let bildegar = false;
function tegnBilder(){ const e = bildeko.shift(); if (!e) { bildegar = false; return; } if (e.isConnected) e.replaceWith(lag('img', {src:haug.smabilde(e.merke), alt:''})); setTimeout(tegnBilder, 0); }
const synlig = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { synlig.unobserve(x.target); bildeko.push(x.target); } if (bildeko.length && !bildegar) { bildegar = true; setTimeout(tegnBilder, 0); } }, {rootMargin:'300px'});
function hylle(navn, merker){
  if (!merker.length) return [];
  return [lag('h3', {textContent:navn}), lag('div', {className:'hylle'}, ...merker.map(m => { const i = lag('i'); i.merke = m; synlig.observe(i); return lag('button', {type:'button', onclick:() => { $('velg').close(); haug.vis(m); apneNaer(m); }}, i, m.navn); }))];
}
function visListe(){
  const s = flat($('sok').value.trim()), egne = [...new Map(rekke().filter(o => o.merke === 'eget').map(o => { const m = merkeFor(o); return [m.id, m]; })).values()];
  const t = l => l.filter(m => flat(m.navn + ' ' + (m.land || 'Norge')).includes(s)).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
  const ut = [...hylle('Dine egne', t(egne)), ...hylle('Norske', t(MERKER.filter(m => !m.land))), ...hylle('Fra utlandet', t(MERKER.filter(m => m.land)))];
  $('liste').replaceChildren(...(ut.length ? ut : [lag('p', {textContent:'Ingen merker passer søket. Lag boksen selv under.'})]));
  if (!ut.length) $('eNavn').value = $('sok').value.trim();
}
function apneVelg(){ $('beskjed').hidden = true; $('sok').value = $('eNavn').value = ''; visListe(); $('velg').showModal(); $('velg').scrollTop = 0; }
$('ny').onclick = apneVelg; $('sok').oninput = visListe;
$('farger').append(...FARGER.map((f, i) => { const r = lag('input', {type:'radio', name:'farge', value:f, checked:!i}); r.style.setProperty('--f', f); r.setAttribute('aria-label', ['Rød','Oransje','Grønn','Blå','Lilla','Svart','Hvit','Gull'][i]); return r; }));
$('eget').onsubmit = e => { e.preventDefault(); const navn = $('eNavn').value.trim(); if (!navn) return; const m = merkeFor({merke:'eget', navn, farge:new FormData(e.target).get('farge')}); $('velg').close(); haug.vis(m); apneNaer(m); };

/* ---------- Oversikt ---------- */
function visTall(){
  const l = rekke(), per = new Map(); for (const o of l) { const m = merkeFor(o); per.set(m, (per.get(m) || 0) + 1); }
  const r = [...per].sort((a, b) => b[1] - a[1]);
  $('tSum').textContent = l.length ? `${l.length} øl fordelt på ${r.length} ${r.length === 1 ? 'merke' : 'merker'}.` : 'Her kommer merkene og datoene når du har lagt inn den første.';
  $('tMerker').replaceChildren(...r.map(([m, n]) => { const s = lag('i'); s.style.setProperty('--a', n / r[0][1]); return lag('li', {}, haug ? lag('img', {src:haug.smabilde(m), alt:''}) : '', lag('span', {}, m.navn, s), lag('b', {textContent:n})); }));
  $('hLogg').hidden = !l.length;
  // Én linje per dato. Åpner du den, ser du merkene og kan fjerne én og én.
  const apne = new Set([...$('tLogg').querySelectorAll('details[open]')].map(d => d.dataset.dato)), dager = new Map();
  for (const o of l.reverse()) { if (!dager.has(o.dato)) dager.set(o.dato, new Map()); const d = dager.get(o.dato), m = merkeFor(o); d.set(m, [...(d.get(m) || []), o.id]); }
  $('tLogg').replaceChildren(...[...dager].map(([dato, merker]) => {
    const rader = [...merker].sort((a, b) => b[1].length - a[1].length), sum = rader.reduce((n, r) => n + r[1].length, 0);
    const d = lag('details', {open:apne.has(dato)},
      lag('summary', {}, lag('span', {}, datotekst(dato), lag('small', {textContent:rader.map(([m, x]) => (x.length > 1 ? x.length + ' ' : '') + m.navn).join(', ')})), lag('b', {textContent:sum})),
      lag('ul', {}, ...rader.map(([m, x]) => {
        const k = lag('button', {type:'button', textContent:x.length > 1 ? 'Fjern én' : 'Fjern', disabled:!haug, onclick:() => { fjern(x[0]); visTall(); }});
        k.setAttribute('aria-label', `Fjern én ${m.navn}, ${datotekst(dato)}`); return lag('li', {}, `${x.length} ${m.navn}`, k); })));
    d.dataset.dato = dato; return lag('li', {}, d);
  }));
  const gamle = bruker ? Object.keys(lesData('').ol).length : 0;
  $('flytt').hidden = !gamle || !lager; $('flytt').textContent = `Flytt ${gamle} øl fra denne enheten til kontoen`;
  $('kInfo').textContent = !bruker ? 'Boksene lagres i denne nettleseren.' : kontofeil ? 'Får ikke lagret på kontoen nå. Boksene ligger trygt på denne enheten og sendes når det virker igjen.' : 'Boksene lagres på kontoen din.';
}
$('oversikt').onclick = () => { $('beskjed').hidden = true; visTall(); $('tall').showModal(); $('tall').scrollTop = 0; };
$('flytt').onclick = () => { const g = lesData(''); for (const [id, o] of Object.entries(g.ol)) endre(id, o); localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.pos'); synk(); visTall(); };
document.querySelectorAll('[data-lukk]').forEach(k => { k.onclick = () => k.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close(); } }));

/* ---------- Skumkanten ---------- */
{ let s = 5; const t = () => (s = (s * 16807) % 2147483647) / 2147483647; let d = ''; for (let x = -20; x < 3000; x += 15 + t() * 22) { const r = 12 + t() * 19, y = t() * 9 - 6; d += `<circle cx="${x | 0}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`; } $('bobler').innerHTML = d; }

/* ---------- Oppstart ---------- */
async function start(){
  const [{lagHaug, lyd}] = await Promise.all([import('./haug.js'), Promise.race([skrifter, new Promise(ok => setTimeout(ok, 6000))])]);
  const visLyd = () => { $('lyd').textContent = lyd.pa ? 'Lyd på' : 'Lyd av'; $('lyd').setAttribute('aria-pressed', lyd.pa); };
  lyd.pa = les(KEY + '.lyd', true); visLyd(); $('lyd').onclick = () => { lyd.pa = !lyd.pa; skriv(KEY + '.lyd', lyd.pa); visLyd(); };
  haug = await lagHaug($('scene'), {
    velg: id => { if (data.ol[id] && !jobber) { haug.visBoks(id); apneNaer(merkeFor(data.ol[id]), id); } },
    endret: () => { skriv(nokkel('.pos'), haug.plasser()); vis(); }
  });
  $('ny').disabled = false; synk();
}
start().catch(e => { console.error(e); $('status').textContent = 'Får ikke hentet boksene. Sjekk nettet, og last siden på nytt.'; });

async function kobleKonto(){
  const m = await import('../konto/konto.js'); if (!m.aktiv) return;
  $('konto').hidden = false; $('konto').textContent = 'Logg inn for å ha haugen på flere enheter';
  const k = await m.klar, id = k.bruker?.uid ?? null;
  if (id !== bruker) { bruker = id; data = lesData(id ? '.' + id : ''); synk(); }
  skriv(SIST, id); if (!id) return;
  lagre(); $('konto').textContent = 'Logget inn som ' + (k.bruker.email || k.bruker.displayName);
  lager = k.lager('ol'); Object.keys(data.venter).forEach(send);
  lager.folg(snap => {
    const ny = snap.metadata.fromCache ? {...data.ol} : {};
    snap.docs.forEach(d => { const o = d.data(); if (o && o.merke && /^\d{4}-\d\d-\d\d$/.test(o.dato)) ny[d.id] = o; });
    for (const [i, h] of Object.entries(data.venter)) { if (h === 'slett') delete ny[i]; else if (data.ol[i]) ny[i] = data.ol[i]; }
    kontofeil = false; data.ol = ny; lagre(); synk(); if ($('tall').open) visTall();
  }, () => { kontofeil = true; if ($('tall').open) visTall(); });
  if ($('tall').open) visTall();
}
kobleKonto().catch(() => { $('konto').textContent = 'Får ikke kontakt med innloggingen'; });
