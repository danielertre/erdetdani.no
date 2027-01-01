// Ølmerkene og etikettene deres. Hver etikett tegnes på et lerret som går hele veien rundt boksen:
// forsiden to ganger (foran og bak), og innhold, pant og strekkode i mellomrommene.
// Nytt merke: legg til en linje i MERKER. f tegner forsiden med x = 0 i midten og y fra 0 (øverst) til 800.
export const B = 1024, H = 800;

const CDN = 'https://cdn.jsdelivr.net/npm/@fontsource/';
const SKRIFTER = {
  A:['anton',400], O:['oswald',700], B:['bevan',400], F:['abril-fatface',400], P:['playball',400], L:['lobster',400],
  U:['unifrakturcook',700], X:['archivo-black',400], D:['playfair-display',900], Y:['yesteryear',400], R:['rye',400],
  N:['barlow-condensed',600], K:['kaushan-script',400], C:['cinzel',800]
};
const RESERVE = {A:'Impact', O:'Impact', P:'cursive', L:'cursive', Y:'cursive', K:'cursive', X:'Arial Black', N:'Arial Narrow'};
/** Etikettene må tegnes etter at skriftene er hentet. Feiler en skrift, brukes reserven. */
export const skrifter = Promise.allSettled(Object.entries(SKRIFTER).map(async ([k, [navn, vekt]]) => {
  const f = new FontFace('ol' + k, `url(${CDN}${navn}@5/files/${navn}-latin-${vekt}-normal.woff2)`);
  document.fonts.add(await f.load());
}));

/* ---------- Tegneverktøy ---------- */
const font = (k, s) => `${s}px ol${k},${RESERVE[k] || 'Georgia'},sans-serif`;
function mal(c, fyll, strek, lw){
  if (fyll) { c.fillStyle = fyll; c.fill(); }
  if (strek) { c.strokeStyle = strek; c.lineWidth = lw || 4; c.stroke(); }
}
/** Midtstilt tekst som krympes til den får plass i bredden w. */
function T(c, s, y, str, k, farge, o = {}){
  c.save(); c.translate(o.x || 0, y);
  if (o.rot) c.rotate(o.rot);
  if (o.skjev) c.transform(1, 0, -o.skjev, 1, 0, 0);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if ('letterSpacing' in c) c.letterSpacing = (o.sp || 0) + 'px';
  c.font = font(k, str);
  const b = c.measureText(s).width, w = o.w || 340;
  c.scale((b > w ? w / b : 1) * (o.sx || 1), (b > w ? w / b : 1) * (o.sy || 1));
  if (o.kant) { c.strokeStyle = o.kant; c.lineWidth = o.kb || 12; c.strokeText(s, 0, 0); }
  c.fillStyle = farge; c.fillText(s, 0, 0);
  c.restore();
}
/** Tekst langs en sirkel. ned = langs undersiden. */
function bue(c, s, x, y, r, str, k, farge, ned, sp = 3){
  c.save(); c.translate(x, y); c.font = font(k, str); c.fillStyle = farge; c.textAlign = 'center'; c.textBaseline = 'middle';
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  const v = [...s].map(t => (c.measureText(t).width + sp) / r), d = ned ? -1 : 1;
  let a = -v.reduce((p, q) => p + q, 0) / 2;
  [...s].forEach((t, i) => { a += v[i] / 2; c.save(); c.rotate(a * d); c.fillText(t, 0, ned ? r : -r); c.restore(); a += v[i] / 2; });
  c.restore();
}
function el(c, x, y, rx, ry, f, s, lw){ c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); mal(c, f, s, lw); }
function re(c, x, y, b, h, f, s, lw, r = 0){ c.beginPath(); c.roundRect(x, y, b, h, r); mal(c, f, s, lw); }
function sti(c, d, x, y, sk, f, s, lw, rot = 0){
  c.save(); c.translate(x, y); c.rotate(rot); Array.isArray(sk) ? c.scale(...sk) : c.scale(sk, sk);
  const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } if (s) { c.strokeStyle = s; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(p); } c.restore();
}
function stjerne(c, x, y, r, f, n = 5, indre = .4, s, lw){
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r * indre : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); mal(c, f, s, lw);
}
const krone = (c, x, y, s, f) => { sti(c, 'M-40 24L-52-22L-26 2L0-36L26 2L52-22L40 24ZM-40 30H40V40H-40Z', x, y, s, f); [[-52,-27],[0,-42],[52,-27]].forEach(p => el(c, x + p[0] * s, y + p[1] * s, 7 * s, 7 * s, f)); };
const skjold = (c, x, y, s, f, k, lw) => sti(c, 'M-50-60H50V10C50 45 20 62 0 74C-20 62-50 45-50 10Z', x, y, s, f, k, lw);
/** Bånd med splittede ender. */
function band(c, y, b, h, f, morkt, bu = 0){
  const d = `M${-b/2-34} ${-h/2+14}H${-b/2+20}V${h/2+14}H${-b/2-34}L${-b/2-14} 14Z`;
  sti(c, d, 0, y, 1, morkt); sti(c, d, 0, y, [-1, 1], morkt);
  sti(c, `M${-b/2} ${-h/2}Q0 ${-h/2-bu} ${b/2} ${-h/2}V${h/2}Q0 ${h/2-bu} ${-b/2} ${h/2}Z`, 0, y, 1, f);
}
/** Byggaks som bøyer seg rundt midten, ett på hver side. */
function aks(c, y, r, f, s = 1, n = 9){
  for (const d of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 - d * (.25 + i * .17), x = Math.cos(a) * r, yy = y + Math.sin(a) * r;
    c.save(); c.translate(x, yy); c.rotate(a + d * -1.1 + (d > 0 ? 0 : Math.PI)); el(c, 0, 0, 17 * s, 6.5 * s, f); c.restore();
  }
}
function humle(c, x, y, s, f, k){
  for (let r = 0; r < 5; r++) { const n = [1, 2, 3, 2, 1][4 - r]; for (let i = 0; i < n; i++) sti(c, 'M0 20C-16 8-14-12 0-16C14-12 16 8 0 20Z', x + (i - (n - 1) / 2) * 20 * s, y + (r * 15 - 30) * -s, s, f, k, 2.5); }
  sti(c, 'M0-44C-20-62-44-56-52-40C-34-30-14-30 0-40C14-30 34-30 52-40C44-56 20-62 0-44Z', x, y, s, f, k, 2.5);
}
const lovfot = 'M-70 6C-80-4-90-22-84-34C-74-30-66-20-58-16C-30-26 10-24 34-22C44-38 62-40 76-32C88-28 90-18 84-10C76-4 66-4 58 0L54 36H40L36 10C14 14-12 14-30 8L-36 36H-50L-52 12L-62 36H-76Z';
/** Katteansikt forfra. Med manke blir det en løve, med striper en tiger. */
function katt(c, x, y, s, f, mork, manke){
  c.save(); c.translate(x, y); c.scale(s, s);
  if (manke) stjerne(c, 0, 4, 104, manke, 16, .8);
  for (const d of [-1, 1]) { el(c, d * 50, -50, 24, 24, f); el(c, d * 50, -50, 12, 12, mork); }
  sti(c, 'M0-66C50-66 72-34 70 4C68 40 34 74 0 76C-34 74-68 40-70 4C-72-34-50-66 0-66Z', 0, 0, 1, f);
  el(c, 0, 40, 36, 27, '#fff');
  for (const d of [-1, 1]) { sti(c, 'M14-8Q30-22 46-10Q30 2 14-8Z', 0, 0, [d, 1], '#fff', mork, 4); el(c, d * 29, -10, 5, 6, mork); if (!manke) for (const q of ['M70-14L48-8','M72 10L48 10','M64 34L44 28','M12-64L8-40']) sti(c, q, 0, 0, [d, 1], null, mork, 9); }
  sti(c, 'M-15 18H15L0 34ZM0 34V44M0 44Q-14 56-24 46M0 44Q14 56 24 46', 0, 0, 1, mork, mork, 5); c.restore();
}
const bjorn = 'M-96 34C-100 6-92-20-66-28C-40-36-14-30 8-28C24-36 40-40 54-36C60-46 68-44 68-34C82-30 96-20 98-12C96-4 82-4 72-2C64 8 58 14 56 34H36L32 12C12 18-14 18-34 12L-40 34H-60L-64 14L-74 34Z';
const elefant = 'M-70 40V-4C-70-40-30-50 0-44C10-58 40-56 50-40C62-24 60 4 66 20C68 30 78 28 80 20C86 34 66 46 56 32C48 16 46 2 40-4C34 4 24 6 18 2V40H0V14H-38V40Z';
const hest = 'M-58 40L-52 8C-62 10-66 24-64 34C-74 20-70-4-54-10C-34-18-8-10 8-14C18-34 30-46 44-48L48-56L54-46C66-40 72-30 74-22L66-18L50-26C44-14 42-2 34 6L44 22L34 40H26L32 24L16 10C-4 14-24 14-38 10L-44 24L-48 40Z';
/** Fjellrekke rundt hele boksen. Starter og slutter likt, så skjøten ikke synes. */
function fjell(c, y, hoy, fro, f, sno){
  let s = fro; const t = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [];
  for (let i = 0; i < 16; i++) p.push([i * 64, y - (i % 2 ? .55 + t() * .45 : t() * .3) * hoy]);
  p.push([1024, p[0][1]]);
  c.beginPath(); c.moveTo(0, H); p.forEach(q => c.lineTo(...q)); c.lineTo(1024, H); c.closePath(); mal(c, f);
  if (sno) for (let i = 1; i < 16; i += 2) { const [x, yy] = p[i], v = p[i - 1], h = p[i + 1], k = .38;
    c.beginPath(); c.moveTo(x, yy); c.lineTo(x + (h[0] - x) * k, yy + (h[1] - yy) * k); c.lineTo(x + 10, yy + (h[1] - yy) * k * .7); c.lineTo(x - 2, yy + (h[1] - yy) * k * 1.15); c.lineTo(x - 10, yy + (v[1] - yy) * k * .7); c.lineTo(x + (v[0] - x) * k, yy + (v[1] - yy) * k); c.closePath(); mal(c, sno); }
}
const belte = (c, y, h, f) => re(c, 0, y, B, h, f);
function prikker(c, n, f, maks = 5){ let s = 77; const t = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const r = 1 + t() * maks; el(c, 10 + t() * 1004, t() * H, r, r * 1.2, f); } }

