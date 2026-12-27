import {MIN, MAKS, maksBaner, antallRunder, kamperHver, lagRunder, tabell, ulikt, tall} from './oppsett.js';
import {tegn} from './bilde.js';
const $ = id => document.getElementById(id);
const KEY = 'americano-v1', VALG = [16, 21], MINP = 4, MAKSP = 60;

let oppsett = {tittel: '', navn: ['', '', '', ''], baner: null, poeng: 21};   // baner: null = så mange som spillerne fyller
let t = null;                 // turneringen: {tittel, navn, baner, poeng, runder, vis, ferdig, t}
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
const navnene = ider => og(ider.map(i => t.navn[i]));

/* ---------- Oppsett ---------- */
const spillere = () => oppsett.navn.map(n => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
const gyldigPoeng = () => Number.isInteger(oppsett.poeng) && oppsett.poeng >= MINP && oppsett.poeng <= MAKSP;

function visNavn(){
  $('navn').replaceChildren(...oppsett.navn.map((navn, i) => {
    const rad = lag('div', 'person'), inn = lag('input'), x = lag('button', '', '×');
    inn.value = navn; inn.maxLength = 20; inn.autocomplete = 'off'; inn.enterKeyHint = 'next';
    inn.setAttribute('aria-label', 'Navn på spiller ' + (i + 1));
    inn.oninput = () => { oppsett.navn[i] = inn.value; lagre(); visInfo(); };
    inn.onkeydown = e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (i + 1 < oppsett.navn.length) felt(i + 1).focus(); else if (inn.value.trim()) nyttFelt();
    };
    x.setAttribute('aria-label', 'Fjern spiller ' + (i + 1));
    x.disabled = oppsett.navn.length <= MIN;
    x.onclick = () => { oppsett.navn.splice(i, 1); lagre(); visOppsett(); felt(Math.min(i, oppsett.navn.length - 1)).focus(); };
    rad.append(lag('span', '', i + 1), inn, x);
    return rad;
  }));
  $('leggtil').hidden = oppsett.navn.length >= MAKS;
}
const felt = i => $('navn').children[i].querySelector('input');
function nyttFelt(){
  if (oppsett.navn.length >= MAKS) return;
  oppsett.navn.push(''); lagre(); visOppsett(); felt(oppsett.navn.length - 1).focus();
}
const baner = () => Math.min(oppsett.baner ?? MAKS, maksBaner(spillere().length));
function visBaner(){
  const maks = maksBaner(spillere().length);
  $('baner').replaceChildren(...Array.from({length: maksBaner(MAKS)}, (_, i) => {
    const b = lag('button', '', i + 1);
    b.disabled = i >= maks;
    b.setAttribute('aria-pressed', i + 1 === baner());
    b.onclick = () => { oppsett.baner = i + 1; lagre(); visInfo(); $('baner').children[i].focus(); };
    return b;
  }));
  $('banehjelp').textContent = maks < maksBaner(MAKS) ? `Dere må være ${(maks + 1) * 4} spillere for å fylle ${maks + 1} baner.` : '';
}
function visPoeng(){
  $('poeng').replaceChildren(...VALG.map(v => {
    const b = lag('button', '', v);
    b.setAttribute('aria-pressed', v === oppsett.poeng);
    b.onclick = () => { oppsett.poeng = v; $('eget').value = ''; lagre(); visPoeng(); visInfo(); };
    return b;
  }));
  $('forklar').textContent = gyldigPoeng()
    ? `Hver kamp varer til det er spilt ${oppsett.poeng} poeng til sammen. Vinner dere ${Math.ceil(oppsett.poeng * .6)}–${oppsett.poeng - Math.ceil(oppsett.poeng * .6)}, får begge på laget ${Math.ceil(oppsett.poeng * .6)} poeng hver.` : '';
}
function visInfo(){
  visBaner();
  const s = spillere(), n = s.length;
  const like = s.find((a, i) => s.findIndex(b => b.toLocaleLowerCase('nb') === a.toLocaleLowerCase('nb')) !== i);
  const feil = n < MIN ? `Legg inn minst ${MIN} spillere.`
    : like ? `To spillere heter ${like}. Gi dem ulike navn.`
    : !gyldigPoeng() ? `Velg mellom ${MINP} og ${MAKSP} poeng.` : '';
  $('info').textContent = feil || `${n} spillere på ${baner()} ${baner() === 1 ? 'bane' : 'baner'}: ${baner() < maksBaner(n) ? 'ca. ' : ''}${antallRunder(n, baner())} runder, ${kamperHver(n)} kamper på hver.`;
  $('start').disabled = !!feil;
}
function visOppsett(){
  $('tittel').value = oppsett.tittel;
  visNavn(); visPoeng(); visInfo();
  $('eget').value = VALG.includes(oppsett.poeng) ? '' : oppsett.poeng ?? '';
}
$('tittel').oninput = () => { oppsett.tittel = $('tittel').value; lagre(); };
$('tittel').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); felt(0).focus(); } };
$('leggtil').onclick = nyttFelt;
$('eget').oninput = () => { oppsett.poeng = $('eget').value === '' ? 21 : Number($('eget').value); lagre(); visPoeng(); visInfo(); };
$('start').onclick = () => {
  const navn = spillere();
  t = {tittel: oppsett.tittel.trim(), navn, baner: baner(), poeng: oppsett.poeng, runder: lagRunder(navn.length, baner()), vis: 0, ferdig: false, t: Date.now()};
  oppsett.navn = [...navn]; lagre(); vis(true);
};

