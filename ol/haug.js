// Haugen: 3D-scenen, fysikken og animasjonen for hver boks. Målene er i desimeter, så en boks er 1,68 høy.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/rapier.es.js';
import {etikett} from './merker.js';

const R = .33, HB = 1.68, V2 = (x, y) => new THREE.Vector2(x, y);
const rolig = matchMedia('(prefers-reduced-motion:reduce)');
const mykt = t => t * t * (3 - 2 * t), klem = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- Boksen ---------- */
/** Den trykte delen: fra bunnkanten, opp siden og inn mot halsen. */
function kroppsform(){
  const p = [V2(.255,.03), V2(.285,.06), V2(.318,.105), V2(R,.15), V2(R,.7), V2(R,1.38), V2(.326,1.42), V2(.312,1.475), V2(.29,1.535), V2(.274,1.575), V2(.27,1.6)];
  const g = new THREE.LatheGeometry(p, 48), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) - .03) / 1.57);
  return g.rotateY(-Math.PI / 2).translate(0, -HB / 2, 0);   // forsiden mot +z
}
function farget(g, farge){
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(farge), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
/** Ringen du drar i. Festet sitter i origo. */
function ringform(){
  const s = new THREE.Shape(); s.absellipse(0, -.03, .075, .125, 0, Math.PI * 2);
  const h = new THREE.Path(); h.absellipse(0, -.075, .045, .05, 0, Math.PI * 2, true); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, {depth:.012, bevelEnabled:true, bevelSize:.006, bevelThickness:.006, bevelSegments:2, curveSegments:20});
  return mergeGeometries([farget(g.rotateX(-Math.PI / 2), '#d5d9dc'), farget(new THREE.CylinderGeometry(.022, .026, .03, 14).translate(0, .012, 0), '#eef1f3')]);
}
const LOKK = 1.612 - HB / 2;
/** Lokk, kant og bunn i aluminium. */
function metallform(apen, ring){
  const topp = new THREE.LatheGeometry([V2(.27,1.6), V2(.268,1.618), V2(.284,1.634), V2(.29,1.655), V2(.284,1.676), V2(.272,1.68), V2(.262,1.67), V2(.256,1.6), V2(.246,1.594), V2(.236,1.612), V2(0,1.612)], 48);
  const bunn = new THREE.LatheGeometry([V2(0,.13), V2(.1,.118), V2(.17,.085), V2(.212,.03), V2(.226,.004), V2(.24,0), V2(.255,.03)], 48);
  const d = [farget(topp.translate(0, -HB / 2, 0), '#d9dde0'), farget(bunn.translate(0, -HB / 2, 0), '#c6cbcf')];
  const munn = (r, y, f) => farget(new THREE.CircleGeometry(r, 28).scale(1, .82, 1).rotateX(-Math.PI / 2).translate(0, LOKK + y, .125), f);
  d.push(munn(.096, .002, '#a9afb3'), munn(.088, .004, apen ? '#060606' : '#d2d6d9'));
  if (ring) d.push(ring.clone().translate(0, LOKK + .014, 0));
  return mergeGeometries(d);
}