/* ---------- Familier med flere varianter ---------- */
const ringnes = (under, uf, ring, tf) => c => {
  el(c, 0, 330, 168, 168, '#fff'); el(c, 0, 330, 156, 156, null, ring, 7); el(c, 0, 330, 112, 112, null, ring, 4);
  bue(c, 'SIDEN 1876', 0, 330, 134, 24, 'O', ring); bue(c, 'OSLO · NORGE', 0, 330, 134, 22, 'O', ring, true);
  aks(c, 318, 82, ring, .6, 6);
  sti(c, 'M-186-44Q0-74 186-44V44Q0 14-186 44Z', 0, 334, 1, '#fff', '#1c1a17', 8);
  T(c, 'Ringnes', 322, 104, 'B', '#1c1a17', {w:322});
  T(c, under, 590, 92, 'O', uf, {w:300, sp:3}); T(c, tf || '0,5 l', 672, 38, 'O', uf);
};
const hansa = (under, a) => c => {
  bue(c, 'BRYGGET I REGNET', 0, 400, 226, 34, 'O', a, false, 7);
  T(c, 'Hansa', 372, 168, 'L', '#fff', {w:350, rot:-.1});
  sti(c, 'M-120 0C-70 84 84 88 150-22C92 50-50 54-96-4Z', 4, 456, 1, '#fff');
  skjold(c, 34, 262, .34, '#d2232a', '#fff', 8); T(c, under, 602, 52, 'D', '#fff', {sp:5, w:280});
  bue(c, 'HELT SIDEN 1891', 0, 440, 234, 26, 'O', a, true, 6);
};
const frydenlund = (under, gull, lys) => c => {
  stjerne(c, 0, 176, 46, gull, 6, .58); T(c, 'M', 178, 40, 'D', lys || '#123');
  T(c, 'Frydenlund', 272, 90, 'U', gull, {w:336}); T(c, under, 350, 50, 'D', gull, {sp:3, w:300});
  re(c, -130, 388, 260, 4, gull);
  sti(c, hest, -98, 500, .95, gull); sti(c, hest, -60, 500, .95, gull, lys || '#123', 3);
  re(c, 20, 470, 140, 44, gull, null, 0, 6); for (const x of [46, 90, 134]) el(c, x, 462, 20, 24, gull, lys || '#123', 4);
  for (const x of [50, 134]) { el(c, x, 524, 26, 26, null, gull, 7); el(c, x, 524, 5, 5, gull); }
  re(c, -170, 554, 340, 5, gull); T(c, 'SIDEN 1859', 600, 30, 'O', gull, {sp:5});
};
const aass = (under, uf, strek) => c => {
  T(c, 'Aass', 262, 208, 'K', '#fff', {w:330, rot:-.08}); sti(c, 'M-140 8Q0-22 150-26Q10-4-130 22Z', 10, 372, 1, '#fff');
  T(c, under, 430, 52, 'O', uf, {sp:4, w:260});
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = -184 + i * 46 + r * 22, y = 530 + r * 46; el(c, x, y, 13, 15, strek); re(c, x - 19, y + 16, 38, 70, strek, null, 0, 14); re(c, x - 15, y - 18, 30, 7, strek); }
  sti(c, 'M-120 90V40A120 110 0 0 1 120 40V90Z', 0, 630, 1, '#12211c', uf, 5); T(c, '1834', 690, 56, 'D', uf); bue(c, 'DRAMMEN', 0, 686, 82, 24, 'O', uf);
};
const isbjorn = (f, f2, under) => c => {
  sti(c, bjorn, 0, 168, 1.15, f2); T(c, 'ISBJØRN', 350, 118, 'X', f, {w:350}); re(c, -175, 408, 350, 5, f);
  T(c, under, 446, 44, 'N', f, {w:330}); re(c, -175, 486, 350, 5, f); T(c, 'Mack', 570, 74, 'K', f2); T(c, 'TROMSØ', 626, 28, 'O', f, {sp:8});
};
const schous = (a, f) => c => {
  T(c, 'SCHOUS', 190, 112, 'A', f, {w:280, sp:3}); T(c, a, 312, 112, 'A', f, {w:280, sp:3}); T(c, 'SIDEN 1821', 392, 28, 'O', f, {sp:4});
  el(c, 0, 456, 26, 30, '#e7b58f'); sti(c, 'M-34 0C-34-26 34-26 34 0L46 6H-34Z', 0, 444, 1, '#24324a');
  sti(c, 'M-58 0C-40-14 40-14 58 0L66 96H-66Z', 0, 500, 1, '#fff'); sti(c, 'M-34-10H-22V22H22V-10H34V150H6V80H-6V150H-34Z', 0, 506, [1, 1.35], '#b5692f');
  for (const x of [-92, 92]) { re(c, x - 42, 590, 84, 56, '#7b4a22', '#3c220e', 4); for (let i = -1; i < 2; i++) { re(c, x + i * 24 - 8, 560, 16, 40, '#5a3412'); re(c, x + i * 24 - 5, 546, 10, 18, '#5a3412'); } }
};
const lervig = (under, f) => c => {
  T(c, '{', 180, 120, 'N', f, {x:-66}); T(c, '}', 174, 120, 'N', f, {x:66}); stjerne(c, 0, 182, 42, f); T(c, 'LERVIG', 268, 50, 'X', f, {sp:4}); T(c, under, 352, 84, 'K', f, {w:290, rot:-.06});
};

