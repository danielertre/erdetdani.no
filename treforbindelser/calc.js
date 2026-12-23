/* =========================================================================
   Beregningsmotor – treforbindelser (NS-EN 1995-1-1)
   Portert fra «Timber Design-GVA.xlsx»:
     • Timber-Timber Connections   → forbindelsestype "TT"
     • Steel-Timber Connections    → forbindelsestype "ST"
     • Connection Capacity         → gruppekapasitet / lastfordeling
   Enheter: mm, N, N/mm², kg/m³ (kapasiteter i kN).
   ========================================================================= */
(function (root) {
  'use strict';
  var M = (typeof module !== 'undefined' && module.exports) ? require('./materials.js') : root.TIMBER_DATA;
  var MATERIALS = M.MATERIALS, BOLTS = M.BOLTS;

  var rad = function (a) { return a * Math.PI / 180; };
  var PI = Math.PI;
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };

  /* ---------------------------- Bibliotek ----------------------------- */
  var FASTENERS = ['Nail (round)', 'Nail (square/grooved)', 'Screw', 'Dowel', 'Bolt'];
  var FASTENER_NO = {
    'Nail (round)': 'Spiker, runde', 'Nail (square/grooved)': 'Spiker, firkantet/rillet',
    'Screw': 'Skruer', 'Dowel': 'Dybler', 'Bolt': 'Bolter'
  };
  // Excel: "Fastener's info" (dmin, dmax, fuk,min / typical / max)
  var FASTENER_INFO = {
    Nail:  { dmin: 2, dmax: 8, fukMin: 600, fukTyp: 600, fukMax: null },
    Screw: { dmin: 4, dmax: 12, fukMin: 600, fukTyp: 800, fukMax: 1000 },
    Dowel: { dmin: 8, dmax: 30, fukMin: 360, fukTyp: 360, fukMax: 460 },
    Bolt:  { dmin: 8, dmax: 30, fukMin: 400, fukTyp: 800, fukMax: 1000 }
  };
  function finfo(ft) { return FASTENER_INFO[ft.indexOf('Nail') === 0 ? 'Nail' : ft]; }

  var SPACING_COLS = {
    P: 'Spiker | uten forboring | ρk ≤ 420 kg/m³ – EC5, 8.3.1.2, Tab. 8.3',
    Q: 'Spiker | uten forboring | 420 < ρk ≤ 500 kg/m³ – EC5, 8.3.1.2, Tab. 8.3',
    R: 'Spiker | med forboring – EC5, 8.3.1.2, Tab. 8.3',
    S: 'Bolter – EC5, 8.5.1.1, Tab. 8.4',
    T: 'Dybler – EC5, 8.6, Tab. 8.5'
  };
  var SPACING_LABEL = {
    a1: ['a₁', 'Avstand parallelt fiberretning'],
    a2: ['a₂', 'Avstand vinkelrett fiberretning'],
    a3t: ['a₃,t', 'Belastet endeavstand'],
    a3c: ['a₃,c', 'Ubelastet endeavstand'],
    a4t: ['a₄,t', 'Belastet kantavstand'],
    a4c: ['a₄,c', 'Ubelastet kantavstand']
  };

  function material(id) {
    for (var i = 0; i < MATERIALS.length; i++) if (MATERIALS[i].id === id) return MATERIALS[i];
    return MATERIALS[5];
  }
  function boltByD(d) {
    for (var i = 0; i < BOLTS.length; i++) if (BOLTS[i].d === d) return BOLTS[i];
    return null;
  }

  /* ------------------------- Delberegninger --------------------------- */

  // Avstandstabell (EC5 8.3.1.2 Tab. 8.3 / 8.5.1.1 Tab. 8.4 / 8.6 Tab. 8.5)
  function spacingTable(d, alphaDeg, steel) {
    var c = Math.abs(Math.cos(rad(alphaDeg))), s = Math.abs(Math.sin(rad(alphaDeg)));
    var f = steel ? 0.7 : 1; // EC5 8.3.1.4 – stål-tre: a1/a2 for spiker kan reduseres med 0,7 (som i regnearket)
    var back = 180 - alphaDeg;
    var endCompr = (back >= 150 && back < 210);
    var T = {};
    T.a1 = {
      P: (d < 5 ? (5 + 5 * c) : (5 + 7 * c)) * d * f, Q: (7 + 8 * c) * d * f, R: (4 + c) * d * f,
      S: (4 + c) * d, T: (3 + 2 * c) * d
    };
    T.a2 = { P: 5 * d * f, Q: 7 * d * f, R: (3 + s) * d * f, S: 4 * d, T: 3 * d };
    T.a3t = {
      P: (10 + 5 * c) * d, Q: (15 + 5 * c) * d, R: (7 + 5 * c) * d,
      S: Math.max(7 * d, 80), T: Math.max(7 * d, 80)
    };
    T.a3c = {
      P: 10 * d, Q: 15 * d, R: 7 * d,
      S: endCompr ? 4 * d : (1 + 6 * Math.sin(rad(back))) * d,
      T: endCompr ? Math.max(3.5 * d, 40) : T.a3t.T * Math.sin(rad(back))
    };
    T.a4t = {
      P: d < 5 ? (5 + 2 * s) * d : (5 + 5 * s) * d,
      Q: d < 5 ? (7 + 2 * s) * d : (7 + 5 * s) * d,
      R: d < 5 ? (3 + 2 * s) * d : (3 + 4 * s) * d,
      S: Math.max((2 + 2 * Math.sin(rad(alphaDeg))) * d, 3 * d),
      T: Math.max((2 + 2 * s) * d, 3 * d)
    };
    T.a4c = { P: 5 * d, Q: 7 * d, R: 3 * d, S: 3 * d, T: 3 * d };
    return T;
  }
  function spacingCol(fastener, d, predrill, rho) {
    if (fastener === 'Dowel') return 'T';
    if (fastener === 'Bolt') return 'S';
    if (d <= 6) return predrill === 'Yes' ? 'R' : (rho > 420 ? 'Q' : 'P');
    return 'S'; // som i regnearket: d > 6 mm → boltavstander
  }

  function preDrillRequired(fastener, def, d, rho, b) {
    if (fastener === 'Bolt' || fastener === 'Dowel') return 'Yes';
    return (def > 6 || rho > 500 || b < Math.max(7 * d, (13 * d - 30) * rho / 400)) ? 'Yes' : 'No';
  }

  // Hullkantfasthet (EC5 8.3.1.1(5), 8.5.1.1(2)) + k90
  function embedment(type, def, rho, pre, alphaDeg, tPanel) {
    var k90;
    if (type === 'Softwood') k90 = 1.35 + 0.015 * def;
    else if (type === 'Hardwood') k90 = 0.9 + 0.015 * def;
    else if (type === 'LVL') k90 = 1.3 + 0.015 * def;
    else k90 = 1.35 + 0.015 * def;
    var fh0;
    if (type === 'Plywood') fh0 = pre === 'Yes' ? 0.11 * (1 - 0.01 * def) * rho : 0.11 * rho * Math.pow(def, -0.3);
    else if (type === 'Hardboard') fh0 = 30 * Math.pow(def, -0.3) * Math.pow(tPanel, 0.6);
    else if (type === 'OSB' || type === 'Particleboard')
      fh0 = pre === 'Yes' ? 50 * Math.pow(def, -0.6) * Math.pow(tPanel, 0.2) : 65 * Math.pow(def, -0.7) * Math.pow(tPanel, 0.1);
    else fh0 = pre === 'Yes' ? 0.082 * (1 - 0.01 * def) * rho : 0.082 * rho * Math.pow(def, -0.3);
    var panel = (type === 'Plywood' || type === 'Hardboard' || type === 'OSB' || type === 'Particleboard');
    var fha;
    if (panel || def < 8) fha = fh0;
    else fha = fh0 / (k90 * Math.pow(Math.sin(rad(alphaDeg)), 2) + Math.pow(Math.cos(rad(alphaDeg)), 2));
    return { k90: k90, fh0: fh0, fha: fha, panel: panel };
  }
  function embedRef(fastener, d) {
    return (fastener === 'Dowel' || fastener === 'Bolt' || (fastener === 'Screw' && d > 6)) ? 'EC5, 8.5.1.1(2)' : 'EC5, 8.3.1.1(5)';
  }
  function yieldRef(fastener, d) {
    return (fastener === 'Dowel' || fastener === 'Bolt' || (fastener === 'Screw' && d > 6)) ? 'EC5, 8.5.1.1(1)' : 'EC5, 8.3.1.1(4)';
  }
  function ropeFraction(fastener, rope) {
    if (rope === 'No') return 0;
    return { 'Nail (round)': 0.15, 'Nail (square/grooved)': 0.25, 'Screw': 1, 'Bolt': 0.25, 'Dowel': 0 }[fastener] || 0;
  }
  function ropeRef(fastener, rope) {
    if (rope === 'No') return '';
    return 'EC5, 8.2.2(2), Tab. 8.1 – ' + FASTENER_NO[fastener];
  }
  function fmt2(v) { return isNum(v) ? v : NaN; }

  /* ------------------ Hovedfunksjon: kapasitet pr. festemiddel ------------------ */
  function singleFastener(inp) {
    var TT = inp.conn === 'TT';
    var sub = inp.sub;
    var out = { errors: [], warnings: [], sections: [] };
    var d = inp.d;
    var ft = inp.fastener;
    var info = finfo(ft);
    var isScrew = ft === 'Screw', isBolt = ft === 'Bolt', isDowel = ft === 'Dowel', isNail = ft.indexOf('Nail') === 0;

    // ---- materialer
    var m1 = material(inp.class1), m2 = TT ? material(inp.class2) : null;
    var gM = inp.gammaM, kmod = inp.kmod;

    // ---- effektiv diameter
    var defTyp = isScrew ? 0.7 * d : d;
    var def = isNum(inp.defSup) && inp.defSup > 0 ? inp.defSup : defTyp;

    // ---- fuk
    var fuk = isNum(inp.fuk) && inp.fuk > 0 ? inp.fuk : info.fukTyp;

    // ---- geometri / effektive tykkelser
    var t1, t2, tt = null, ts = null, b1 = inp.b1, b2 = inp.b2, lpen = inp.lpen, lef;
    var geom = {};
    if (TT) {
      t1 = Math.min(b1, sub === 'b' ? lpen - b1 - b2 : b1);
      t2 = Math.min(b2, sub === 'b' ? b2 : lpen - b1);
      lef = isNum(inp.lef) && inp.lef > 0 ? inp.lef : lpen;
      geom = { t1: t1, t2: t2 };
      if (sub !== 'b' && lpen <= b1) out.errors.push('Festemiddelet når ikke inn i element 2: l_pen ≤ b₁.');
      if (sub === 'b' && lpen - b1 - b2 <= 0) out.errors.push('Festemiddelet når ikke inn i det siste elementet: l_pen ≤ b₁ + b₂.');
      if (sub === 'c' && b2 - t2 < 4 * d) out.warnings.push('Festemidlenes overlapp tilfredsstiller ikke kravet (EC5, 8.3.1.1).');
    } else {
      var tst = inp.tsteel;
      lef = isNum(inp.lef) && inp.lef > 0 ? inp.lef : lpen;
      var b = inp.b;
      tt = Math.min(b, sub === 'a' ? lpen - tst : (sub === 'b' ? (lpen - tst) / 2 : b));
      geom = { t: tt };
      ts = tst;
      if (tt <= 0) out.errors.push('Ingen innstikk i treet: l_pen ≤ plate­tykkelse.');
    }

    // ---- forboring
    var pre1, pre2;
    if (TT) {
      var req1 = preDrillRequired(ft, def, d, m1.rhok, b1), req2 = preDrillRequired(ft, def, d, m2.rhok, b2);
      pre1 = inp.predrill1 && inp.predrill1 !== 'auto' ? inp.predrill1 : req1;
      pre2 = inp.predrill2 && inp.predrill2 !== 'auto' ? inp.predrill2 : req2;
      out.preReq = [req1, req2];
    } else {
      var req = preDrillRequired(ft, def, d, m1.rhok, inp.b);
      pre1 = inp.predrill1 && inp.predrill1 !== 'auto' ? inp.predrill1 : req;
      out.preReq = [req];
    }
    out.pre = [pre1, pre2];

    // ---- flytemoment
    var MyEC5 = (ft === 'Nail (square/grooved)' ? 0.45 : 0.3) * fuk * Math.pow(def, 2.6);
    var My = isNum(inp.MySup) && inp.MySup > 0 ? inp.MySup : MyEC5;

    // ---- hullkantfasthet
    var e1 = embedment(m1.type, def, m1.rhok, pre1, TT ? inp.alpha1 : inp.alpha, TT ? t1 : tt);
    var e2 = TT ? embedment(m2.type, def, m2.rhok, pre2, inp.alpha2, t2) : null;
    var beta = TT ? e2.fha / e1.fha : 1;

    // ---- uttrekk / tau-effekt
    var dh = isNum(inp.dh) && inp.dh > 0 ? inp.dh : 2 * d;
    var dNut = 1.5 * d;
    var fc90 = TT ? Math.min(m1.fc90k == null ? 2.5 : m1.fc90k, m2.fc90k == null ? 2.5 : m2.fc90k) : (m1.fc90k == null ? 2.5 : m1.fc90k);
    var bolt = isBolt ? boltByD(d) : null;
    var wd = { dh: dh };
    var rho1 = m1.rhok, rho2 = TT ? m2.rhok : null;
    var FaxSteel = null, FaxTimber = null, FaxHead = null, fax = null, fhead = null;
    var FaxRk = 0;

    if (isDowel) {
      FaxRk = 0;
    } else if (isNail) {
      if (TT) {
        fax = 20e-6 * Math.pow(sub === 'b' ? rho1 : rho2, 2);
        FaxTimber = fax * d * (sub === 'b' ? t1 : t2);
        fhead = 70e-6 * rho1 * rho1;
        FaxHead = fhead * dh * dh;
        FaxSteel = 0.9 * PI * Math.pow(def / 2, 2) * fuk;
        FaxRk = Math.min(FaxTimber, FaxHead);            // som i regnearket (stål medregnes ikke for tre-tre)
      } else {
        fax = 20e-6 * rho1 * rho1;
        FaxTimber = fax * d * (sub === 'c' ? tt / 2 : tt);
        fhead = 70e-6 * rho1 * rho1;
        FaxHead = fhead * dh * dh;
        FaxSteel = 0.9 * PI * Math.pow(def / 2, 2) * fuk;
        FaxRk = Math.min(FaxSteel, FaxTimber, FaxHead);
      }
    } else if (isScrew) {
      FaxSteel = 0.9 * PI * Math.pow(def / 2, 2) * fuk;
      if (TT) {
        var tx = sub === 'b' ? t1 : t2, rx = sub === 'b' ? rho1 : rho2;
        fax = 0.52 * Math.pow(d, -0.5) * Math.pow(Math.min(lef, tx), -0.1) * Math.pow(rx, 0.8);
        FaxTimber = fax * d * Math.min(lef, tx) * Math.min(d / 8, 1) / 1.0;
        fhead = 10;
        FaxHead = fhead * dh * dh * Math.pow(rho1 / 350, 0.8);
        FaxRk = Math.min(FaxTimber, FaxHead);
      } else {
        fax = sub === 'a' ? 0.52 * Math.pow(d, -0.5) * Math.pow(Math.min(lef, tt), -0.1) * Math.pow(rho1, 0.8) : 0; // som i regnearket
        FaxTimber = fax * d * (sub === 'c' ? Math.min(lef, tt) / 2 : Math.min(lef, tt)) * Math.min(d / 8, 1) / 1.0;
        fhead = null; FaxHead = null;
        FaxRk = Math.min(FaxSteel, FaxTimber);
      }
    } else if (isBolt) {
      var As = bolt ? bolt.As : NaN;
      FaxSteel = (inp.boltType === 'Countersunk' ? 0.63 : 0.9) * As * fuk;  // N (As i mm², fub i N/mm²)
      FaxHead = 3 * fc90 * PI / 4 * (Math.pow(Math.max(dh, dNut), 2) - Math.pow(d + 1, 2));
      FaxRk = Math.min(FaxSteel, FaxHead);
      if (!bolt) out.errors.push('Bolt-dimensjon ikke funnet i boltetabellen.');
    }
    var FaxRd = FaxRk * kmod / gM; // N  (TT: √(kmod,1·kmod,2)/γM, samme verdi begge elementer)
    var frac = ropeFraction(ft, inp.rope);
    var ropeCap = FaxRk / 4;

    function rp(J) { return Math.min(frac * J, ropeCap); }

    // ---- bruddformer
    var modes = [], FvRk, gov, FvRkThin = null, FvRkThick = null, plateClass = null;
    function addMode(id, label, ref, J, useRope, grp) {
      var r = useRope ? rp(J) : 0;
      modes.push({ id: id, label: label, ref: ref, johansen: J, rope: r, total: J + r, ropeShare: useRope && J ? r / J : null, grp: grp || null });
    }
    var fh1 = e1.fha, fh2 = TT ? e2.fha : null;

    if (TT) {
      var r12 = t2 / t1;
      if (sub !== 'b') {
        addMode('a', 'Brudd (a)', 'EC5, 8.2.2, Lign. (8.6a)', fh1 * t1 * d, false);
        addMode('b', 'Brudd (b)', 'EC5, 8.2.2, Lign. (8.6b)', fh2 * t2 * d, false);
        addMode('c', 'Brudd (c)', 'EC5, 8.2.2, Lign. (8.6c)',
          fh1 * t1 * d / (1 + beta) * (Math.sqrt(beta + 2 * beta * beta * (1 + r12 + r12 * r12) + Math.pow(beta, 3) * r12 * r12) - beta * (1 + r12)), true);
        addMode('d', 'Brudd (d)', 'EC5, 8.2.2, Lign. (8.6d)',
          1.05 * fh1 * t1 * d / (2 + beta) * (Math.sqrt(2 * beta * (1 + beta) + 4 * beta * (2 + beta) * My / (fh1 * d * t1 * t1)) - beta), true);
        addMode('e', 'Brudd (e)', 'EC5, 8.2.2, Lign. (8.6e)',
          1.05 * fh1 * t2 * d / (1 + 2 * beta) * (Math.sqrt(2 * beta * beta * (1 + beta) + 4 * beta * (1 + 2 * beta) * My / (fh1 * d * t2 * t2)) - beta), true);
        addMode('f', 'Brudd (f)', 'EC5, 8.2.2, Lign. (8.6f)',
          1.15 * Math.sqrt(2 * beta / (1 + beta)) * Math.sqrt(2 * My * fh1 * d), true);
        FvRk = Math.min.apply(null, modes.map(function (x) { return x.total; })) / 1000;
        out.shearType = 'enkelt skjærsnitt';
        out.planes = 1;
      } else {
        addMode('g', 'Brudd (g)', 'EC5, 8.2.2, Lign. (8.7g)', fh1 * t1 * d, false);
        addMode('h', 'Brudd (h)', 'EC5, 8.2.2, Lign. (8.7h)', 0.5 * fh2 * t2 * d, false);
        addMode('j', 'Brudd (j)', 'EC5, 8.2.2, Lign. (8.7j)',
          1.05 * fh1 * t1 * d / (2 + beta) * (Math.sqrt(2 * beta * (1 + beta) + 4 * beta * (2 + beta) * My / (fh1 * d * t1 * t1)) - beta), true);
        addMode('k', 'Brudd (k)', 'EC5, 8.2.2, Lign. (8.7k)',
          1.15 * Math.sqrt(2 * beta / (1 + beta)) * Math.sqrt(2 * My * fh1 * d), true);
        FvRk = Math.min.apply(null, modes.map(function (x) { return x.total; })) / 1000;
        out.shearType = 'dobbelt skjærsnitt';
        out.planes = 2;
      }
    } else {
      var tst2 = inp.tsteel;
      var tThin = 0.5 * d, tThick = d;
      plateClass = tst2 <= tThin ? 'Tynn plate' : (tst2 >= tThick ? 'Tykk plate' : 'Tynn–tykk plate (interpolert)');
      var fh = fh1;
      var root2 = Math.sqrt(2 + 4 * My / (fh * d * tt * tt)) - 1;
      var JthinK = 1.15 * Math.sqrt(2 * My * fh * d);
      var JthickE = 2.3 * Math.sqrt(My * fh * d);
      var JthickD = fh * tt * d * root2;
      if (sub === 'a') {
        addMode('a', 'Brudd (a) – tynn plate', 'EC5, 8.2.3, Lign. (8.9a)', 0.4 * fh * tt * d, false, 'thin');
        addMode('b', 'Brudd (b) – tynn plate', 'EC5, 8.2.3, Lign. (8.9b)', JthinK, true, 'thin');
        addMode('c', 'Brudd (c) – tykk plate', 'EC5, 8.2.3, Lign. (8.10c)', fh * tt * d, false, 'thick');
        addMode('d', 'Brudd (d) – tykk plate', 'EC5, 8.2.3, Lign. (8.10d)', JthickD, true, 'thick');
        addMode('e', 'Brudd (e) – tykk plate', 'EC5, 8.2.3, Lign. (8.10e)', JthickE, true, 'thick');
        out.shearType = 'enkelt skjærsnitt (stålplate utenpå)'; out.planes = 1;
      } else if (sub === 'b') {
        addMode('f', 'Brudd (f)', 'EC5, 8.2.3, Lign. (8.11f)', fh * tt * d, false, 'thick');
        addMode('g', 'Brudd (g)', 'EC5, 8.2.3, Lign. (8.11g)', JthickD, true, 'thick');
        addMode('h', 'Brudd (h)', 'EC5, 8.2.3, Lign. (8.11h)', JthickE, true, 'thick');
        out.shearType = 'dobbelt skjærsnitt (innslisset stålplate)'; out.planes = 2;
      } else {
        addMode('j', 'Brudd (j) – tynn plate', 'EC5, 8.2.3, Lign. (8.12j)', 0.5 * fh * tt * d, false, 'thin');
        addMode('k', 'Brudd (k) – tynn plate', 'EC5, 8.2.3, Lign. (8.12k)', JthinK, true, 'thin');
        addMode('l', 'Brudd (l) – tykk plate', 'EC5, 8.2.3, Lign. (8.13l)', 0.5 * fh * tt * d, false, 'thick');
        addMode('m', 'Brudd (m) – tykk plate', 'EC5, 8.2.3, Lign. (8.13m)', JthickE, true, 'thick');
        out.shearType = 'dobbelt skjærsnitt (stålplater utenpå)'; out.planes = 2;
      }
      var thinModes = modes.filter(function (x) { return x.grp === 'thin'; }), thickModes = modes.filter(function (x) { return x.grp === 'thick'; });
      // Regnearket: tynn plate = min av tynne bruddformer, tykk plate = min av tykke
      FvRkThin = thinModes.length ? Math.min.apply(null, thinModes.map(function (x) { return x.total; })) / 1000 : null;
      FvRkThick = thickModes.length ? Math.min.apply(null, thickModes.map(function (x) { return x.total; })) / 1000 : null;
      if (sub === 'b') { FvRk = FvRkThick; plateClass = 'Innslisset plate (kun tykk-plate-formler, EC5 8.2.3(3))'; }
      else if (tst2 <= tThin) FvRk = FvRkThin;
      else if (tst2 >= tThick) FvRk = FvRkThick;
      else FvRk = (FvRkThick - FvRkThin) / (tThick - tThin) * (tst2 - tThin) + FvRkThin;
    }
    // styrende bruddform
    var minTot = Infinity;
    var candidates = modes;
    if (!TT) {
      if (sub !== 'b') {
        var useThin = inp.tsteel <= 0.5 * d, useThick = inp.tsteel >= d;
        candidates = modes.filter(function (x) { return useThin ? x.grp === 'thin' : (useThick ? x.grp === 'thick' : true); });
      }
    }
    candidates.forEach(function (x) { if (x.total < minTot) { minTot = x.total; gov = x; } });
    if (gov) modes.forEach(function (x) { x.governing = (x === gov); });

    var FvRd = FvRk * kmod / gM; // kN per skjærsnitt per festemiddel
    var FaxRdkN = FaxRd / 1000;
    // For TT brukes √(kmod1·kmod2)/γM,maks – begge elementer har samme verdier → kmod/γM

    // ---- stivhet
    var rhom = TT ? Math.sqrt(m1.rhomean * m2.rhomean) : m1.rhomean;
    var preAny = TT ? (pre1 === 'No' || pre2 === 'No') : (pre1 === 'No');
    var Kser = (preAny ? Math.pow(rhom, 1.5) * Math.pow(d, 0.8) / 30 : Math.pow(rhom, 1.5) * d / 23) * (!TT && inp.doubleStiff === 'Yes' ? 2 : 1);

    // ---- avstander
    var sp = [];
    if (TT) {
      sp.push({ name: 'Element 1', alpha: inp.alpha1, rho: m1.rhok, pre: pre1 });
      sp.push({ name: 'Element 2', alpha: inp.alpha2, rho: m2.rhok, pre: pre2 });
    } else sp.push({ name: 'Tre', alpha: inp.alpha, rho: m1.rhok, pre: pre1 });
    sp.forEach(function (s) {
      s.table = spacingTable(d, s.alpha, !TT);
      s.col = spacingCol(ft, d, s.pre, s.rho);
      s.colTitle = SPACING_COLS[s.col];
      s.vals = {};
      Object.keys(s.table).forEach(function (k) { s.vals[k] = s.table[k][s.col]; });
    });

    // ---- validering
    if (!TT && isScrew && sub !== 'a') out.warnings.push('Regnearket setter utrekkskapasiteten for skruer til 0 for utførelse (b) og (c) (F_ax,Rd = 0) – samme er lagt til grunn her.');
    if (isNaN(d) || d <= 0) out.errors.push('Diameter d må være > 0.');
    if (d < info.dmin || d > info.dmax)
      out.warnings.push('d = ' + d + ' mm ligger utenfor typisk område for ' + FASTENER_NO[ft].toLowerCase() + ' (' + info.dmin + '–' + info.dmax + ' mm).');
    if (info.fukMin && fuk < info.fukMin) out.warnings.push('f_uk = ' + fuk + ' N/mm² er under minimumsverdi (' + info.fukMin + ' N/mm²).');
    if (info.fukMax && fuk > info.fukMax) out.warnings.push('f_uk = ' + fuk + ' N/mm² er over maksverdi (' + info.fukMax + ' N/mm²).');

    // ---- rader til «beregninger»
    var S = out.sections;
    function sec(title, ref) { var s = { title: title, ref: ref || '', rows: [], modes: null }; S.push(s); return s; }
    function row(s, sym, label, val, unit, ref, expr) { s.rows.push({ sym: sym, label: label, val: val, unit: unit || '', ref: ref || '', expr: expr || '' }); }

    var s1 = sec('Materialer og partialfaktorer');
    row(s1, TT ? 'Klasse 1' : 'Klasse', 'Fasthetsklasse', m1.id, '', 'Materials');
    row(s1, 'Type', 'Materialtype', m1.type, '', 'Materials');
    row(s1, 'ρk' + (TT ? ',1' : ''), 'Karakteristisk densitet', m1.rhok, 'kg/m³', 'Materials');
    row(s1, 'ρmean' + (TT ? ',1' : ''), 'Midlere densitet', m1.rhomean, 'kg/m³', 'Materials');
    if (TT) {
      row(s1, 'Klasse 2', 'Fasthetsklasse', m2.id, '', 'Materials');
      row(s1, 'Type', 'Materialtype', m2.type, '', 'Materials');
      row(s1, 'ρk,2', 'Karakteristisk densitet', m2.rhok, 'kg/m³', 'Materials');
      row(s1, 'ρmean,2', 'Midlere densitet', m2.rhomean, 'kg/m³', 'Materials');
    }
    row(s1, 'γM', 'Partialfaktor for forbindelser', gM, '', 'EC5, 2.4.1, Tab. 2.3');
    row(s1, 'kmod', 'Modifikasjonsfaktor', kmod, '', 'EC5, 3.1.3, Tab. 3.1');

    var s2 = sec('Effektive tykkelser / innstikk');
    if (TT) {
      row(s2, 't₁', 'Effektiv innstikksdybde i element 1', t1, 'mm', '', sub === 'b' ? 'min(b₁ ; l_pen − b₁ − b₂)' : 'min(b₁ ; b₁)');
      row(s2, 't₂', 'Effektiv innstikksdybde i element 2', t2, 'mm', '', sub === 'b' ? 'min(b₂ ; b₂)' : 'min(b₂ ; l_pen − b₁)');
    } else {
      row(s2, 't' + (sub === 'c' ? '₂' : '₁'), 'Effektiv innstikksdybde i tre', tt, 'mm', '',
        sub === 'a' ? 'min(b ; l_pen − t_stål)' : (sub === 'b' ? 'min(b ; (l_pen − t_stål)/2)' : 'min(b ; b)'));
      row(s2, 't_stål', 'Platetykkelse', inp.tsteel, 'mm');
      row(s2, 't_tynn', 'Grense for tynn plate (0,5·d)', 0.5 * d, 'mm', 'EC5, 8.2.3');
      row(s2, 't_tykk', 'Grense for tykk plate (d)', d, 'mm', 'EC5, 8.2.3');
      row(s2, 'Plateklasse', 'Klassifisering', plateClass, '', 'EC5, 8.2.3');
    }

    var s3 = sec('Festemiddel – flytemoment', yieldRef(ft, d));
    row(s3, 'd_ef', 'Effektiv diameter', def, 'mm', '', isScrew ? 'def ≈ 0,7·d (skruer)' : 'def ≈ d');
    row(s3, 'f_uk', 'Strekkfasthet festemiddel', fuk, 'N/mm²');
    row(s3, 'M_y,Rk', 'Karakteristisk flytemoment', My, 'N·mm', isNum(inp.MySup) && inp.MySup > 0 ? 'Leverandør (ETA)' : yieldRef(ft, d),
      isNum(inp.MySup) && inp.MySup > 0 ? '' : (ft === 'Nail (square/grooved)' ? '0,45·f_uk·d_ef^2,6' : '0,3·f_uk·d_ef^2,6'));

    var s4 = sec('Hullkantfasthet', embedRef(ft, d));
    function embRows(lbl, e, rho, alpha, pre) {
      row(s4, 'ρk' + lbl, 'Densitet', rho, 'kg/m³');
      row(s4, 'Forboret' + lbl, 'Forboring i element', pre, '', isDowel || isBolt ? 'EC5, 8.5.1.1' : 'EC5, 8.3.1.1(2), 8.3.1.2(6)');
      row(s4, 'α' + lbl, 'Vinkel kraft–fiber', alpha, '°');
      row(s4, 'k₉₀' + lbl, 'Faktor k₉₀', e.k90, '', 'EC5, 8.5.1.1(2), Lign. (8.33)');
      row(s4, 'f_h,0,k' + lbl, 'Hullkantfasthet parallelt fiber', e.fh0, 'N/mm²', embedRef(ft, d));
      row(s4, 'f_h,α,k' + lbl, 'Hullkantfasthet i vinkel α', e.fha, 'N/mm²', embedRef(ft, d), 'f_h,0,k / (k₉₀·sin²α + cos²α)');
    }
    if (TT) { embRows(',1', e1, m1.rhok, inp.alpha1, pre1); embRows(',2', e2, m2.rhok, inp.alpha2, pre2); row(s4, 'β', 'Forhold f_h,2,k / f_h,1,k', beta, '', 'EC5, 8.2.2'); }
    else embRows('', e1, m1.rhok, inp.alpha, pre1);

    var s5 = sec('Utrekksfasthet og tau-effekt', 'EC5, 8.2.2(2)');
    row(s5, 'Tau-effekt', 'Medregnet?', inp.rope, '', ropeRef(ft, inp.rope));
    row(s5, 'Δ', 'Øvre grense bidrag tau-effekt', frac * 100, '%', 'EC5, 8.2.2(2), Tab. 8.1');
    if (!isDowel) {
      row(s5, 'd_h', isBolt ? 'Skive-/hodediameter' : 'Hodediameter', dh, 'mm', '', '≈ 2·d');
      if (isBolt) row(s5, 'd_mutter', 'Mutterdiameter', dNut, 'mm', '', '≈ 1,5·d');
      if (isBolt) row(s5, 'f_c,90,k', 'Trykkfasthet 90° (minste av elementene)', fc90, 'N/mm²', 'Materials');
      if (isNail || isScrew) row(s5, 'f_ax,k', 'Karakteristisk utrekksfasthet', fax, 'N/mm²', isNail ? 'EC5, 8.3.2' : 'EC5, 8.7.2(4)', isNail ? '20·10⁻⁶·ρk²' : '0,52·d⁻⁰·⁵·l_ef⁻⁰·¹·ρk⁰·⁸');
      if (isNail || (isScrew && fhead)) row(s5, 'f_head,k', 'Karakteristisk hodegjennomtrekk', fhead, 'N/mm²', isNail ? 'EC5, 8.3.2' : 'ETA-12/0062');
      if (FaxSteel != null && !(TT && (isNail || isScrew))) row(s5, 'F_ax,Rk (stål)', 'Strekkapasitet i festemiddel', FaxSteel, 'N', 'EC3-1-8, 3.6.1, Tab. 3.4', isBolt ? (inp.boltType === 'Countersunk' ? '0,63·A_s·f_ub' : '0,9·A_s·f_ub') : '0,9·π·(d_ef/2)²·f_uk');
      if (FaxTimber != null) row(s5, 'F_ax,Rk (tre)', 'Utrekkskapasitet', FaxTimber, 'N', isNail ? 'EC5, 8.3.2' : 'EC5, 8.7.2(4)');
      if (FaxHead != null) row(s5, 'F_head,Rk', 'Hodegjennomtrekk', FaxHead, 'N', isBolt ? 'EC5, 8.5.2(2)' : (isNail ? 'EC5, 8.3.2' : 'EC5, 8.7.2(6)'));
    }
    row(s5, 'F_ax,Rk', 'Karakteristisk aksialkapasitet (min av ovenstående)', FaxRk, 'N');
    row(s5, 'F_ax,Rd', 'Dimensjonerende aksialkapasitet', FaxRd, 'N', '', 'k_mod·F_ax,Rk / γM');

    var s6 = sec('Skjærkapasitet – Johansen-bruddformer' + ' (' + out.shearType + ')', TT ? 'EC5, 8.2.2' : 'EC5, 8.2.3');
    s6.modes = modes;
    if (!TT) {
      row(s6, 'F_v,Rk,tynn', 'Kapasitet tynn plate', FvRkThin, 'kN');
      row(s6, 'F_v,Rk,tykk', 'Kapasitet tykk plate', FvRkThick, 'kN');
    }
    row(s6, 'F_v,Rk', 'Karakteristisk skjærkapasitet (pr. skjærsnitt og festemiddel)', FvRk, 'kN');
    row(s6, 'F_v,Rd', 'Dimensjonerende skjærkapasitet', FvRd, 'kN', '', 'k_mod·F_v,Rk / γM');

    var s7 = sec('Stivhet', 'EC5, 7.1, Tab. 7.1');
    row(s7, 'ρm', 'Midlere densitet', rhom, 'kg/m³', 'EC5, 7.1(2)', TT ? '√(ρm,1·ρm,2)' : '');
    row(s7, 'K_ser', 'Forskyvningsmodul (pr. skjærsnitt og festemiddel)', Kser, 'N/mm', 'EC5, 7.1, Tab. 7.1',
      preAny ? 'ρm^1,5·d^0,8 / 30' : 'ρm^1,5·d / 23');
    row(s7, 'K_u', 'Forskyvningsmodul i bruddgrense (2/3·K_ser)', 2 / 3 * Kser, 'N/mm', 'EC5, 2.2.2');

    var s8 = sec('Minste avstander (a₁ … a₄,c)', 'EC5, 8.3.1.2 / 8.5.1.1 / 8.6');
    s8.spacing = sp;

    out.d = d; out.def = def; out.fuk = fuk; out.My = My; out.e1 = e1; out.e2 = e2; out.beta = beta;
    out.t1 = TT ? t1 : tt; out.t2 = TT ? t2 : null; out.tsteel = ts;
    out.modes = modes; out.gov = gov; out.FvRk = FvRk; out.FvRd = FvRd; out.FaxRk = FaxRk; out.FaxRd = FaxRdkN;
    out.FvRkThin = FvRkThin; out.FvRkThick = FvRkThick; out.plateClass = plateClass;
    out.Kser = Kser; out.spacing = sp; out.rope = frac; out.dh = dh; out.rhom = rhom;
    out.fc90 = fc90; out.bolt = bolt; out.m1 = m1; out.m2 = m2; out.lef = lef;
    out.dNut = dNut; out.FaxSteel = FaxSteel; out.FaxTimber = FaxTimber; out.FaxHead = FaxHead;
    return out;
  }

  /* ------------------------ Gruppekapasitet ------------------------ */
  function nefAlong(n, nOther, a, d, aligned) {
    // aligned = lasten virker parallelt fiberretning i rekkens retning (EC5 8.5.1.1(4), Lign. 8.34)
    if (!aligned) return n * nOther;
    if (n === 1) return n * nOther;
    return Math.min(n, Math.pow(n, 0.9) * Math.pow(a / (13 * d), 0.25)) * nOther;
  }

  function groupCalc(inp, sf) {
    var TT = inp.conn === 'TT';
    var g = { errors: [], warnings: [] };
    var nx = Math.max(1, Math.round(inp.nx)), ny = Math.max(1, Math.round(inp.ny));
    var dx = inp.dx, dy = inp.dy, d = inp.d;
    var n = nx * ny;
    var planes = isNum(inp.planes) && inp.planes > 0 ? inp.planes : sf.planes;
    var FvRd = sf.FvRd, FaxRd = sf.FaxRd;
    var a1g = inp.gAlpha1, a2g = TT ? inp.gAlpha2 : null;

    // ---- punkter (rutenett, X rad for rad som i regnearket)
    var pts = [];
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) pts.push({ id: pts.length + 1, x: i * dx, y: j * dy });
    var cx = 0, cy = 0; pts.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= n; cy /= n;
    g.CR = { x: cx, y: cy };
    g.pts = pts; g.n = n; g.nx = nx; g.ny = ny; g.dx = dx; g.dy = dy; g.planes = planes;

    // ---- effektivt antall festemidler (EC5 8.5.1.1(4) Lign. 8.34 og 8.7.2(8) Lign. 8.41)
    function nefFor(alpha) {
      var nfx = nefAlong(nx, ny, dx, d, alpha === 0);
      var nfy = alpha === 90 ? (ny === 1 ? nx * ny : nx * Math.min(ny, Math.pow(ny, 0.9) * Math.pow(dy / (13 * d), 0.25))) : nx * ny;
      return { x: nfx, y: nfy, z: Math.pow(n, 0.9) };
    }
    var nef = [nefFor(a1g)];
    if (TT) nef.push(nefFor(a2g)); else nef.push({ x: n, y: n, z: Math.pow(n, 0.9) });
    // Excel-konvensjon: nef,x for α=0 → alpha===0 gir reduksjon langs X; nef,y for α=90 → reduksjon langs Y
    nef.forEach(function (e) { e.sx = e.x / n; e.sy = e.y / n; e.sz = e.z / n; });
    g.nef = nef;

    // ---- kapasitet ved enkeltlaster
    var sumKx = 0, sumKy = 0, sumKr = 0, maxJy = 0, maxJx = 0, maxJr = 0;
    pts.forEach(function (p) {
      p.jx = p.x - cx; p.jy = p.y - cy; p.r = Math.sqrt(p.jx * p.jx + p.jy * p.jy);
      var a = Math.atan2(p.jy, p.jx) * 180 / PI; if (a < 0) a += 360; p.ang = (p.jx === 0 && p.jy === 0) ? 0 : a;
      sumKx += p.jx * p.jx; sumKy += p.jy * p.jy; sumKr += p.r * p.r;
      maxJy = Math.max(maxJy, Math.abs(p.jy)); maxJx = Math.max(maxJx, Math.abs(p.jx)); maxJr = Math.max(maxJr, p.r);
    });
    g.sumKx = sumKx; g.sumKy = sumKy; g.sumKr = sumKr;
    function capFor(e) {
      return {
        FX: FvRd * planes * e.x, FY: FvRd * planes * e.y, FZ: FaxRd * e.z,
        MX: maxJy > 0 ? e.sz * FaxRd * sumKy / maxJy / 1000 : 0,
        MY: maxJx > 0 ? e.sz * FaxRd * sumKx / maxJx / 1000 : 0,
        MZ: maxJr > 0 ? FvRd * planes * sumKr / maxJr / 1000 : 0
      };
    }
    g.cap = [capFor(nef[0])]; if (TT) g.cap.push(capFor(nef[1]));

    // ---- laster
    var L = inp.loads;
    var Ep = { FX: L.FX / planes, FY: L.FY / planes, FZ: L.FZ, MX: L.MX, MY: L.MY, MZ: L.MZ / planes };
    g.Ep = Ep;
    if (L.MX !== 0 && sumKy === 0) g.errors.push('M_X kan ikke tas opp – alle festemidler ligger på én rad langs X (ingen arm).');
    if (L.MY !== 0 && sumKx === 0) g.errors.push('M_Y kan ikke tas opp – alle festemidler ligger på én rad langs Y (ingen arm).');
    if (L.MZ !== 0 && sumKr === 0) g.errors.push('M_Z kan ikke tas opp av ett enkelt festemiddel.');
    if (FaxRd === 0 && (L.FZ !== 0 || L.MX !== 0 || L.MY !== 0))
      g.errors.push('Aksiallast/moment om X/Y påført, men valgt festemiddel har ingen uttrekkskapasitet (F_ax,Rd = 0).');

    // ---- krefter i hvert festemiddel (fritt rotasjonssenter = tyngdepunkt)
    var interaction = inp.interaction === 'lin' ? 'lin' : (inp.interaction === 'quad' ? 'quad' : (inp.fastener === 'Nail (round)' ? 'lin' : 'quad'));
    g.interaction = interaction;
    pts.forEach(function (p) {
      var FxD = Ep.FX / n, FyD = Ep.FY / n, FzD = Ep.FZ / n;
      var FzMx = sumKy > 0 ? Ep.MX * p.jy * 0.001 / (sumKy * 1e-6) : 0;
      var FzMy = sumKx > 0 ? -Ep.MY * p.jx * 0.001 / (sumKx * 1e-6) : 0;
      var k = sumKr > 0 ? Ep.MZ * p.r * 0.001 / (sumKr * 1e-6) : 0;
      var FxMz = -k * Math.sin(rad(p.ang)), FyMz = k * Math.cos(rad(p.ang));
      p.Fx = FxD + FxMz; p.Fy = FyD + FyMz; p.Fz = FzD + FzMx + FzMy;
      p.parts = { FxD: FxD, FyD: FyD, FzD: FzD, FzMx: FzMx, FzMy: FzMy, FxMz: FxMz, FyMz: FyMz };
      p.K = Math.sqrt(p.Fx * p.Fx + p.Fy * p.Fy);
      p.L = FvRd > 0 ? p.K / FvRd : Infinity;
      p.byMember = nef.slice(0, TT ? 2 : 1).map(function (e) {
        var G = Math.abs(p.Fx) / (e.sx * FvRd), H = Math.abs(p.Fy) / (e.sy * FvRd);
        var I = FaxRd > 0 ? Math.abs(p.Fz) / (e.sz * FaxRd) : (Math.abs(p.Fz) > 1e-9 ? Infinity : 0);
        var mx = Math.max(G, H, p.L);
        var Mc = interaction === 'lin' ? (FaxRd === 0 ? 0 : I) + mx : (FaxRd === 0 ? 0 : I * I) + mx * mx;
        if (FaxRd === 0 && Math.abs(p.Fz) > 1e-9) Mc = Infinity;
        return { G: G, H: H, I: I, M: Mc, S: mx, U: Math.max(mx, Mc) };
      });
    });
    g.members = nef.slice(0, TT ? 2 : 1).map(function (e, mi) {
      var mx = { G: 0, H: 0, I: 0, L: 0, M: 0, S: 0, U: 0 };
      pts.forEach(function (p) {
        var b = p.byMember[mi];
        mx.G = Math.max(mx.G, b.G); mx.H = Math.max(mx.H, b.H); mx.I = Math.max(mx.I, b.I);
        mx.L = Math.max(mx.L, p.L); mx.M = Math.max(mx.M, b.M); mx.S = Math.max(mx.S, b.S); mx.U = Math.max(mx.U, b.U);
      });
      return mx;
    });
    g.UF = Math.max.apply(null, g.members.map(function (m) { return m.U; }));
    var sumF = { x: 0, y: 0, z: 0, mz: 0 };
    pts.forEach(function (p) { sumF.x += p.Fx; sumF.y += p.Fy; sumF.z += p.Fz; });
    g.sumF = sumF;
    var Kmax = 0, FzMaxAbs = 0; pts.forEach(function (p) { Kmax = Math.max(Kmax, p.K); FzMaxAbs = Math.max(FzMaxAbs, Math.abs(p.Fz)); });
    g.Kmax = Kmax; g.FzMaxAbs = FzMaxAbs;
    pts.forEach(function (p) { p.uf = Math.max.apply(null, p.byMember.map(function (b) { return b.U; })); });
    g.ok = g.UF <= 1 + 1e-9 && g.errors.length === 0;

    // ---- stivhet
    var Kser = sf.Kser; // N/mm = kN/m
    g.stiff = {
      Kser: Kser, Ku: 2 / 3 * Kser,
      KXsls: planes * Kser * n, KXuls: planes * 2 / 3 * Kser * n,
      Ktsls: planes * Kser * sumKr * 1e-6, Ktuls: planes * 2 / 3 * Kser * sumKr * 1e-6
    };

    // ---- plate (kun bolt/dybel i stålplate) – EC3-1-8 Tab. 3.4
    if (!TT && (inp.fastener === 'Bolt' || inp.fastener === 'Dowel') && inp.plate) {
      var P = inp.plate, fub = sf.fuk;
      var k1 = Math.min(2.8 * P.e2 / P.d0 - 1.7, 1.4 * P.p2 / P.d0 - 1.7, 2.5);
      var ab = Math.min(P.e1 / (3 * P.d0), P.p1 / (3 * P.d0) - 0.25, fub / P.fu, 1);
      var Fb = k1 * ab * P.fu * d * P.t / P.gM2 * 0.001;
      var dm = P.dm || 2 * d;
      var Bp = 0.6 * PI * dm * P.t * P.fu / P.gM2 * 0.001;
      g.plate = { k1: k1, alphaB: ab, FbRd: Fb, BpRd: Bp, dm: dm, ufB: Kmax / Fb, ufP: FzMaxAbs / Bp, input: P };
      g.ok = g.ok && g.plate.ufB <= 1 + 1e-9 && g.plate.ufP <= 1 + 1e-9;
    }

    // ---- avstandskontroll mot rutenett
    g.spacingChecks = [];
    sf.spacing.forEach(function (s, mi) {
      var ga = mi === 0 ? a1g : a2g;
      var reqX = ga === 0 ? s.vals.a1 : s.vals.a2;
      var reqY = ga === 0 ? s.vals.a2 : s.vals.a1;
      if (nx > 1) g.spacingChecks.push({ member: s.name, dir: 'Δx', given: dx, req: reqX, ok: dx >= reqX - 1e-9, sym: ga === 0 ? 'a₁' : 'a₂' });
      if (ny > 1) g.spacingChecks.push({ member: s.name, dir: 'Δy', given: dy, req: reqY, ok: dy >= reqY - 1e-9, sym: ga === 0 ? 'a₂' : 'a₁' });
    });
    g.spacingChecks.forEach(function (c) { if (!c.ok) g.warnings.push(c.member + ': ' + c.dir + ' = ' + c.given + ' mm er mindre enn påkrevd ' + c.sym + ' = ' + (Math.round(c.req * 10) / 10) + ' mm.'); });
    return g;
  }

  /* ------------------------------- API ------------------------------- */
  function defaults(conn) {
    var common = {
      conn: conn || 'TT', sub: 'a', gammaM: 1.3, kmod: 0.8,
      fastener: 'Nail (square/grooved)', boltType: 'Other', d: 6, defSup: null, lpen: 100, lef: null, fuk: null, MySup: null, dh: null,
      predrill1: 'auto', predrill2: 'auto', rope: 'Yes',
      nx: 4, ny: 5, dx: 80, dy: 60, planes: null, gAlpha1: 0, gAlpha2: 90, interaction: 'auto',
      loads: { FX: 0, FY: 0, FZ: 0, MX: 0, MY: 0, MZ: 0 },
      doubleStiff: 'No',
      plate: { t: 10, d0: null, e1: 100, p1: null, e2: 100, p2: null, fu: 510, gM2: 1.25 }
    };
    if (conn === 'ST') {
      common.class1 = 'GL30c'; common.b = 315; common.tsteel = 5; common.fyk = 355; common.gammaMsteel = 1.25;
      common.fastener = 'Nail (square/grooved)'; common.d = 4; common.lpen = 60; common.alpha = 0; common.gAlpha1 = 0;
    } else {
      common.class1 = 'C24'; common.class2 = 'C24'; common.b1 = 65; common.b2 = 65; common.alpha1 = 90; common.alpha2 = 0; common.lef = 52;
    }
    return common;
  }

  function calculate(inp) {
    var sf = singleFastener(inp);
    var g = groupCalc(inp, sf);
    return { sf: sf, g: g };
  }

  var api = {
    calculate: calculate, defaults: defaults, singleFastener: singleFastener, groupCalc: groupCalc,
    material: material, boltByD: boltByD, spacingTable: spacingTable, finfo: finfo,
    FASTENERS: FASTENERS, FASTENER_NO: FASTENER_NO, FASTENER_INFO: FASTENER_INFO,
    SPACING_COLS: SPACING_COLS, SPACING_LABEL: SPACING_LABEL, MATERIALS: MATERIALS, BOLTS: BOLTS
  };
  if (typeof module !== 'undefined') module.exports = api; else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