/* ---------- Kampene ---------- */
const mangler = r => r.kamper.some(k => !k.poeng);
const alleSpilt = () => !t.runder.some(mangler);
const noeSpilt = () => t.runder.some(r => r.kamper.some(k => k.poeng));

function visSpill(){
  const r = t.runder[t.vis], siste = t.vis === t.runder.length - 1;
  $('turnering').textContent = t.tittel || ''; $('turnering').hidden = !t.tittel;
  $('runde').textContent = `Runde ${t.vis + 1} av ${t.runder.length}`;
  $('forrige').disabled = !t.vis; $('neste').disabled = siste;
  $('kamper').replaceChildren(...r.kamper.map((k, nr) => {
    const bane = lag('div', 'bane');
    bane.append(...k.lag.map((ider, l) => {
      const p = k.poeng?.[l], b = lag('button', 'lag' + (k.poeng && p > k.poeng[1 - l] ? ' vant' : ''));
      const hvem = lag('span', 'hvem'); hvem.append(...ider.map(i => lag('span', '', t.navn[i])));
      b.append(hvem, k.poeng ? lag('b', '', p) : lag('b', 'mangler', 'Sett poeng'));
      b.setAttribute('aria-label', `${navnene(ider)}: ${k.poeng ? p + ' poeng, trykk for å endre' : 'sett poeng'}`);
      b.onclick = () => velgPoeng(k, l, nr);
      return b;
    }));
    if (!(t.baner > 1)) return bane;
    const boks = lag('div'); boks.append(lag('h2', 'banenavn', `Bane ${nr + 1}`), bane);
    return boks;
  }));
  $('hviler').hidden = !r.hviler.length;
  $('hviler').textContent = `Hviler denne runden: ${navnene(r.hviler)}`;
  const igjen = r.kamper.filter(k => !k.poeng).length, ferdig = alleSpilt();
  $('status').textContent = ferdig ? 'Alle kampene er spilt.' : igjen ? (igjen === 1 ? '1 kamp mangler poeng' : `${igjen} kamper mangler poeng`) : 'Runden er ferdig.';
  const hull = t.runder.findIndex(mangler);
  $('videre').hidden = !!igjen;
  $('videre').textContent = ferdig ? 'Se resultatet' : hull === t.vis + 1 ? 'Neste runde' : `Gå til runde ${hull + 1}`;
  $('videre').onclick = () => ferdig ? avslutt() : tilRunde(hull);

  const tab = tabell(t), snitt = ulikt(tab);
  const rad = (celler, tag) => { const tr = lag('tr'); tr.append(...celler.map(c => { const e = lag(tag, '', c); if (tag === 'th') e.scope = 'col'; return e; })); return tr; };
  $('thode').replaceChildren(rad(['', 'Navn', 'Kamper', 'Poeng', ...(snitt ? ['Snitt'] : [])], 'th'));
  $('tabell').replaceChildren(...tab.map(x => rad([x.kamper ? x.plass : '–', x.navn, x.kamper, x.poeng, ...(snitt ? [tall(x.snitt)] : [])], 'td')));
  $('snittinfo').hidden = !snitt;
  slippAvslutt();
}
function tilRunde(i){ t.vis = i; lagre(); visSpill(); scrollTo(0, 0); $('runde').focus({preventScroll: true}); }
$('forrige').onclick = () => tilRunde(t.vis - 1);
$('neste').onclick = () => tilRunde(t.vis + 1);

