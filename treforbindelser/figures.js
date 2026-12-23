/* =========================================================================
   Figurer (SVG) – oppdateres live fra inndata og beregningsresultat
   ========================================================================= */
(function (root) {
  'use strict';
  var NF = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1 });
  function n1(v) { return isFinite(v) ? NF.format(Math.round(v * 10) / 10) : '∞'; }
  function r(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var COL = { timber: '#e3c8a0', timberLine: '#9a6f3a', steel: '#aab6c3', steelLine: '#5c6b7b', fast: '#39434f', dim: '#0d5c63', load: '#1c5fb8', mom: '#7a3db8', ax: '#d9730d', mx: '#0f8a7a', txt: '#1b2430', mut: '#6b7a8a' };

  function defs() {
    return '<defs>' +
      '<pattern id="hTimber" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(0)">' +
      '<rect width="9" height="9" fill="' + COL.timber + '"/><path d="M0 2.2H9M0 6.7H9" stroke="#caa774" stroke-width=".8"/></pattern>' +
      '<pattern id="hSteel" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="7" height="7" fill="' + COL.steel + '"/><path d="M0 0V7" stroke="#8798aa" stroke-width="1.1"/></pattern>' +
      '<marker id="aLoad" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + COL.load + '"/></marker>' +
      '<marker id="aMom" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + COL.mom + '"/></marker>' +
      '<marker id="aMx" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + COL.mx + '"/></marker>' +
      '<marker id="aAx" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + COL.mut + '"/></marker>' +
      '<marker id="aFor" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#222"/></marker>' +
      '<marker id="aDim" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="' + COL.dim + '"/></marker>' +
      '</defs>';
  }
  function text(x, y, s, o) {
    o = o || {};
    return '<text x="' + r(x) + '" y="' + r(y) + '" font-size="' + (o.size || 11) + '" fill="' + (o.fill || COL.txt) + '" text-anchor="' + (o.anchor || 'middle') + '"' +
      (o.weight ? ' font-weight="' + o.weight + '"' : '') + (o.rot ? ' transform="rotate(' + o.rot + ' ' + r(x) + ' ' + r(y) + ')"' : '') +
      ' font-family="system-ui,Segoe UI,sans-serif"' + (o.halo ? ' paint-order="stroke" stroke="#fbfcfd" stroke-width="3.5" stroke-linejoin="round"' : '') + '>' + esc(s) + '</text>';
  }
  function hdim(x0, x1, y, label, o) { // horisontal målsetting
    o = o || {};
    return '<g stroke="' + COL.dim + '" fill="none" stroke-width="1">' +
      '<line x1="' + r(x0) + '" y1="' + (y - 5) + '" x2="' + r(x0) + '" y2="' + (y + 5) + '"/><line x1="' + r(x1) + '" y1="' + (y - 5) + '" x2="' + r(x1) + '" y2="' + (y + 5) + '"/>' +
      '<line x1="' + r(x0) + '" y1="' + y + '" x2="' + r(x1) + '" y2="' + y + '" marker-start="url(#aDim)" marker-end="url(#aDim)"/></g>' +
      text((x0 + x1) / 2, y + (o.below ? 15 : -5), label, { fill: COL.dim, size: o.size || 11, weight: 600, halo: true });
  }
  function vdim(x, y0, y1, label, o) {
    o = o || {};
    return '<g stroke="' + COL.dim + '" fill="none" stroke-width="1">' +
      '<line x1="' + (x - 5) + '" y1="' + r(y0) + '" x2="' + (x + 5) + '" y2="' + r(y0) + '"/><line x1="' + (x - 5) + '" y1="' + r(y1) + '" x2="' + (x + 5) + '" y2="' + r(y1) + '"/>' +
      '<line x1="' + x + '" y1="' + r(y0) + '" x2="' + x + '" y2="' + r(y1) + '" marker-start="url(#aDim)" marker-end="url(#aDim)"/></g>' +
      text(x + (o.left ? -7 : 7), (y0 + y1) / 2 + 4, label, { fill: COL.dim, size: o.size || 11, weight: 600, anchor: o.left ? 'end' : 'start', halo: true });
  }

  /* ------------------ festemiddel i snitt (horisontalt) ------------------ */
  function fastenerSide(ft, x0, x1, headLeft, y, d, sc, dh, lefmm) {
    var h = Math.max(d * sc, 3), g = '', L = Math.abs(x1 - x0), xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    var sgn = headLeft ? 1 : -1;                 // retning fra hode mot spiss
    var xh = headLeft ? xa : xb, xt = headLeft ? xb : xa;
    var isNail = ft.indexOf('Nail') === 0;
    var stroke = '#222';
    if (ft === 'Bolt') {
      var hw = Math.max(0.65 * d * sc, 4), hh = Math.max(1.6 * d * sc, 9), ww = Math.max(0.2 * d * sc, 2), wh = Math.max(dh * sc, 10);
      var nw = Math.max(0.8 * d * sc, 4.5), nh = hh;
      // skaft
      g += '<rect x="' + r(xa) + '" y="' + r(y - h / 2) + '" width="' + r(L) + '" height="' + r(h) + '" fill="#59636f" stroke="' + stroke + '" stroke-width=".8"/>';
      // hode + skive i hodesiden
      g += '<rect x="' + r(headLeft ? xh - hw : xh) + '" y="' + r(y - hh / 2) + '" width="' + r(hw) + '" height="' + r(hh) + '" fill="#3b4551" stroke="' + stroke + '" stroke-width=".8"/>';
      g += '<rect x="' + r(headLeft ? xh : xh - ww) + '" y="' + r(y - wh / 2) + '" width="' + r(ww) + '" height="' + r(wh) + '" fill="#7a8794" stroke="' + stroke + '" stroke-width=".8"/>';
      // skive + mutter i motsatt ende
      g += '<rect x="' + r(headLeft ? xt - ww : xt) + '" y="' + r(y - wh / 2) + '" width="' + r(ww) + '" height="' + r(wh) + '" fill="#7a8794" stroke="' + stroke + '" stroke-width=".8"/>';
      g += '<rect x="' + r(headLeft ? xt : xt - nw) + '" y="' + r(y - nh / 2) + '" width="' + r(nw) + '" height="' + r(nh) + '" fill="#3b4551" stroke="' + stroke + '" stroke-width=".8"/>';
      return g;
    }
    if (ft === 'Dowel') {
      g += '<rect x="' + r(xa) + '" y="' + r(y - h / 2) + '" width="' + r(L) + '" height="' + r(h) + '" rx="1.5" fill="#6c7886" stroke="' + stroke + '" stroke-width=".8"/>';
      return g;
    }
    // spiker / skrue: skaft + spiss
    var tipL = Math.min(Math.max(h * 1.2, 4), L * 0.25);
    var bodyX0 = headLeft ? xa : xa + tipL, bodyX1 = headLeft ? xb - tipL : xb;
    g += '<rect x="' + r(bodyX0) + '" y="' + r(y - h / 2) + '" width="' + r(bodyX1 - bodyX0) + '" height="' + r(h) + '" fill="#59636f" stroke="' + stroke + '" stroke-width=".8"/>';
    var tipBase = headLeft ? bodyX1 : bodyX0;
    g += '<path d="M' + r(tipBase) + ' ' + r(y - h / 2) + 'L' + r(xt) + ' ' + r(y) + 'L' + r(tipBase) + ' ' + r(y + h / 2) + 'z" fill="#59636f" stroke="' + stroke + '" stroke-width=".8"/>';
    if (ft === 'Screw') {
      var lef = Math.min(lefmm || L / sc, L / sc) * sc;
      var tx0 = headLeft ? xt - lef : xt, tx1 = headLeft ? xt : xt + lef, k;
      var step = Math.max(2.4, d * sc * 0.28);
      for (k = tx0; k <= tx1; k += step) g += '<line x1="' + r(k) + '" y1="' + r(y - h / 2 - 1.3) + '" x2="' + r(k + step * .5) + '" y2="' + r(y + h / 2 + 1.3) + '" stroke="#222" stroke-width=".8"/>';
      var hw2 = Math.max(0.6 * d * sc, 3.5), hh2 = Math.max(dh * sc, 7);
      g += '<path d="M' + r(xh) + ' ' + r(y - hh2 / 2) + 'L' + r(xh + sgn * hw2) + ' ' + r(y - h / 2) + 'L' + r(xh + sgn * hw2) + ' ' + r(y + h / 2) + 'L' + r(xh) + ' ' + r(y + hh2 / 2) + 'z" fill="#3b4551" stroke="' + stroke + '" stroke-width=".8"/>';
    } else {
      var hh3 = Math.max(dh * sc, 6), hw3 = Math.max(0.3 * d * sc, 2.5);
      g += '<rect x="' + r(headLeft ? xh - hw3 : xh) + '" y="' + r(y - hh3 / 2) + '" width="' + r(hw3) + '" height="' + r(hh3) + '" fill="#3b4551" stroke="' + stroke + '" stroke-width=".8"/>';
    }
    return g;
  }

  /* -------------------------- Figur 1: snitt -------------------------- */
  function section(inp, res) {
    var sf = res.sf, TT = inp.conn === 'TT', sub = inp.sub, d = sf.d, ft = inp.fastener;
    var VW = 620, VH = 300;
    var blocks = [], fast = [], braces = [], extra = '';
    var lpen = inp.lpen, dh = sf.dh, lef = sf.lef, G = 0;
    var m1 = sf.m1, m2 = sf.m2;
    var b1 = inp.b1, b2 = inp.b2, t1 = sf.t1, t2 = sf.t2, ts = inp.tsteel, tt = sf.t1;
    var title, dims = [];
    var brk = null; // brekk-symbol (x i mm)
    if (TT) {
      if (sub === 'a') {
        blocks.push({ x0: 0, x1: b1, k: 'T', l: 'Element 1 · ' + m1.id }, { x0: b1, x1: b1 + b2, k: 'T', l: 'Element 2 · ' + m2.id });
        fast.push({ a: 0, b: lpen, hl: true, dy: 0 });
        braces.push({ x0: 0, x1: t1, l: 't₁ = ' + n1(t1) }, { x0: b1, x1: b1 + t2, l: 't₂ = ' + n1(t2) });
      } else if (sub === 'b') {
        blocks.push({ x0: 0, x1: b1, k: 'T', l: 'Element 1 · ' + m1.id }, { x0: b1, x1: b1 + b2, k: 'T', l: 'Element 2 · ' + m2.id }, { x0: b1 + b2, x1: 2 * b1 + b2, k: 'T', l: 'Element 1 · ' + m1.id });
        fast.push({ a: 0, b: lpen, hl: true, dy: 0 });
        braces.push({ x0: 0, x1: t1, l: '' }, { x0: b1, x1: b1 + t2, l: 't₂ = ' + n1(t2) }, { x0: b1 + b2, x1: b1 + b2 + t1, l: 't₁ = ' + n1(t1) });
      } else {
        blocks.push({ x0: 0, x1: b1, k: 'T', l: 'Element 1 · ' + m1.id }, { x0: b1, x1: b1 + b2, k: 'T', l: 'Element 2 · ' + m2.id }, { x0: b1 + b2, x1: 2 * b1 + b2, k: 'T', l: 'Element 1 · ' + m1.id });
        var tot = 2 * b1 + b2;
        fast.push({ a: 0, b: lpen, hl: true, dy: -0.18 }, { a: tot, b: tot - lpen, hl: false, dy: 0.18 });
        braces.push({ x0: b1, x1: b1 + t2, l: 't₂ = ' + n1(t2) });
        braces.push({ x0: b1 + b2 - t2, x1: b1 + b2, l: '', alt: true });
      }
    } else {
      var Wd;
      if (sub === 'a') {
        Wd = Math.min(inp.b, Math.max((lpen - ts) * 1.35, (lpen - ts) + 18));
        blocks.push({ x0: 0, x1: ts, k: 'S', l: 'Stålplate' }, { x0: ts, x1: ts + Wd, k: 'T', l: 'Tre · ' + m1.id });
        if (inp.b > Wd) brk = ts + Wd;
        fast.push({ a: 0, b: lpen, hl: true, dy: 0 });
        braces.push({ x0: ts, x1: ts + tt, l: 't = ' + n1(tt) });
      } else if (sub === 'b') {
        Wd = Math.min(inp.b, Math.max(lpen * 1.4, lpen + 24));
        var pc = Wd / 2;
        blocks.push({ x0: 0, x1: pc - ts / 2, k: 'T', l: 'Tre · ' + m1.id }, { x0: pc - ts / 2, x1: pc + ts / 2, k: 'S', l: '' }, { x0: pc + ts / 2, x1: Wd, k: 'T', l: '' });
        fast.push({ a: pc - lpen / 2, b: pc + lpen / 2, hl: true, dy: 0 });
        braces.push({ x0: pc - ts / 2 - tt, x1: pc - ts / 2, l: 't = ' + n1(tt) }, { x0: pc + ts / 2, x1: pc + ts / 2 + tt, l: 't = ' + n1(tt) });
        extra = text(0, 0, '');
        if (inp.b > Wd) brk = Wd;
      } else {
        blocks.push({ x0: 0, x1: ts, k: 'S', l: 'Plate' }, { x0: ts, x1: ts + inp.b, k: 'T', l: 'Tre · ' + m1.id }, { x0: ts + inp.b, x1: 2 * ts + inp.b, k: 'S', l: 'Plate' });
        var mid = (2 * ts + inp.b) / 2;
        fast.push({ a: mid - lpen / 2, b: mid + lpen / 2, hl: true, dy: 0 });
        braces.push({ x0: ts, x1: ts + inp.b, l: 't = ' + n1(inp.b) });
      }
    }
    // omfang
    var minX = Infinity, maxX = -Infinity;
    blocks.forEach(function (b) { minX = Math.min(minX, b.x0); maxX = Math.max(maxX, b.x1); });
    fast.forEach(function (f) { minX = Math.min(minX, f.a, f.b); maxX = Math.max(maxX, f.a, f.b); });
    var padL = 36, padR = 36, span = Math.max(maxX - minX, 1);
    var sc = Math.min((VW - padL - padR) / span, 6);
    var X = function (x) { return padL + (x - minX) * sc + ((VW - padL - padR) - span * sc) / 2; };
    var cy = 138, H = 112;
    var s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="Snitt gjennom forbindelsen">' + defs();
    blocks.forEach(function (b) {
      var x0 = X(b.x0), x1 = X(b.x1);
      s += '<rect x="' + r(x0) + '" y="' + (cy - H / 2) + '" width="' + r(x1 - x0) + '" height="' + H + '" fill="url(#' + (b.k === 'S' ? 'hSteel' : 'hTimber') + ')" stroke="' + (b.k === 'S' ? COL.steelLine : COL.timberLine) + '" stroke-width="1.3"/>';
      if (b.l) s += text((x0 + x1) / 2, cy - H / 2 - 7, b.l, { size: 11.5, fill: COL.txt, weight: 600 });
    });
    if (brk != null) {
      var bx = X(brk);
      s += '<path d="M' + r(bx - 4) + ' ' + (cy - H / 2) + 'l8 ' + (H / 4) + 'l-8 ' + (H / 4) + 'l8 ' + (H / 4) + 'l-8 ' + (H / 4) + '" fill="none" stroke="#7a8794" stroke-width="2"/>';
    }
    // innstikk-markering (brace) som farget bånd under fastenerne
    braces.forEach(function (b) {
      if (b.x1 <= b.x0) return;
      s += '<rect x="' + r(X(b.x0)) + '" y="' + (cy + H / 2 - 7) + '" width="' + r(X(b.x1) - X(b.x0)) + '" height="7" fill="#14808a" opacity="' + (b.alt ? .45 : .85) + '"/>';
    });
    fast.forEach(function (f) {
      var xa = X(f.a), xb = X(f.b), y = cy + f.dy * H;
      s += fastenerSide(ft, xa, xb, f.hl, y, d, sc, dh, lef);
    });
    // målsetting
    var yD = cy + H / 2 + 26;
    braces.forEach(function (b) { if (b.l && b.x1 > b.x0) s += hdim(X(b.x0), X(b.x1), yD, b.l, { below: true }); });
    var fa = fast[0];
    var yTop = cy - H / 2 - 30;
    s += hdim(X(Math.min(fa.a, fa.b)), X(Math.max(fa.a, fa.b)), yTop, 'l_pen = ' + n1(lpen) + ' mm', { size: 11.5 });
    if (TT) {
      s += hdim(X(0), X(b1), yD + 30, 'b₁ = ' + n1(b1), { below: true });
      s += hdim(X(b1), X(b1 + b2), yD + 30, 'b₂ = ' + n1(b2), { below: true });
    } else if (sub !== 'b') {
      s += hdim(X(blocks[0].x0), X(blocks[0].x1), yD + 30, 't_stål = ' + n1(ts), { below: true });
    } else {
      s += hdim(X(blocks[1].x0), X(blocks[1].x1), yD + 30, 't_stål = ' + n1(ts), { below: true });
    }
    s += text(VW - 12, 16, 'd = ' + n1(d) + ' mm · ' + (res.sf.planes === 2 ? '2 skjærsnitt' : '1 skjærsnitt'), { anchor: 'end', size: 11, fill: COL.mut });
    s += text(12, 16, TT ? 'Tre–tre · (' + sub + ')' : 'Stål–tre · (' + sub + ')', { anchor: 'start', size: 11, fill: COL.mut, weight: 600 });
    s += '</svg>';
    return s;
  }

  /* ---------------- felles: festemiddelsymbol i plan ---------------- */
  function fastenerSym(ft, x, y, rr, fill, extraTitle) {
    var s = '<g>' + (extraTitle ? '<title>' + esc(extraTitle) + '</title>' : '');
    if (ft === 'Bolt') {
      var hx = [];
      for (var k = 0; k < 6; k++) { var a = Math.PI / 3 * k; hx.push(r(x + (rr + 1.5) * Math.cos(a)) + ',' + r(y + (rr + 1.5) * Math.sin(a))); }
      s += '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr + 3.5) + '" fill="' + (fill || '#fff') + '" stroke="#55606c" stroke-width="1"/>';
      s += '<polygon points="' + hx.join(' ') + '" fill="#3b4551" stroke="#111" stroke-width=".8"/><circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr * 0.45) + '" fill="#8e99a5"/>';
    } else if (ft === 'Dowel') {
      s += '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr + 1) + '" fill="' + (fill || '#fff') + '" stroke="#111" stroke-width="1.3"/><circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr - 1.5) + '" fill="#6c7886"/>';
    } else if (ft === 'Screw') {
      s += '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr + 0.5) + '" fill="' + (fill || '#fff') + '" stroke="#111" stroke-width="1.2"/>' +
        '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr - 1) + '" fill="#59636f"/><path d="M' + r(x - rr * .55) + ' ' + r(y) + 'H' + r(x + rr * .55) + 'M' + r(x) + ' ' + r(y - rr * .55) + 'V' + r(y + rr * .55) + '" stroke="#fff" stroke-width="1"/>';
    } else {
      s += '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(rr) + '" fill="' + (fill || '#fff') + '" stroke="#111" stroke-width="1.2"/><circle cx="' + r(x) + '" cy="' + r(y) + '" r="' + r(Math.max(1.3, rr * .35)) + '" fill="#222"/>';
    }
    return s + '</g>';
  }

  function layout(g, VW, VH, padX, padY, extraMargin) {
    var spanX = (g.nx - 1) * g.dx, spanY = (g.ny - 1) * g.dy;
    var mx = extraMargin.x, my = extraMargin.y;
    var sc = Math.min((VW - 2 * padX) / (spanX + 2 * mx), (VH - 2 * padY) / (spanY + 2 * my));
    sc = Math.min(sc, 5);
    var cxPx = VW / 2, cyPx = VH / 2;
    return {
      sc: sc, spanX: spanX, spanY: spanY,
      X: function (x) { return cxPx + (x - spanX / 2) * sc; },
      Y: function (y) { return cyPx - (y - spanY / 2) * sc; }
    };
  }
  function grainLegend(inp, TT) {
    var s = '', y = 0;
    function one(lbl, ang, yy) {
      var h = ang === 0;
      return '<g transform="translate(14 ' + yy + ')"><rect x="0" y="-9" width="22" height="14" fill="url(#hTimber)" stroke="' + COL.timberLine + '"/>' +
        (h ? '<path d="M3 -2H19" stroke="#6b4a1f" stroke-width="1.5" marker-end="url(#aAx)"/>' : '<path d="M11 3V-7" stroke="#6b4a1f" stroke-width="1.5" marker-end="url(#aAx)"/>') +
        '</g>' + text(42, yy + 3, lbl + ': fiber ' + (h ? '∥ X' : '∥ Y'), { anchor: 'start', size: 10.5, fill: COL.mut });
    }
    s += one(TT ? 'Element 1' : 'Tre', inp.gAlpha1, 20);
    if (TT) s += one('Element 2', inp.gAlpha2, 40);
    return s;
  }
  function axes(VW, VH) {
    return '<g stroke="' + COL.mut + '" stroke-width="1.2" fill="none"><line x1="30" y1="' + (VH - 24) + '" x2="76" y2="' + (VH - 24) + '" marker-end="url(#aAx)"/><line x1="30" y1="' + (VH - 24) + '" x2="30" y2="' + (VH - 70) + '" marker-end="url(#aAx)"/></g>' +
      text(82, VH - 20, 'X', { anchor: 'start', fill: COL.mut, weight: 700 }) + text(26, VH - 74, 'Y', { anchor: 'end', fill: COL.mut, weight: 700 }) +
      '<circle cx="30" cy="' + (VH - 24) + '" r="3.2" fill="#fff" stroke="' + COL.mut + '"/><circle cx="30" cy="' + (VH - 24) + '" r="1" fill="' + COL.mut + '"/>' +
      text(40, VH - 10, 'Z ut mot deg (sett fra festemiddelhodene)', { anchor: 'start', size: 9.5, fill: COL.mut });
  }

  /* ----------------- Figur 2: plan + påførte laster ----------------- */
  function plan(inp, res) {
    var g = res.g, sf = res.sf, TT = inp.conn === 'TT', ft = inp.fastener, d = sf.d;
    var VW = 620, VH = 380;
    var isPlate = !TT && (ft === 'Bolt' || ft === 'Dowel');
    var mxm = Math.max(g.dx * 0.9, 40), mym = Math.max(g.dy * 0.9, 40);
    var Pn = inp.plate || {};
    if (isPlate) { mxm = Math.max(Pn.e1 || 40, 25); mym = Math.max(Pn.e2 || 40, 25); }
    var L = layout(g, VW, VH, 105, 80, { x: mxm, y: mym });
    var sc = L.sc, X = L.X, Y = L.Y, s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="Plan: festemiddelbilde og laster">' + defs();
    var x0 = X(0), x1 = X(L.spanX), yT = Y(L.spanY), yB = Y(0);
    // «plate» / elementflate
    var rx0 = x0 - mxm * sc, rx1 = x1 + mxm * sc, ry0 = yT - mym * sc, ry1 = yB + mym * sc;
    s += '<rect x="' + r(rx0) + '" y="' + r(ry0) + '" width="' + r(rx1 - rx0) + '" height="' + r(ry1 - ry0) + '" rx="3" fill="' + (isPlate ? 'url(#hSteel)' : 'url(#hTimber)') + '" opacity=".55" stroke="' + (isPlate ? COL.steelLine : COL.timberLine) + '" stroke-dasharray="6 4" stroke-width="1.2"/>';
    s += text(rx0 + 8, ry1 - 7, isPlate ? 'Stålplate (e₁, e₂ fra inndata)' : (TT ? 'Overflate – element 1' : 'Treoverflate'), { size: 10, fill: COL.mut, anchor: 'start', halo: true });
    // sentrum for fastenere
    var rr = clamp(d * sc / 2, 3.2, 8);
    g.pts.forEach(function (p) { s += fastenerSym(ft, X(p.x), Y(p.y), rr, '#fff', 'Festemiddel ' + p.id + ' (x=' + n1(p.x) + ', y=' + n1(p.y) + ' mm)'); });
    // avstander
    if (g.nx > 1) s += hdim(X(0), X(g.dx), yB + mym * sc * 0.55 + 4, 'Δx = ' + n1(g.dx) + ' mm', { below: true });
    if (g.ny > 1) s += vdim(x0 - mxm * sc * 0.55 - 4, Y(0), Y(g.dy), 'Δy = ' + n1(g.dy), { left: true });
    // CR
    var cx = X(g.CR.x), cy = Y(g.CR.y);
    s += '<g><circle cx="' + r(cx) + '" cy="' + r(cy) + '" r="7" fill="#fff" stroke="' + COL.mom + '" stroke-width="1.6"/><path d="M' + r(cx - 7) + ' ' + r(cy) + 'H' + r(cx + 7) + 'M' + r(cx) + ' ' + r(cy - 7) + 'V' + r(cy + 7) + '" stroke="' + COL.mom + '" stroke-width="1.4"/></g>';
    s += text(cx + 10, cy - 9, 'CR', { anchor: 'start', size: 10.5, fill: COL.mom, weight: 700, halo: true });
    // laster
    var Ld = inp.loads, fxL = 58, any = false;
    function lab(t, x, y, a, col) { return text(x, y, t, { size: 11.5, fill: col, weight: 700, anchor: a || 'middle', halo: true }); }
    if (Ld.FX) {
      var sg = Ld.FX > 0 ? 1 : -1; any = true;
      s += '<line x1="' + r(cx) + '" y1="' + r(cy) + '" x2="' + r(cx + sg * (fxL + 40)) + '" y2="' + r(cy) + '" stroke="' + COL.load + '" stroke-width="3" marker-end="url(#aLoad)"/>';
      s += lab('F_X = ' + n1(Ld.FX) + ' kN', cx + sg * (fxL + 40) + sg * 4, cy - 10, sg > 0 ? 'start' : 'end', COL.load);
    }
    if (Ld.FY) {
      var sy = Ld.FY > 0 ? -1 : 1; any = true;
      s += '<line x1="' + r(cx) + '" y1="' + r(cy) + '" x2="' + r(cx) + '" y2="' + r(cy + sy * (fxL + 28)) + '" stroke="' + COL.load + '" stroke-width="3" marker-end="url(#aLoad)"/>';
      s += lab('F_Y = ' + n1(Ld.FY) + ' kN', cx + 8, cy + sy * (fxL + 30) + (sy < 0 ? -2 : 12), 'start', COL.load);
    }
    if (Ld.FZ) {
      any = true; var fx = cx + 26, fy = cy + 26;
      s += '<g><circle cx="' + r(fx) + '" cy="' + r(fy) + '" r="9" fill="#fff" stroke="' + COL.ax + '" stroke-width="2"/>' + (Ld.FZ > 0 ? '<circle cx="' + r(fx) + '" cy="' + r(fy) + '" r="3" fill="' + COL.ax + '"/>' : '<path d="M' + r(fx - 5) + ' ' + r(fy - 5) + 'L' + r(fx + 5) + ' ' + r(fy + 5) + 'M' + r(fx + 5) + ' ' + r(fy - 5) + 'L' + r(fx - 5) + ' ' + r(fy + 5) + '" stroke="' + COL.ax + '" stroke-width="2"/>') + '</g>';
      s += lab('F_Z = ' + n1(Ld.FZ) + ' kN ' + (Ld.FZ > 0 ? '(uttrekk)' : '(trykk)'), fx + 13, fy + 4, 'start', COL.ax);
    }
    if (Ld.MZ) {
      any = true; var R = 34, ccw = Ld.MZ > 0;
      function pt(a) { return [r(cx + R * Math.cos(a * Math.PI / 180)), r(cy + R * Math.sin(a * Math.PI / 180))]; }
      var p0 = pt(ccw ? -30 : 210), p1 = pt(ccw ? -250 : 430);
      s += '<path d="M' + p0[0] + ' ' + p0[1] + ' A' + R + ' ' + R + ' 0 1 ' + (ccw ? 0 : 1) + ' ' + p1[0] + ' ' + p1[1] + '" fill="none" stroke="' + COL.mom + '" stroke-width="3" marker-end="url(#aMom)"/>';
      s += lab('M_Z = ' + n1(Ld.MZ) + ' kNm', cx - R - 6, cy - R + 2, 'end', COL.mom);
    }
    if (Ld.MX) {
      any = true; var mxs = Ld.MX > 0 ? 1 : -1, ym = ry0 - 22 < 10 ? 14 : ry0 - 22;
      s += '<line x1="' + r(cx - 36 * mxs) + '" y1="' + r(ym) + '" x2="' + r(cx + 36 * mxs) + '" y2="' + r(ym) + '" stroke="' + COL.mx + '" stroke-width="2.4" marker-end="url(#aMx)"/><line x1="' + r(cx - 36 * mxs) + '" y1="' + r(ym) + '" x2="' + r(cx + 28 * mxs) + '" y2="' + r(ym) + '" stroke="' + COL.mx + '" stroke-width="2.4" marker-end="url(#aMx)" transform="translate(0 5)"/>';
      s += lab('M_X = ' + n1(Ld.MX) + ' kNm', cx + 44, ym + 4, 'start', COL.mx);
    }
    if (Ld.MY) {
      any = true; var mys = Ld.MY > 0 ? -1 : 1, xm = rx1 + 24 > VW - 80 ? VW - 80 : rx1 + 24;
      s += '<line x1="' + r(xm) + '" y1="' + r(cy - 36 * mys * -1) + '" x2="' + r(xm) + '" y2="' + r(cy + 36 * mys * -1) + '" stroke="' + COL.mx + '" stroke-width="2.4" marker-end="url(#aMx)"/><line x1="' + r(xm + 5) + '" y1="' + r(cy - 36 * mys * -1) + '" x2="' + r(xm + 5) + '" y2="' + r(cy + 28 * mys * -1) + '" stroke="' + COL.mx + '" stroke-width="2.4" marker-end="url(#aMx)"/>';
      s += lab('M_Y = ' + n1(Ld.MY) + ' kNm', xm - 4, cy + 52, 'end', COL.mx);
    }
    if (!any) s += text(VW / 2, 22, 'Ingen laster påført – legg inn laster under «Laster»', { fill: COL.mut, size: 11.5 });
    s += grainLegend(inp, TT) + axes(VW, VH);
    s += text(VW - 12, VH - 10, g.n + ' stk. (' + g.nx + ' × ' + g.ny + ') ' + ({ 'Nail (round)': 'runde spiker', 'Nail (square/grooved)': 'rillede spiker', Screw: 'skruer', Dowel: 'dybler', Bolt: 'bolter' })[ft] + ' Ø' + n1(d) + ' · lastene virker i CR', { anchor: 'end', size: 10.5, fill: COL.mut });
    s += '</svg>';
    return s;
  }

  /* --------------- Figur 3: kraftfordeling / utnyttelse --------------- */
  function ufColor(u) {
    if (!isFinite(u)) return '#d9534f';
    function mix(c1, c2, t) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(c1[i] + (c2[i] - c1[i]) * t); }).join(',') + ')'; }
    var G = [190, 230, 206], Y = [250, 232, 140], O = [246, 170, 100], R = [226, 80, 70];
    if (u <= 0.5) return mix(G, G, 0);
    if (u <= 0.8) return mix(G, Y, (u - 0.5) / 0.3);
    if (u <= 1.0) return mix(Y, O, (u - 0.8) / 0.2);
    return mix(O, R, clamp((u - 1) / 0.5, 0, 1));
  }
  function forces(inp, res) {
    var g = res.g, sf = res.sf, ft = inp.fastener, d = sf.d;
    var VW = 620, VH = 380;
    var L = layout(g, VW, VH, 80, 70, { x: Math.max(g.dx * 0.7, 40), y: Math.max(g.dy * 0.7, 40) });
    var sc = L.sc, X = L.X, Y = L.Y;
    var s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="Kraftfordeling i festemiddelgruppen">' + defs();
    var maxK = 0; g.pts.forEach(function (p) { maxK = Math.max(maxK, p.K); });
    var minS = Math.min(g.nx > 1 ? g.dx : 1e9, g.ny > 1 ? g.dy : 1e9); if (minS > 1e8) minS = 60;
    var vecLen = minS * sc * 0.85;
    var vs = maxK > 1e-9 ? vecLen / maxK : 0;
    var rr = clamp(Math.max(d * sc / 2, 6), 5, 11);
    var showLbl = g.n <= 30;
    g.pts.forEach(function (p) {
      var px = X(p.x), py = Y(p.y);
      s += '<circle cx="' + r(px) + '" cy="' + r(py) + '" r="' + r(rr + 4) + '" fill="' + ufColor(p.uf) + '" stroke="#55606c" stroke-width="1"><title>Festemiddel ' + p.id + ': F_x = ' + n1(p.Fx) + ', F_y = ' + n1(p.Fy) + ', F_z = ' + n1(p.Fz) + ' kN · UF = ' + (isFinite(p.uf) ? (Math.round(p.uf * 100) / 100) : '∞') + '</title></circle>';
      s += fastenerSym(ft, px, py, Math.min(rr, 6), ufColor(p.uf));
    });
    g.pts.forEach(function (p) {
      var px = X(p.x), py = Y(p.y);
      if (p.K * vs > 1.5) s += '<line x1="' + r(px) + '" y1="' + r(py) + '" x2="' + r(px + p.Fx * vs) + '" y2="' + r(py - p.Fy * vs) + '" stroke="#222" stroke-width="1.8" marker-end="url(#aFor)"/>';
      if (showLbl) s += text(px, py + rr + 15, isFinite(p.uf) ? (Math.round(p.uf * 100) / 100).toFixed(2).replace('.', ',') : '∞', { size: 9.5, fill: '#2b3744', halo: true });
    });
    var cx = X(g.CR.x), cy = Y(g.CR.y);
    s += '<circle cx="' + r(cx) + '" cy="' + r(cy) + '" r="5" fill="#fff" stroke="' + COL.mom + '" stroke-width="1.5"/><path d="M' + r(cx - 5) + ' ' + r(cy) + 'H' + r(cx + 5) + 'M' + r(cx) + ' ' + r(cy - 5) + 'V' + r(cy + 5) + '" stroke="' + COL.mom + '"/>';
    // forklaring
    var lx = VW - 190, ly = 14;
    s += '<g font-family="system-ui,sans-serif">' + text(lx, ly, 'Utnyttelse UF pr. festemiddel', { anchor: 'start', size: 10.5, fill: COL.mut, weight: 600 });
    var items = [['≤ 0,5', 0.3], ['0,8', 0.8], ['1,0', 1.0], ['> 1,2', 1.3]];
    items.forEach(function (it, i) { s += '<rect x="' + (lx + i * 44) + '" y="' + (ly + 6) + '" width="40" height="12" fill="' + ufColor(it[1]) + '" stroke="#8a97a5"/>' + text(lx + i * 44 + 20, ly + 29, it[0], { size: 9.5, fill: COL.mut }); });
    s += '</g>';
    s += '<g><line x1="14" y1="' + (VH - 40) + '" x2="' + r(14 + vecLen * 0.9) + '" y2="' + (VH - 40) + '" stroke="#222" stroke-width="1.8" marker-end="url(#aFor)"/>' + text(14, VH - 27, 'Skjærkraft F_v,Ed = ' + n1(maxK) + ' kN (maks)', { anchor: 'start', size: 10, fill: COL.mut }) + '</g>';
    s += text(VW - 12, VH - 10, 'UF = interaksjon (inkl. aksialkraft) · maks = ' + (isFinite(g.UF) ? (Math.round(g.UF * 1000) / 1000).toFixed(2).replace('.', ',') : '∞'), { anchor: 'end', size: 10.5, fill: g.UF > 1 ? '#c0332b' : COL.mut, weight: 600 });
    s += grainLegend(inp, inp.conn === 'TT');
    s += '</svg>';
    return s;
  }

  var api = { section: section, plan: plan, forces: forces };
  if (typeof module !== 'undefined') module.exports = api; else root.Fig = api;
})(typeof window !== 'undefined' ? window : globalThis);
