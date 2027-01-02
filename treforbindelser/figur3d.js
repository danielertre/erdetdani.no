/* =========================================================================
   Figur 3 i 3D – sjikt i riktig tykkelse, festemidler farget etter utnyttelse.
   Akser som i beregningen: X og Y i forbindelsesplanet, Z ut mot hodesiden.
   z = 0 er overflaten på hodesiden. Alle mål i mm.
   Mål, tall og piler tegnes på et 2D-lerret oppå, så de alltid er lesbare.
   ========================================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const FARGE = { mal: '#0d5c63', last: '#1c5fb8', moment: '#7a3db8', aksial: '#c75f00', kraft: '#1b2430', tekst: '#1b2430', svak: '#5d6b7b' };
const nf = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uf2 = u => isFinite(u) ? nf2.format(u) : '∞';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- fargeskala: rød betyr alltid over 1,0 ---------- */
const TRINN = [[.5, '#2f9e5f'], [.8, '#f0cb2e'], [1, '#ef8a1f']], ROD = '#cf2b24';
function ufFarge(u) {
  const c = new THREE.Color();
  if (!(u <= 1 + 1e-9)) return c.set(ROD);
  if (u <= TRINN[0][0]) return c.set(TRINN[0][1]);
  const i = u <= TRINN[1][0] ? 1 : 2, a = TRINN[i - 1], b = TRINN[i];
  const t = Math.min(1, (u - a[0]) / (b[0] - a[0])), A = new THREE.Color(a[1]).getRGB({}, THREE.SRGBColorSpace), B = new THREE.Color(b[1]).getRGB({}, THREE.SRGBColorSpace);
  return c.setRGB(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t, THREE.SRGBColorSpace);
}

/* ---------- geometri fra inndata ---------- */
function modell(inp, res) {
  const g = res.g, sf = res.sf, TT = inp.conn === 'TT', sub = inp.sub, ft = inp.fastener, d = sf.d;
  const sx = (g.nx - 1) * g.dx, sy = (g.ny - 1) * g.dy;
  const boltPlate = !TT && (ft === 'Bolt' || ft === 'Dowel');
  // utstrekning i plan er ikke inndata (unntatt e1/e2 for stålplaten), og er derfor skjematisk
  const px = boltPlate ? inp.plate.e1 : Math.max(g.dx * .5, 4 * d, 20), py = boltPlate ? inp.plate.e2 : Math.max(g.dy * .5, 4 * d, 20);
  const kx = TT ? Math.max(g.dx * .9, 40) : px + Math.max(.15 * (sx + 2 * px), 20), ky = TT ? Math.max(g.dy * .9, 40) : py + Math.max(.15 * (sy + 2 * py), 20);
  const ekstra = .22 * Math.max(sx + 2 * kx, sy + 2 * ky);
  const tre = (navn, z1, t, vinkel, nr) => ({ tre: true, navn, t, z1, z0: z1 - t, vinkel, nr, hx: sx / 2 + kx + (vinkel === 0 ? ekstra : 0), hy: sy / 2 + ky + (vinkel === 0 ? 0 : ekstra) });
  const stal = z1 => ({ tre: false, navn: 'Stål', t: inp.tsteel, z1, z0: z1 - inp.tsteel, hx: sx / 2 + px, hy: sy / 2 + py });
  const lag = [], a1 = +inp.gAlpha1, a2 = +inp.gAlpha2, L = inp.lpen;
  let start = 0, motsatt = null;
  if (TT) {
    lag.push(tre('Element 1', 0, inp.b1, a1, 1), tre('Element 2', -inp.b1, inp.b2, a2, 2));
    if (sub !== 'a') lag.push(tre('Element 1', -inp.b1 - inp.b2, inp.b1, a1, 1));
    if (sub === 'c') motsatt = -2 * inp.b1 - inp.b2;
  } else if (sub === 'a') {
    lag.push(stal(0), tre('Tre', -inp.tsteel, inp.b, a1, 1));
  } else if (sub === 'b') {
    const h = Math.max((inp.b - inp.tsteel) / 2, 1);
    lag.push(tre('Tre', 0, h, a1, 1), stal(-h), tre('Tre', -h - inp.tsteel, h, a1, 1));
    start = -(2 * h + inp.tsteel - L) / 2;
  } else {
    lag.push(stal(0), tre('Tre', -inp.tsteel, inp.b, a1, 1), stal(-inp.tsteel - inp.b));
    start = -(2 * inp.tsteel + inp.b - L) / 2;
  }
  const bunn = lag[lag.length - 1].z0;
  // (c) fra begge sider: når spissene overlapper, forskyves baksiden for at de ikke skal tegnes oppå hverandre
  const forskyv = motsatt !== null && 2 * L > -bunn ? 2.5 * d : 0;
  const hx = Math.max(...lag.map(l => l.hx)), hy = Math.max(...lag.map(l => l.hy));
  const pts = g.pts.map(p => ({ p, x: p.x - g.CR.x, y: p.y - g.CR.y }));
  const zs = [start, start - L, 0, bunn].concat(motsatt !== null ? [motsatt + L] : []);
  return { lag, pts, d, dh: sf.dh, ft, L, lef: sf.lef || L, start, motsatt, forskyv, bunn, hx, hy, zmax: Math.max(...zs), zmin: Math.min(...zs), px, py, boltPlate, g, inp };
}

