import {MIN, MAKS, regn, medI, tolk} from './regler.js';
const $ = id => document.getElementById(id);
const KEY = 'yaniv-v1', MAKSGRENSE = 999;

let oppsett = {navn: ['', '', ''], grense: 100, utslag: false, halver: true};
let t = null;                 // spillet: {navn, grense, utslag, halver, runder, utkast, venter, endrer, avsluttet}
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d) { oppsett = {...oppsett, ...d.oppsett}; t = d.t || null; }
} catch(e){}
const lagre = () => { try { localStorage.setItem(KEY, JSON.stringify({oppsett, t})); } catch(e){} };

function lag(tag, klasse, tekst){
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  if (tag === 'button') e.type = 'button';
  return e;
}
const og = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' og ' + l.at(-1);

// Knapper som sletter eller avslutter, må trykkes to ganger
function dobbelt(knapp, tekst, sikker, gjor){
  let ur = null;
  const slipp = () => { clearTimeout(ur); ur = null; knapp.textContent = tekst; };
  knapp.onclick = () => {
    if (ur) { slipp(); gjor(); return; }
    knapp.textContent = sikker; ur = setTimeout(slipp, 3000);
  };
  slipp();
  return slipp;
}

/* ---------- Oppsett ---------- */
const spillere = () => oppsett.navn.map(n => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
const gyldigGrense = () => Number.isInteger(oppsett.grense) && oppsett.grense >= 10 && oppsett.grense <= MAKSGRENSE;
const navnefelt = i => $('navn').children[i].querySelector('input');

function visNavn(){
  $('navn').replaceChildren(...oppsett.navn.map((navn, i) => {
    const rad = lag('div', 'person'), inn = lag('input'), x = lag('button', '', '×');
    inn.value = navn; inn.maxLength = 20; inn.autocomplete = 'off'; inn.enterKeyHint = 'next';
    inn.setAttribute('aria-label', 'Navn på spiller ' + (i + 1));
    inn.oninput = () => { oppsett.navn[i] = inn.value; lagre(); visInfo(); };
    inn.onkeydown = e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (i + 1 < oppsett.navn.length) navnefelt(i + 1).focus(); else if (inn.value.trim()) nyttFelt();
    };
    x.setAttribute('aria-label', 'Fjern spiller ' + (i + 1));
    x.disabled = oppsett.navn.length <= MIN;
    x.onclick = () => { oppsett.navn.splice(i, 1); lagre(); visNavn(); visInfo(); navnefelt(Math.min(i, oppsett.navn.length - 1)).focus(); };
    rad.append(lag('span', '', i + 1), inn, x);
    return rad;
  }));
  $('leggtil').hidden = oppsett.navn.length >= MAKS;
}
function nyttFelt(){
  if (oppsett.navn.length >= MAKS) return;
  oppsett.navn.push(''); lagre(); visNavn(); visInfo(); navnefelt(oppsett.navn.length - 1).focus();
}
function visInfo(){
  document.querySelectorAll('[data-grense]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.grense) === oppsett.grense && !$('eget').value));
  document.querySelectorAll('[data-utslag]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.utslag === 'ja') === oppsett.utslag));
  const s = spillere();
  const like = s.find((a, i) => s.findIndex(b => b.toLocaleLowerCase('nb') === a.toLocaleLowerCase('nb')) !== i);
  const feil = s.length < MIN ? `Legg inn minst ${MIN} spillere.`
    : like ? `To spillere heter ${like}. Gi dem ulike navn.`
    : !gyldigGrense() ? `Velg en grense mellom 10 og ${MAKSGRENSE}.` : '';
  $('info').textContent = feil;
  $('start').disabled = !!feil;
}
function visOppsett(){
  $('eget').value = [100, 200].includes(oppsett.grense) ? '' : oppsett.grense || '';
  $('halver').checked = oppsett.halver;
  visNavn(); visInfo();
}
$('leggtil').onclick = nyttFelt;
document.querySelectorAll('[data-grense]').forEach(b => b.onclick = () => { oppsett.grense = Number(b.dataset.grense); $('eget').value = ''; lagre(); visInfo(); });
document.querySelectorAll('[data-utslag]').forEach(b => b.onclick = () => { oppsett.utslag = b.dataset.utslag === 'ja'; lagre(); visInfo(); });
$('eget').oninput = () => {
  const v = $('eget').value.trim();
  oppsett.grense = v === '' ? 100 : /^\d+$/.test(v) ? Number(v) : 0;
  lagre(); visInfo();
};
$('halver').onchange = () => { oppsett.halver = $('halver').checked; lagre(); };
$('start').onclick = () => {
  oppsett.navn = spillere();
  t = {...oppsett, navn: [...oppsett.navn], runder: [], utkast: null, endrer: null, avsluttet: false};
  lagre(); vis(true);
};

/* ---------- Spillet ---------- */
const tomt = () => t.navn.map(() => ({tekst: '', a: false}));
const ferdig = s => t.endrer === null && (t.avsluttet || s.slutt);

function visSpill(){
  const s = regn(t), over = ferdig(s);
  $('skjema').hidden = over; $('resultat').hidden = !over;
  if (over) visResultat(s); else visSkjema(s);
  visTavle(s);
  $('avslutt').hidden = over || t.endrer !== null;
  slippAvslutt(); slippSlett();
}

function visSkjema(s){
  const endrer = t.endrer !== null, nr = endrer ? t.endrer : t.runder.length;
  const med = medI(t, nr);
  t.utkast ??= tomt();
  $('runde').textContent = endrer ? `Rett runde ${nr + 1}` : `Runde ${nr + 1}`;
  $('lagre').textContent = endrer ? 'Lagre endringen' : 'Lagre runden';
  $('endreknapper').hidden = !endrer;
  $('status').textContent = '';
  $('felt').replaceChildren(...med.map((i, n) => {
    const f = t.utkast[i], rad = lag('div', 'linje'), navn = lag('label', '', t.navn[i]), inn = lag('input'), a = lag('button', '', 'Assaf +30');
    if (!endrer) navn.append(lag('span', '', `${s.spillere[i].sum} til sammen`));
    inn.id = 'p' + i; navn.htmlFor = inn.id;
    inn.value = f.tekst; inn.inputMode = 'numeric'; inn.maxLength = 3; inn.autocomplete = 'off'; inn.placeholder = '0';
    inn.enterKeyHint = n < med.length - 1 ? 'next' : 'done';
    inn.oninput = () => { f.tekst = inn.value; $('status').textContent = ''; lagre(); };
    inn.onkeydown = e => {
      if (e.key !== 'Enter' || e.isComposing || n === med.length - 1) return;
      e.preventDefault(); $('p' + med[n + 1]).focus();
    };
    a.setAttribute('aria-label', `Assaf på ${t.navn[i]}, 30 ekstra poeng`);
    a.setAttribute('aria-pressed', f.a);
    a.onclick = () => { f.a = !f.a; a.setAttribute('aria-pressed', f.a); $('status').textContent = ''; lagre(); };
    rad.append(navn, inn, a);
    return rad;
  }));
}

function visTavle(s){
  const hode = lag('tr');
  const hjorne = lag('th', '', 'Runde'); hjorne.scope = 'col';
  hode.append(hjorne, ...s.spillere.map(x => {
    const ute = x.ute !== null, th = lag('th', ute ? 'ute' : t.runder.length && x.plass === 1 ? 'leder' : '');
    th.scope = 'col';
    th.append(lag('span', 'hvem', x.navn), lag('b', '', x.sum));
    if (ute) th.append(lag('small', '', 'ute'));
    return th;
  }));
  $('hode').replaceChildren(hode);
  $('tavle').style.setProperty('--n', t.navn.length);
  tilpassNavn();
  // Nyeste runde øverst, rett under summen
  $('rader').replaceChildren(...s.rader.map((r, nr) => {
    const tr = lag('tr', nr === t.endrer ? 'endres' : ''), th = lag('th'), b = lag('button', 'nr', nr + 1);
    th.scope = 'row'; b.setAttribute('aria-label', `Rett runde ${nr + 1}`);
    b.onclick = () => rett(nr);
    th.append(b);
    tr.append(th, ...r.map(c => {
      const td = lag('td', '', c.ute ? '' : c.mangler ? '?' : c.poeng);
      if (c.assaf) td.append(lag('small', '', 'assaf'));
      if (c.halvert) td.append(lag('small', '', `halvert til ${c.sum}`));
      return td;
    }));
    return tr;
  }).reverse());
  const hull = s.rader.findIndex(r => r.some(c => c.mangler));
  $('tavlehjelp').textContent = hull >= 0 ? `Runde ${hull + 1} mangler poeng. Trykk på rundenummeret for å fylle inn.`
    : t.runder.length ? 'Trykk på et rundenummer for å rette runden.' : 'Rundene dukker opp her etter hvert.';
}

// Største skrift der alle navnene får plass på bredden. Er et navn for langt selv med minste skrift, deles det over flere linjer.
function tilpassNavn(){
  const tavle = $('tavle'), navn = [...tavle.querySelectorAll('.hvem')];
  tavle.classList.add('maler');
  for (let px = 16; px >= 10; px -= .5) {
    tavle.style.setProperty('--navn', px + 'px');
    if (navn.every(e => e.scrollWidth <= e.clientWidth)) break;
  }
  tavle.classList.remove('maler');
}
addEventListener('resize', () => { if (t) tilpassNavn(); });

function rett(nr){
  if (t.endrer === null) t.venter = t.utkast;   // det som er påbegynt i den nye runden
  t.endrer = nr;
  t.utkast = t.runder[nr].map(c => ({tekst: c ? String(c.p) : '', a: !!c?.a}));
  lagre(); visSpill(); tilToppen('runde');
}
function sluttRett(){ t.endrer = null; t.utkast = t.venter ?? null; t.venter = null; lagre(); visSpill(); tilToppen(ferdig(regn(t)) ? 'vinner' : 'runde'); }

$('skjema').onsubmit = e => {
  e.preventDefault();
  const nr = t.endrer ?? t.runder.length, svar = tolk(t.utkast, medI(t, nr), t.navn);
  if (svar.feil) { $('p' + svar.hvem).focus(); $('status').textContent = svar.feil; return; }
  t.runder[nr] = svar.runde;
  sluttRett();
};
$('avbryt').onclick = sluttRett;
const slippSlett = dobbelt($('slett'), 'Slett runden', 'Trykk igjen for å slette', () => { t.runder.splice(t.endrer, 1); sluttRett(); });
const slippAvslutt = dobbelt($('avslutt'), 'Avslutt spillet', 'Trykk en gang til for å avslutte', () => {
  if (t.runder.length) { t.avsluttet = true; lagre(); vis(true); } else nyttSpill();
});

/* ---------- Resultatet ---------- */
function visResultat(s){
  const forst = s.liste.filter(x => x.plass === 1).map(x => x.navn);
  $('vinner').textContent = `${og(forst)} ${forst.length > 1 ? 'deler seieren' : 'vant'}!`;
  $('plasser').replaceChildren(...s.liste.map(x => {
    const li = lag('li', x.plass === 1 ? 'forst' : '');
    li.append(lag('span', '', x.plass + '.'), lag('span', '', x.navn), lag('span', '', x.sum));
    return li;
  }));
  // Avsluttet for hånd: da kan de spille videre. Ellers er det bare å rette siste runde som gir mening.
  $('fortsett').textContent = s.slutt ? 'Rett siste runde' : 'Fortsett spillet';
  $('fortsett').onclick = () => { t.avsluttet = false; if (s.slutt) rett(t.runder.length - 1); else { lagre(); vis(true); } };
}
function nyttSpill(){ t = null; lagre(); vis(true); }
$('omkamp').onclick = nyttSpill;

/* ---------- Reglene ---------- */
document.querySelectorAll('[data-regler]').forEach(b => b.onclick = () => { $('regler').showModal(); $('regler').scrollTop = 0; });
$('regler').onclick = e => { if (e.target === $('regler')) $('regler').close(); };   // trykk utenfor lukker

function tilToppen(id){ scrollTo(0, 0); $(id).focus({preventScroll: true}); }
function vis(flytt){
  $('oppsett').hidden = !!t; $('spill').hidden = !t;
  if (t) visSpill(); else visOppsett();
  if (!flytt) return;
  if (t) tilToppen(ferdig(regn(t)) ? 'vinner' : 'runde'); else scrollTo(0, 0);
}
vis();