const royal = (under, uf) => c => {
  for (let i = 0; i < 8; i++) sti(c, 'M0-22L13-50L0-82L-13-50Z', 0, 210, 1, '#fff', null, 0, i * Math.PI / 4);
  T(c, 'ROYAL', 376, 118, 'C', '#fff', {w:330, sp:3}); T(c, under, 474, 64, 'O', uf, {w:290, sp:8}); re(c, -90, 528, 180, 4, uf); T(c, 'DANMARK', 566, 32, 'O', '#fff', {sp:7});
};
const grad = (...p) => p;   // [farge, …] ovenfra og ned
export const MERKER = [
/* Norske */
{id:'ringnes', navn:'Ringnes Pilsner', alk:4.7, bg:grad('#b98f35','#94701f','#7d5c16'), m:.75, t:'#fff', f:ringnes('PILSNER','#fff','#a47c27')},
{id:'ringnes-lite', navn:'Ringnes Lite', alk:4.5, bg:grad('#fbf6e4','#e8cf83','#c79c35'), m:.6, t:'#7a4a10', f:ringnes('LITEPILS','#d24a1c','#b98a2b')},
{id:'ringnes-jul', navn:'Ringnes Juleøl', alk:4.7, bg:'#b3141d', m:.4, t:'#fff', f:ringnes('JULEØL','#fff','#b3141d'), u:c => { prikker(c, 90, '#fff', 4); fjell(c, 800, 90, 5, '#fff'); }},
{id:'hansa', navn:'Hansa Pilsner', alk:4.7, bg:grad('#1d5a2a','#3f9a36','#1f6a2c'), m:.5, t:'#fff', u:c => prikker(c, 220, 'rgba(210,255,190,.35)', 4), f:hansa('PILSNER','#a8d86a')},
{id:'hansa-fatol', navn:'Hansa Fatøl', alk:4.7, bg:grad('#0c2c6c','#1e5fb8','#0c2f74'), m:.5, t:'#fff', u:c => prikker(c, 220, 'rgba(190,225,255,.35)', 4), f:hansa('FATØL','#7fb9f2')},
{id:'hansa-mango', navn:'Hansa Mango IPA', alk:4.7, bg:grad('#e2491f','#f39a1d','#a9c52a'), m:.4, t:'#fff', u:c => prikker(c, 160, 'rgba(255,255,255,.35)', 4), f:hansa('MANGO IPA','#ffe27a')},
{id:'frydenlund', navn:'Frydenlund Pilsner', alk:4.7, bg:grad('#0d5a37','#0a4a2d'), m:.5, t:'#e5c877', f:frydenlund('PILSNER','#e5c877','#0b4c2f')},
{id:'frydenlund-fatol', navn:'Frydenlund Fatøl', alk:4.7, bg:'#1b2a5c', m:.4, t:'#eadfc2', f:c => { re(c, -192, 110, 384, 560, '#eadfc2', '#c9a95a', 6, 18); frydenlund('FATØL','#1b2a5c','#eadfc2')(c); }},
{id:'frydenlund-ipa', navn:'Frydenlund Juicy IPA', alk:4.7, bg:grad('#f0971b','#d96a0c'), m:.45, t:'#fff2cf', f:frydenlund('JUICY IPA','#fff2cf','#c95f0a')},
{id:'aass', navn:'Aass Pilsner', alk:4.5, bg:'#0e3b30', m:.35, t:'#d9c07a', f:aass('PILSNER','#e0c069','#3d7461')},
{id:'aass-fatol', navn:'Aass Fatøl', alk:4.5, bg:'#14305c', m:.35, t:'#b9cdec', f:aass('FATØL','#9fc0ee','#3c5f95')},
{id:'aass-lite', navn:'Aass Lite', alk:4.5, bg:'#1a1a1a', m:.35, t:'#eee', f:aass('LITE','#ef7a32','#8b8b88')},
{id:'aass-halling', navn:'Aass Halling', alk:4.5, bg:'#b01a20', m:.35, t:'#f6e3c0', f:aass('HALLING','#f2c14e','#5fa3b8')},
{id:'schous', navn:'Schous Pils', alk:4.7, bg:'#c8202e', m:.25, t:'#fff', u:c => belte(c, 690, 110, '#f5f1ea'), f:schous('PILS','#fff')},
{id:'schous-lite', navn:'Schous Lite', alk:4.5, bg:'#f5f2ec', m:.2, t:'#c8202e', u:c => belte(c, 690, 110, '#c8202e'), f:schous('LITE','#c8202e')},
{id:'mack', navn:'Mack Pilsner', alk:4.7, bg:grad('#f3d36b','#dba827'), m:.6, t:'#17336b', u:c => { belte(c, 560, 240, '#17336b'); belte(c, 552, 8, '#fff'); }, f:c => { el(c, 0, 330, 176, 150, '#fff', '#b3121d', 10); T(c, 'Mack', 322, 168, 'K', '#b3121d', {w:300, rot:-.06}); bue(c, 'TROMSØ', 0, 330, 112, 30, 'O', '#17336b', true); T(c, 'PILSNER', 640, 76, 'O', '#fff', {sp:4, w:280}); T(c, 'SIDEN 1877', 216, 26, 'O', '#17336b', {sp:3}); }},
{id:'arctic', navn:'Mack Arctic Beer', alk:4.7, bg:grad('#0b2f63','#2f7fc4','#dff0fa'), m:.5, t:'#0b2f63', u:c => { fjell(c, 620, 230, 21, '#9fd0ee', '#fff'); fjell(c, 760, 160, 44, '#fff'); }, f:c => { T(c, 'ARCTIC', 210, 128, 'A', '#fff', {w:310, sp:4}); T(c, 'BEER', 316, 66, 'O', '#fff', {sp:16}); sti(c, bjorn, 0, 640, 1.5, '#fff', '#0b2f63', 4); T(c, 'Mack', 104, 54, 'K', '#fff'); }},
{id:'isbjorn', navn:'Isbjørn', alk:4.5, bg:'#1f97e0', m:.3, t:'#fff', f:isbjorn('#fff','#fff','Lys pilsner')},
{id:'isbjorn-lite', navn:'Isbjørn Lite', alk:4.5, bg:'#f2f6f8', m:.3, t:'#1f97e0', f:isbjorn('#1f97e0','#1b6fb5','LITE')},
{id:'isbjorn-fatol', navn:'Isbjørn Fatøl Lite', alk:4.5, bg:'#161f4a', m:.35, t:'#c6a24a', f:isbjorn('#c6a24a','#e9e4d2','FATØL LITE')},
{id:'nordlandspils', navn:'Nordlandspils', alk:4.7, bg:'#f6f4ee', m:.25, t:'#b0202a', f:c => { re(c, -60, 150, 120, 46, '#b0202a', '#c9a045', 5, 22); T(c, '1897', 174, 32, 'D', '#fff'); T(c, 'NORDLANDS', 268, 96, 'R', '#b0202a', {w:346}); T(c, 'Pils', 362, 110, 'P', '#1d1d1d'); sti(c, 'M-60-120C0-140 60-130 84-112C96-60 90-10 74 20C30 4-20 4-58 18C-44-30-44-80-60-120Z', 0, 560, 1, '#b0392a', '#6b1c12', 4); for (const x of [-26, 8, 42]) sti(c, 'M0-126Q16-60 0 10', x, 560, 1, null, '#e9c99a', 5); sti(c, 'M-150-30C-150 20-110 50 0 50C100 50 140 20 150-40C160-20 150 70 90 80H-90C-140 76-166 10-150-30Z', 0, 600, 1, '#7a4a22', '#3b210c', 4); sti(c, 'M-190 0Q-160-22-130 0T-70 0T-10 0T50 0T110 0T190 0V34H-190Z', 0, 680, 1, '#2c6e9b'); }},
{id:'borg', navn:'Borg Pilsner', alk:4.7, bg:grad('#14406e','#0c2c52'), m:.45, t:'#f0d98c', f:c => { skjold(c, 0, 360, 3.1, '#f4ecd2', '#d9b04c', 3.5); sti(c, 'M-70 50V-50H-50V-34H-36V-50H-16V-10H16V-50H36V-34H50V-50H70V50H18V22A18 18 0 0 0-18 22V50Z', 0, 268, 1.15, '#a8231f'); T(c, 'Borg', 400, 128, 'U', '#14263f', {w:260}); T(c, 'PILSNER', 478, 38, 'O', '#a8231f', {sp:4}); T(c, 'SARPSBORG', 664, 40, 'O', '#f0d98c', {sp:6}); }},
{id:'dahls', navn:'Dahls Pils', alk:4.7, bg:grad('#a81722','#c5222d','#86101a'), m:.45, t:'#f3dc9a', f:c => { el(c, 0, 350, 172, 190, '#f7efd9', '#d8b04a', 12); krone(c, 0, 226, .9, '#b58a24'); T(c, 'Dahls', 340, 140, 'L', '#a81722', {w:290}); T(c, 'PILS', 436, 62, 'D', '#1f1a14', {sp:10}); bue(c, 'TRONDHEIM', 0, 340, 168, 26, 'O', '#1f1a14', true); T(c, 'SIDEN 1856', 620, 38, 'O', '#f3dc9a', {sp:5}); }},
{id:'tou', navn:'Tou Pilsner', alk:4.7, bg:grad('#123f8c','#0b2b66'), m:.45, t:'#ffd23d', f:c => { el(c, 0, 340, 164, 164, '#ffd23d'); el(c, 0, 340, 148, 148, '#123f8c'); T(c, 'TOU', 346, 176, 'X', '#fff', {w:250, kant:'#0b2b66'}); bue(c, 'STAVANGER', 0, 340, 116, 30, 'O', '#ffd23d', true); T(c, 'PILSNER', 590, 78, 'O', '#ffd23d', {sp:4, w:280}); }},
{id:'cb', navn:'CB Pils', alk:4.7, bg:grad('#f8f6ef','#eee6cf'), m:.35, t:'#0f3f7d', u:c => { belte(c, 600, 200, '#0f3f7d'); belte(c, 588, 8, '#d6a935'); }, f:c => { krone(c, 0, 190, 1.1, '#d6a935'); T(c, 'CB', 372, 260, 'F', '#0f3f7d', {w:300}); T(c, 'KRISTIANSAND', 540, 36, 'O', '#0f3f7d', {sp:5}); T(c, 'PILS', 674, 84, 'O', '#fff', {sp:8}); }},
{id:'bare', navn:'BARE Øl', alk:4.7, bg:'#b9bec1', m:.85, t:'#3b4044', f:c => { T(c, 'BARE', 260, 150, 'X', '#22262a', {w:320}); T(c, 'ØL', 390, 150, 'X', '#7d858a', {w:320}); T(c, '0,5 L', 510, 84, 'X', '#4a5055'); T(c, '4,7 %', 596, 84, 'X', '#4a5055'); }},
{id:'lervig', navn:'Lervig Pilsner', alk:4.7, bg:'#f4f7f8', m:.25, t:'#16335a', u:c => { fjell(c, 560, 190, 12, '#a9d3e8'); fjell(c, 690, 230, 33, '#3f8fc0', '#eaf6fb'); fjell(c, 800, 180, 8, '#16507f'); }, f:lervig('PILSNER','#16243c')},
{id:'lervig-lite', navn:'Lervig Lite', alk:4.5, bg:grad('#0d4b8c','#58aee0'), m:.3, t:'#16243c', u:c => { fjell(c, 660, 250, 60, '#fff'); fjell(c, 700, 220, 60, '#16243c', '#fff'); fjell(c, 800, 190, 19, '#fff'); }, f:lervig('LITE','#fff')},
{id:'lervig-hazy', navn:'Lervig Magic Clouds', alk:3.4, bg:grad('#9fc6e8','#e6d9f2','#f8e28a'), m:.2, t:'#3b2a66', u:c => { [['#7b5bb0',640],['#e5679a',700],['#f09a3e',760]].forEach(([f, y], k) => { for (let i = 0; i < 16; i++) el(c, i * 64 + k * 20 + 16, y + (i % 3) * 14, 50, 50, f, '#3b2a66', 4); belte(c, y + 30, 200, f); }); }, f:lervig('Magic Clouds','#2a2350')},
{id:'nogneo', navn:'Nøgne Ø', alk:4.7, bg:'#f3f2ee', m:.2, t:'#1b1b1b', u:c => belte(c, 620, 180, '#1b1b1b'), f:c => { el(c, 0, 330, 112, 150, null, '#1b1b1b', 46); sti(c, 'M-130 170L130-170', 0, 330, 1, null, '#1b1b1b', 36); T(c, 'NØGNE Ø', 570, 58, 'X', '#1b1b1b', {w:300}); T(c, 'DET KOMPROMISSLØSE BRYGGERI', 680, 30, 'N', '#f3f2ee', {w:300, sp:2}); }},
{id:'7fjell', navn:'7 Fjell', alk:4.7, bg:'#1d2a2d', m:.3, t:'#f2b134', u:c => { fjell(c, 720, 210, 9, '#33575a'); fjell(c, 800, 170, 71, '#f2b134'); }, f:c => { T(c, '7', 270, 320, 'A', '#f2b134'); T(c, 'FJELL', 500, 104, 'A', '#fff', {sp:8, kant:'#1d2a2d'}); T(c, 'BERGEN', 592, 32, 'O', '#fff', {sp:8, kant:'#1d2a2d'}); }},
{id:'aegir', navn:'Ægir IPA', alk:4.7, bg:grad('#3b1b12','#6b2a17'), m:.35, t:'#e6b35a', f:c => { el(c, 0, 320, 166, 166, '#e6b35a'); el(c, 0, 320, 150, 150, '#2a120b'); for (let i = 0; i < 8; i++) { c.save(); c.translate(0, 320); c.rotate(i * Math.PI / 4); sti(c, 'M-10-146L0-112L10-146M0-112V-96', 0, 0, 1, null, '#e6b35a', 6); c.restore(); } T(c, 'Æ', 322, 150, 'C', '#e6b35a'); T(c, 'ÆGIR', 558, 110, 'C', '#e6b35a', {w:300}); T(c, 'FLÅM · INDIA PALE ALE', 640, 32, 'O', '#fff', {w:290, sp:2}); }},
{id:'munkholm', navn:'Munkholm', alk:0, bg:grad('#1a57a5','#0d3673'), m:.45, t:'#f4dc8f', f:c => { el(c, 0, 350, 176, 178, '#f7f2e2', '#d9b24d', 11); sti(c, 'M-120 30H120V4H74V-26H44V-60L0-92L-44-60V-26H-74V4H-120Z', 0, 276, .95, '#0d3673'); T(c, 'Munkholm', 360, 104, 'L', '#b5202a', {w:310}); T(c, 'ALKOHOLFRI', 436, 42, 'O', '#0d3673', {sp:3}); T(c, '0,0 %', 622, 72, 'O', '#f4dc8f'); }},
/* Utenlandske */
{id:'carlsberg', navn:'Carlsberg', land:'Danmark', alk:4.5, bg:grad('#0c7a43','#06653a'), m:.4, t:'#fff', f:c => { krone(c, 0, 178, .8, '#9fd18b'); T(c, 'Carlsberg', 330, 144, 'L', '#fff', {w:350, rot:-.05}); sti(c, 'M-60 0C-20 26 60 22 108-14C70 46-30 46-60 0Z', 20, 410, 1, '#fff'); T(c, 'PILSNER', 516, 56, 'O', '#a4d65e', {sp:8}); T(c, 'KØBENHAVN 1847', 590, 28, 'O', '#fff', {sp:4}); }},
{id:'tuborg', navn:'Tuborg Grøn', land:'Danmark', alk:4.6, bg:grad('#58a530','#3f8d27'), m:.5, t:'#fff', f:c => { el(c, 0, 380, 178, 178, '#fff'); el(c, 0, 380, 166, 166, null, '#2a3a8f', 7); el(c, 0, 380, 104, 104, '#8cc63f'); bue(c, 'COPENHAGEN', 0, 380, 134, 32, 'O', '#3f8d27'); bue(c, 'GREEN', 0, 380, 134, 32, 'O', '#3f8d27', true); krone(c, 0, 186, .7, '#2a3a8f'); c.save(); c.translate(0, 380); c.rotate(-.5); re(c, -190, -50, 380, 100, '#2a3a8f', '#fff', 8, 12); c.restore(); T(c, 'TUBORG', 382, 92, 'B', '#fff', {w:330, rot:-.5}); T(c, '1880', 620, 44, 'B', '#2a3a8f'); }},
{id:'tuborg-classic', navn:'Tuborg Classic', land:'Danmark', alk:4.6, bg:grad('#2f7d33','#1d5a28'), m:.5, t:'#f0dfae', u:c => { belte(c, 0, 84, '#a51c22'); belte(c, 84, 6, '#d9b65c'); }, f:c => { krone(c, 0, 176, 1.05, '#e0c27a'); el(c, 0, 390, 158, 184, '#a51c22', '#e0c27a', 9); el(c, 0, 390, 124, 148, '#171310', '#e0c27a', 5); bue(c, 'TUBORG', 0, 384, 152, 42, 'B', '#f0dfae', false, 8); bue(c, 'SIDEN 1880', 0, 396, 151, 25, 'O', '#f0dfae', true); T(c, 'Classic', 390, 150, 'L', '#171310', {w:340, rot:-.14, kant:'#171310', kb:34}); T(c, 'Classic', 390, 150, 'L', '#f6ead0', {w:340, rot:-.14}); T(c, 'THE ORIGINAL', 628, 40, 'D', '#f0dfae', {w:280, sp:4}); }},
{id:'royal', navn:'Royal Pilsner', land:'Danmark', alk:4.6, bg:grad('#0c4a33','#159a4c','#0e6a3a'), m:.5, t:'#fff', f:royal('PILSNER','#8fe08a')},
{id:'royal-export', navn:'Royal Export', land:'Danmark', alk:5.8, bg:grad('#1b2740','#0f182b'), m:.5, t:'#fff', u:c => { belte(c, 0, 70, '#a81f2b'); belte(c, 730, 70, '#a81f2b'); }, f:royal('EXPORT','#7fc4e8')},
{id:'heineken', navn:'Heineken', land:'Nederland', alk:5, bg:grad('#1f8a2e','#136b22'), m:.6, t:'#fff', f:c => { bue(c, 'PREMIUM QUALITY', 0, 420, 250, 26, 'O', '#d9e8d0', false, 4); stjerne(c, 0, 290, 112, '#e2231a', 5, .42, '#fff', 9); re(c, -256, 404, 512, 118, '#0c3f17'); T(c, 'Heineken', 460, 106, 'B', '#fff', {w:340}); T(c, 'LAGER BEER', 580, 38, 'O', '#fff', {sp:6}); T(c, 'EST. 1873', 634, 28, 'O', '#d9e8d0', {sp:4}); }},
{id:'pripps', navn:'Pripps Blå', land:'Sverige', alk:4.7, bg:grad('#0a5cb4','#0a478f'), m:.45, t:'#fff', u:c => { for (const y of [560, 590, 620]) { c.beginPath(); for (let x = 0; x <= B; x += 8) c.lineTo(x, y + Math.sin(x / B * Math.PI * 16) * 10); mal(c, null, '#bfe0ff', 8); } }, f:c => { sti(c, 'M0-110V90M0-110C70-60 84 20 78 80H10ZM-10-80C-50-20-66 40-66 80H-10Z', 0, 220, .8, '#fff', '#fff', 5); T(c, 'PRIPPS', 370, 104, 'X', '#fff', {w:310}); T(c, 'BLÅ', 472, 110, 'X', '#ffd34d'); }},
{id:'norrlands', navn:'Norrlands Guld', land:'Sverige', alk:4.7, bg:grad('#d9ad45','#e9c767','#c6962c'), m:.75, t:'#f1d37a', u:c => { fjell(c, 590, 130, 15, '#8fb7d6'); fjell(c, 640, 120, 27, '#12284f'); belte(c, 620, 180, '#12284f'); }, f:c => { skjold(c, 0, 196, .95, '#1d4b9b', '#fff', 7); krone(c, 0, 190, .5, '#f1d37a'); T(c, 'NORRLANDS', 320, 92, 'F', '#c11f26', {w:340, kant:'#fff'}); T(c, 'GULD', 424, 128, 'F', '#c11f26', {w:300, kant:'#fff'}); T(c, 'LAGER', 690, 40, 'O', '#f1d37a', {sp:12}); }},
{id:'mariestads', navn:'Mariestads', land:'Sverige', alk:5.3, bg:grad('#16301f','#0d2216'), m:.4, t:'#d9b65c', f:c => { el(c, 0, 340, 174, 200, '#f3e9cf', '#d9b65c', 10); sti(c, 'M-60 60V-20H-22V-70L0-130L22-70V-20H60V60Z', 0, 256, .85, '#16301f'); T(c, 'Mariestads', 366, 104, 'U', '#9b1c1f', {w:310}); T(c, 'EXPORT', 444, 44, 'D', '#16301f', {sp:6}); T(c, 'SEDAN 1848', 620, 36, 'D', '#d9b65c', {sp:4}); }},
{id:'falcon', navn:'Falcon', land:'Sverige', alk:5.2, bg:grad('#e9eef0','#bfc8cd'), m:.75, t:'#14306b', u:c => belte(c, 590, 210, '#14306b'), f:c => { sti(c, 'M0-30C-30-76-110-92-176-70C-130-56-110-40-92-22C-70-2-40 6-22 10L-34 60L0 44L34 60L22 10C40 6 70-2 92-22C110-40 130-56 176-70C110-92 30-76 0-30Z', 0, 250, 1, '#c8991f'); T(c, 'FALCON', 430, 116, 'F', '#14306b', {w:340}); T(c, 'BAYERSKT', 680, 48, 'O', '#fff', {sp:6}); }},
{id:'corona', navn:'Corona Extra', land:'Mexico', alk:4.5, bg:grad('#fdfcf7','#f4ecd0'), m:.3, t:'#fff', u:c => { belte(c, 520, 280, '#14245c'); belte(c, 510, 8, '#e0a51d'); }, f:c => { T(c, 'Corona', 270, 140, 'U', '#14245c', {w:340}); T(c, 'Extra', 372, 84, 'P', '#14245c'); krone(c, 0, 452, 1, '#e0a51d'); el(c, 0, 606, 76, 76, '#e0a51d', '#fff', 5); T(c, 'LA CERVEZA', 592, 25, 'O', '#14245c', {w:130}); T(c, 'MÁS FINA', 624, 25, 'O', '#14245c', {w:120}); }},
{id:'modelo', navn:'Modelo Especial', land:'Mexico', alk:4.5, bg:grad('#e7c15b','#c9982e'), m:.8, t:'#12264f', f:c => { skjold(c, 0, 340, 2.9, '#f8f3e2', '#12264f', 4); T(c, 'Modelo', 320, 118, 'U', '#12264f', {w:270}); T(c, 'ESPECIAL', 404, 44, 'D', '#a8212a', {w:220}); krone(c, 0, 226, .7, '#c9982e'); T(c, 'CERVEZA', 640, 54, 'D', '#12264f', {sp:5}); }},
{id:'desperados', navn:'Desperados', land:'Frankrike', alk:5.9, bg:grad('#f6c518','#ea9e10'), m:.55, t:'#8f1313', u:c => { for (let i = 0; i < 16; i++) sti(c, 'M0 0L32-60L64 0Z', i * 64, 800, 1, i % 2 ? '#b3191c' : '#1a6b3a'); }, f:c => { sti(c, 'M-160 60C-170-110 170-110 160 60C120 20-120 20-160 60Z', 0, 250, 1, '#b3191c'); T(c, 'Desperados', 380, 130, 'Y', '#8f1313', {w:350, rot:-.1, kant:'#fff'}); T(c, 'TEQUILA FLAVOUR', 520, 38, 'O', '#1a4d2b', {w:280, sp:3}); }},
{id:'budweiser', navn:'Budweiser', land:'USA', alk:5, bg:'#c8102e', m:.5, t:'#fff', f:c => { re(c, -190, 130, 380, 170, '#fff', '#12306b', 7, 14); krone(c, 0, 190, .8, '#c8102e'); T(c, 'GENUINE', 268, 34, 'O', '#12306b', {sp:7}); sti(c, 'M-180-60L180-60L90 0L180 60H-180L-90 0Z', 0, 426, 1, '#12306b', '#fff', 7); T(c, 'Budweiser', 424, 116, 'P', '#fff', {w:330, kant:'#c8102e', kb:22}); T(c, 'KING OF BEERS', 590, 48, 'D', '#fff', {w:310}); }},
{id:'coors', navn:'Coors Light', land:'USA', alk:4, bg:grad('#e5eaed','#b7c1c8'), m:.9, t:'#1c3f7c', u:c => { fjell(c, 560, 260, 40, '#7fa9cf', '#fff'); fjell(c, 800, 190, 14, '#1c3f7c'); }, f:c => { T(c, 'Coors', 232, 156, 'P', '#c11f2b', {w:320, kant:'#fff'}); T(c, 'LIGHT', 610, 84, 'O', '#fff', {sp:10, kant:'#1c3f7c'}); }},
{id:'miller', navn:'Miller', land:'USA', alk:4.7, bg:grad('#16120e','#2b2117'), m:.55, t:'#e0b04a', f:c => { re(c, -170, 200, 340, 230, '#e0b04a', null, 0, 10); re(c, -160, 210, 320, 210, '#16120e', null, 0, 6); T(c, 'Miller', 282, 132, 'P', '#fff', {w:280}); T(c, 'GENUINE DRAFT', 384, 42, 'O', '#e0b04a', {w:280}); sti(c, 'M0-50C20-30 60-26 90-44C76 0 40 20 10 20L0 60L-10 20C-40 20-76 0-90-44C-60-26-20-30 0-50Z', 0, 520, 1, '#e0b04a'); }},
{id:'brooklyn', navn:'Brooklyn Lager', land:'USA', alk:5.2, bg:'#0f4d3c', m:.3, t:'#f6ecd2', f:c => { el(c, 0, 350, 178, 178, '#f6ecd2'); el(c, 0, 350, 160, 160, '#0f4d3c'); T(c, 'B', 350, 290, 'P', '#f6ecd2'); T(c, 'BROOKLYN', 590, 64, 'D', '#f6ecd2', {w:320, sp:3}); T(c, 'LAGER', 660, 46, 'O', '#e9a33b', {sp:10}); }},
{id:'guinness', navn:'Guinness', land:'Irland', alk:4.2, bg:'#15110f', m:.35, t:'#e7d9b0', u:c => { belte(c, 0, 92, '#efe3c4'); belte(c, 92, 6, '#c79a3b'); }, f:c => { sti(c, 'M-60 90C-90 0-70-80-40-110C-10-90 40-110 66-60C80-20 60 40-30 96Z', 0, 250, 1, null, '#d1a345', 13); for (let i = 0; i < 7; i++) sti(c, `M${-44 + i * 16} ${-84 + i * 4}L${-44 + i * 13} ${80 - i * 16}`, 0, 250, 1, null, '#d1a345', 4); T(c, 'GUINNESS', 446, 92, 'D', '#fff', {w:340, sp:2}); T(c, 'DRAUGHT', 526, 42, 'O', '#d1a345', {sp:10}); T(c, 'Arthur Guinness', 612, 50, 'P', '#b52025', {w:280}); }},
{id:'kilkenny', navn:'Kilkenny', land:'Irland', alk:4.3, bg:grad('#8f1a1f','#5f0e14'), m:.4, t:'#ecd9a0', f:c => { el(c, 0, 350, 172, 130, '#ecd9a0'); el(c, 0, 350, 160, 118, '#1c1210'); T(c, 'Kilkenny', 350, 112, 'U', '#ecd9a0', {w:290}); T(c, 'IRISH CREAM ALE', 556, 46, 'D', '#ecd9a0', {w:300}); sti(c, 'M0 0C-30-34-50 6-4 8C-44 14-26 52 0 14C26 52 44 14 4 8C50 6 30-34 0 0Z', 0, 166, 1.1, '#5a9a4a'); }},
{id:'punkipa', navn:'BrewDog Punk IPA', land:'Skottland', alk:5.4, bg:'#22a7dc', m:.3, t:'#fff', f:c => { sti(c, 'M-60-70L-20-40H30L60-80L70-10C70 40 30 70 0 70C-40 70-76 30-60-70Z', 0, 210, .95, '#fff'); el(c, -22, 196, 8, 8, '#22a7dc'); el(c, 30, 192, 8, 8, '#22a7dc'); sti(c, 'M-8 30H18L5 44Z', 0, 200, 1, '#22a7dc'); T(c, 'PUNK', 380, 168, 'A', '#fff', {w:310, sp:4}); T(c, 'IPA', 534, 150, 'A', '#15304a', {w:300, sp:10}); T(c, 'BREWDOG', 644, 48, 'O', '#fff', {sp:8}); }},
{id:'fosters', navn:"Foster's", land:'Australia', alk:4, bg:grad('#16479b','#0d2f70'), m:.55, t:'#f2c94c', f:c => { el(c, 0, 340, 160, 190, null, '#f2c94c', 9); T(c, 'F', 330, 330, 'P', '#d8232f', {kant:'#fff', kb:14}); re(c, -190, 500, 380, 104, '#d8232f', '#fff', 6, 8); T(c, "FOSTER'S", 554, 82, 'X', '#fff', {w:340}); T(c, 'LAGER', 654, 42, 'O', '#f2c94c', {sp:10}); }},
{id:'stella', navn:'Stella Artois', land:'Belgia', alk:5, bg:grad('#fbfaf6','#ece7da'), m:.35, t:'#b3131f', u:c => { belte(c, 650, 150, '#b3131f'); belte(c, 640, 7, '#c79d3e'); }, f:c => { sti(c, 'M-176-90H176V60C176 90 120 90 90 110H-90C-120 90-176 90-176 60Z', 0, 390, 1, '#b3131f', '#c79d3e', 9); T(c, 'STELLA', 352, 100, 'F', '#fff', {w:310, sp:2}); T(c, 'ARTOIS', 440, 78, 'F', '#fff', {w:270, sp:2}); sti(c, 'M-16-40H16L10-10C40-14 44 20 14 22V44H-14V22C-44 20-40-14-10-10Z', 0, 210, 1.3, '#c79d3e'); T(c, 'ANNO 1366', 560, 38, 'D', '#b3131f', {sp:3}); T(c, 'LEUVEN', 704, 40, 'D', '#fff', {sp:8}); }},
{id:'hoegaarden', navn:'Hoegaarden', land:'Belgia', alk:4.9, bg:grad('#fdfdfb','#dfe8f0'), m:.35, t:'#1d4a93', f:c => { skjold(c, 0, 260, 1.9, '#1d4a93', '#c9a548', 5); sti(c, 'M-14-60H14V-10H50V14H14V60H-14V14H-50V-10H-14Z', 0, 250, 1.1, '#c9a548'); T(c, 'Hoegaarden', 480, 100, 'D', '#1d4a93', {w:346}); T(c, 'WIT · BLANCHE', 560, 42, 'O', '#c0902a', {sp:5}); T(c, 'ANNO 1445', 626, 32, 'D', '#1d4a93', {sp:3}); }},
{id:'leffe', navn:'Leffe Blonde', land:'Belgia', alk:6.6, bg:grad('#e9bf55','#b9801f'), m:.65, t:'#4a1a12', f:c => { sti(c, 'M-170 190V-60A170 170 0 0 1 170-60V190Z', 0, 380, 1, '#fbf3dc', '#7b1f1a', 9); sti(c, 'M-90 70V-10H-50V-60L-30-90L-10-60V-10H10V-60L30-90L50-60V-10H90V70Z', 0, 290, 1.1, '#b9801f'); T(c, 'Leffe', 440, 142, 'U', '#7b1f1a', {w:260}); T(c, 'BLONDE', 534, 44, 'D', '#4a1a12', {sp:6}); T(c, 'ANNO 1240', 640, 38, 'D', '#4a1a12', {sp:4}); }},
{id:'blanc1664', navn:'1664 Blanc', land:'Frankrike', alk:5, bg:grad('#1f49b6','#15368f'), m:.5, t:'#fff', f:c => { sti(c, 'M-170-150L0-60L170-150V-60L70 0L170 60V150L0 60L-170 150V60L-70 0L-170-60Z', 0, 360, 1, '#d6303a'); el(c, 0, 360, 138, 96, '#fff', '#15368f', 6); T(c, '1664', 362, 132, 'P', '#15368f', {w:240}); T(c, 'BLANC', 190, 70, 'D', '#fff', {sp:8}); T(c, 'KRONENBOURG', 590, 44, 'D', '#fff', {w:310, sp:3}); }},
{id:'grolsch', navn:'Grolsch', land:'Nederland', alk:5, bg:grad('#11713f','#0a5430'), m:.5, t:'#fff', f:c => { re(c, -180, 200, 360, 250, '#fff', '#c9a548', 7, 125); T(c, 'Grolsch', 320, 132, 'U', '#0a5430', {w:310}); T(c, '1615', 408, 40, 'D', '#b3202a', {sp:6}); T(c, 'PREMIUM PILSNER', 540, 44, 'O', '#fff', {w:310, sp:3}); humle(c, 0, 630, .9, '#9fce6a', '#0a5430'); }},
{id:'amstel', navn:'Amstel', land:'Nederland', alk:5, bg:grad('#f4e3b0','#dcb455'), m:.6, t:'#b3151d', f:c => { el(c, 0, 360, 176, 176, '#fff'); el(c, 0, 360, 164, 164, null, '#b3151d', 7); c.save(); c.beginPath(); c.arc(0, 360, 156, 0, 7); c.clip(); re(c, -170, 200, 340, 110, '#b3151d'); re(c, -170, 410, 340, 110, '#1b1b1b'); c.restore(); T(c, 'Amstel', 358, 112, 'F', '#1b1b1b', {w:286}); bue(c, 'AMSTERDAM', 0, 360, 124, 32, 'O', '#fff'); T(c, '1870', 462, 46, 'O', '#fff'); T(c, 'BIER', 630, 64, 'O', '#b3151d', {sp:12}); }},
{id:'becks', navn:"Beck's", land:'Tyskland', alk:4.9, bg:grad('#0c6a3c','#084c2b'), m:.5, t:'#e9eef0', f:c => { el(c, 0, 350, 182, 138, '#dfe5e8', '#b9c2c8', 6); skjold(c, 0, 296, .78, '#c3202b', '#fff', 7); sti(c, 'M-8-34H8V10A18 18 0 1 1-8 10Z', 0, 290, 1, '#fff'); T(c, "Beck's", 400, 112, 'D', '#111', {w:280}); T(c, 'BREMEN', 556, 44, 'D', '#e9eef0', {sp:10}); T(c, 'PILSNER', 618, 40, 'O', '#e9eef0', {sp:6}); }},
{id:'erdinger', navn:'Erdinger Weissbier', land:'Tyskland', alk:5.3, bg:grad('#f6edd0','#e6cf8f'), m:.5, t:'#1e3a7a', f:c => { el(c, 0, 320, 168, 168, '#1e3a7a', '#c69c35', 11); aks(c, 320, 128, '#e9c65e', 1, 10); T(c, 'E', 310, 190, 'U', '#fff'); re(c, -184, 430, 368, 96, '#b3202a', '#c69c35', 6, 8); T(c, 'ERDINGER', 480, 78, 'D', '#fff', {w:330}); T(c, 'Weißbier', 590, 78, 'U', '#1e3a7a', {w:300}); }},
{id:'paulaner', navn:'Paulaner', land:'Tyskland', alk:5.5, bg:grad('#f0c64c','#d79a1b'), m:.6, t:'#10326d', u:c => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) sti(c, 'M0-40L32 0L0 40L-32 0Z', i * 64 + j * 32, 690 + j * 40, 1, j ? '#fff' : '#1f63b5'); }, f:c => { el(c, 0, 290, 142, 142, '#10326d', '#fff', 8); sti(c, 'M-54 90C-64 20-40-20-34-50C-30-92 30-92 34-50C40-20 64 20 54 90Z', 0, 290, 1, '#6a4526'); el(c, 0, 250, 24, 30, '#e9bd94'); sti(c, 'M-22 0C-20 40 20 40 22 0Z', 0, 262, 1, '#8a6a48'); T(c, 'PAULANER', 484, 84, 'D', '#10326d', {w:340}); T(c, 'MÜNCHEN', 560, 40, 'O', '#a3201f', {sp:8}); }},
{id:'weihenstephaner', navn:'Weihenstephaner', land:'Tyskland', alk:5.4, bg:grad('#17469a','#0e2f70'), m:.45, t:'#e9cc79', f:c => { skjold(c, 0, 290, 2.2, '#fff', '#e9cc79', 5); krone(c, 0, 210, .8, '#c69c35'); for (const s of [-1, 1]) sti(c, lovfot, s * 48, 310, [s * .5, .7], '#c69c35'); T(c, '1040', 384, 44, 'D', '#0e2f70'); T(c, 'Weihenstephaner', 534, 90, 'U', '#fff', {w:346}); T(c, 'HEFEWEISSBIER', 610, 40, 'O', '#e9cc79', {w:300, sp:3}); }},
{id:'urquell', navn:'Pilsner Urquell', land:'Tsjekkia', alk:4.4, bg:grad('#0f6a3a','#0a4d2a'), m:.45, t:'#e2c270', f:c => { el(c, 0, 340, 178, 200, '#f5ecd0', '#c9a24a', 10); sti(c, 'M-90 60V-40H-70V-60H-40V-40H-20V-10A20 20 0 0 1 20-10V-40H40V-60H70V-40H90V60Z', 0, 250, .85, '#b3262a'); T(c, 'Pilsner', 352, 100, 'P', '#0a4d2a', {w:280}); T(c, 'URQUELL', 430, 62, 'D', '#0a4d2a', {w:260, sp:2}); el(c, 0, 600, 56, 56, '#b3262a', '#8c1a1e', 6); T(c, '1842', 602, 38, 'D', '#f5ecd0'); }},
{id:'staropramen', navn:'Staropramen', land:'Tsjekkia', alk:5, bg:grad('#f6f3e9','#dcd3b8'), m:.5, t:'#b21f2a', u:c => belte(c, 600, 200, '#b21f2a'), f:c => { krone(c, 0, 190, 1, '#c69c35'); sti(c, 'M-188-54H188L170 0L188 54H-188L-170 0Z', 0, 350, 1, '#b21f2a', '#c69c35', 7); T(c, 'Staropramen', 350, 84, 'D', '#fff', {w:320}); T(c, 'PRAHA 1869', 470, 48, 'D', '#3a2a1a', {sp:3}); T(c, 'PREMIUM LAGER', 680, 42, 'O', '#fff', {w:300, sp:4}); }},
{id:'budvar', navn:'Budvar', land:'Tsjekkia', alk:5, bg:grad('#fbf9f2','#e9dfc0'), m:.45, t:'#a4161f', u:c => { belte(c, 640, 160, '#a4161f'); }, f:c => { re(c, -182, 250, 364, 190, '#a4161f', '#c69c35', 8, 12); T(c, 'Budweiser', 314, 96, 'P', '#fff', {w:320}); T(c, 'BUDVAR', 396, 70, 'D', '#f1d98d', {w:280, sp:3}); skjold(c, 0, 166, .8, '#c69c35', '#a4161f', 5); T(c, 'ČESKÉ BUDĚJOVICE', 540, 34, 'C', '#3a2a1a', {w:300}); }},
{id:'peroni', navn:'Peroni Nastro Azzurro', land:'Italia', alk:5, bg:grad('#f8fafc','#dbe3ea'), m:.5, t:'#173f8f', f:c => { sti(c, 'M-256-30L256-90V-10L-256 50Z', 0, 540, 1, '#173f8f'); re(c, -180, 220, 360, 130, '#fff', '#c59b3c', 7, 14); T(c, 'PERONI', 290, 110, 'D', '#c3202b', {w:320}); T(c, 'NASTRO', 410, 56, 'D', '#173f8f', {sp:6}); T(c, 'AZZURRO', 522, 64, 'D', '#fff', {rot:-.115, w:300, sp:3}); T(c, 'ROMA 1846', 640, 36, 'O', '#173f8f', {sp:5}); krone(c, 0, 168, .7, '#c59b3c'); }},
{id:'moretti', navn:'Birra Moretti', land:'Italia', alk:4.6, bg:grad('#0f4f8a','#0b3765'), m:.45, t:'#f1d48a', f:c => { re(c, -172, 130, 344, 390, '#f3dfa6', '#c69c35', 8, 20); el(c, 0, 262, 44, 54, '#e6b48c'); sti(c, 'M-90 0C-70-16-54-22-46-50C-30-70 30-70 46-50C54-22 70-16 90 0Z', 0, 240, 1, '#4f5a3a'); sti(c, 'M-44 0C-24-16 24-16 44 0C24 14-24 14-44 0Z', 0, 284, 1, '#8a8378'); sti(c, 'M-90 90C-80 10-40-4 0-4C40-4 80 10 90 90Z', 0, 322, 1, '#3f5a44'); sti(c, 'M60 0H100L94 60H66Z', -6, 340, 1, '#f0a91b', '#fff', 5); T(c, 'BIRRA', 440, 42, 'D', '#0b3765', {sp:8}); T(c, 'MORETTI', 588, 96, 'D', '#fff', {w:340}); T(c, "L'AUTENTICA", 664, 34, 'O', '#f1d48a', {sp:4}); }},
{id:'sanmiguel', navn:'San Miguel', land:'Spania', alk:5.4, bg:grad('#f3ecd6','#e5d9b6'), m:.4, t:'#0f5a37', u:c => { belte(c, 0, 90, '#0f5a37'); belte(c, 690, 110, '#0f5a37'); belte(c, 680, 6, '#c69c35'); }, f:c => { el(c, 0, 380, 180, 210, null, '#cdbb86', 7); T(c, 'San', 318, 110, 'P', '#0f5a37', {x:-70}); T(c, 'Miguel', 416, 130, 'P', '#b8202a', {w:320}); sti(c, 'M-10 0L-4-90H4L10 0L50 6V14H-50V6ZM-26-70H26V-60H-26Z', 0, 258, .9, '#c69c35'); T(c, 'ESPECIAL', 510, 42, 'D', '#0f5a37', {sp:6}); }},
{id:'estrella', navn:'Estrella Damm', land:'Spania', alk:4.6, bg:grad('#c01722','#d8242e','#9f0f19'), m:.55, t:'#f3d27a', f:c => { stjerne(c, 0, 240, 108, '#f3d27a', 5, .42); stjerne(c, 0, 240, 70, '#c01722', 5, .42); T(c, 'ESTRELLA', 420, 100, 'D', '#fff', {w:330}); T(c, 'DAMM', 520, 92, 'D', '#f3d27a', {sp:8, w:260}); T(c, 'BARCELONA 1876', 620, 34, 'O', '#fff', {sp:4}); }},
{id:'mythos', navn:'Mythos', land:'Hellas', alk:4.7, bg:grad('#1a7a48','#0e5932'), m:.5, t:'#fff', f:c => { re(c, -182, 260, 364, 170, '#fff', '#d3a93f', 8, 16); T(c, 'MYTHOS', 344, 104, 'C', '#0e5932', {w:320}); sti(c, hest, 0, 180, 1.1, '#d3a93f'); T(c, 'HELLENIC LAGER', 520, 42, 'O', '#fff', {w:300, sp:3}); }},
{id:'kilimanjaro', navn:'Kilimanjaro', land:'Tanzania', alk:4.5, bg:grad('#f8d23c','#eeb41c','#d9940f'), m:.55, t:'#14306b', u:c => { belte(c, 0, 72, '#14306b'); belte(c, 740, 60, '#14306b'); }, f:c => {
  const ramme = 'M-172 200V-20A172 172 0 0 1 172-20V200Z';
  sti(c, ramme, 0, 300, 1, '#1d62b8', '#fff', 16);
  c.save(); c.translate(0, 300); c.clip(new Path2D(ramme)); c.translate(0, -300);
  sti(c, 'M-190 210L-70 40Q-40 0-16 6Q0 12 18 4Q44 0 74 42L190 210Z', 0, 250, 1, '#6a4327');
  sti(c, 'M-84 60L-70 40Q-40 0-16 6Q0 12 18 4Q44 0 74 42L92 68L66 58L56 92L34 60L18 100L-2 62L-22 96L-38 58L-60 86Z', 0, 250, 1, '#fff'); c.restore();
  sti(c, ramme, 0, 300, 1, null, '#14306b', 5);
  sti(c, 'M-196-50Q0-84 196-50V54Q0 20-196 54Z', 0, 452, 1, '#c4161f', '#fff', 7);
  T(c, 'KILIMANJARO', 426, 84, 'D', '#fff', {w:344}); T(c, 'PREMIUM LAGER', 560, 44, 'O', '#c4161f', {w:290, sp:4});
  for (let i = -2; i < 3; i++) stjerne(c, i * 46, 622, 17, '#14306b'); T(c, 'TANZANIA', 684, 40, 'O', '#14306b', {sp:8}); }},
{id:'asahi', navn:'Asahi Super Dry', land:'Japan', alk:5.2, bg:grad('#eef1f3','#b9c1c7'), m:.95, t:'#1b1b1b', u:c => { belte(c, 640, 160, '#1b1b1b'); belte(c, 626, 7, '#c3202b'); }, f:c => { T(c, 'Asahi', 290, 166, 'X', '#c3202b', {w:320, skjev:.2}); T(c, 'SUPER', 430, 92, 'O', '#1b1b1b', {sp:4}); T(c, 'DRY', 536, 110, 'O', '#1b1b1b', {sp:8}); T(c, 'KARAKUCHI', 710, 42, 'O', '#e8e8e8', {sp:5}); }},
{id:'kirin', navn:'Kirin Ichiban', land:'Japan', alk:5, bg:grad('#fbf5e2','#f0dfae','#d9b65c'), m:.6, t:'#a3181d', u:c => { belte(c, 0, 74, '#c39a3a'); belte(c, 704, 96, '#a3181d'); belte(c, 694, 6, '#fff'); }, f:c => { el(c, 0, 236, 118, 118, '#fff8e4', '#c39a3a', 7); sti(c, hest, -4, 244, 1.25, '#c39a3a'); for (const q of ['M60-52C84-72 92-44 74-34C96-36 92-10 70-14','M-56-10C-92-24-96-58-70-66C-84-42-62-38-50-20']) sti(c, q, -4, 250, 1, null, '#c39a3a', 9); T(c, 'KIRIN', 418, 124, 'D', '#a3181d', {w:320, sp:4}); T(c, 'ICHIBAN', 522, 84, 'D', '#2a1a10', {w:310, sp:3}); T(c, 'FIRST PRESS BEER', 606, 36, 'O', '#a3181d', {w:300, sp:3}); T(c, 'LAGER', 752, 40, 'O', '#fff', {sp:10}); }},
{id:'sapporo', navn:'Sapporo', land:'Japan', alk:4.7, bg:grad('#f0f2f3','#bcc4c9'), m:.95, t:'#1b1b1b', u:c => belte(c, 690, 110, '#1b1b1b'), f:c => { stjerne(c, 0, 280, 132, '#d9a92f', 5, .5, '#1b1b1b', 6); T(c, 'SAPPORO', 480, 92, 'D', '#1b1b1b', {w:336}); T(c, 'PREMIUM BEER', 564, 40, 'O', '#a8842a', {sp:5}); T(c, '1876', 628, 34, 'D', '#1b1b1b', {sp:4}); }},
{id:'singha', navn:'Singha', land:'Thailand', alk:5, bg:grad('#fbf7e8','#efe0ae'), m:.5, t:'#173a7a', f:c => { el(c, 0, 290, 150, 150, null, '#c6972c', 9); katt(c, 0, 286, 1.15, '#e0b548', '#5a3a0c', '#c6972c'); re(c, -184, 440, 368, 110, '#173a7a', '#c6972c', 7, 10); T(c, 'SINGHA', 498, 94, 'D', '#fff', {w:320}); T(c, 'LAGER BEER', 614, 42, 'O', '#a3201f', {sp:6}); }},
{id:'chang', navn:'Chang', land:'Thailand', alk:5, bg:grad('#0e6b43','#0a4f31'), m:.45, t:'#e9c865', f:c => { for (const s of [-1, 1]) sti(c, elefant, s * 92, 290, [-s * 1.05, 1.05], '#fff'); sti(c, 'M0-60C-40-20-34 20-20 44H20C34 20 40-20 0-60Z', 0, 220, .8, '#e9c865'); T(c, 'Chang', 456, 156, 'D', '#e9c865', {w:330, kant:'#07381f'}); T(c, 'CLASSIC', 566, 46, 'O', '#fff', {sp:8}); }},
{id:'tiger', navn:'Tiger', land:'Singapore', alk:5, bg:grad('#1650a8','#0c3474'), m:.55, t:'#f6a01a', f:c => { el(c, 0, 320, 168, 168, '#fff', '#f6a01a', 10); katt(c, 0, 318, 1.5, '#f6a01a', '#1b1b1b'); T(c, 'Tiger', 556, 150, 'F', '#f6a01a', {w:320, kant:'#fff'}); T(c, 'LAGER BEER', 656, 38, 'O', '#fff', {sp:6}); }},
{id:'efes', navn:'Efes', land:'Tyrkia', alk:5, bg:grad('#1a57b0','#113c80'), m:.55, t:'#f0c64c', f:c => { re(c, -182, 220, 364, 250, '#fff', '#f0c64c', 9, 120); T(c, 'EFES', 338, 160, 'F', '#113c80', {w:280}); T(c, 'PILSENER', 428, 38, 'O', '#a3201f', {sp:5}); aks(c, 560, 70, '#f0c64c', 1, 7); }}
];