/* ---------- teksturer ---------- */
function lerret(b, h, tegn) { const c = document.createElement('canvas'); c.width = b; c.height = h; tegn(c.getContext('2d'), b, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function fiber() {   // årer langs u, hele antall bølger så den kan gjentas uten skjøt
  return lerret(512, 256, (c, b, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, b, h);
    for (let i = 0; i < 26; i++) {
      const y = (i + .5 * Math.sin(i * 7.3)) * h / 26, a = 1.5 + 2 * Math.abs(Math.sin(i * 2.1)), f = i * 1.7;
      c.strokeStyle = `rgba(110,66,20,${.16 + .2 * Math.abs(Math.sin(i * 3.7))})`; c.lineWidth = 1 + 1.6 * Math.abs(Math.sin(i * 1.3));
      c.beginPath(); for (let x = 0; x <= b; x += 8) c.lineTo(x, y + a * Math.sin(x / b * 2 * Math.PI + f)); c.stroke();
    }
  });
}
function endeved() {
  return lerret(256, 256, (c, b, h) => {
    c.fillStyle = '#f1e2cb'; c.fillRect(0, 0, b, h); c.strokeStyle = 'rgba(110,66,20,.34)'; c.lineWidth = 2.4;
    for (let r = 12; r < 400; r += 15) { c.beginPath(); c.arc(b / 2, h * 1.25, r, 0, 7); c.stroke(); }
  });
}

/* ---------- visningen ---------- */
class Visning {
  constructor(boks) {
    this.boks = boks; this.flate = boks.querySelector('.flate3d');
    this.valg = { gjennom: true, mal: true, laster: true };
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.domElement.tabIndex = 0; r.domElement.setAttribute('role', 'img');
    this.over = document.createElement('canvas'); this.over.className = 'over3d';
    this.tips = document.createElement('div'); this.tips.className = 'tips3d'; this.tips.hidden = true;
    this.flate.prepend(r.domElement, this.over, this.tips);
    this.scene = new THREE.Scene(); this.kam = new THREE.PerspectiveCamera(26, 1, 1, 1e5); this.kam.up.set(0, 0, 1);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9b2a6', 2.1));
    this.sol = new THREE.DirectionalLight('#ffffff', 1.9); this.scene.add(this.sol, this.sol.target);
    this.gruppe = new THREE.Group(); this.scene.add(this.gruppe);
    this.fiber = fiber(); this.ende = endeved();
    const s = this.s = new OrbitControls(this.kam, r.domElement);
    Object.assign(s, { enableDamping: false, enablePan: false, enableZoom: false, rotateSpeed: .8 });
    s.addEventListener('change', () => this.be());
    this.hendelser();
    new ResizeObserver(() => this.storrelse()).observe(this.flate);
  }

  hendelser() {
    const el = this.r.domElement;
    // rullehjulet skal rulle siden til man har klikket i figuren
    el.addEventListener('pointerdown', () => { this.s.enableZoom = true; el.focus({ preventScroll: true }); }, true);
    el.addEventListener('blur', () => { this.s.enableZoom = false; });
    el.addEventListener('focus', () => { this.s.enableZoom = true; });
    el.addEventListener('keydown', e => {
      const t = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key];
      if (t) { e.preventDefault(); this.drei(t[0], t[1]); }
      else if (e.key === '+' || e.key === '-') { e.preventDefault(); this.zoom(e.key === '+' ? 1 / 1.2 : 1.2); }
    });
    el.addEventListener('pointermove', e => this.pek(e));
    el.addEventListener('pointerup', e => this.pek(e));
    el.addEventListener('pointerleave', () => { this.tips.hidden = true; });
    this.boks.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.vis) this.se(b.dataset.vis);
      else if (b.dataset.zoom) this.zoom(+b.dataset.zoom);
      else if (b.dataset.valg) {
        const k = b.dataset.valg; this.valg[k] = !this.valg[k]; b.setAttribute('aria-pressed', this.valg[k]);
        if (k === 'gjennom') this.gjennomsiktig();
        this.be();
      }
    });
    el.addEventListener('webglcontextrestored', () => this.be());
    window.addEventListener('beforeprint', () => this.tegn());
  }

  /* Kamera: retning (azimut, polarvinkel) rundt midten av modellen */
  se(navn) {
    const r = { '3d': [-.42, .98], ovenfra: [0, .0001], side: [0, Math.PI / 2], ende: [Math.PI / 2, Math.PI / 2], under: [-.42, 2.2] }[navn];
    this.avst = this.R * 5; this.sett(r[0], r[1]); this.avst = this.pass(); this.sett(r[0], r[1]);
  }
  /* Avstanden der hele modellen får plass sett fra dagens retning, med luft til mål og laster */
  pass() {
    const v = Math.tan(this.kam.fov * Math.PI / 360), h = v * this.kam.aspect, q = this.kam.quaternion.clone().invert(), m = this.m, dz = (m.zmax - m.zmin) / 2, bf = Math.min(.68, Math.max(.5, 1 - 200 / this.b)); let D = 0;
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const p = V(a * m.hx, b * m.hy, c * dz).applyQuaternion(q); D = Math.max(D, p.z + Math.abs(p.x) / (h * bf), p.z + Math.abs(p.y) / (v * .7)); }
    return D;
  }
  sett(az, pol) {
    // polar fra Z, azimut 0 = sett fra −Y, så X peker mot høyre
    this.kam.position.set(Math.sin(pol) * Math.sin(az), -Math.sin(pol) * Math.cos(az), Math.cos(pol)).multiplyScalar(this.avst).add(this.s.target);
    this.s.update(); this.be();
  }
  drei(da, dp) {
    const v = this.kam.position.clone().sub(this.s.target); this.avst = v.length();
    this.sett(Math.atan2(v.x, -v.y) + da, Math.min(Math.PI - .0001, Math.max(.0001, Math.acos(v.z / this.avst) + dp)));
  }
  zoom(f) {
    const v = this.kam.position.clone().sub(this.s.target), l = Math.min(this.s.maxDistance, Math.max(this.s.minDistance, v.length() * f));
    this.kam.position.copy(v.setLength(l).add(this.s.target)); this.s.update(); this.be();
  }

  /* ---------- bygg modellen ---------- */
  vis(inp, res) {
    const m = modell(inp, res), R = Math.hypot(m.hx, m.hy, (m.zmax - m.zmin) / 2), forste = !this.m;
    const zoomet = forste ? 1 : this.kam.position.distanceTo(this.s.target) / this.pass();
    this.m = m;
    this.tips.hidden = true;
    this.tom();
    this.bygg(m);
    const senter = V(0, 0, (m.zmax + m.zmin) / 2), v = this.kam.position.clone().sub(this.s.target);
    this.R = R; this.s.minDistance = R * .6; this.s.maxDistance = R * 14;
    this.s.target.copy(senter);
    this.storrelse();
    if (forste) this.se('3d'); else { this.kam.position.copy(senter).add(v.setLength(zoomet * this.pass())); this.s.update(); }
    const topp = m.g.UF;
    this.r.domElement.setAttribute('aria-label', `3D-modell av forbindelsen: ${m.lag.map(l => `${l.navn} ${nf.format(l.t)} mm`).join(', ')}. ${m.g.n} festemidler, høyeste utnyttelse ${uf2(topp)}. Bruk piltastene for å rotere.`);
    this.boks.querySelector('.info3d').textContent = `Maks UF ${uf2(topp)} · maks skjærkraft ${nf2.format(m.g.Kmax)} kN per skjærsnitt`;
    this.be();
  }
  tom() {
    this.gruppe.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(x => x.dispose()); if (o.isInstancedMesh) o.dispose(); });
    this.gruppe.clear();
  }
  bygg(m) {
    this.treMat = []; this.stalMat = [];
    m.lag.forEach(l => this.gruppe.add(this.plate(l)));
    this.gjennomsiktig();
    this.fester(m, m.start, false);
    if (m.motsatt !== null) this.fester(m, m.motsatt, true);
  }
  plate(l) {
    const G = new THREE.Group(), langsX = !l.tre || l.vinkel === 0;
    const a = (langsX ? l.hx : l.hy) * 2, b = (langsX ? l.hy : l.hx) * 2, t = l.t;
    const geo = new THREE.BoxGeometry(a, b, t); let mat;
    if (l.tre) {
      // lokal x er fiberretningen; teksturen får samme målestokk på alle flater
      const uv = geo.attributes.uv, pos = geo.attributes.position, s = 1 / 240;
      for (let i = 0; i < uv.count; i++) {
        const f = Math.floor(i / 4), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (f < 2) uv.setXY(i, (y + b / 2) / 120, (z + t / 2) / 120); else if (f < 4) uv.setXY(i, x * s, z * 2 * s); else uv.setXY(i, x * s, y * 2 * s);
      }
      const farge = l.nr === 2 ? '#d3a468' : '#ecca98';
      const langs = new THREE.MeshLambertMaterial({ map: this.fiber, color: farge }), ende = new THREE.MeshLambertMaterial({ map: this.ende, color: farge });
      this.treMat.push(langs, ende); mat = [ende, ende, langs, langs, langs, langs];
    } else { mat = new THREE.MeshLambertMaterial({ color: '#93a3b3' }); this.stalMat.push(mat); }
    const mesh = new THREE.Mesh(geo, mat);
    const kant = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: l.tre ? '#7a5426' : '#465463' }));
    G.add(mesh, kant); G.position.z = (l.z0 + l.z1) / 2; if (!langsX) G.rotation.z = Math.PI / 2;
    return G;
  }
  gjennomsiktig() {
    const p = this.valg.gjennom, sett = (x, o) => { x.transparent = p; x.opacity = p ? o : 1; x.depthWrite = !p; x.needsUpdate = true; };
    (this.treMat || []).forEach(x => sett(x, .42)); (this.stalMat || []).forEach(x => sett(x, .6));
  }
  /* Festemidler som instanser. Lokalt peker hodet mot +z, og z = 0 er undersiden av hodet. */
  fester(m, z, snu) {
    const { d, dh, L, ft } = m, r = d / 2, deler = [];
    const syl = (r1, r2, topp, h, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n).rotateX(Math.PI / 2).translate(0, 0, topp - h / 2);
    if (ft === 'Bolt') {
      // skiven ligger mot overflaten; stikker bolten utenfor sjiktene, følger skiven overflaten
      const s = .2 * d, rs = Math.max(dh / 2, .95 * d), nokkel = .92 * d;
      const zh = Math.max(0, -z), zm = Math.min(-L, m.bunn - z);
      deler.push([syl(r, r, zh, zh - zm + 1.25 * d), 0], [syl(rs, rs, zh + s, s, 32), 1], [syl(nokkel, nokkel, zh + s + .65 * d, .65 * d, 6), 1], [syl(rs, rs, zm, s, 32), 1], [syl(nokkel, nokkel, zm - s, .8 * d, 6), 1]);
    } else if (ft === 'Dowel') deler.push([syl(r, r, .4, L + .8), 1]);
    else if (ft === 'Screw') {
      const sp = Math.min(1.5 * d, L * .25), gj = Math.min(m.lef, L), h = .6 * d;
      deler.push([syl(.36 * d, .36 * d, 0, L - sp), 0], [syl(.36 * d, .02 * d, sp - L, sp), 0], [syl(Math.max(dh / 2, r), .36 * d, .3, h, 24), 1], [this.gjenger(d, gj, L, sp), 0]);
    } else {
      const sp = Math.min(1.5 * d, L * .25), n = ft === 'Nail (round)' ? 16 : 4;
      deler.push([syl(r, r, 0, L - sp, n), 0], [syl(r, .02 * d, sp - L, sp, n), 0], [syl(Math.max(dh / 2, r), Math.max(dh / 2, r), .3 * d, .3 * d, 24), 1]);
    }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), en = V(1, 1, 1); if (snu) q.setFromAxisAngle(V(1, 0, 0), Math.PI);
    const farger = m.pts.map(o => ufFarge(o.p.uf)), f = snu ? m.forskyv : 0;
    deler.forEach(([geo, hode]) => {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ side: geo.userData.tosidig ? THREE.DoubleSide : THREE.FrontSide }), m.pts.length);
      m.pts.forEach((o, i) => { mesh.setMatrixAt(i, M.compose(V(o.x + f, o.y + f, z), q, en)); mesh.setColorAt(i, hode ? farger[i] : farger[i].clone().multiplyScalar(.8)); });
      mesh.frustumCulled = false; this.gruppe.add(mesh);
    });
  }
  gjenger(d, gj, L, sp) {
    const stig = Math.max(.5 * d, gj / 60), n = Math.max(1, Math.floor((gj - sp * .4) / stig)), pos = [], idx = [], K = 10;
    for (let i = 0; i <= n * K; i++) {
      const a = i / K * 2 * Math.PI, z = -L + sp * .4 + i / K * stig, w = Math.min(1, (z + L) / sp), c = Math.cos(a), s = Math.sin(a);
      pos.push(c * d * .3 * w, s * d * .3 * w, z, c * d * .5 * w, s * d * .5 * w, z);
      if (i) { const k = 2 * i; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.tosidig = true;
    return g;
  }

  /* ---------- tegning ---------- */
  storrelse() {
    const b = this.flate.clientWidth, h = this.flate.clientHeight; if (!b || !h) return;
    const gml = this.m && this.b ? this.pass() : 0;
    if (b !== this.b || h !== this.h) {
      this.b = b; this.h = h; this.r.setSize(b, h, false);
      const p = Math.min(devicePixelRatio, 2); this.over.width = b * p; this.over.height = h * p; this.p = p;
      this.kam.aspect = b / h; this.kam.updateProjectionMatrix();
      if (gml) this.zoom(this.pass() / gml);
    }
    this.be();
  }
  be() { if (!this.venter) { this.venter = true; requestAnimationFrame(() => { this.venter = false; this.tegn(); }); } }
  tegn() {
    if (!this.m || !this.b) return;
    const k = this.kam, l = k.position.distanceTo(this.s.target);
    k.near = Math.max(l - 3 * this.R, l / 200); k.far = l + 3 * this.R; k.updateProjectionMatrix(); k.updateMatrixWorld();
    // lyset følger kameraet, litt fra siden, så alle visninger er lyse
    this.sol.position.copy(k.position).add(V(-.5, .35, 1).applyQuaternion(k.quaternion).multiplyScalar(l * .6)); this.sol.target.position.copy(this.s.target);
    this.r.render(this.scene, k);
    this.paskrift();
  }
  /* Peker aksen nesten rett mot kameraet? Da er mål og piler langs den uleselige. */
  motKamera(akse) { return Math.abs(this.kam.position.clone().sub(this.s.target).normalize()[akse]) > .96; }
  P(v) { const p = v.clone().project(this.kam); return { x: (p.x + 1) / 2 * this.b, y: (1 - p.y) / 2 * this.h }; }

  paskrift() {
    const c = this.c = this.over.getContext('2d'), m = this.m, g = m.g, mm = this.mmPrPx = 2 * Math.tan(this.kam.fov * Math.PI / 360) * this.kam.position.distanceTo(this.s.target) / this.h;
    c.setTransform(this.p, 0, 0, this.p, 0, 0); c.clearRect(0, 0, this.b, this.h); c.lineJoin = 'round';
    const over = this.kam.position.z >= (m.zmax + m.zmin) / 2, zTopp = Math.max(m.start, 0) + .9 * m.d, zBunn = Math.min(m.bunn, m.start - m.L) - .9 * m.d;
    if (this.valg.mal) this.maltall(m, g, mm);
    // krefter i hvert festemiddel
    const maks = Math.max(g.Kmax, g.FzMaxAbs), min = Math.min(g.nx > 1 ? g.dx : 1e9, g.ny > 1 ? g.dy : 1e9), vs = maks > 1e-9 ? .85 * (min < 1e8 ? min : 60) / maks : 0;
    this.punkt = m.pts.map(o => ({ o, ...this.P(V(o.x, o.y, over ? zTopp : zBunn)) }));
    if (this.valg.laster && vs) m.pts.forEach(o => {
      const p = o.p, a = V(o.x, o.y, zTopp);
      if (p.K * vs > mm * 3) this.pil(a, V(o.x + p.Fx * vs, o.y + p.Fy * vs, zTopp), FARGE.kraft, 1.7, 6);
      if (Math.abs(p.Fz) * vs > mm * 3) { const b = V(o.x, o.y, zTopp + Math.abs(p.Fz) * vs); p.Fz > 0 ? this.pil(a, b, FARGE.aksial, 1.7, 6) : this.pil(b, a, FARGE.aksial, 1.7, 6); }
    });
    // tallene vises når det er plass mellom festemidlene, ellers bare det høyeste
    const plass = this.plass(), verst = this.punkt.find(q => q.o.p.uf === g.UF);
    (plass ? this.punkt : g.UF > 0 && verst ? [verst] : []).forEach(q => this.tekst(uf2(q.o.p.uf), q.x, q.y + Math.max(13, m.d / mm * 1.35 + 9), FARGE.tekst, { s: 11, b: q.o.p.uf === g.UF }));
    if (this.valg.laster) this.laster(m, mm, zTopp);
    this.akser();
  }
  plass() {
    const g = this.m.g, q = this.punkt, ok = (a, b) => Math.abs(a.x - b.x) > 32 || Math.abs(a.y - b.y) > 15;
    return g.n <= 60 && (g.nx < 2 || ok(q[0], q[1])) && (g.ny < 2 || ok(q[0], q[g.nx])) && (g.nx < 2 || g.ny < 2 || (ok(q[0], q[g.nx + 1]) && ok(q[1], q[g.nx])));
  }

  maltall(m, g, mm) {
    const hjorner = [[1, 1], [1, -1], [-1, 1], [-1, -1]], av = 22 * mm, k = this.kam.position;
    // tykkelser: ved hjørnet som står lengst til høyre på skjermen
    const h = hjorner.map(([a, b]) => ({ a, b, p: this.P(V(a * m.hx, b * m.hy, 0)) })).sort((u, v) => v.p.x - u.p.x)[0];
    const hoyre = V(1, 0, 0).applyQuaternion(this.kam.quaternion).setZ(0).normalize().multiplyScalar(av * .7), P = z => V(h.a * m.hx, h.b * m.hy, z).add(hoyre);
    const a0 = this.P(P(0)), a1 = this.P(P(m.bunn));
    if (!this.motKamera('z') && Math.hypot(a0.x - a1.x, a0.y - a1.y) > 12) {
      const rader = m.lag.map(l => { const u = P(l.z1), n = P(l.z0), a = this.P(u), b = this.P(n); this.mal(u, n); return { t: `${l.navn}: ${nf.format(l.t)} mm`, x: Math.max(a.x, b.x), y: (a.y + b.y) / 2 }; });
      const opp = rader.length > 1 && rader[0].y > rader[rader.length - 1].y; if (opp) rader.reverse();
      const midt = (rader.length - 1) / 2; rader.forEach(r => { r.ty = r.y; });
      for (let i = 1; i < rader.length; i++) if (rader[i].ty < rader[i - 1].ty + 15) { const o = rader[i - 1].ty + 15 - rader[i].ty; for (let j = 0; j < rader.length; j++) rader[j].ty += j < i ? -o * (midt ? .5 : 0) : o * .5; }
      const x = Math.max(...rader.map(r => r.x)) + 14;
      rader.forEach(r => { this.strek([[r.x + 3, r.y], [x - 2, r.ty]], FARGE.mal, .8); this.tekst(r.t, x, r.ty, FARGE.mal, { s: 12, b: true, j: 'left' }); });
    }
    // senteravstander og kantavstander langs den nærmeste siden
    const y = (k.y > 0 ? 1 : -1) * (m.hy + av), x = -h.a * (m.hx + av), L = m.pts[0], ned = (k.z - this.s.target.z) / k.distanceTo(this.s.target);
    // skrått ovenfra ligger målene under modellen; rett ovenfra og nedenfra i flaten nærmest kameraet
    const z = (Math.abs(ned) > .9 ? ned < 0 : ned > -.05) ? m.bunn : 0;
    const maal = (a, b, t, linjer) => { const p = this.P(a), q = this.P(b), l = Math.hypot(p.x - q.x, p.y - q.y); if (l < 14) return; linjer.forEach(q => hjelp(...q)); this.mal(a, b); this.tekst(t, (p.x + q.x) / 2, (p.y + q.y) / 2 + (Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? 12 : 0), FARGE.mal, { s: 12, b: true, j: Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? 'center' : (p.x < this.b / 2 ? 'right' : 'left'), dx: Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? 0 : (p.x < this.b / 2 ? -8 : 8) }); };
    const hjelp = (a, b) => { const p = this.P(a), q = this.P(b); this.strek([[p.x, p.y], [q.x, q.y]], FARGE.mal, .7, [3, 3]); };
    const sy = Math.sign(y), sx = Math.sign(x), yk = sy * m.hy, xk = sx * m.hx;
    if (g.nx > 1 && !this.motKamera('x')) maal(V(L.x, y, z), V(L.x + g.dx, y, z), `Δx = ${nf.format(g.dx)}`, [[V(L.x, yk, z), V(L.x, y, z)], [V(L.x + g.dx, yk, z), V(L.x + g.dx, y, z)]]);
    if (g.ny > 1 && !this.motKamera('y')) maal(V(x, L.y, z), V(x, L.y + g.dy, z), `Δy = ${nf.format(g.dy)}`, [[V(xk, L.y, z), V(x, L.y, z)], [V(xk, L.y + g.dy, z), V(x, L.y + g.dy, z)]]);
  }
  mal(a, b) { this.pil(a, b, FARGE.mal, 1, 5, true); }

  /* Påførte laster i CR. Momenter etter høyrehåndsregelen om hver akse. */
  laster(m, mm, zTopp) {
    const L = m.inp.loads, l = 78 * mm, o = V(0, 0, zTopp), merk = (v, t, f) => { const p = this.P(v); this.tekst(t, p.x + 9, p.y - 8, f, { s: 12, b: true, j: 'left' }); };
    // momentpilene står på siden som vender bort fra kameraet, så de ikke dekker festemidlene, eller motsatt av kraftpilen på samme akse
    const k0 = this.kam.position, bak = { X: k0.x > 0 ? -1 : 1, Y: k0.y > 0 ? -1 : 1 };
    const e = { X: V(1, 0, 0), Y: V(0, 1, 0), Z: V(0, 0, 1) }, ut = { X: m.hx, Y: m.hy, Z: 0 };
    ['X', 'Y', 'Z'].forEach((k, i) => {
      const mot = this.motKamera(k.toLowerCase());
      const F = L['F' + k], M = L['M' + k], f = k === 'Z' ? FARGE.aksial : FARGE.last, s = Math.sign(F);
      if (F && !mot) {
        // X/Y: pil ut fra kanten av forbindelsen. Z: uttrekk peker opp, trykk peker ned mot flaten.
        const a = o.clone().addScaledVector(e[k], k === 'Z' ? 0 : s * ut[k]), b = a.clone().addScaledVector(e[k], k === 'Z' ? l : s * l);
        if (k !== 'Z') { const p = this.P(o), q = this.P(a); this.strek([[p.x, p.y], [q.x, q.y]], f, 1, [6, 4]); }
        k === 'Z' && s < 0 ? this.pil(b, a, f, 3, 10) : this.pil(a, b, f, 3, 10);
        merk(b, `F_${k} = ${nf.format(F)} kN`, f);
      }
      if (M && (!mot || k === 'Z')) {
        const u = e['YZX'[i]], v = e['ZXY'[i]], r = 24 * mm, c = o.clone().addScaledVector(e[k], k === 'Z' ? l * (L.FZ ? .28 : .4) : (F ? -s : bak[k]) * (ut[k] + l * .5)), q = [];
        for (let n = 0; n <= 36; n++) { const w = Math.sign(M) * n / 36 * 1.55 * Math.PI; q.push(c.clone().addScaledVector(u, r * Math.cos(w)).addScaledVector(v, r * Math.sin(w))); }
        const p0 = this.P(o), p1 = this.P(c); this.strek([[p0.x, p0.y], [p1.x, p1.y]], FARGE.moment, 1, [6, 4]);
        const s2 = q.map(z => { const p = this.P(z); return [p.x, p.y]; }); this.strek(s2.slice(0, -2), FARGE.moment, 2.6); this.spiss(s2[s2.length - 5], s2[s2.length - 1], FARGE.moment, 9);
        this.tekst(`M_${k} = ${nf.format(M)} kNm`, p1.x, Math.min(...s2.map(z => z[1])) - 9, FARGE.moment, { s: 12, b: true });
      }
    });
  }
  akser() {
    const q = this.kam.quaternion.clone().invert(), x0 = 40, y0 = this.h - 40;
    [['X', '#d22d2d', V(1, 0, 0)], ['Y', '#1c8f3a', V(0, 1, 0)], ['Z', '#2454d6', V(0, 0, 1)]].map(a => [...a, a[2].applyQuaternion(q)]).sort((a, b) => a[3].z - b[3].z).forEach(([n, f, , v]) => {
      const a = [x0, y0], b = [x0 + v.x * 28, y0 - v.y * 28]; if (Math.hypot(v.x, v.y) < .08) return;
      this.strek([a, b], f, 1.8); this.spiss(a, b, f, 6); this.tekst(n, x0 + v.x * 37, y0 - v.y * 37, f, { s: 11, b: true });
    });
  }

  strek(p, f, b, prikk) { const c = this.c; c.strokeStyle = f; c.lineWidth = b; c.setLineDash(prikk || []); c.beginPath(); p.forEach(q => c.lineTo(q[0], q[1])); c.stroke(); c.setLineDash([]); }
  spiss(a, b, f, s) {
    const w = Math.atan2(b[1] - a[1], b[0] - a[0]), c = this.c; c.fillStyle = f; c.beginPath(); c.moveTo(b[0], b[1]);
    c.lineTo(b[0] - s * Math.cos(w - .42), b[1] - s * Math.sin(w - .42)); c.lineTo(b[0] - s * Math.cos(w + .42), b[1] - s * Math.sin(w + .42)); c.fill();
  }
  pil(a, b, f, bredde, s, begge) {
    const p = this.P(a), q = this.P(b), l = Math.hypot(q.x - p.x, q.y - p.y); if (l < 2) return;
    s = Math.min(s, l * (begge ? .4 : .6)); const t = s * .7 / l, d = [q.x - p.x, q.y - p.y];
    this.strek([begge ? [p.x + d[0] * t, p.y + d[1] * t] : [p.x, p.y], [q.x - d[0] * t, q.y - d[1] * t]], f, bredde);
    this.spiss([p.x, p.y], [q.x, q.y], f, s); if (begge) this.spiss([q.x, q.y], [p.x, p.y], f, s);
  }
  tekst(t, x, y, f, o) {
    const c = this.c; c.font = `${o.b ? 650 : 500} ${o.s}px system-ui, "Segoe UI", sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
    const b = c.measureText(t).width; x += (o.dx || 0) - (o.j === 'left' ? 0 : o.j === 'right' ? b : b / 2);
    x = Math.max(4, Math.min(this.b - b - 4, x)); y = Math.max(9, Math.min(this.h - 9, y));
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3.5; c.strokeText(t, x, y); c.fillStyle = f; c.fillText(t, x, y);
  }

  /* Verdier for festemiddelet under pekeren */
  pek(e) {
    if (!this.punkt || (e.buttons && e.pointerType === 'mouse')) { this.tips.hidden = true; return; }
    const r = this.flate.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let n = null, best = Math.max(14, this.m.d / this.mmPrPx);
    this.punkt.forEach(q => { const a = Math.hypot(q.x - x, q.y - y); if (a < best) { best = a; n = q; } });
    this.tips.hidden = !n; if (!n) return;
    const p = n.o.p;
    this.tips.innerHTML = `<b>Festemiddel ${p.id} · UF ${uf2(p.uf)}</b><br>F<sub>x</sub> ${nf2.format(p.Fx)} · F<sub>y</sub> ${nf2.format(p.Fy)} · F<sub>z</sub> ${nf2.format(p.Fz)} kN`;
    this.tips.style.left = Math.max(0, Math.min(this.b - this.tips.offsetWidth, n.x + 12)) + 'px'; this.tips.style.top = Math.max(0, n.y - this.tips.offsetHeight - 10) + 'px';
  }
}

/* ---------- kobling til app.js ---------- */
const boks = document.querySelector('#fig3d');
let visning = null;
try { boks.hidden = false; visning = new Visning(boks); } catch (e) { console.warn('3D er ikke tilgjengelig, viser 2D-figuren.', e); }
boks.hidden = true;
if (visning) {
  window.Fig3D = { vis(inp, res) { boks.hidden = false; visning.vis(inp, res); }, skjul() { boks.hidden = true; } };
  window.__app.tegnKrefter();
}
