/* 數學英雄傳：題目配圖（擴充）
 * 只畫題目文字裡已經寫出的資訊，不畫出答案。
 * window.MHFIG.extra(text, grade, unitName) → [SVG/HTML 元素...]
 * window.MHFIG.optionIcon(optionText) → SVG 元素或 null
 */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const FONT = 'font-family="Microsoft JhengHei,PingFang TC,Arial,sans-serif"';
  const INK = '#2c3e50', FILL = '#d6eaf8', ACC = '#c0392b';
  const COLS = ['#f5b041', '#5dade2', '#58d68d', '#af7ac5', '#ec7063', '#48c9b0', '#f4d03f', '#a6acaf'];
  function mk(w, h, inner, dw) {
    const d = document.createElement('div');
    d.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + (dw || w) + '" height="' + Math.round(h * (dw || w) / w) + '" ' + FONT + '>' + inner + '</svg>';
    return d.firstChild;
  }
  const f1 = n => Math.round(n * 10) / 10;
  const P = pts => pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const poly = (pts, fill, extra) => '<polygon points="' + P(pts) + '" fill="' + (fill || FILL) + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round" ' + (extra || '') + '/>';
  const line = (a, b, dash, col, w) => '<line x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '" stroke="' + (col || INK) + '" stroke-width="' + (w || 2.5) + '"' + (dash ? ' stroke-dasharray="5 4"' : '') + '/>';
  const txt = (x, y, s, opt) => '<text x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="' + ((opt && opt.a) || 'middle') + '" font-size="' + ((opt && opt.s) || 15) + '" font-weight="' + ((opt && opt.b) ? 700 : 400) + '" fill="' + ((opt && opt.c) || (s === '?' ? ACC : INK)) + '">' + s + '</text>';
  const rad = d => d * Math.PI / 180;

  // ---------- 平面圖形 ----------
  function regular(n, cx, cy, r) {
    const pts = []; const off = n % 2 ? -90 : -90 + 180 / n;
    for (let i = 0; i < n; i++) { const a = rad(off + i * 360 / n); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return pts;
  }
  const SHAPES = {
    '正方形': () => poly([[20, 20], [100, 20], [100, 100], [20, 100]]),
    '長方形': () => poly([[8, 32], [112, 32], [112, 92], [8, 92]]),
    '圓形': () => '<circle cx="60" cy="60" r="48" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/>',
    '三角形': () => poly([[60, 14], [10, 102], [110, 102]]),
    '正三角形': () => poly(regular(3, 60, 68, 54)),
    '直角三角形': () => poly([[16, 104], [16, 18], [108, 104]]) + '<polyline points="16,92 28,92 28,104" fill="none" stroke="' + INK + '" stroke-width="1.5"/>',
    '等腰三角形': () => poly([[60, 10], [22, 106], [98, 106]]),
    '銳角三角形': () => poly([[14, 102], [106, 102], [72, 16]]),
    '鈍角三角形': () => poly([[6, 96], [114, 96], [28, 44]]),
    '四邊形': () => poly([[14, 96], [106, 102], [96, 26], [32, 38]]),
    '五邊形': () => poly(regular(5, 60, 64, 52)),
    '六邊形': () => poly(regular(6, 60, 60, 52)),
    '七邊形': () => poly(regular(7, 60, 62, 52)),
    '八邊形': () => poly(regular(8, 60, 60, 52)),
    '平行四邊形': () => poly([[6, 92], [84, 92], [114, 30], [36, 30]]),
    '梯形': () => poly([[6, 96], [114, 96], [86, 34], [34, 34]]),
    '菱形': () => poly([[60, 8], [108, 60], [60, 112], [12, 60]]),
    '箏形': () => poly([[60, 8], [96, 44], [60, 112], [24, 44]])
  };
  SHAPES['正五邊形'] = SHAPES['五邊形']; SHAPES['正六邊形'] = SHAPES['六邊形']; SHAPES['正八邊形'] = SHAPES['八邊形'];
  SHAPES['等腰梯形'] = SHAPES['梯形']; SHAPES['圓'] = SHAPES['圓形'];

  // ---------- 立體 ----------
  function boxPts(x, y, w, h, dx, dy) {
    return { f: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], t: [[x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y]], s: [[x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h]] };
  }
  function boxShape(x, y, w, h, dx, dy) {
    const b = boxPts(x, y, w, h, dx, dy);
    return poly(b.t, '#ebf5fb') + poly(b.s, '#aed6f1') + poly(b.f, FILL) +
      line([x, y + h], [x + dx, y + h - dy], true, '#7f8c8d', 1.5) + line([x + dx, y + h - dy], [x + dx, y - dy], true, '#7f8c8d', 1.5) + line([x + dx, y + h - dy], [x + w + dx, y + h - dy], true, '#7f8c8d', 1.5);
  }
  function cylShape(cx, top, rx, ry, h) {
    return '<path d="M' + (cx - rx) + ' ' + top + ' L' + (cx - rx) + ' ' + (top + h) + ' A' + rx + ' ' + ry + ' 0 0 0 ' + (cx + rx) + ' ' + (top + h) + ' L' + (cx + rx) + ' ' + top + '" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M' + (cx - rx) + ' ' + (top + h) + ' A' + rx + ' ' + ry + ' 0 0 1 ' + (cx + rx) + ' ' + (top + h) + '" fill="none" stroke="#7f8c8d" stroke-width="1.5" stroke-dasharray="5 4"/>' +
      '<ellipse cx="' + cx + '" cy="' + top + '" rx="' + rx + '" ry="' + ry + '" fill="#ebf5fb" stroke="' + INK + '" stroke-width="2.5"/>';
  }
  function prismShape(n, pyramid) {
    const cx = 60, rx = 50, ry = 18, yb = 96, yt = 28, pts = [];
    for (let i = 0; i < n; i++) { const a = rad(90 + 360 / n * i + (n % 2 ? 0 : 180 / n)); pts.push([cx + rx * Math.cos(a), Math.sin(a)]); }
    const B = pts.map(p => [p[0], yb + ry * p[1]]), T = pts.map(p => [p[0], yt + ry * p[1]]);
    let g = '';
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, back = (pts[i][1] + pts[j][1]) / 2 < -0.05;
      g += line(B[i], B[j], back, back ? '#7f8c8d' : INK, back ? 1.5 : 2.5);
    }
    if (pyramid) {
      for (let i = 0; i < n; i++) { const back = pts[i][1] < -0.3; g += line(B[i], [cx, 10], back, back ? '#7f8c8d' : INK, back ? 1.5 : 2.5); }
    } else {
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; g += line(T[i], T[j], false); const back = pts[i][1] < -0.3; g += line(B[i], T[i], back, back ? '#7f8c8d' : INK, back ? 1.5 : 2.5); }
    }
    return '<polygon points="' + P(pyramid ? B.concat([[cx, 10]]) : B.concat(T)) + '" fill="' + FILL + '" opacity=".35"/>' + g;
  }
  const SOLIDS = {
    '正方體': () => boxShape(16, 44, 62, 62, 34, 26),
    '長方體': () => boxShape(8, 54, 82, 50, 26, 20),
    '圓柱': () => cylShape(60, 22, 40, 12, 80),
    '圓錐': () => '<path d="M60 10 L20 96 A40 12 0 0 0 100 96 Z" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/><path d="M20 96 A40 12 0 0 1 100 96" fill="none" stroke="#7f8c8d" stroke-width="1.5" stroke-dasharray="5 4"/>',
    '球': () => '<circle cx="60" cy="60" r="48" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/><ellipse cx="60" cy="60" rx="48" ry="14" fill="none" stroke="#7f8c8d" stroke-width="1.5" stroke-dasharray="5 4"/><circle cx="44" cy="40" r="9" fill="#fff" opacity=".7"/>'
  };
  const CN = { '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8 };
  function namedSVG(name, size) {
    let inner = null;
    if (SHAPES[name]) inner = SHAPES[name]();
    else if (SOLIDS[name]) inner = SOLIDS[name]();
    else { const m = name.match(/^([三四五六七八])角(柱|錐)$/); if (m) inner = prismShape(CN[m[1]], m[2] === '錐'); }
    return inner ? mk(120, 120, inner, size || 120) : null;
  }
  const NAME_RE = /正三角形|直角三角形|等腰三角形|銳角三角形|鈍角三角形|三角形|正方形|長方形|圓形|平行四邊形|等腰梯形|梯形|菱形|箏形|四邊形|正五邊形|五邊形|正六邊形|六邊形|七邊形|正八邊形|八邊形|正方體|長方體|圓柱|圓錐|[三四五六七八]角[柱錐]|球/g;

  function optionIcon(t) {
    const s = String(t).replace(/[（(][^）)]*[）)]/g, '').trim();
    if (!s || s.length > 6) return null;
    NAME_RE.lastIndex = 0; const m = NAME_RE.exec(s);
    if (!m || m[0] !== s) return null;
    return namedSVG(s, 56);
  }

  // ---------- 標示尺寸的圖 ----------
  const NUM = '(\\d+(?:\\.\\d+)?)';
  function dim(t, key, guard) {
    const m = t.match(new RegExp((guard || '') + key + '\\s*(?:是|為)?\\s*' + NUM));
    if (m) return m[1];
    if (new RegExp((guard || '') + key + '\\s*(?:是|為)?\\s*_{2,}').test(t)) return '?';
    return null;
  }
  function unitOf(t) { const m = t.match(/(公分|公尺|毫米|公里)(?!\s*[²³])/); return m ? ' ' + m[1] : ''; }
  const lab = (v, u) => v === '?' ? '?' : v + u;
  const L2 = (name, v, u) => v == null ? '' : name + ' ' + lab(v, u);
  function rectDim(L, W, u, square) {
    const a = parseFloat(L), b = parseFloat(W);
    let ratio = square ? 1 : (a && b ? Math.min(1, Math.max(0.3, b / a)) : 0.55);
    const w = square ? 110 : 170, h = Math.round(w * ratio), x = 14, y = 12;
    let g = poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    g += txt(x + w / 2, y + h + 22, lab(L, u), { b: 1 }) + txt(x + w + 8, y + h / 2 + 5, lab(W, u), { a: 'start', b: 1 });
    return mk(x + w + 90, y + h + 32, g);
  }
  function triDim(base, hgt, u) {
    const A = [16, 118], B = [196, 118], C = [70, 22];
    let g = poly([A, B, C]) + line(C, [70, 118], true, ACC, 2) + '<polyline points="70,106 82,106 82,118" fill="none" stroke="' + ACC + '" stroke-width="1.5"/>';
    g += txt(106, 140, L2('底', base, u), { b: 1 }) + txt(76, 76, L2('高', hgt, u), { a: 'start', b: 1, c: ACC });
    return mk(230, 150, g);
  }
  function paraDim(base, hgt, u) {
    let g = poly([[14, 112], [170, 112], [214, 30], [58, 30]]) + line([58, 30], [58, 112], true, ACC, 2);
    g += txt(92, 134, L2('底', base, u), { b: 1 }) + txt(64, 76, L2('高', hgt, u), { a: 'start', b: 1, c: ACC });
    return mk(230, 144, g);
  }
  function trapDim(top, bot, hgt, u) {
    let g = poly([[14, 116], [216, 116], [160, 34], [70, 34]]) + (hgt == null ? '' : line([70, 34], [70, 116], true, ACC, 2));
    g += txt(115, 24, L2('上底', top, u), { b: 1 }) + txt(115, 138, L2('下底', bot, u), { b: 1 }) + txt(76, 82, L2('高', hgt, u), { a: 'start', b: 1, c: ACC });
    return mk(236, 148, g);
  }
  function boxDim(L, W, H, u, cube) {
    const x = 50, y = 50, w = cube ? 90 : 130, h = cube ? 90 : 70, dx = cube ? 44 : 50, dy = cube ? 34 : 36;
    let g = boxShape(x, y, w, h, dx, dy);
    if (cube) g += txt(x + w / 2, y + h + 22, '邊長 ' + lab(L, u), { b: 1 });
    else {
      g += txt(x + w / 2, y + h + 22, '長 ' + lab(L, u), { b: 1 }) + txt(x - 8, y + h / 2 + 5, '高 ' + lab(H, u), { a: 'end', b: 1 });
      g += txt(x + w + dx / 2 + 10, y + h - dy / 2 + 10, '寬 ' + lab(W, u), { a: 'start', b: 1 });
    }
    return mk(x + w + dx + 100, y + h + 32, g);
  }
  function cylDim(r, d, H, u) {
    let g = cylShape(110, 44, 60, 16, 96);
    if (r) g += line([110, 44], [170, 44], false, ACC, 2) + '<circle cx="110" cy="44" r="3" fill="' + ACC + '"/>' + txt(140, 18, '半徑 ' + lab(r, u), { b: 1, c: ACC, s: 14 });
    else if (d) g += line([50, 44], [170, 44], false, ACC, 2) + txt(110, 18, '直徑 ' + lab(d, u), { b: 1, c: ACC, s: 14 });
    if (H) g += txt(180, 100, '高 ' + lab(H, u), { a: 'start', b: 1 });
    return mk(260, 172, g);
  }
  // 圓、扇形、半圓、同心圓
  function circleDim(opts) {
    const cx = 100, cy = 100, R = 80; let g = '';
    if (opts.rings) {
      g += '<circle cx="100" cy="100" r="80" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/><circle cx="100" cy="100" r="40" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/>';
      g += line([100, 100], [180, 100], false, ACC, 2) + txt(140, 120, opts.rings[0], { b: 1, c: ACC, s: 14 }) + line([100, 100], [100, 60], false, '#2471a3', 2) + txt(94, 52, opts.rings[1], { a: 'end', b: 1, c: '#2471a3', s: 14 });
      return mk(210, 200, g);
    }
    g += '<circle cx="100" cy="100" r="80" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/>';
    let start = 0;
    (opts.angles || []).forEach((a, i) => {
      if (a <= 0 || a >= 360) return;
      const a0 = rad(-start), a1 = rad(-(start + a)), large = a > 180 ? 1 : 0;
      g += '<path d="M100 100 L' + f1(cx + R * Math.cos(a0)) + ' ' + f1(cy + R * Math.sin(a0)) + ' A80 80 0 ' + large + ' 0 ' + f1(cx + R * Math.cos(a1)) + ' ' + f1(cy + R * Math.sin(a1)) + ' Z" fill="' + COLS[i % COLS.length] + '" stroke="' + INK + '" stroke-width="2"/>';
      const am = rad(-(start + a / 2));
      g += '<path d="M' + f1(cx + 22 * Math.cos(a0)) + ' ' + f1(cy + 22 * Math.sin(a0)) + ' A22 22 0 ' + large + ' 0 ' + f1(cx + 22 * Math.cos(a1)) + ' ' + f1(cy + 22 * Math.sin(a1)) + '" fill="none" stroke="' + INK + '" stroke-width="1.5"/>';
      g += txt(cx + 42 * Math.cos(am), cy + 42 * Math.sin(am) + 5, a + '°', { b: 1, s: 14 });
      start += a;
    });
    g += '<circle cx="100" cy="100" r="3" fill="' + INK + '"/>';
    if (opts.r) { const a = rad(opts.angles && opts.angles.length ? 0 : 35); g += line([100, 100], [cx + R * Math.cos(a), cy + R * Math.sin(a)], false, ACC, 2.5) + txt(cx + 44 * Math.cos(a) + (opts.angles && opts.angles.length ? 0 : 6), cy + 44 * Math.sin(a) + (opts.angles && opts.angles.length ? 18 : -6), '半徑 ' + opts.r, { b: 1, c: ACC, s: 14 }); }
    else if (opts.d) g += line([20, 100], [180, 100], false, ACC, 2.5) + txt(100, 122, '直徑 ' + opts.d, { b: 1, c: ACC, s: 14 });
    return mk(200, 200, g);
  }
  function semiDim(r, d) {
    let g = '<path d="M20 110 A80 80 0 0 1 180 110 Z" fill="' + FILL + '" stroke="' + INK + '" stroke-width="2.5"/>';
    if (r) g += line([100, 110], [180, 110], false, ACC, 2.5) + txt(140, 130, '半徑 ' + r, { b: 1, c: ACC, s: 14 });
    else if (d) g += txt(100, 132, '直徑 ' + d, { b: 1, c: ACC, s: 14 });
    return mk(200, 140, g);
  }
  function angleSVG(deg) {
    const a = rad(-deg), L = 130, V = [30 + Math.max(0, -L * Math.cos(a)), 120];
    let g = line(V, [V[0] + L + 30, V[1]], false) + line(V, [V[0] + L * Math.cos(a), V[1] + L * Math.sin(a)], false);
    const r = 28, large = deg > 180 ? 1 : 0;
    g += '<path d="M' + (V[0] + r) + ' ' + V[1] + ' A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + f1(V[0] + r * Math.cos(a)) + ' ' + f1(V[1] + r * Math.sin(a)) + '" fill="none" stroke="' + ACC + '" stroke-width="2"/>';
    const am = rad(-deg / 2);
    g += txt(V[0] + 50 * Math.cos(am), V[1] + 50 * Math.sin(am) + 5, deg + '°', { b: 1, c: ACC });
    g += '<circle cx="' + V[0] + '" cy="' + V[1] + '" r="3" fill="' + INK + '"/>';
    return mk(V[0] + 200, 140, g);
  }
  // 三角形：底邊兩個角 a、b（畫圖用的實際角度）與三個標籤
  function triAngles(a, b, la, lb, lc, right) {
    const A = [20, 150], Bx = 220, ta = Math.tan(rad(a)), tb = Math.tan(rad(b));
    let x = (Bx * tb + A[0] * ta) / (ta + tb); if (a === 90) x = A[0]; if (b === 90) x = Bx;
    const h = a === 90 ? (Bx - A[0]) * tb : (x - A[0]) * ta;
    const C = [x, A[1] - Math.min(h, 125)], B = [Bx, A[1]];
    let g = poly([A, B, C]);
    if (right) g += '<polyline points="' + A[0] + ',' + (A[1] - 14) + ' ' + (A[0] + 14) + ',' + (A[1] - 14) + ' ' + (A[0] + 14) + ',' + A[1] + '" fill="none" stroke="' + INK + '" stroke-width="1.5"/>';
    g += txt(A[0] + 30, A[1] - 8, la, { b: 1, s: 14, a: 'start' }) + txt(B[0] - 30, B[1] - 8, lb, { b: 1, s: 14, a: 'end' }) + (right ? txt(C[0] + 10, C[1] + 34, lc, { b: 1, s: 14, a: 'start' }) : txt(C[0], C[1] + 30, lc, { b: 1, s: 14 }));
    return mk(240, 160, g);
  }
  function paraAngle(lab1, lab2) {
    let g = poly([[14, 112], [170, 112], [214, 30], [58, 30]]);
    g += txt(42, 104, lab1, { b: 1, s: 14, a: 'start' }) + txt(162, 104, lab2, { b: 1, s: 14, a: 'end' });
    return mk(230, 124, g);
  }

  // ---------- 統計：表格、長條圖、折線圖、圓形圖 ----------
  const CNNUM = '一二三四五六七八九十';
  const DAYS = '一二三四五六日';
  function parseData(t) {
    if (/每格代表|承上題|_{2,}/.test(t)) return null;
    const run = t.match(/(?:[^\s、，。：？]{0,6}\s*\d+(?:\.\d+)?\s*[^\s、，。：？\d]{0,3}\s*、\s*){2,}[^\s、，。：？]{0,6}\s*\d+(?:\.\d+)?\s*[^\s、，。：？\d]{0,3}/);
    if (!run) return null;
    const parts = run[0].split(/\s*、\s*/);
    const rows = parts.map(p => {
      let m = p.match(/^(\d+)\s*(時|月)\s*(\d+(?:\.\d+)?)\s*(\S*)$/);
      if (m) return { l: m[1] + ' ' + m[2], v: +m[3], u: m[4] };
      m = p.match(/^([^\d]*?)\s*(\d+(?:\.\d+)?)\s*(\S*)$/);
      return m ? { l: m[1].replace(/^(占|是|為|有|分別是)/, ''), v: +m[2], u: m[3] } : null;
    });
    if (rows.some(r => !r)) return null;
    const numericOnly = rows.slice(1).some(r => !r.l);
    if (numericOnly) {
      const n = rows.length; let labels = null, m;
      if ((m = t.match(/(\d+)\s*[～~到\-]\s*(\d+)\s*月/))) labels = Array.from({ length: n }, (_, i) => (+m[1] + i) + ' 月');
      else if ((m = t.match(/([一二三四五六七八九十])\s*到\s*([一二三四五六七八九十])\s*月/))) labels = Array.from({ length: n }, (_, i) => CNNUM[CNNUM.indexOf(m[1]) + i] + '月');
      else if ((m = t.match(/週([一二三四五六日])\s*到\s*週([一二三四五六日])/))) labels = Array.from({ length: n }, (_, i) => '週' + DAYS[DAYS.indexOf(m[1]) + i]);
      else if (/一週/.test(t) && n <= 7) labels = Array.from({ length: n }, (_, i) => '週' + DAYS[i]);
      else if (/\d+\s*天/.test(t)) labels = Array.from({ length: n }, (_, i) => '第' + (i + 1) + '天');
      else if (/\d+\s*個月/.test(t)) labels = Array.from({ length: n }, (_, i) => (i + 1) + ' 月');
      else labels = Array.from({ length: n }, (_, i) => String(i + 1));
      const u = rows[n - 1].u.replace(/[飲料]+$/, '');
      return { labels, vals: rows.map(r => r.v), unit: u };
    }
    if (rows.some(r => !r.l || r.l.length > 6)) return null;
    const u = rows.map(r => r.u).find(Boolean) || '';
    return { labels: rows.map(r => r.l), vals: rows.map(r => r.v), unit: u };
  }
  function nice(max) { const p = Math.pow(10, Math.floor(Math.log10(max))); for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= max) return k * p; return 10 * p; }
  function axes(labels, lo, hi, W, H, X0, Y0, unit) {
    let g = ''; const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const v = lo + (hi - lo) * i / steps, y = Y0 - H * i / steps;
      g += line([X0, y], [X0 + W, y], false, '#e5e8e8', 1) + txt(X0 - 6, y + 5, String(Math.round(v * 100) / 100), { a: 'end', s: 12 });
    }
    g += line([X0, Y0], [X0 + W, Y0], false, INK, 2) + line([X0, Y0], [X0, Y0 - H - 6], false, INK, 2);
    if (unit) g += txt(X0 - 6, Y0 - H - 14, '(' + unit + ')', { a: 'end', s: 12 });
    const bw = W / labels.length;
    labels.forEach((l, i) => { g += txt(X0 + bw * (i + 0.5), Y0 + 18, l, { s: 13 }); });
    if (lo > 0) g += '<path d="M' + (X0 - 6) + ' ' + (Y0 - 8) + ' l6 -4 l6 4 l6 -4" fill="none" stroke="' + INK + '" stroke-width="1.5"/>';
    return g;
  }
  function barChart(d) {
    const X0 = 50, Y0 = 170, W = Math.max(220, d.labels.length * 64), H = 140, hi = nice(Math.max(...d.vals));
    let g = axes(d.labels, 0, hi, W, H, X0, Y0, d.unit); const bw = W / d.labels.length;
    d.vals.forEach((v, i) => { const h = H * v / hi; g += '<rect x="' + f1(X0 + bw * i + bw * 0.2) + '" y="' + f1(Y0 - h) + '" width="' + f1(bw * 0.6) + '" height="' + f1(h) + '" fill="' + COLS[1] + '" stroke="#2471a3"/>' + txt(X0 + bw * (i + 0.5), Y0 - h - 5, String(v), { s: 12, b: 1 }); });
    return mk(X0 + W + 16, Y0 + 28, g);
  }
  function lineChart(d) {
    const X0 = 56, Y0 = 170, W = Math.max(240, d.labels.length * 64), H = 140;
    const mx = Math.max(...d.vals), mn = Math.min(...d.vals);
    let lo = 0, hi = nice(mx);
    if (mn > mx * 0.6) { const span = nice((mx - mn) * 1.25 || 1), st = span / 5; lo = Math.floor(mn / st) * st - st; if (lo < 0) lo = 0; hi = lo + Math.ceil((mx - lo) / st) * st; if ((hi - lo) / st !== 5) hi = lo + st * 5; }
    let g = axes(d.labels, lo, hi, W, H, X0, Y0, d.unit); const bw = W / d.labels.length;
    const pts = d.vals.map((v, i) => [X0 + bw * (i + 0.5), Y0 - H * (v - lo) / (hi - lo)]);
    g += '<polyline points="' + P(pts) + '" fill="none" stroke="' + ACC + '" stroke-width="2.5"/>';
    pts.forEach((p, i) => { g += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="4.5" fill="#fff" stroke="' + ACC + '" stroke-width="2.5"/>' + txt(p[0], p[1] - 10, String(d.vals[i]), { s: 12, b: 1 }); });
    return mk(X0 + W + 16, Y0 + 28, g);
  }
  function pieChart(d) {
    const tot = d.vals.reduce((a, b) => a + b, 0); if (Math.abs(tot - 100) > 0.5) return null;
    let g = '', st = -90;
    d.vals.forEach((v, i) => {
      const a = v * 3.6, a0 = rad(st), a1 = rad(st + a), large = a > 180 ? 1 : 0;
      g += '<path d="M100 100 L' + f1(100 + 85 * Math.cos(a0)) + ' ' + f1(100 + 85 * Math.sin(a0)) + ' A85 85 0 ' + large + ' 1 ' + f1(100 + 85 * Math.cos(a1)) + ' ' + f1(100 + 85 * Math.sin(a1)) + ' Z" fill="' + COLS[i % COLS.length] + '" stroke="#fff" stroke-width="2"/>';
      const am = rad(st + a / 2); g += txt(100 + 55 * Math.cos(am), 100 + 55 * Math.sin(am) + 4, d.labels[i], { s: 12, b: 1 }) + txt(100 + 55 * Math.cos(am), 100 + 55 * Math.sin(am) + 18, v + '%', { s: 12 });
      st += a;
    });
    return mk(200, 200, g);
  }
  function tableEl(d) {
    const t = document.createElement('table'); t.className = 'figtbl';
    const r1 = document.createElement('tr'), r2 = document.createElement('tr');
    d.labels.forEach(l => { const th = document.createElement('th'); th.textContent = l; r1.append(th); });
    d.vals.forEach(v => { const td = document.createElement('td'); td.textContent = v + (d.unit && d.unit !== '%' ? ' ' + d.unit : d.unit); r2.append(td); });
    t.append(r1, r2); return t;
  }

  // ---------- 主函式 ----------
  function extra(t, grade, U) {
    const out = [], G = +String(grade)[0] || 0, u = unitOf(t);
    let drew2D = false;
    // 1. 統計資料
    if (/報讀表格|統計圖表|折線圖|圓形圖/.test(U)) {
      const d = parseData(t);
      if (d && d.labels.length >= 3 && d.labels.length <= 8) {
        if (/圓形圖/.test(U) || d.unit === '%') { const p = pieChart(d); if (p) out.push(p); }
        else if (/報讀表格/.test(U)) out.push(tableEl(d));
        else if (/折線圖/.test(U) || /氣溫|體重|高度|變化/.test(t)) out.push(lineChart(d));
        else out.push(barChart(d));
        return out;
      }
    }
    // 2. 圓、扇形、圓柱
    const r = dim(t, '半徑'), d = dim(t, '直徑');
    if (/圓柱/.test(t) && (r || d) && G >= 5) { out.push(cylDim(r && r !== '?' ? r : null, d && d !== '?' ? d : null, dim(t, '高'), u)); return out; }
    if (/圓|扇形/.test(U) && G >= 3 && !/跑道|正方形內|L 形/.test(t)) {
      const radii = [...t.matchAll(/半徑\s*(\d+(?:\.\d+)?)/g)].map(m => m[1]);
      if (/同心圓|環形/.test(t) && radii.length >= 2) { out.push(circleDim({ rings: radii.slice(0, 2).map(x => '半徑 ' + x + u) })); return out; }
      const angs = [...t.matchAll(/圓心角\s*(?:是\s*)?(\d+(?:\.\d+)?)\s*(?:°|度)|(\d+(?:\.\d+)?)\s*(?:°|度)\s*的扇形/g)].map(m => +(m[1] || m[2]));
      const rl = r && r !== '?' ? r + u : null, dl = d && d !== '?' ? d + u : null;
      if (/半圓/.test(t) && !angs.length && (rl || dl)) { out.push(semiDim(rl, dl)); return out; }
      if (rl && dl) return out;
      if (angs.length || rl || dl) { out.push(circleDim({ angles: angs, r: rl, d: dl })); return out; }
    }
    // 3. 長方體、正方體
    if (/立方公分|正方體和長方體|體積|容積|柱體/.test(U) && G >= 4) {
      const L = dim(t, '長', '(?<![方邊])'), W = dim(t, '寬'), H = dim(t, '高');
      const nn = [L, W, H].filter(x => x && x !== '?').length;
      if (nn >= 2 && !/圓柱|三角柱|×/.test(t)) { out.push(boxDim(L, W, H, u)); return out; }
      const s = dim(t, '邊長');
      if (/正方體/.test(t) && s && s !== '?') { out.push(boxDim(s, s, s, u, true)); return out; }
    }
    // 4. 平面圖形的尺寸
    if (G >= 3 && !/L 形|圓|跑道/.test(t)) {
      if (/梯形/.test(t)) { const a = dim(t, '上底'), b = dim(t, '下底'), h = dim(t, '高'); if ([a, b, h].some(x => x && x !== '?')) { out.push(trapDim(a, b, h, u)); drew2D = true; } }
      else if (/平行四邊形/.test(t) && !/°|度/.test(t)) { const b = dim(t, '底', '(?<![上下])'), h = dim(t, '高'); if ([b, h].some(x => x && x !== '?')) { out.push(paraDim(b, h, u)); drew2D = true; } }
      else if (/三角形/.test(t) && !/°|度|周長|邊/.test(t)) { const b = dim(t, '底', '(?<![上下])'), h = dim(t, '高'); if ([b, h].some(x => x && x !== '?') && b && h) { out.push(triDim(b, h, u)); drew2D = true; } }
      if (!drew2D && /正方形/.test(t)) { const s = dim(t, '邊長'); if (s && s !== '?') { out.push(rectDim(s, s, u, true)); drew2D = true; } }
      if (/長方形|面積|周長/.test(t + U) && !/梯形|三角形|平行四邊形|立方|體積|正方體|長方體/.test(t)) {
        const L = dim(t, '長', '(?<![方邊])'), W = dim(t, '寬');
        if (L && W && [L, W].some(x => x !== '?')) { out.push(rectDim(L, W, u)); drew2D = true; }
      }
      if (drew2D) return out;
    }
    // 5. 角度、三角形的角、平行四邊形的角
    if (/角度/.test(U) && /什麼角/.test(t)) { const m = t.match(/(\d+)\s*°/); if (m && +m[1] < 360) { out.push(angleSVG(+m[1])); return out; } }
    if (/三角形/.test(U)) {
      let m;
      if ((m = t.match(/兩個角是\s*(\d+)\s*°\s*和\s*(\d+)\s*°/))) { out.push(triAngles(+m[1], +m[2], m[1] + '°', m[2] + '°', '?')); return out; }
      if ((m = t.match(/等腰三角形的頂角是\s*(\d+)\s*°/))) { const b = (180 - m[1]) / 2; out.push(triAngles(b, b, '?', '?', m[1] + '°')); return out; }
      if ((m = t.match(/直角三角形[^。？]*銳角是\s*(\d+)\s*°/))) { out.push(triAngles(90, +m[1], '90°', m[1] + '°', '?', true)); return out; }
    }
    if (/四邊形/.test(U)) { const m = t.match(/平行四邊形一個角是\s*(\d+)\s*°/); if (m) { out.push(paraAngle(m[1] + '°', '?')); return out; } }
    // 6. 角柱、角錐
    if (/柱體|錐體/.test(U)) {
      const m = t.match(/([三四五六七八])角(柱|錐)/);
      if (m) { const s = namedSVG(m[0]); if (s) out.push(s); return out; }
    }
    // 7. 低年級與多邊形單元：題目裡提到的圖形
    if (((G <= 2) && /形狀|圖形|形體/.test(U)) || /多邊形|線對稱|四邊形/.test(U)) {
      const seen = []; NAME_RE.lastIndex = 0; let m;
      while ((m = NAME_RE.exec(t))) {
        let nm = m[0];
        if (nm === '球' && !/\d\s*顆$/.test(t.slice(0, m.index))) continue;
        if (seen.some(s => s.n === nm)) continue;
        const cnt = t.slice(0, m.index).match(/(\d+)\s*(?:個|顆)\s*$/);
        seen.push({ n: nm, c: G <= 2 && cnt ? Math.min(+cnt[1], 5) : 1 });
      }
      if (seen.length && seen.length <= 3) seen.forEach(s => { for (let i = 0; i < s.c; i++) { const e = namedSVG(s.n, seen.length > 1 || s.c > 1 ? 80 : 120); if (e) out.push(e); } });
    }
    return out;
  }
  // ---------- 中高年級補充配圖：時鐘、數列、情境插圖（不必每題都有，只用題目裡的資訊） ----------
  function clockEl(h, m, cap) {
    let g = '<circle cx="60" cy="60" r="55" fill="#fff" stroke="' + INK + '" stroke-width="3"/>';
    for (let n = 1; n <= 12; n++) { const a = rad(n * 30); g += txt(60 + 43 * Math.sin(a), 60 - 43 * Math.cos(a) + 4, String(n), { s: 11, b: 1 }); }
    const hand = (deg, len, w, col) => line([60, 60], [60 + len * Math.sin(rad(deg)), 60 - len * Math.cos(rad(deg))], false, col, w);
    g += hand((h % 12) * 30 + m / 2, 26, 5, ACC) + hand(m * 6, 38, 3, '#2471a3') + '<circle cx="60" cy="60" r="4" fill="' + INK + '"/>';
    g += txt(60, 134, cap, { s: 13, b: 1 });
    return mk(120, 140, g, 130);
  }
  function clocks(t) {
    if (/24 時制|下午（晚上）|週|速/.test(t)) return [];
    const list = []; let m;
    const re = /(上午|下午|晚上|早上)?\s*(\d{1,2})\s*(?:時|點)(?!間|制|鐘)(?:\s*(\d{1,2})\s*分)?/g;
    while ((m = re.exec(t))) {
      if (!m[1] && m[3] == null && !/時鐘|同時發車/.test(t)) continue;
      if (+m[2] > 24) continue;
      list.push(clockEl(+m[2], +(m[3] || 0), (m[1] ? m[1] + ' ' : '') + m[2] + ' 時' + (m[3] ? ' ' + m[3] + ' 分' : '')));
    }
    return list.slice(0, 2);
  }
  function sequence(t) {
    const m = t.match(/(?:(?:\d+|_{2,})\s*、\s*){3,}(?:\d+|_{2,})/);
    if (!m || !/_{2,}|……/.test(t) || /公|元|人|本|杯/.test(t)) return null;
    const a = m[0].split(/\s*、\s*/); let g = '';
    a.forEach((v, i) => { const q = /_/.test(v), x = 6 + i * 68; g += '<rect x="' + x + '" y="6" width="54" height="44" rx="8" fill="' + (q ? '#fdebd0' : FILL) + '" stroke="' + INK + '" stroke-width="2"/>' + txt(x + 27, 35, q ? '?' : v, { s: 17, b: 1 }); if (i < a.length - 1) g += txt(x + 61, 34, '›', { s: 18 }); });
    return mk(a.length * 68, 56, g);
  }
  const WORDS = [['腳踏車', '🚲'], ['遊覽車', '🚌'], ['公車', '🚌'], ['火車', '🚆'], ['高鐵', '🚄'], ['貨車', '🚚'], ['卡車', '🚚'], ['汽車', '🚗'], ['搭車', '🚌'], ['車站', '🚉'],
    ['蘋果', '🍎'], ['香蕉', '🍌'], ['西瓜', '🍉'], ['鳳梨', '🍍'], ['葡萄', '🍇'], ['果汁', '🧃'], ['牛奶', '🥛'], ['養樂多', '🥛'], ['礦泉水', '💧'], ['醬油', '🍶'], ['飲料', '🥤'], ['蛋糕', '🍰'], ['披薩', '🍕'], ['巧克力', '🍫'], ['糖', '🍬'], ['餅乾', '🍪'], ['便當', '🍱'], ['雞蛋', '🥚'], ['顆蛋', '🥚'], ['牛肉', '🥩'], ['豬肉', '🥩'], ['麵', '🍜'], ['青菜', '🥬'], ['米', '🌾', /(袋|公斤的|煮掉.*)米|米 \d+ 公斤/],
    ['筆記本', '📒'], ['鉛筆', '✏️'], ['枝筆', '🖊️'], ['橡皮擦', '🧽'], ['影印紙', '📄'], ['紙', '📄', /一張紙|圓形紙/], ['書', '📚'], ['貼紙', '⭐'], ['卡片', '🃏'], ['數字卡', '🃏'], ['繩', '🧵'], ['緞帶', '🎀'], ['毛巾', '🧺'], ['衣服', '👕'], ['電視', '📺'], ['冷氣', '❄️'], ['微波爐', '🍲'], ['積木', '🧱'], ['木頭', '🌲'], ['火柴', '🔥'], ['球', '⚽', /籃球|球隊|紅球|藍球|喜歡.*球/], ['投籃', '🏀'], ['硬幣', '💰'], ['零用錢', '💰'], ['儲蓄', '🐷'], ['票', '🎫'], ['相片', '🖼️'], ['地圖', '🗺️'], ['平面圖', '📐'], ['操場', '🏟️'], ['池塘', '🦆'], ['種', '🌳', /種樹|種一棵/], ['樹', '🌳'], ['雞兔', '🐔🐰'],
    ['跑', '🏃', /跑步|跑了|跑一|小明跑/], ['跳遠', '🤸'], ['練琴', '🎹'], ['閱讀', '📖'], ['影片', '🎬'], ['電影', '🎬']];
  function scene(t) {
    const found = [];
    WORDS.forEach(([w, e, cond]) => {
      if (found.length >= 3 || found.some(f => f.e === e || f.w.includes(w))) return;
      if (cond ? cond.test(t) : t.includes(w)) found.push({ w, e });
    });
    if (!found.length || !/？|___|多少|幾/.test(t)) return null;
    const icons = found.map(f => f.e);
    const d = document.createElement('div');
    d.className = 'figscene'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'display:inline-flex;gap:18px;padding:10px 26px;border-radius:18px;background:#eef6fc;font-size:48px;line-height:1.2;font-family:Segoe UI Emoji,Apple Color Emoji,Noto Color Emoji,sans-serif';
    d.textContent = icons.join(' ');
    return d;
  }
  function withExtras(t, grade, U) {
    const out = extra(t, grade, U);
    if (out.length || +String(grade)[0] < 3) return out;
    const s = sequence(t); if (s) return [s];
    const c = clocks(t); if (c.length) return c;
    const p = scene(t); return p ? [p] : [];
  }
  window.MHFIG = { extra: withExtras, optionIcon };
})();