/* ---------- Oppslag ---------- */
const paaId = new Map(MERKER.map(m => [m.id, m]));
export const FARGER = ['#b3202a', '#e07a16', '#1f7a3f', '#1d5fb0', '#4b2a7b', '#1b1b1b', '#f4f1e8', '#c39a3a'];
const lys = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150; };
/** Merket til en registrert øl. Egne merker får en enkel etikett i fargen som er valgt. */
export function merkeFor(ol){
  if (paaId.has(ol.merke)) return paaId.get(ol.merke);
  const navn = String(ol.navn || 'Ukjent øl').slice(0, 30), farge = /^#[0-9a-f]{6}$/i.test(ol.farge) ? ol.farge : FARGER[0], id = 'eget:' + navn.toLowerCase() + farge;
  if (!paaId.has(id)) {
    const a = lys(farge) ? '#1b1b1b' : '#fff', ord = navn.split(/\s+/), linjer = ord.length < 2 ? ord : [ord[0], ord.slice(1).join(' ')];
    paaId.set(id, {id, navn, eget:true, farge, alk:null, bg:farge, m:.4, t:a, f:c => {
      re(c, -180, 190, 360, 330, null, a, 8, 16); re(c, -166, 204, 332, 302, null, a, 3, 8);
      linjer.forEach((l, i) => T(c, l.toUpperCase(), 356 + (i - (linjer.length - 1) / 2) * 112, 108, 'A', a, {w:290, sp:3})); humle(c, 0, 620, 1.1, a, farge);
    }});
  }
  return paaId.get(id);
}
const tall = n => String(n).replace('.', ',');
export const undertekst = m => m.eget ? 'Ditt eget merke' : [m.land || 'Norge', m.alk ? tall(m.alk) + ' %' : 'Alkoholfri'].join(', ');

