/* =========================================================================
   UI – Treforbindelser
   ========================================================================= */
(function () {
  'use strict';
  var KEY = 'treforbindelser.v1';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var C = window.Calc, F = window.Fig;

  var STEEL = { S235: [235, 360], S275: [275, 430], S355: [355, 510], S460: [460, 550] };
  var SUBS = {
    TT: [
      ['a', '(a) Enkelt skjærsnitt – to elementer', 'Ett skjærsnitt. Festemiddelet går fra element 1 og inn i element 2 (t₂ = min(b₂ ; l_pen − b₁)).'],
      ['b', '(b) Dobbelt skjærsnitt – tre elementer', 'To skjærsnitt. Midtre element (t₂) og to ytre (t₁). Festemiddelet går gjennom alle tre.'],
      ['c', '(c) Enkelt skjærsnitt – festemidler fra begge sider', 'Festemidler fra begge sider med overlapp i midtre element (krav til overlapp, EC5 8.3.1.1).']
    ],
    ST: [
      ['a', '(a) Enkelt skjærsnitt – stålplate utenpå', 'Ett skjærsnitt. Plateklassifisering (tynn/tykk) etter EC5 8.2.3.'],
      ['b', '(b) Dobbelt skjærsnitt – innslisset stålplate', 'To skjærsnitt. Stålplate i slisse midt i treet, bruddformer (f)–(h).'],
      ['c', '(c) Dobbelt skjærsnitt – stålplater utenpå', 'To skjærsnitt. Stålplater på begge sider av treet, bruddformer (j)–(m).']
    ]
  };

  /* ------------------------------ state ------------------------------ */
  var key = KEY;            // egen nøkkel per bruker når man er innlogget
  var S = load(KEY);
  function today() { return new Date().toLocaleDateString('nb-NO'); }
  function freshState() { return { proj: { name: '', no: '', init: '', date: '' }, conn: null, inp: null, ok: false }; }
  function load(k) {
    try { var j = localStorage.getItem(k); if (j) { var o = JSON.parse(j); if (o && o.proj) return o; } } catch (e) { /* ingen lagring */ }
    return freshState();
  }
  var saveT = null;
  function store() { try { localStorage.setItem(key, JSON.stringify(S)); } catch (e) { /* ignorer */ } }
  function save() {
    S.endret = Date.now();
    clearTimeout(saveT);
    saveT = setTimeout(store, 150);
    saveKonto();
  }
  function setConn(c) {
    var keepLoads = S.inp ? S.inp.loads : null;
    S.conn = c; S.inp = C.defaults(c); S.inp.steel = 'S355';
    if (keepLoads) S.inp.loads = keepLoads;
    S.inp.conn = c;
  }

  /* ---------------------------- formattering ---------------------------- */
  var nfCache = {};
  function nf(k) { return nfCache[k] || (nfCache[k] = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: k, minimumFractionDigits: 0 })); }
  function fmt(v, k) {
    if (v === null || v === undefined || v === '') return '–';
    if (typeof v === 'string') return v;
    if (v === Infinity) return '∞';
    if (!isFinite(v)) return '–';
    if (k == null) { var a = Math.abs(v); k = a === 0 ? 0 : a < 0.01 ? 4 : a < 1 ? 3 : a < 100 ? 2 : a < 1000 ? 1 : 0; }
    return nf(k).format(v);
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function ufCls(u) { return u <= 1 + 1e-9 ? 'uf-ok' : 'uf-bad'; }

  /* --------------------------- state ↔ input --------------------------- */
  function getPath(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setPath(o, p, v) { var ks = p.split('.'), last = ks.pop(); var t = ks.reduce(function (a, k) { return a[k]; }, o); t[last] = v; }
  function readEl(el) {
    var isNum = el.type === 'number' || el.dataset.type === 'num';
    var opt = el.hasAttribute('data-opt');
    var v = el.value;
    if (isNum) { if (v === '' || v === null) return opt ? null : NaN; var x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : (opt ? null : NaN); }
    return v;
  }
  function writeEl(el, v) {
    var s = (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) ? '' : String(v);
    if (document.activeElement === el && el.type === 'number') return; // ikke forstyrr pågående inntasting
    if (el.value !== s) el.value = s;
  }
  function syncInputs() { $$('[data-k]').forEach(function (el) { writeEl(el, getPath(S.inp, el.dataset.k)); }); }

  function buildInput() {
    var i = JSON.parse(JSON.stringify(S.inp));
    var st = STEEL[i.steel] || STEEL.S355;
    i.fyk = st[0];
    if (i.conn === 'ST') {
      i.plate = { t: i.tsteel, d0: (i.plate.d0 && i.plate.d0 > 0) ? i.plate.d0 : i.d + 2, e1: i.plate.e1, p1: i.dx, e2: i.plate.e2, p2: i.dy, fu: st[1], gM2: i.plate.gM2 };
    } else i.plate = null;
    if (!(i.lef > 0)) i.lef = null;
    return i;
  }

  /* ---------------------- data-if (vis/skjul) ---------------------- */
  var ifCache = {};
  function evalIf(expr, ctx) {
    var fn = ifCache[expr] || (ifCache[expr] = new Function('o', 'with(o){return !!(' + expr + ')}'));
    try { return fn(ctx); } catch (e) { return false; }
  }
  function applyIf() {
    var ctx = S.inp ? Object.assign({}, S.inp) : { conn: null };
    ctx.conn = S.conn;
    $$('[data-if]').forEach(function (el) { el.hidden = !evalIf(el.dataset.if, ctx); });
  }

  /* ------------------------------ init UI ------------------------------ */
  function initStatic() {
    // materialvelgere
    var groups = {};
    C.MATERIALS.forEach(function (m) { (groups[m.cat] = groups[m.cat] || []).push(m); });
    $$('[data-matsel]').forEach(function (sel) {
      sel.innerHTML = Object.keys(groups).map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + groups[g].map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.id) + '</option>'; }).join('') + '</optgroup>';
      }).join('');
    });
    $('#fastener').innerHTML = C.FASTENERS.map(function (f) { return '<option value="' + f + '">' + C.FASTENER_NO[f] + '</option>'; }).join('');
    $('#boltSel').innerHTML = C.BOLTS.map(function (b) { return '<option value="' + b.d + '">' + b.name + ' (Ø' + b.d + ')</option>'; }).join('');
  }
  function fillSubs() {
    var sel = $('#sub'); if (!S.conn) { sel.innerHTML = ''; return; }
    sel.innerHTML = SUBS[S.conn].map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
    sel.value = S.inp.sub;
  }

  function bindAll() {
    document.addEventListener('input', function (e) {
      var el = e.target; if (!el.dataset || !el.dataset.k || !S.inp) return;
      var v = readEl(el);
      setPath(S.inp, el.dataset.k, v);
      if (el.dataset.k === 'class1' && S.inp.class2 !== undefined && S.sameClass !== false && S.conn === 'TT') { /* behold uavhengig */ }
      if (el.dataset.k === 'fastener') onFastenerChange();
      if (el.dataset.k === 'sub') { autoLpen(); updateSubHint(); }
      update(); save();
    });
    document.addEventListener('change', function (e) {
      var el = e.target; if (!el.dataset || !el.dataset.k || !S.inp) return;
      var v = readEl(el); setPath(S.inp, el.dataset.k, v);
      if (el.dataset.k === 'fastener') onFastenerChange();
      update(); save();
    });
    $$('.typecard').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = b.dataset.conn;
        if (S.conn !== c) { setConn(c); fillSubs(); syncInputs(); }
        update(); save();
        if (S.conn) { var s2 = $('#sec2'); if (s2) setTimeout(function () { s2.scrollIntoView({ block: 'start' }); }, 30); }
      });
    });
    $('#btnProj').addEventListener('click', function () { nytt = false; openProj(true); });
    $('#btnPrint').addEventListener('click', function () { window.print(); });
    $('#btnReset').addEventListener('click', function () {
      if (!confirm('Nullstille alle inndata? Prosjektopplysningene beholdes.')) return;
      var g = S; S = freshState(); S.proj = g.proj; S.id = g.id; S.synk = g.synk; S.ok = true; save();
      fillSubs(); update();
    });
    window.addEventListener('beforeprint', function () { $$('details').forEach(function (d) { d._was = d.open; d.open = true; }); });
    window.addEventListener('afterprint', function () { $$('details').forEach(function (d) { if (d._was !== undefined) d.open = d._was; }); });

    $('#projForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = $('#pName').value.trim(), no = $('#pNo').value.trim(), ini = $('#pInit').value.trim();
      if (!n || !no || !ini) { $('#projErr').hidden = false; return; }
      if (nytt) { sendKonto(); S = freshState(); nytt = false; }
      S.proj = { name: n, no: no, init: ini.toUpperCase(), date: S.proj.date || today() };
      S.id = S.id || nyId();
      S.ok = true; $('#projModal').hidden = true; $('#projErr').hidden = true; save(); show();
    });
    $('#projCancel').addEventListener('click', function () { nytt = false; $('#projModal').hidden = true; });
    bindKonto();
  }
  function openProj(canCancel) {
    $('#pName').value = nytt ? '' : S.proj.name; $('#pNo').value = nytt ? '' : S.proj.no; $('#pInit').value = S.proj.init;
    renderKonto();
    $('#projCancel').hidden = !canCancel; $('#projModal').hidden = false; $('#projErr').hidden = true;
    setTimeout(function () { $('#pName').focus(); }, 30);
  }
  function onFastenerChange() {
    var i = S.inp, info = C.finfo(i.fastener);
    if (i.fastener === 'Bolt') { if (!C.boltByD(i.d)) i.d = 12; }
    else if (!(i.d >= info.dmin && i.d <= info.dmax)) i.d = Math.min(Math.max(i.d, info.dmin), info.dmax);
    i.fuk = null; i.defSup = null; i.dh = null;
    syncInputs();
  }
  function autoLpen() {
    var i = S.inp;
    if (i.conn === 'TT' && i.sub === 'b' && i.lpen <= i.b1 + i.b2) { i.lpen = 2 * i.b1 + i.b2; syncInputs(); }
  }
  function updateSubHint() {
    var h = $('#subHint'); if (!S.conn) { h.textContent = ''; return; }
    var o = SUBS[S.conn].filter(function (x) { return x[0] === S.inp.sub; })[0];
    h.textContent = o ? o[2] : '';
  }

  /* ------------------------------ resultater ------------------------------ */
  var last = null;
  function update() {
    applyIf();
    var hasConn = !!S.conn && !!S.inp;
    $('#gated').classList.toggle('locked', !hasConn);
    $$('.typecard').forEach(function (b) { b.classList.toggle('on', b.dataset.conn === S.conn); });
    renderChips(); renderMatChips();
    if (!hasConn) {
      $('#results').innerHTML = '<div class="placeholder">Velg forbindelsestype (Tre–tre eller Stål–tre) i steg 1 for å starte.</div>';
      $('#calcBody').innerHTML = ''; $('#libBody').innerHTML = renderLibrary(null);
      $('#fig1').innerHTML = $('#fig2').innerHTML = $('#fig3').innerHTML = '<div class="placeholder">—</div>';
      last = null; if (window.Fig3D) window.Fig3D.skjul();
      $('#sideSum').innerHTML = '<div class="hint">Velg forbindelsestype for å starte.</div>';
      return;
    }
    var inp = buildInput();
    // grunnleggende validering
    var bad = [];
    ['d', 'lpen', 'nx', 'ny', 'dx', 'dy', 'gammaM', 'kmod'].forEach(function (k) { if (!(inp[k] > 0)) bad.push(k); });
    if (inp.conn === 'TT') ['b1', 'b2'].forEach(function (k) { if (!(inp[k] > 0)) bad.push(k); }); else ['b', 'tsteel'].forEach(function (k) { if (!(inp[k] > 0)) bad.push(k); });
    ['FX', 'FY', 'FZ', 'MX', 'MY', 'MZ'].forEach(function (k) { if (!isFinite(inp.loads[k])) inp.loads[k] = 0; });
    if (inp.conn === 'ST' && inp.plate && !(inp.plate.e1 > 0 && inp.plate.e2 > 0 && inp.plate.gM2 > 0)) { inp.plate.e1 = inp.plate.e1 > 0 ? inp.plate.e1 : 100; inp.plate.e2 = inp.plate.e2 > 0 ? inp.plate.e2 : 100; inp.plate.gM2 = inp.plate.gM2 > 0 ? inp.plate.gM2 : 1.25; }
    if (bad.length) {
      $('#results').innerHTML = '<div class="msg err">Fyll ut gyldige verdier i alle obligatoriske felt (positive tall).</div>';
      return;
    }
    var res;
    try { res = C.calculate(inp); } catch (err) { $('#results').innerHTML = '<div class="msg err">Beregningsfeil: ' + esc(err.message) + '</div>'; console.error(err); return; }
    last = { inp: inp, res: res };
    updateHints(inp, res);
    $('#results').innerHTML = renderResults(inp, res);
    $('#calcBody').innerHTML = renderCalc(inp, res);
    $('#libBody').innerHTML = renderLibrary(inp);
    $('#fig1').innerHTML = F.section(inp, res);
    $('#fig2').innerHTML = F.plan(inp, res);
    tegnKrefter();
    renderSideSummary(inp, res);
    renderSpacingMsgs(res);
    updateSubHint();
  }

  /* 3D når figur3d.js er lastet og nettleseren har WebGL, ellers 2D-figuren */
  function tegnKrefter() {
    if (!last) return;
    if (window.Fig3D) {
      try { window.Fig3D.vis(last.inp, last.res); $('#fig3').innerHTML = ''; return; }
      catch (err) { console.error(err); window.Fig3D.skjul(); }
    }
    $('#fig3').innerHTML = F.forces(last.inp, last.res);
  }

  function renderChips() {
    var p = S.proj, el = $('#projChips');
    var items = [['Prosjekt', p.name], ['Nr.', p.no], ['Utført av', p.init], ['Dato', p.date]].filter(function (x) { return x[1]; });
    el.innerHTML = items.map(function (x) { return '<span class="chip"><b>' + x[0] + '</b>' + esc(x[1]) + '</span>'; }).join('');
  }

  function updateHints(inp, res) {
    var sf = res.sf, info = C.finfo(inp.fastener);
    $('#dHint').textContent = 'Typisk område: ' + info.dmin + '–' + info.dmax + ' mm';
    $('#dHint').className = 'hint' + ((inp.d < info.dmin || inp.d > info.dmax) ? ' warn' : '');
    $('#fukHint').textContent = 'Brukt: ' + fmt(sf.fuk, 0) + ' N/mm² (typisk ' + info.fukTyp + (info.fukMax ? ', maks ' + info.fukMax : '') + ')';
    $('#defHint').textContent = 'Brukt: ' + fmt(sf.def, 2) + ' mm' + (inp.fastener === 'Screw' ? ' (≈ 0,7·d for skruer)' : ' (≈ d)');
    $('#preHint1').textContent = 'Krav etter EC5: ' + (sf.preReq[0] === 'Yes' ? 'ja' : 'nei') + ' → brukt: ' + (sf.pre[0] === 'Yes' ? 'ja' : 'nei');
    if (inp.conn === 'TT') $('#preHint2').textContent = 'Krav etter EC5: ' + (sf.preReq[1] === 'Yes' ? 'ja' : 'nei') + ' → brukt: ' + (sf.pre[1] === 'Yes' ? 'ja' : 'nei');
    $('#planesHint').textContent = 'Valgt utførelse gir ' + sf.planes + ' skjærsnitt' + (inp.planes ? ' (overstyrt til ' + inp.planes + ')' : '');
    $('#steelHint').textContent = inp.conn === 'ST' ? 'f_y = ' + (STEEL[inp.steel] || [])[0] + ', f_u = ' + (STEEL[inp.steel] || [])[1] + ' N/mm²' : '';
  }
  function renderSpacingMsgs(res) {
    var m = res.g.warnings.concat(res.sf.warnings).map(function (w) { return '<div class="msg warn">' + esc(w) + '</div>'; });
    $('#spacingMsgs').innerHTML = m.join('');
  }

  function chip(sym, val) { return '<span class="mchip"><i>' + sym + '</i>' + val + '</span>'; }
  function matChips(id) {
    var m = C.material(id);
    return chip('type', esc(m.type)) + chip('ρk', fmt(m.rhok, 0) + ' kg/m³') + chip('ρmean', fmt(m.rhomean, 0)) +
      (m.fmk != null ? chip('fm,k', fmt(m.fmk, 1) + ' MPa') : '') + (m.fc90k != null ? chip('fc,90,k', fmt(m.fc90k, 1) + ' MPa') : '');
  }
  function kpi(k, v, unit, ref) {
    return '<div class="tile"><div class="k">' + k + '</div><div class="v">' + v + (unit ? '<small>' + unit + '</small>' : '') + '</div>' + (ref ? '<div class="r">' + ref + '</div>' : '') + '</div>';
  }

  function renderResults(inp, res) {
    var sf = res.sf, g = res.g, TT = inp.conn === 'TT';
    var h = '';
    var errs = sf.errors.concat(g.errors);
    var uf = g.UF;
    var okAll = g.ok && sf.errors.length === 0;
    if (errs.length) h += '<div class="banner bad"><span class="big">!</span><div>Beregningen har feil<small>Rett opp inndata for å få gyldig resultat.</small></div></div>';
    else h += '<div class="banner ' + (okAll ? 'ok' : 'bad') + '"><span class="big">' + (isFinite(uf) ? fmt(uf, 2) : '∞') + '</span><div>' + (okAll ? 'OK – forbindelsen tilfredsstiller kravet' : 'IKKE OK – utnyttelsen overstiger 1,0') +
      '<small>Maksimal utnyttelse (UF) for festemiddelgruppen under påførte laster' + (g.plate ? ' · inkl. hullkant i stålplate' : '') + '</small></div></div>';
    errs.forEach(function (e) { h += '<div class="msg err">' + esc(e) + '</div>'; });
    if (sf.errors.length) return h + '<div class="hint">Resultater vises når geometrien er gyldig.</div>';
    var gov = sf.gov;
    h += '<h4>Kapasitet pr. festemiddel</h4><div class="tiles">' +
      kpi('<span class="sym">F<sub>v,Rk</sub></span> karakteristisk skjærkapasitet', fmt(sf.FvRk, 3), 'kN', TT ? 'EC5, 8.2.2' : 'EC5, 8.2.3') +
      kpi('<span class="sym">F<sub>v,Rd</sub></span> dimensjonerende, pr. skjærsnitt', fmt(sf.FvRd, 3), 'kN', 'k<sub>mod</sub>·F<sub>v,Rk</sub>/γ<sub>M</sub>') +
      kpi('Styrende bruddform', gov ? gov.id.replace(/^(.)$/, '($1)') : '–', '', gov ? esc(gov.ref.replace('EC5, ', 'EC5 ')) : '') +
      kpi('<span class="sym">F<sub>ax,Rd</sub></span> aksialkapasitet (uttrekk)', fmt(sf.FaxRd, 3), 'kN', inp.fastener === 'Dowel' ? 'dybler: 0' : 'EC5, 8.2.2(2) / 8.3.2') +
      kpi('Skjærsnitt', sf.planes === 2 ? '2' : '1', '', esc(sf.shearType)) +
      kpi('<span class="sym">K<sub>ser</sub></span> forskyvningsmodul', fmt(sf.Kser, 0), 'N/mm', 'EC5, 7.1, Tab. 7.1') + '</div>';
    if (!TT) h += '<div class="hint" style="margin:-2px 0 6px">Plateklasse: <b>' + esc(sf.plateClass) + '</b> (t<sub>stål</sub> = ' + fmt(inp.tsteel, 1) + ' mm; 0,5·d = ' + fmt(0.5 * sf.d, 1) + ' mm; d = ' + fmt(sf.d, 1) + ' mm)</div>';

    // gruppekapasitet
    h += '<h4>Gruppekapasitet – enkeltlaster</h4>';
    var rows = [['F<sub>X</sub>', 'FX', 'kN', g.Ep.FX * g.planes, inp.loads.FX], ['F<sub>Y</sub>', 'FY', 'kN', 0, inp.loads.FY], ['F<sub>Z</sub>', 'FZ', 'kN', 0, inp.loads.FZ],
      ['M<sub>X</sub>', 'MX', 'kNm', 0, inp.loads.MX], ['M<sub>Y</sub>', 'MY', 'kNm', 0, inp.loads.MY], ['M<sub>Z</sub>', 'MZ', 'kNm', 0, inp.loads.MZ]];
    h += '<div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Last</th><th>Påført</th>' + g.cap.map(function (c, i) { return '<th>Kapasitet' + (TT ? ' el. ' + (i + 1) : '') + '</th><th>UF</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var applied = inp.loads[r[1]];
      h += '<tr><td class="l">' + r[0] + ' <span class="hint">[' + r[2] + ']</span></td><td>' + fmt(applied) + '</td>' + g.cap.map(function (c) {
        var cap = c[r[1]], u = cap > 0 ? Math.abs(applied) / cap : (applied ? Infinity : 0);
        return '<td>' + fmt(cap) + '</td><td class="' + (applied ? ufCls(u) : '') + '">' + (applied ? fmt(u, 2) : '–') + '</td>';
      }).join('') + '</tr>';
    });
    h += '</tbody></table></div><div class="hint" style="margin-top:4px">UF for enkeltlaster = påført / kapasitet (hver last for seg). Samtidig virkning kontrolleres under.</div>';

    // utnyttelse
    h += '<h4>Utnyttelse – samtidige laster</h4><div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Kontroll</th>' + g.members.map(function (m, i) { return '<th>' + (TT ? 'Element ' + (i + 1) : 'Tre') + '</th>'; }).join('') + '<th class="l">Referanse</th></tr></thead><tbody>';
    function urow(lbl, key, ref) { return '<tr><td class="l">' + lbl + '</td>' + g.members.map(function (m) { return '<td class="' + ufCls(m[key]) + '">' + fmt(m[key], 3) + '</td>'; }).join('') + '<td class="ref">' + ref + '</td></tr>'; }
    h += urow('Skjær langs X (UF<sub>x</sub>)', 'G', 'EC5, 8.5.1.1(4), Lign. (8.34)');
    h += urow('Skjær langs Y (UF<sub>y</sub>)', 'H', 'EC5, 8.5.1.1(4), Lign. (8.34)');
    h += urow('Resultant skjær (UF<sub>v</sub>)', 'L', 'EC5, 8.2');
    h += urow('Aksial (UF<sub>ax</sub>)', 'I', 'EC5, 8.7.2(8), Lign. (8.41)');
    h += urow('Kombinert aksial + skjær', 'M', g.interaction === 'lin' ? 'EC5, 8.3.3 (lineær)' : 'EC5, 8.7.2 (kvadratisk)');
    h += '</tbody></table></div>';
    h += '<div class="hint" style="margin-top:4px">n = ' + g.n + ' festemidler (' + g.nx + '×' + g.ny + '), effektivt antall: n<sub>ef,x</sub> = ' + fmt(g.nef[0].x, 2) + ', n<sub>ef,y</sub> = ' + fmt(g.nef[0].y, 2) + ', n<sub>ef,z</sub> = ' + fmt(g.nef[0].z, 2) + (TT ? ' (element 1)' : '') + '.</div>';

    if (g.plate) {
      var p = g.plate;
      h += '<h4>Stålplate – hullkant og gjennomstansing <span class="sub">EC3-1-8, 3.6.1, Tab. 3.4</span></h4><div class="tiles">' +
        kpi('<span class="sym">F<sub>b,Rd</sub></span> bæring', fmt(p.FbRd, 2), 'kN', 'UF = ' + '<span class="' + ufCls(p.ufB) + '">' + fmt(p.ufB, 2) + '</span>') +
        kpi('<span class="sym">B<sub>p,Rd</sub></span> gjennomstansing', fmt(p.BpRd, 2), 'kN', 'UF = ' + '<span class="' + ufCls(p.ufP) + '">' + fmt(p.ufP, 2) + '</span>') + '</div>';
    }
    h += '<h4>Stivhet</h4><div class="tiles">' +
      kpi('<span class="sym">K<sub>X</sub> = K<sub>Y</sub></span> (SLS)', fmt(g.stiff.KXsls, 0), 'kN/m', 'ULS: ' + fmt(g.stiff.KXuls, 0)) +
      kpi('<span class="sym">K<sub>θ</sub></span> (SLS)', fmt(g.stiff.Ktsls, 1), 'kNm/rad', 'ULS: ' + fmt(g.stiff.Ktuls, 1)) + '</div>';
    return h;
  }

  function renderSideSummary(inp, res) {
    var g = res.g, ok = g.ok && res.sf.errors.length === 0;
    $('#sideSum').innerHTML = '<div class="big ' + (ok ? 'uf-ok' : 'uf-bad') + '">' + (isFinite(g.UF) ? fmt(g.UF, 2) : '∞') + '</div><div><b>' + (ok ? 'OK' : 'IKKE OK') + '</b><div class="hint">UF maks · F<sub>v,Rd</sub> = ' + fmt(res.sf.FvRd, 3) + ' kN · F<sub>ax,Rd</sub> = ' + fmt(res.sf.FaxRd, 3) + ' kN · n = ' + g.n + '</div></div>';
  }

  /* ---------------------- bakgrunnsberegninger ---------------------- */
  function renderCalc(inp, res) {
    var sf = res.sf, g = res.g, TT = inp.conn === 'TT', h = '';
    sf.sections.forEach(function (s) {
      h += '<div class="calcsec"><h5>' + esc(s.title) + (s.ref ? ' <span class="ref">' + esc(s.ref) + '</span>' : '') + '</h5>';
      if (s.modes) {
        h += '<div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Bruddform</th><th class="l">Ligning</th><th>Johansen [N]</th><th>Tau-effekt [N]</th><th>Sum [N]</th></tr></thead><tbody>' +
          s.modes.map(function (m) { return '<tr class="' + (m.governing ? 'gov' : '') + '"><td class="l">' + esc(m.label) + (m.governing ? ' ◀' : '') + '</td><td class="ref">' + esc(m.ref) + '</td><td>' + fmt(m.johansen, 1) + '</td><td>' + (m.ropeShare == null ? '–' : fmt(m.rope, 1) + ' <span class="hint">(' + fmt(m.ropeShare * 100, 1) + ' %)</span>') + '</td><td>' + fmt(m.total, 1) + '</td></tr>'; }).join('') +
          '</tbody></table></div>';
      }
      if (s.rows.length) {
        h += '<div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Symbol</th><th class="l">Beskrivelse</th><th>Verdi</th><th class="l">Enhet</th><th class="l">Uttrykk</th><th class="l">Referanse</th></tr></thead><tbody>' +
          s.rows.map(function (r) { return '<tr><td class="sym">' + esc(r.sym) + '</td><td class="l" style="text-align:left">' + esc(r.label) + '</td><td>' + fmt(r.val) + '</td><td style="text-align:left">' + esc(r.unit) + '</td><td class="expr">' + esc(r.expr) + '</td><td class="ref">' + esc(r.ref) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }
      if (s.spacing) {
        s.spacing.forEach(function (sp) {
          h += '<div class="hint" style="margin:8px 0 4px"><b>' + esc(sp.name) + '</b> (α = ' + fmt(sp.alpha, 0) + '°) – ' + esc(sp.colTitle) + '</div>';
          h += '<div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Symbol</th><th class="l">Beskrivelse</th><th>Verdi [mm]</th></tr></thead><tbody>' +
            ['a1', 'a2', 'a3t', 'a3c', 'a4t', 'a4c'].map(function (k) { return '<tr><td class="sym">' + C.SPACING_LABEL[k][0] + '</td><td class="l" style="text-align:left">' + C.SPACING_LABEL[k][1] + '</td><td>' + fmt(sp.vals[k], 1) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        });
        h += '<div class="hint" style="margin-top:4px">Tre-til-tre-paneler: avstander kan reduseres med 0,85 (EC5, 8.3.1.3). Stål-til-tre: reduseres med 0,7 (EC5, 8.3.1.4) – inkludert for spiker i stål–tre-modulen som i regnearket.</div>';
      }
      h += '</div>';
    });

    // gruppeberegning
    h += '<div class="calcsec"><h5>Gruppevirkning – effektivt antall festemidler <span class="ref">EC5, 8.5.1.1(4) Lign. (8.34) · EC5, 8.7.2(8) Lign. (8.41)</span></h5>' +
      '<div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Element</th><th>n<sub>ef,x</sub></th><th>n<sub>ef,x</sub>/n</th><th>n<sub>ef,y</sub></th><th>n<sub>ef,y</sub>/n</th><th>n<sub>ef,z</sub></th><th>n<sub>ef,z</sub>/n</th></tr></thead><tbody>' +
      g.nef.map(function (e, i) { return (i === 1 && !TT) ? '' : '<tr><td class="l">' + (TT ? 'Element ' + (i + 1) : 'Tre') + ' (fiber ∥ ' + ((i === 0 ? inp.gAlpha1 : inp.gAlpha2) === 0 ? 'X' : 'Y') + ')</td><td>' + fmt(e.x, 2) + '</td><td>' + fmt(e.sx, 3) + '</td><td>' + fmt(e.y, 2) + '</td><td>' + fmt(e.sy, 3) + '</td><td>' + fmt(e.z, 2) + '</td><td>' + fmt(e.sz, 3) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="hint" style="margin-top:4px">n<sub>ef</sub> = min{n ; n<sup>0,9</sup>·(a₁/13d)<sup>¼</sup>} i fiberretningen (kun når lasten virker parallelt fiberen); n<sub>ef,z</sub> = n<sup>0,9</sup>.</div></div>';

    h += '<div class="calcsec"><h5>Gruppeberegning – geometri og tyngdepunkt</h5><div class="scroll" style="max-height:none"><table class="t"><tbody>' +
      '<tr><td class="l">Antall festemidler n</td><td>' + g.n + '</td></tr>' +
      '<tr><td class="l">Rotasjonssenter CR (x ; y)</td><td>' + fmt(g.CR.x, 1) + ' ; ' + fmt(g.CR.y, 1) + ' mm</td></tr>' +
      '<tr><td class="l">Σ(y − y<sub>CR</sub>)²</td><td>' + fmt(g.sumKy, 0) + ' mm²</td></tr>' +
      '<tr><td class="l">Σ(x − x<sub>CR</sub>)²</td><td>' + fmt(g.sumKx, 0) + ' mm²</td></tr>' +
      '<tr><td class="l">Σr² (polart)</td><td>' + fmt(g.sumKr, 0) + ' mm²</td></tr>' +
      '<tr><td class="l">Laster pr. skjærsnitt F<sub>X</sub>, F<sub>Y</sub>, M<sub>Z</sub></td><td>' + fmt(g.Ep.FX) + ' kN ; ' + fmt(g.Ep.FY) + ' kN ; ' + fmt(g.Ep.MZ) + ' kNm</td></tr>' +
      '</tbody></table></div></div>';

    h += '<div class="calcsec"><h5>Kapasitet ved enkeltlaster</h5><div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Element</th><th>F<sub>X,Rd</sub> [kN]</th><th>F<sub>Y,Rd</sub> [kN]</th><th>F<sub>Z,Rd</sub> [kN]</th><th>M<sub>X,Rd</sub> [kNm]</th><th>M<sub>Y,Rd</sub> [kNm]</th><th>M<sub>Z,Rd</sub> [kNm]</th></tr></thead><tbody>' +
      g.cap.map(function (c, i) { return '<tr><td class="l">' + (TT ? 'Element ' + (i + 1) : 'Tre') + '</td><td>' + fmt(c.FX) + '</td><td>' + fmt(c.FY) + '</td><td>' + fmt(c.FZ) + '</td><td>' + fmt(c.MX) + '</td><td>' + fmt(c.MY) + '</td><td>' + fmt(c.MZ) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:4px">F<sub>X,Rd</sub> = F<sub>v,Rd</sub>·skjærsnitt·n<sub>ef,x</sub> · F<sub>Z,Rd</sub> = F<sub>ax,Rd</sub>·n<sub>ef,z</sub> · M<sub>X,Rd</sub> = (n<sub>ef,z</sub>/n)·F<sub>ax,Rd</sub>·Σy²/y<sub>maks</sub> · M<sub>Z,Rd</sub> = F<sub>v,Rd</sub>·skjærsnitt·Σr²/r<sub>maks</sub></div></div>';

    if (g.spacingChecks.length) {
      h += '<div class="calcsec"><h5>Kontroll av avstander mot festemiddelbilde <span class="ref">EC5, 8.3.1.2 / 8.5.1.1 / 8.6</span></h5><div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Element</th><th>Retning</th><th>Valgt [mm]</th><th>Påkrevd [mm]</th><th class="l">Symbol</th><th>Status</th></tr></thead><tbody>' +
        g.spacingChecks.map(function (c) { return '<tr><td class="l">' + esc(c.member) + '</td><td>' + c.dir + '</td><td>' + fmt(c.given, 1) + '</td><td>' + fmt(c.req, 1) + '</td><td class="sym" style="text-align:left">' + c.sym + '</td><td><span class="pill ' + (c.ok ? 'ok' : 'bad') + '">' + (c.ok ? 'OK' : 'for liten') + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>';
    }

    h += '<div class="calcsec"><h5>Krefter i hvert festemiddel <span class="ref">fritt rotasjonssenter = tyngdepunkt</span></h5><div class="scroll"><table class="t"><thead><tr><th>#</th><th>x [mm]</th><th>y [mm]</th><th>F<sub>x</sub> [kN]</th><th>F<sub>y</sub> [kN]</th><th>F<sub>z</sub> [kN]</th><th>F<sub>v,Ed</sub> [kN]</th><th>UF<sub>v</sub></th><th>UF</th></tr></thead><tbody>' +
      g.pts.map(function (p) { return '<tr class="' + (p.uf === g.UF ? 'hl' : '') + '"><td>' + p.id + '</td><td>' + fmt(p.x, 0) + '</td><td>' + fmt(p.y, 0) + '</td><td>' + fmt(p.Fx) + '</td><td>' + fmt(p.Fy) + '</td><td>' + fmt(p.Fz) + '</td><td>' + fmt(p.K) + '</td><td>' + fmt(p.L, 2) + '</td><td class="' + ufCls(p.uf) + '">' + fmt(p.uf, 2) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="hint" style="margin-top:4px">F = F<sub>direkte</sub>/n + M<sub>X</sub>·y/Σy² + M<sub>Y</sub>·x/Σx² + M<sub>Z</sub>·r/Σr² (dekomponert med sin/cos av vinkelen fra CR). Moment- og skjærkrefter pr. skjærsnitt.</div></div>';

    if (g.plate) {
      var p = g.plate, P = p.input;
      h += '<div class="calcsec"><h5>Stålplate – hullkant og gjennomstansing <span class="ref">EC3-1-8, 3.6.1, Tab. 3.4</span></h5><div class="scroll" style="max-height:none"><table class="t"><tbody>' +
        '<tr><td class="l">k₁ = min(2,8·e₂/d₀ − 1,7 ; 1,4·p₂/d₀ − 1,7 ; 2,5)</td><td>' + fmt(p.k1, 3) + '</td></tr>' +
        '<tr><td class="l">α<sub>b</sub> = min(e₁/3d₀ ; p₁/3d₀ − ¼ ; f<sub>ub</sub>/f<sub>u</sub> ; 1)</td><td>' + fmt(p.alphaB, 3) + '</td></tr>' +
        '<tr><td class="l">F<sub>b,Rd</sub> = k₁·α<sub>b</sub>·f<sub>u</sub>·d·t / γ<sub>M2</sub></td><td>' + fmt(p.FbRd, 2) + ' kN</td></tr>' +
        '<tr><td class="l">B<sub>p,Rd</sub> = 0,6·π·d<sub>m</sub>·t·f<sub>u</sub> / γ<sub>M2</sub> (d<sub>m</sub> = ' + fmt(p.dm, 1) + ' mm)</td><td>' + fmt(p.BpRd, 2) + ' kN</td></tr>' +
        '<tr><td class="l">Inndata: t = ' + fmt(P.t, 1) + ' mm · d₀ = ' + fmt(P.d0, 1) + ' mm · e₁ = ' + fmt(P.e1, 0) + ' · p₁ = ' + fmt(P.p1, 0) + ' · e₂ = ' + fmt(P.e2, 0) + ' · p₂ = ' + fmt(P.p2, 0) + ' mm · f<sub>u</sub> = ' + fmt(P.fu, 0) + ' N/mm²</td><td></td></tr>' +
        '</tbody></table></div></div>';
    }
    return h;
  }

  /* --------------------------- bibliotek --------------------------- */
  function renderLibrary(inp) {
    var sel = inp ? [inp.class1, inp.class2] : [];
    var h = '<div class="calcsec"><h5>Materialegenskaper <span class="ref">regnearkets «Materials»</span></h5><div class="scroll"><table class="t"><thead><tr><th>Klasse</th><th class="l">Type</th><th>f<sub>m,k</sub></th><th>f<sub>t,0,k</sub></th><th>f<sub>t,90,k</sub></th><th>f<sub>c,0,k</sub></th><th>f<sub>c,90,k</sub></th><th>f<sub>v,k</sub></th><th>E<sub>0,mean</sub></th><th>E<sub>0,05</sub></th><th>G<sub>mean</sub></th><th>ρ<sub>k</sub></th><th>ρ<sub>mean</sub></th></tr></thead><tbody>';
    var lastCat = '';
    C.MATERIALS.forEach(function (m) {
      if (m.cat !== lastCat) { h += '<tr><td colspan="13" class="l" style="background:#eef3f4;font-weight:650;text-align:left">' + esc(m.cat) + '</td></tr>'; lastCat = m.cat; }
      h += '<tr class="' + (sel.indexOf(m.id) >= 0 ? 'hl' : '') + '"><td class="l">' + esc(m.id) + '</td><td class="l" style="text-align:left">' + esc(m.type) + '</td>' +
        [m.fmk, m.ft0k, m.ft90k, m.fc0k, m.fc90k, m.fvk, m.E0mean, m.E005, m.Gmean, m.rhok, m.rhomean].map(function (v) { return '<td>' + (v == null ? '–' : fmt(v, v < 10 ? 2 : 0)) + '</td>'; }).join('') + '</tr>';
    });
    h += '</tbody></table></div><div class="hint" style="margin-top:4px">Fastheter i MPa (N/mm²), densitet i kg/m³. Valgte klasser er markert.</div></div>';

    h += '<div class="calcsec"><h5>Festemidler <span class="ref">regnearkets «Fastener\'s info»</span></h5><div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Type</th><th>d<sub>min</sub> [mm]</th><th>d<sub>maks</sub> [mm]</th><th>f<sub>uk,min</sub></th><th>f<sub>uk,typisk</sub></th><th>f<sub>uk,maks</sub></th><th>Tau-effekt Δ</th><th class="l">Avstander</th></tr></thead><tbody>';
    [['Nail (round)', 'Spiker, runde', '15 %', 'EC5 Tab. 8.3'], ['Nail (square/grooved)', 'Spiker, firkantet/rillet', '25 %', 'EC5 Tab. 8.3'], ['Screw', 'Skruer', '100 %', 'EC5 Tab. 8.3 (d ≤ 6) / 8.4'], ['Dowel', 'Dybler', '0 %', 'EC5 Tab. 8.5'], ['Bolt', 'Bolter', '25 %', 'EC5 Tab. 8.4']].forEach(function (r) {
      var i = C.finfo(r[0]);
      h += '<tr class="' + (inp && inp.fastener === r[0] ? 'hl' : '') + '"><td class="l">' + r[1] + '</td><td>' + i.dmin + '</td><td>' + i.dmax + '</td><td>' + i.fukMin + '</td><td>' + i.fukTyp + '</td><td>' + (i.fukMax || '–') + '</td><td>' + r[2] + '</td><td class="ref">' + r[3] + '</td></tr>';
    });
    h += '</tbody></table></div><div class="hint" style="margin-top:4px">Tau-effekt: øvre grense for bidraget, EC5 8.2.2(2) Tab. 8.1. f<sub>uk</sub> i N/mm².</div></div>';

    h += '<div class="calcsec"><h5>Bolter <span class="ref">regnearkets «Materials» C35:H41</span></h5><div class="scroll" style="max-height:none"><table class="t"><thead><tr><th>Bolt</th><th>d [mm]</th><th>A<sub>s</sub> [mm²]</th><th>d<sub>0</sub> [mm]</th><th>d<sub>hode</sub> [mm]</th><th>d<sub>skive,ytre</sub> [mm]</th><th>d<sub>skive,indre</sub> [mm]</th></tr></thead><tbody>' +
      C.BOLTS.map(function (b) { return '<tr class="' + (inp && inp.fastener === 'Bolt' && inp.d === b.d ? 'hl' : '') + '"><td class="l">' + b.name + '</td><td>' + b.d + '</td><td>' + b.As + '</td><td>' + b.d0 + '</td><td>' + b.dhead + '</td><td>' + b.dwasherExt + '</td><td>' + b.dwasherInt + '</td></tr>'; }).join('') + '</tbody></table></div></div>';

    h += '<div class="calcsec"><h5>Standardreferanser som benyttes</h5><div class="scroll" style="max-height:none"><table class="t"><tbody>' + [
      ['EC5, 2.4.1, Tab. 2.3', 'Partialfaktor γ<sub>M</sub> for forbindelser'],
      ['EC5, 3.1.3, Tab. 3.1', 'Modifikasjonsfaktor k<sub>mod</sub>'],
      ['EC5, 7.1, Tab. 7.1', 'Forskyvningsmodul K<sub>ser</sub> (også 2.2.2, 2.2.3)'],
      ['EC5, 8.2.2, Lign. (8.6)–(8.7)', 'Skjærkapasitet tre–tre, bruddformer (a)–(k)'],
      ['EC5, 8.2.3, Lign. (8.9)–(8.13)', 'Skjærkapasitet stål–tre, tynn/tykk plate, bruddformer (a)–(m)'],
      ['EC5, 8.2.2(2), Tab. 8.1', 'Tau-effekt (rope effect)'],
      ['EC5, 8.3.1.1(4)', 'Flytemoment for spiker (8.3.1.1(4)); 8.5.1.1(1) for bolter, dybler, skruer d > 6 mm'],
      ['EC5, 8.3.1.1(5) / 8.5.1.1(2)', 'Hullkantfasthet f<sub>h,k</sub>, k<sub>90</sub>'],
      ['EC5, 8.3.2', 'Utrekk og hodegjennomtrekk, spiker'],
      ['EC5, 8.7.2(4) / (6)', 'Utrekk og hodegjennomtrekk, skruer'],
      ['EC5, 8.5.2(2)', 'Hodegjennomtrekk, bolter (skive)'],
      ['EC5, 8.3.1.2 / 8.5.1.1 / 8.6', 'Minste avstander for spiker / bolter / dybler (Tab. 8.3, 8.4, 8.5)'],
      ['EC5, 8.5.1.1(4), Lign. (8.34)', 'Effektivt antall festemidler n<sub>ef</sub> i en rekke'],
      ['EC5, 8.7.2(8), Lign. (8.41)', 'n<sub>ef</sub> = n<sup>0,9</sup> for aksialbelastede skruer'],
      ['EC3-1-8, 3.6.1, Tab. 3.4', 'Boltens strekkapasitet og bæring/gjennomstansing i stålplate']
    ].map(function (r) { return '<tr><td class="ref" style="white-space:nowrap">' + r[0] + '</td><td class="l" style="text-align:left">' + r[1] + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    return h;
  }

  /* ------------------------- prosjekter på konto ------------------------- */
  // Innlogget: hvert prosjekt lagres automatisk på kontoen. S.endret avgjør hvilken utgave som er nyest.
  var konto = null, lager = null, prosjekter = {}, nytt = false, kontoT = null, status = '';
  function nyId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function navn(p) { return p.proj.name + ' (' + p.proj.no + ')'; }
  function saveKonto() {
    if (!lager || !S.ok || !S.id) return;
    clearTimeout(kontoT); kontoT = setTimeout(sendKonto, 1200);
    if (status !== 'Lagrer …') { status = 'Lagrer …'; renderStatus(); }
  }
  /* Sender ventende endringer med en gang. Må kalles før S byttes ut. */
  function sendKonto() {
    if (!kontoT || !lager) return;
    clearTimeout(kontoT); kontoT = null;
    var p = S;
    prosjekter[p.id] = JSON.parse(JSON.stringify(p));
    lager.lagre(p.id, p).then(function () {
      p.synk = true; if (p === S) { store(); if (!kontoT) { status = 'Lagret på kontoen'; renderStatus(); } }
    }, function () { status = 'Kunne ikke lagre på kontoen'; renderStatus(); });
  }
  function apne(id) {
    if (!prosjekter[id]) return;
    sendKonto(); nytt = false;
    S = JSON.parse(JSON.stringify(prosjekter[id])); S.synk = true; status = 'Lagret på kontoen';
    store(); show();
  }
  function renderStatus() { var el = $('#projBar .status'); if (el) el.textContent = status; }
  function renderKonto() {
    var bar = $('#projBar'), modal = $('#projKonto');
    bar.hidden = modal.hidden = !konto;
    if (!konto) return;
    if (konto !== 'inne') {
      bar.innerHTML = modal.innerHTML = konto === 'feil' ? '<span>Får ikke kontakt med innloggingen. Prosjektet lagres bare på denne enheten.</span>'
        : '<span><a href="../konto/?til=treforbindelser">Logg inn</a> for å lagre flere prosjekter og åpne dem på andre enheter.</span>';
      return;
    }
    var ids = Object.keys(prosjekter).sort(function (a, b) { return (prosjekter[b].endret || 0) - (prosjekter[a].endret || 0); });
    var velg = function (tom) {
      return '<label>' + (tom ? 'Åpne lagret' : 'Prosjekt') + '<select data-apne>' + (tom ? '<option value="">Velg prosjekt …</option>' : '') +
        ids.map(function (id) { return '<option value="' + esc(id).replace(/"/g, '&quot;') + '"' + (!tom && id === S.id ? ' selected' : '') + '>' + esc(navn(prosjekter[id])) + '</option>'; }).join('') + '</select></label>';
    };
    var gammelt = load(KEY);
    var hent = gammelt.ok ? '<button type="button" class="btn" data-hent>Legg «' + esc(gammelt.proj.name) + '» fra denne enheten på kontoen</button>' : '';
    bar.innerHTML = (ids.length ? velg(!prosjekter[S.id]) : '') + '<button type="button" class="btn" data-nytt>Nytt prosjekt</button>' +
      (S.ok ? '<button type="button" class="btn" data-slett>Slett</button>' : '') + hent + '<span class="status" role="status">' + esc(status) + '</span>';
    modal.innerHTML = (!S.ok && ids.length ? velg(true) : '') + (S.ok ? '' : hent);
    modal.hidden = !modal.innerHTML;
  }
  function bindKonto() {
    document.addEventListener('change', function (e) { if (e.target.hasAttribute('data-apne')) apne(e.target.value); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-nytt],[data-slett],[data-hent]'); if (!b) return;
      if (b.hasAttribute('data-nytt')) { nytt = true; openProj(true); }
      else if (b.hasAttribute('data-slett')) {
        if (!confirm('Slette «' + S.proj.name + '» for godt?')) return;
        clearTimeout(kontoT); kontoT = null;
        var g = S; delete prosjekter[g.id]; status = '';
        lager.slett(g.id).catch(function () { status = 'Kunne ikke slette prosjektet'; renderStatus(); });
        S = freshState(); store(); show();
      } else {
        var gammelt = load(KEY); if (!gammelt.ok) return;
        sendKonto(); nytt = false;
        S = gammelt; S.id = S.id || nyId(); S.synk = false; save(); store();
        localStorage.removeItem(KEY); sendKonto(); show();
      }
    });
    window.addEventListener('pagehide', function () { store(); sendKonto(); });
  }
  async function kobleKonto() {
    var m = await import('../konto/konto.js');
    if (!m.aktiv) return;
    konto = 'ute'; renderKonto();
    var k = await m.klar;
    if (!k.bruker) return;
    clearTimeout(saveT); store();
    key = KEY + '.' + k.bruker.uid;
    S = load(key); konto = 'inne'; lager = k.lager('prosjekter'); show();
    lager.folg(function (snap) {
      prosjekter = {};
      snap.docs.forEach(function (d) { var p = d.data(); if (p && p.proj) { p.id = d.id; prosjekter[d.id] = p; } });
      if (S.ok && S.id) {
        var p = prosjekter[S.id];
        if (p && (p.endret || 0) > (S.endret || 0)) return apne(S.id);                 // endret på en annen enhet
        if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites && !kontoT) {
          if (!p && S.synk) { S = freshState(); status = ''; store(); return show(); }   // slettet på en annen enhet
          if (!p || (p.endret || 0) < (S.endret || 0)) { kontoT = 1; sendKonto(); }
          else { S.synk = true; status = 'Lagret på kontoen'; }
        }
      }
      if (document.activeElement && document.activeElement.hasAttribute('data-apne')) return;   // ikke bytt ut en åpen liste
      renderKonto();
    }, function () { lager = null; konto = 'feil'; renderKonto(); });
  }

  /* ------------------------------ oppstart ------------------------------ */
  function renderMatChips() {
    if (!S.inp) { $('#chips1').innerHTML = $('#chips2').innerHTML = ''; return; }
    $('#chips1').innerHTML = matChips(S.inp.class1);
    $('#chips2').innerHTML = S.inp.class2 ? matChips(S.inp.class2) : '';
  }
  function start() {
    initStatic();
    bindAll();
    show();
    window.__app = { get: function () { return S; }, last: function () { return last; }, tegnKrefter: tegnKrefter };
    kobleKonto().catch(function () { konto = 'feil'; renderKonto(); });
  }
  /* Viser prosjektet som ligger i S */
  function show() {
    // eldre lagrede tilstander uten nye felt
    if (S.inp) { var d = C.defaults(S.conn); Object.keys(d).forEach(function (k) { if (S.inp[k] === undefined) S.inp[k] = d[k]; }); if (!S.inp.steel) S.inp.steel = 'S355'; S.inp.conn = S.conn; }
    fillSubs(); updateSubHint(); if (S.conn && S.inp) syncInputs();
    update(); renderKonto();
    if (!S.ok || !S.proj.name || !S.proj.no || !S.proj.init) { S.proj.date = S.proj.date || today(); openProj(false); }
    else $('#projModal').hidden = true;
  }
  start();
})();