// Velg poeng til ett lag, så får det andre laget resten
function velgPoeng(k, l, nr){
  $('velgTittel').textContent = `Poeng til ${navnene(k.lag[l])}`;
  $('velgMot').textContent = `${navnene(k.lag[1 - l])} får resten av de ${t.poeng}.`;
  const sett = p => {
    k.poeng = p == null ? null : l ? [t.poeng - p, p] : [p, t.poeng - p];
    lagre(); $('velg').close(); visSpill();
    $('kamper').querySelectorAll('.lag')[nr * 2 + l].focus({preventScroll: true});
  };
  $('tall').replaceChildren(...Array.from({length: t.poeng + 1}, (_, p) => {
    const b = lag('button', '', p);
    b.setAttribute('aria-pressed', k.poeng?.[l] === p);
    b.onclick = () => sett(p);
    return b;
  }));
  $('tom').disabled = !k.poeng; $('tom').onclick = () => sett(null);
  $('velg').showModal();
}
$('lukk').onclick = () => $('velg').close();
$('velg').onclick = e => { if (e.target === $('velg')) $('velg').close(); };

// To trykk for å avslutte før alt er spilt
let armert = null;
function slippAvslutt(){
  clearTimeout(armert); armert = null;
  $('avslutt').hidden = alleSpilt();
  $('avslutt').textContent = noeSpilt() ? 'Avslutt og se resultatet' : 'Avbryt turneringen';
}
$('avslutt').onclick = () => {
  if (!armert) { $('avslutt').textContent = 'Trykk en gang til for å avslutte'; armert = setTimeout(slippAvslutt, 3000); return; }
  slippAvslutt();
  if (noeSpilt()) avslutt(); else { t = null; lagre(); vis(true); }
};
function avslutt(){ t.ferdig = true; lagre(); vis(true); }

/* ---------- Resultatet ---------- */
let fil = null, url = null;
async function visResultat(){
  const tab = tabell(t), forst = tab.filter(x => x.plass === 1).map(x => x.navn);
  $('vinner').textContent = forst.length > 3 ? `${forst.length} deler seieren!` : `${og(forst)} ${forst.length > 1 ? 'deler seieren' : 'vant'}!`;
  $('bilde').alt = `Resultat${t.tittel ? ' for ' + t.tittel : ''}: ` + tab.map(x => `${x.plass}. ${x.navn}, ${x.poeng} poeng`).join('. ');
  $('delinfo').textContent = '';
  fil = null; $('del').disabled = true; $('del').hidden = false; $('last').hidden = true;
  const min = t;
  try {
    const blob = await tegn(tab, t);
    if (t !== min || !t.ferdig) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    fil = new File([blob], 'americano.png', {type: 'image/png'});
    $('bilde').src = $('last').href = url; $('last').hidden = false;
    // Uten delemeny i nettleseren er nedlasting eneste vei
    const kanDele = !!navigator.canShare?.({files: [fil]});
    $('del').hidden = !kanDele; $('del').disabled = false;
    $('last').classList.toggle('hoved', !kanDele);
    $('last').style.gridColumn = kanDele ? '' : '1 / -1';
  } catch(e){ $('delinfo').textContent = 'Fikk ikke laget bildet. Last siden på nytt og prøv igjen.'; }
}
$('del').onclick = async () => {
  $('delinfo').textContent = '';
  try { await navigator.share({files: [fil]}); }
  catch(e){ if (e.name !== 'AbortError') $('delinfo').textContent = 'Fikk ikke delt bildet. Last det ned i stedet.'; }
};
$('tilbake').onclick = () => { t.ferdig = false; lagre(); vis(true); };
let nyArmert = null;
function slippNy(){ clearTimeout(nyArmert); nyArmert = null; $('ny').textContent = 'Ny turnering'; }
$('ny').onclick = () => {
  if (!nyArmert) { $('ny').textContent = 'Trykk en gang til, så slettes denne'; nyArmert = setTimeout(slippNy, 3000); return; }
  slippNy(); t = null; oppsett.tittel = ''; lagre(); vis(true);
};

function vis(flytt){
  $('oppsett').hidden = !!t; $('spill').hidden = !t || t.ferdig; $('resultat').hidden = !t?.ferdig;
  if (!t) visOppsett(); else if (t.ferdig) visResultat(); else visSpill();
  if (!flytt) return;
  scrollTo(0, 0);
  if (t) $(t.ferdig ? 'vinner' : 'runde').focus({preventScroll: true});
}
vis();