/** Tegner hele etiketten. skala .5 holder til de små bildene i lista. */
export function etikett(m, skala = 1){
  const l = document.createElement('canvas'); l.width = B * skala; l.height = H * skala;
  const c = l.getContext('2d'); c.scale(skala, skala);
  if (Array.isArray(m.bg)) { const g = c.createLinearGradient(0, 0, 0, H); m.bg.forEach((f, i) => g.addColorStop(i / (m.bg.length - 1), f)); c.fillStyle = g; } else c.fillStyle = m.bg;
  c.fillRect(0, 0, B, H);
  m.u?.(c);
  for (const x of [256, 768]) { c.save(); c.translate(x, 0); m.f(c); c.restore(); }
  // Sidene. Den ene ligger over skjøten og tegnes derfor to ganger.
  for (const [x, strek] of [[0, 1], [B, 1], [512, 0]]) {
    c.save(); c.translate(x, 0);
    if (strek) {
      re(c, -42, 250, 84, 190, '#fff', null, 0, 4);
      let y = 262; for (const b of [3,6,2,4,7,3,2,6,4,2,5,3,7,2,4,3,6,2,5,3]) { if (y > 424) break; re(c, -32, y, 64, b, '#111'); y += b + 4; }
      T(c, 'PANT', 480, 32, 'O', m.t, {w:80}); T(c, '2 kr', 516, 32, 'O', m.t, {w:80});
    } else {
      T(c, '0,5 l', 300, 44, 'O', m.t, {w:84});
      if (m.alk != null) T(c, m.alk ? tall(m.alk) + ' %' : '0,0 %', 352, 36, 'O', m.t, {w:84});
      ['Vann, byggmalt,', 'humle og gjær.', 'Serveres kald.', 'Resirkuler boksen.'].forEach((s, i) => T(c, s, 404 + i * 24, 19, 'N', m.t, {w:110}));
    }
    c.restore();
  }
  return l;
}