/* ---------- Lyd, laget på stedet ---------- */
let lydkort;
export const lyd = {
  pa: true,
  start(){ if (!this.pa) return null; try { lydkort ??= new AudioContext(); if (lydkort.state === 'suspended') lydkort.resume(); return lydkort; } catch(e){ return null; } },
  stoy(varighet, frekvens, styrke, q = .8){
    const a = this.start(); if (!a) return;
    const b = a.createBuffer(1, a.sampleRate * varighet, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.5;
    const k = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    k.buffer = b; f.type = 'bandpass'; f.frequency.value = frekvens; f.Q.value = q; g.gain.value = styrke; k.connect(f).connect(g).connect(a.destination); k.start();
  },
  tone(fra, til, varighet, styrke, type = 'sine'){
    const a = this.start(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), n = a.currentTime;
    o.type = type; o.frequency.setValueAtTime(fra, n); o.frequency.exponentialRampToValueAtTime(til, n + varighet);
    g.gain.setValueAtTime(styrke, n); g.gain.exponentialRampToValueAtTime(.0001, n + varighet); o.connect(g).connect(a.destination); o.start(); o.stop(n + varighet);
  },
  apne(){ this.stoy(.05, 2600, .9, 2); this.stoy(.65, 6500, .35); },
  slurk(){ this.tone(170, 320, .11, .16); },
  klirr(kraft){ const s = klem(kraft / 14, .03, .28); this.tone(1900 + Math.random() * 900, 900, .09, s * .5, 'triangle'); this.stoy(.08, 3000, s, 3); }
};

/* ---------- Scenen ---------- */
export async function lagHaug(lerret, {velg, endret}){
  await RAPIER.init();
  const tegner = new THREE.WebGLRenderer({canvas:lerret, antialias:true, alpha:true});
  tegner.setPixelRatio(Math.min(devicePixelRatio, 2));
  tegner.toneMapping = THREE.NeutralToneMapping; tegner.toneMappingExposure = 1;
  tegner.shadowMap.enabled = true; tegner.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(35, 1, .1, 200);
  const pm = new THREE.PMREMGenerator(tegner), miljo = pm.fromScene(new RoomEnvironment(), .03).texture; pm.dispose();
  scene.environment = miljo; scene.environmentIntensity = .95;
  const sol = new THREE.DirectionalLight('#fff4dc', 2.1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; sol.shadow.radius = 5;
  scene.add(sol, sol.target);
  const gulv = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({color:'#7a3600', opacity:.42, depthWrite:false})); gulv.receiveShadow = true; scene.add(gulv);
  const styring = new OrbitControls(kamera, lerret);
  Object.assign(styring, {enablePan:false, enableDamping:true, dampingFactor:.08, minPolarAngle:.25, maxPolarAngle:1.5});
  kamera.position.set(0, 4, 11);

  const KROPP = kroppsform(), RING = ringform(), METALL = metallform(true, RING), METALLUKKET = metallform(false), METALLAPEN = metallform(true);
  const alu = new THREE.MeshStandardMaterial({vertexColors:true, metalness:1, roughness:.28});

  const materialer = new Map();
  function materiale(m){
    if (!materialer.has(m.id)) {
      const t = new THREE.CanvasTexture(etikett(m)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = Math.min(8, tegner.capabilities.getMaxAnisotropy());
      materialer.set(m.id, new THREE.MeshStandardMaterial({map:t, metalness:m.m ?? .4, roughness:.34}));
    }
    return materialer.get(m.id);
  }

  /* ---------- Fysikk ---------- */
  const verden = new RAPIER.World({x:0, y:-38, z:0});
  verden.createCollider(RAPIER.ColliderDesc.cuboid(150, 1, 150).setTranslation(0, -1, 0).setFriction(.95));
  const bokser = new Map();                 // id → {id, merke, kropp, alder}
  const reservert = new Set();              // registrert, men ikke kastet ennå
  const ko = [];                            // bokser som skal regne ned
  const null0 = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), EN = new THREE.Vector3(1, 1, 1);
  let skjult = null;                        // boksen som vises nært, tegnes ikke i haugen

  function nyKropp(id, merke, pos, rot, fart, spinn, sover){
    const d = RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(rot).setLinearDamping(.12).setAngularDamping(.9).setCcdEnabled(!sover);
    const k = verden.createRigidBody(d);
    verden.createCollider(RAPIER.ColliderDesc.roundCylinder(HB / 2 - .04, R - .04, .04).setFriction(1.15).setRestitution(.22).setDensity(1), k);
    if (fart) k.setLinvel(fart, true); if (spinn) k.setAngvel(spinn, true);
    if (sover) k.sleep();
    const b = {id, merke, kropp:k, alder:sover ? 4 : 0, treff:!!sover, fart:0}; bokser.set(id, b); nyeTall = true; return b;
  }
  const tilfeldig = (a = 1) => (Math.random() - .5) * 2 * a;
  const tilfeldigRot = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(tilfeldig(1.3), tilfeldig(3), tilfeldig(1.3)));
  const grense = () => 1.2 + .95 * Math.cbrt(bokser.size);
  /** Høyeste punkt og bredden på haugen. */
  function mal(){
    let h = 0; const a = [];
    for (const b of bokser.values()) { const t = b.kropp.translation(), q = b.kropp.rotation(); const oy = Math.abs(1 - 2 * (q.x * q.x + q.z * q.z));
      if (b.alder > .6) h = Math.max(h, t.y + oy * HB / 2 + Math.sqrt(Math.max(0, 1 - oy * oy)) * R); if (b.alder > .95) a.push(Math.hypot(t.x, t.z)); }
    a.sort((x, y) => x - y); return {h, r:Math.min(a.at(-1) || 0, (a[Math.floor((a.length - 1) * .94)] || 0) * 1.3 + .3)};   // noen få som har trillet langt, skal ikke krympe haugen i bildet
  }
  let m0 = {h:0, r:0};

  /* ---------- Tegning av mange bokser på én gang ---------- */
  const grupper = new Map(); let nyeTall = true;
  function gruppe(nokkel, geo, mat, antall){
    let g = grupper.get(nokkel);
    if (!g || g.instanceMatrix.count < antall) {
      if (g) { scene.remove(g); g.dispose(); }
      g = new THREE.InstancedMesh(geo, mat, Math.max(8, Math.ceil(antall * 1.5))); g.castShadow = g.receiveShadow = true; g.frustumCulled = false; g.ider = [];
      scene.add(g); grupper.set(nokkel, g);
    }
    return g;
  }
  function plasser(){
    const per = new Map();
    for (const b of bokser.values()) { if (!per.has(b.merke.id)) per.set(b.merke.id, []); per.get(b.merke.id).push(b); }
    for (const [n, g] of grupper) if (n !== '' && !per.has(n)) { scene.remove(g); g.dispose(); grupper.delete(n); }
    const met = gruppe('', METALL, alu, bokser.size); let j = 0; met.ider.length = 0;
    for (const [n, l] of per) {
      const g = gruppe(n, KROPP, materiale(l[0].merke), l.length); g.ider.length = 0;
      l.forEach((b, i) => {
        if (b.id === skjult) { g.setMatrixAt(i, null0); met.setMatrixAt(j++, null0); }
        else { M.compose(P.copy(b.kropp.translation()), Q.copy(b.kropp.rotation()), EN); g.setMatrixAt(i, M); met.setMatrixAt(j++, M); }
        g.ider.push(b.id); met.ider.push(b.id);
      });
      g.count = l.length; g.instanceMatrix.needsUpdate = true; g.boundingSphere = null;
    }
    met.count = j; met.instanceMatrix.needsUpdate = true; met.boundingSphere = null;
  }

  /* ---------- Boksen du holder ---------- */
  const helt = new THREE.Group(), hKropp = new THREE.Mesh(KROPP, alu), hMetall = new THREE.Mesh(METALLUKKET, alu), hRing = new THREE.Mesh(RING, alu);
  hRing.position.set(0, LOKK + .014, 0); helt.add(hKropp, hMetall, hRing); helt.visible = false; scene.add(helt);
  const slor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({color:'#f7b51c', transparent:true, opacity:0, depthWrite:false, toneMapped:false})); slor.visible = false; kamera.add(slor); scene.add(kamera);
  const forfra = new THREE.DirectionalLight('#fff', 1.1); forfra.position.set(-1.5, 1.5, 3); kamera.add(forfra, forfra.target); forfra.target.position.set(0, 0, -6);
  const N = 70, skum = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({color:'#fffdf5', roughness:.6}), N); skum.frustumCulled = false; skum.visible = false; scene.add(skum);
  const drape = [];
  function sprut(antall, kraft){
    helt.updateMatrixWorld(); const o = new THREE.Vector3(0, HB / 2, .12).applyMatrix4(helt.matrixWorld), opp = new THREE.Vector3(0, 1, 0).transformDirection(helt.matrixWorld);
    for (let i = 0; i < antall && drape.length < N; i++) drape.push({p:o.clone(), v:opp.clone().multiplyScalar(kraft * (.5 + Math.random())).add(new THREE.Vector3(tilfeldig(2.2), tilfeldig(1), tilfeldig(2.2))), s:.018 + Math.random() * .045, l:.5 + Math.random() * .6});
    skum.visible = true;
  }
  function stegDraper(dt){
    for (let i = drape.length - 1; i >= 0; i--) { const d = drape[i]; d.l -= dt; if (d.l <= 0) { drape.splice(i, 1); continue; } d.v.y -= 16 * dt; d.p.addScaledVector(d.v, dt); }
    drape.forEach((d, i) => { const s = d.s * klem(d.l * 4); skum.setMatrixAt(i, M.makeScale(s, s, s).setPosition(d.p)); });
    skum.count = drape.length; skum.instanceMatrix.needsUpdate = true; skum.visible = drape.length > 0;
  }

  // Nærvisningen: inn 0 → 1 mellom utgangspunktet og plassen foran kameraet.
  let naer = null, scen = null, plassZ = -5.4;
  const drei = {x:.12, y:0, vx:0, vy:0, drar:false};
  function visNaer(merke, {fraId = null, apen = false} = {}){
    if (naer?.id) skjult = null;
    hKropp.material = materiale(merke); hMetall.geometry = apen ? METALLAPEN : METALLUKKET; hRing.rotation.set(0, 0, 0);
    helt.visible = true; helt.scale.setScalar(1); slor.visible = true;
    naer = {id:fraId, merke, inn:0, mot:1, pos:new THREE.Vector3(), rot:new THREE.Quaternion()};
    if (fraId) { const k = bokser.get(fraId).kropp; naer.pos.copy(k.translation()); naer.rot.copy(k.rotation()); skjult = fraId; nyeTall = true; }
    else { naer.pos.copy(plassNaer(-3.2)); naer.rot.copy(kamera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, -2.6, .3))); }
    Object.assign(drei, {x:.14, y:0, vx:0, vy:0}); styring.enabled = false; vekk();
  }
  function plassNaer(dy = 0, dz = 0){
    // Boksen fyller plassen mellom skummet øverst og knappene nederst.
    const h = lerret.clientHeight, topp = 150, bunn = Math.min(300, h * .42), ledig = Math.max(120, h - topp - bunn), pr = HB * 1.12 / ledig, d = klem(h * pr / .6306, 4.6, 9); plassZ = -d;
    return new THREE.Vector3(0, (bunn - topp) / 2 * (d * .6306 / h) + dy, -d + dz).applyMatrix4(kamera.matrixWorld);
  }
  function skjulNaer(){ naer = null; skjult = null; helt.visible = false; slor.visible = false; styring.enabled = true; nyeTall = true; vekk(); }

  const E = new THREE.Euler(), Q2 = new THREE.Quaternion();
  const naerRot = (x, y, z = 0) => Q2.setFromEuler(E.set(x, 0, z, 'XYZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), y)).premultiply(kamera.quaternion);

  /** Åpne, drikke og kaste. Gir løfte som er ferdig når boksen er sluppet. */
  function drikk(merke, id){
    reservert.delete(id);
    if (rolig.matches) {
      if (naer) skjulNaer();
      nyKropp(id, merke, {x:tilfeldig(.3), y:m0.h + 2, z:tilfeldig(.3)}, tilfeldigRot()); vekk(); return Promise.resolve();
    }
    if (!naer || naer.id || naer.merke !== merke) visNaer(merke);
    return new Promise(ok => { scen = {t:0, merke, id, ok, apnet:false, slurker:0, y0:null}; vekk(); });
  }
  /** Raskt kast fra nederst i bildet og opp på haugen, for resten av bunken. */
  function kast(merke, id){
    reservert.delete(id);
    if (rolig.matches) nyKropp(id, merke, {x:tilfeldig(.5), y:m0.h + 2, z:tilfeldig(.5)}, tilfeldigRot());
    else {
      const p = plassNaer(-2.4), t = .8; p.x += tilfeldig(.5);
      lyd.apne();
      const b = nyKropp(id, merke, p, tilfeldigRot(), {x:(tilfeldig(.5) - p.x) / t, y:(m0.h + 1.5 - p.y) / t + 19 * t, z:(tilfeldig(.5) - p.z) / t}, {x:tilfeldig(9), y:tilfeldig(4), z:tilfeldig(9)}); b.kastet = true;
    }
    vekk();
  }
  function stegScene(dt){
    if (naer.inn < .995) return;              // vent til boksen er på plass
    const s = scen; s.t += dt; const t = s.t;
    if (s.y0 === null) { s.x0 = drei.x; s.y0 = ((drei.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; }
    const rett = mykt(klem(t / .3)); let x = s.x0 * (1 - rett) + .42 * rett, y = s.y0 * (1 - rett), dy = 0, dz = 0, z = 0;
    if (t > .32) hRing.rotation.x = -1.25 * Math.sin(klem((t - .32) / .34) * Math.PI);
    if (t > .46 && !s.apnet) { s.apnet = true; hMetall.geometry = METALLAPEN; lyd.apne(); sprut(55, 5.5); }
    if (s.apnet) { const r = Math.exp(-(t - .46) * 7); z += Math.sin(t * 70) * .07 * r; dy += r * .12; }
    if (t > 1) { const a = mykt(klem((t - 1) / .4)); x += a * 1.55; dz = a * 1.1; dy += a * .15 + Math.sin((t - 1.3) * 15) * .05 * klem((t - 1.3) * 5); if (t > 1.35 + s.slurker * .2 && s.slurker < 4) { s.slurker++; lyd.slurk(); } }
    if (t < 2.15) { helt.position.copy(plassNaer(dy, dz)); helt.quaternion.copy(naerRot(x, y, z)); s.p = helt.position.clone(); s.q = helt.quaternion.clone(); slor.material.opacity = .8; return; }
    // Kastet: i bue over haugen, og derfra tar fysikken over.
    const v = .62, k = klem((t - 2.15) / v), mal2 = s.mal ??= new THREE.Vector3(tilfeldig(.35), m0.h + 3, tilfeldig(.35));
    helt.position.lerpVectors(s.p, mal2, k); helt.position.y += Math.sin(k * Math.PI) * 1.4;
    helt.quaternion.copy(s.q).premultiply(Q.setFromAxisAngle(P.set(1, 0, 0).applyQuaternion(kamera.quaternion), -k * 8.5));
    slor.material.opacity = .8 * (1 - klem(k * 2));
    if (k === 1) {
      const h = P.set(1, 0, 0).applyQuaternion(kamera.quaternion), fram = mal2.clone().sub(s.p).multiplyScalar(.25);
      nyKropp(s.id, s.merke, helt.position, helt.quaternion.clone(), {x:fram.x, y:-3, z:fram.z}, {x:-h.x * 9, y:tilfeldig(2), z:-h.z * 9});
      scen = null; skjulNaer(); s.ok();
    }
  }

  /* ---------- Kamera ---------- */
  let utsnitt = 11, malY = .8;
  function stegKamera(dt){
    const bredde = Math.min(1, kamera.aspect * 1.15), onske = Math.max(9, (Math.max(m0.r + 1.3, m0.h * .9 + 1.4)) * (kamera.aspect < .8 ? 3.5 : 3.3)) / bredde ** .8, k = 1 - Math.exp(-dt * 2.2);
    const mY = m0.h * .36 + .1; malY += (mY - malY) * k; styring.target.set(0, malY, 0);
    if (Math.abs(onske - utsnitt) > .01) { const ny = utsnitt + (onske - utsnitt) * k; kamera.position.sub(styring.target).multiplyScalar(ny / utsnitt).add(styring.target); utsnitt = ny; }
    styring.minDistance = m0.r + 4; styring.maxDistance = onske * 1.8;
    if (!naer) styring.update();
    const s = Math.max(4, m0.r + 2, m0.h + 2); if (sol.shadow.camera.right !== s) { Object.assign(sol.shadow.camera, {left:-s, right:s, top:s, bottom:-s, near:1, far:s * 6}); sol.shadow.camera.updateProjectionMatrix(); sol.position.set(s * 1.1, s * 2.4, s * 1.2); }
    return Math.abs(onske - utsnitt) > .02 || Math.abs(mY - malY) > .01;
  }

  /* ---------- Løkka. Den står stille når ingenting beveger seg. ---------- */
  let treg = .016, trege = 0, gar = false, forrige = 0, igjen = 0, nesteRegn = 0, lagret = true;
  function vekk(tid = .5){ igjen = Math.max(igjen, tid); if (!gar) { gar = true; forrige = performance.now(); requestAnimationFrame(bilde); } }
  styring.addEventListener('change', () => vekk(.4));
  function bilde(na){
    const dt = klem((na - forrige) / 1000, .001, .1); forrige = na; igjen -= dt;
    // Klarer ikke maskinen å følge med, tegnes det med færre piksler.
    treg = treg * .95 + dt * .05; if (treg > .034 && ++trege > 40 && tegner.getPixelRatio() > 1) { trege = 0; tegner.setPixelRatio(Math.max(1, tegner.getPixelRatio() * .75)); storrelse(); }
    if (ko.length && (nesteRegn -= dt) <= 0) {
      nesteRegn = klem(5 / (ko.length + bokser.size), .02, .11);
      const o = ko.shift(), r = Math.min(1.4, grense() * .25); nyKropp(o.id, o.merke, {x:tilfeldig(r), y:Math.max(6, m0.h + 4), z:tilfeldig(r)}, tilfeldigRot(), {x:0, y:-6, z:0}, {x:tilfeldig(5), y:tilfeldig(3), z:tilfeldig(5)});
    }
    let vakne = 0; const g = grense();
    for (const b of bokser.values()) {
      if (b.kropp.isSleeping()) continue; vakne++; b.alder += dt;
      const v = b.kropp.linvel(), f = Math.hypot(v.x, v.y, v.z);
      if (!b.treff && b.fart - f > 2.5) { b.treff = true; if (!ko.length || Math.random() < .3) lyd.klirr(b.fart); }
      b.fart = f;
      // Bokser som har landet, skal legge seg og ikke trille av gårde.
      if (b.alder > .9 && !b.bremset) { b.bremset = true; b.kropp.setLinearDamping(1.1); b.kropp.setAngularDamping(6); }
      const t = b.kropp.translation(), a = Math.hypot(t.x, t.z);
      // Kastet boks over haugen: ta av farten framover, så den faller rett ned.
      if (b.kastet && (a < .9 || b.alder > .8)) { b.kastet = false; b.kropp.setLinvel({x:v.x * .08, y:Math.min(v.y, 0), z:v.z * .08}, true); }
      else if (!b.kastet && a > g && b.alder < 5) b.kropp.setLinvel({x:v.x - t.x / a * 22 * dt, y:v.y, z:v.z - t.z / a * 22 * dt}, true);
      if (t.y < -4) b.kropp.setTranslation({x:0, y:m0.h + 3, z:0}, true);
      if (b.alder > 7) b.kropp.sleep();
    }
    if (vakne) { const n = Math.min(4, Math.ceil(dt / .02)); verden.timestep = Math.min(dt / n, .025); for (let i = 0; i < n; i++) verden.step(); lagret = false; }
    if (vakne || nyeTall) { m0 = mal(); plasser(); nyeTall = false; }
    if (!vakne && !ko.length && !lagret) { lagret = true; for (const b of bokser.values()) b.alder = 4; m0 = mal(); endret(); }
    const kam = stegKamera(dt);
    kamera.updateMatrixWorld();
    if (naer) {
      naer.inn = klem(naer.inn + dt / .55 * (naer.mot ? 1 : -1.3));
      if (!scen && naer.inn === 0 && !naer.mot) skjulNaer();
      else if (!scen || naer.inn < .995) {
        if (!drei.drar) { drei.y += (drei.vy + (rolig.matches ? 0 : .35)) * dt; drei.x += drei.vx * dt; drei.vx *= Math.exp(-dt * 3); drei.vy *= Math.exp(-dt * 2); }
        const k = mykt(naer.inn); helt.position.lerpVectors(naer.pos, plassNaer(), k); helt.quaternion.slerpQuaternions(naer.rot, naerRot(drei.x, drei.y), k); slor.material.opacity = .8 * k;
      }
      if (scen) stegScene(dt);
      slor.position.z = plassZ - 1.6;
    }
    if (drape.length || skum.visible) stegDraper(dt);
    tegner.render(scene, kamera);
    if (vakne || ko.length || naer || drape.length || kam || igjen > 0) requestAnimationFrame(bilde); else gar = false;
  }

  /* ---------- Fingre og mus ---------- */
  let ned = null; const straale = new THREE.Raycaster();
  lerret.addEventListener('pointerdown', e => { ned = {x:e.clientX, y:e.clientY, t:e.timeStamp, lx:e.clientX, ly:e.clientY}; if (naer && !scen) { drei.drar = true; drei.vx = drei.vy = 0; lerret.setPointerCapture(e.pointerId); } });
  lerret.addEventListener('pointermove', e => {
    if (!drei.drar || !ned) return; const dx = e.clientX - ned.lx, dy = e.clientY - ned.ly, dt = Math.max(8, e.timeStamp - ned.t); ned.lx = e.clientX; ned.ly = e.clientY; ned.t = e.timeStamp;
    drei.y += dx * .011; drei.x = klem(drei.x + dy * .011, -1.75, 1.75); drei.vy = klem(dx * 11 / dt, -9, 9); drei.vx = klem(dy * 11 / dt, -5, 5);
  });
  addEventListener('pointerup', () => { drei.drar = false; }); addEventListener('pointercancel', () => { drei.drar = false; ned = null; });
  lerret.addEventListener('click', e => {
    if (naer || !ned || Math.hypot(e.clientX - ned.x, e.clientY - ned.y) > 6) return;
    const r = lerret.getBoundingClientRect(); straale.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), kamera);
    const t = straale.intersectObjects([...grupper.values()], false)[0]; if (t) velg(t.object.ider[t.instanceId]);
  });
  function storrelse(){ const b = lerret.clientWidth, h = lerret.clientHeight; if (!b || !h) return; tegner.setSize(b, h, false); kamera.aspect = b / h; kamera.updateProjectionMatrix(); vekk(); }
  new ResizeObserver(storrelse).observe(lerret); storrelse();

  /* ---------- Småbilder til lista ---------- */
  const bord = new THREE.Scene(); bord.environment = miljo; bord.environmentIntensity = .9;
  const bSol = new THREE.DirectionalLight('#fff', 1.8); bSol.position.set(-2, 3, 4); bord.add(bSol);
  const bBoks = new THREE.Group(), bKropp = new THREE.Mesh(KROPP, new THREE.MeshStandardMaterial({roughness:.34})), bMet = new THREE.Mesh(mergeGeometries([METALLUKKET, RING.clone().translate(0, LOKK + .014, 0)]), alu); bBoks.add(bKropp, bMet); bBoks.rotation.set(.2, -.22, 0); bord.add(bBoks);
  const bKam = new THREE.PerspectiveCamera(20, 88 / 176, .1, 20); bKam.position.z = 5.35;
  const bilder = new Map();
  function smabilde(m){
    if (!bilder.has(m.id)) {
      const t = new THREE.CanvasTexture(etikett(m, .5)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; bKropp.material.map = t; bKropp.material.metalness = m.m ?? .4; bKropp.material.needsUpdate = true;
      const pr = tegner.getPixelRatio(), b = 88 * 2 / pr, h = 176 * 2 / pr;
      tegner.setScissorTest(true); tegner.setScissor(0, 0, b, h); tegner.setViewport(0, 0, b, h); tegner.clear(); tegner.render(bord, bKam);
      const l = document.createElement('canvas'); l.width = 176; l.height = 352; l.getContext('2d').drawImage(lerret, 0, lerret.height - 352, 176, 352, 0, 0, 176, 352);
      tegner.setScissorTest(false); tegner.setViewport(0, 0, lerret.width / pr, lerret.height / pr); tegner.render(scene, kamera);
      t.dispose(); bilder.set(m.id, l.toDataURL());
    }
    return bilder.get(m.id);
  }

  return {
    smabilde, drikk, kast, reserver: id => reservert.add(id),
    get hoyde(){ return m0.h; }, get opptatt(){ return !!scen; }, get naer(){ return naer; },
    vis: m => visNaer(m), visBoks: id => { const b = bokser.get(id); if (b) visNaer(b.merke, {fraId:id, apen:true}); },
    lukk(){ if (naer && !scen) { naer.mot = 0; vekk(); } },
    /** Gjør haugen lik lista. Bokser med kjent plass legges rett dit, resten regner ned. */
    sett(liste, plasser){
      const ider = new Set(liste.map(o => o.id));
      for (const id of bokser.keys()) if (!ider.has(id)) this.fjern(id);
      for (let i = ko.length - 1; i >= 0; i--) if (!ider.has(ko[i].id)) ko.splice(i, 1);
      const venter = new Set([...reservert, ...ko.map(o => o.id)]); if (scen) venter.add(scen.id);
      for (const o of liste) if (!bokser.has(o.id) && !venter.has(o.id)) {
        const p = plasser?.[o.id];
        if (Array.isArray(p) && p.length === 7 && p.every(Number.isFinite)) nyKropp(o.id, o.merke, {x:p[0], y:p[1], z:p[2]}, {x:p[3], y:p[4], z:p[5], w:p[6]}, null, null, true); else ko.push(o);
      }
      m0 = mal(); vekk();
    },
    fjern(id){
      reservert.delete(id);
      const b = bokser.get(id); if (!b) return; const t = b.kropp.translation();
      if (naer?.id === id) skjulNaer();
      verden.removeRigidBody(b.kropp); bokser.delete(id); nyeTall = true;
      for (const n of bokser.values()) { const q = n.kropp.translation(); if (Math.hypot(q.x - t.x, q.y - t.y, q.z - t.z) < 2.6) { n.alder = Math.min(n.alder, 4); n.kropp.wakeUp(); } }
      vekk();
    },
    /** Hvor boksene ligger, så haugen er lik neste gang. */
    plasser(){ const u = {}, r = x => Math.round(x * 1000) / 1000; for (const b of bokser.values()) { const t = b.kropp.translation(), q = b.kropp.rotation(); u[b.id] = [t.x, t.y, t.z, q.x, q.y, q.z, q.w].map(r); } return u; }
  };
}
