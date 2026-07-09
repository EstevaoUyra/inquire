/* figlines — declarative connectors for post figures: generate, lint, tune.
 *
 * One dependency-free module, usable three ways:
 *   node figlines.js gen  <spec.json>            -> <path> fragments on stdout
 *   node figlines.js lint <file.svg|html> [figId] -> text violations (exit 1 if any)
 *   browser: window.figlines = { generate, lint, parseSvgPaths } (via <script>)
 *
 * The spec (embedded in a figure as
 *   <script type="application/json" data-figlines>...</script>):
 * {
 *   "params": { "radius": 10, "laneGap": 4 },
 *   "nodes": {
 *     "s1":    { "x": 180, "y": 130, "w": 36, "h": 36 },
 *     "plus":  { "x": 644, "y": 76,  "r": 9 }
 *   },
 *   "corridors": { "outbus": { "axis": "h", "pos": 80 } },
 *   "connectors": [
 *     { "id": "o1", "from": "s1", "to": "plus",
 *       "depart": "up", "arrive": "right", "via": ["outbus"],
 *       "class": "read" }
 *   ],
 *   "tune": { "outbus": {"dpos": -6}, "o1": {"radius": 8} }
 * }
 *
 * Routing style (Distill's own): ORTHO — straight horizontal/vertical runs
 * joined by quarter-circle arcs (params.radius, default 10), the dialect of
 * every wiring diagram in distill.pub/2016/augmented-rnns. Connectors that
 * share a corridor ride it as parallel lanes (params.laneGap apart, default
 * 4); lanes stack away from the wires' source side, later joiners nesting
 * inside, so corridor traffic never crosses itself. Arrivals are always
 * axis-aligned — grazing entries are impossible by construction. Each
 * connector gets the augmented-rnns arrowhead glyph (curved-flank, emitted
 * as <path data-conn-arrow=...>; give .arrowhead a fill in the post CSS)
 * unless "arrow": false.
 *
 * "params": {"style": "curve"} (or per-connector "style") selects the old
 * cubic-bézier construction (departK/arriveK/fanSpread/bundle/seat) — for
 * devices that genuinely need a smooth curve, e.g. an attention fan.
 *
 * Directions: up/down/left/right = the direction the wire TRAVELS at that
 * end (depart "up" leaves the node heading up; arrive "right" enters the
 * target heading right, i.e. touches its LEFT side). "auto" picks the
 * dominant axis toward the other node.
 *
 * Corridors: a named horizontal (axis "h", pos = y) or vertical (axis "v",
 * pos = x) highway. A connector lists corridors in "via" in travel order.
 * Tune {dpos} slides a corridor; the reader drags it in edit mode.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.figlines = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function norm(v) {
    var l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
  }

  function dirVec(name, from, to) {
    if (name && DIR[name]) return DIR[name];
    return norm([to.x - from.x, to.y - from.y]); // auto: aim at the other node
  }

  function boundaryPoint(node, dir) {
    var r = node.r != null ? node.r : Math.hypot(node.w || 0, node.h || 0) / 2;
    if (node.w != null && node.h != null) {
      // rect: walk from center along dir to the rect edge
      var hw = node.w / 2, hh = node.h / 2;
      var tx = dir[0] !== 0 ? hw / Math.abs(dir[0]) : Infinity;
      var ty = dir[1] !== 0 ? hh / Math.abs(dir[1]) : Infinity;
      var t = Math.min(tx, ty);
      return { x: node.x + dir[0] * t, y: node.y + dir[1] * t };
    }
    return { x: node.x + dir[0] * r, y: node.y + dir[1] * r };
  }

  /* ------------------------------------------------------------ generate */
  // A connector is a cubic bézier constructed from intent:
  //   P0 on the source boundary along the departure direction,
  //   P3 on the target boundary against the arrival direction,
  //   C1 = P0 + depart*k1*dist,  C2 = P3 - arrive*k2*dist.
  // This guarantees the lint rules by construction: tangents at both ends
  // point where they should, curvature is monotone (no wiggles), and sag
  // cannot occur because control points pull along end tangents only.
  function computeConnector(conn, spec) {
    var params = spec.params || {};
    var tune = (spec.tune || {})[conn.id] || {};
    var btune = conn.bundle ? ((spec.tune || {})[conn.bundle] || {}) : {};
    var from = spec.nodes[conn.from], to = spec.nodes[conn.to];
    if (!from || !to) throw new Error('unknown node in connector ' + conn.id);

    var dv = dirVec(conn.depart, from, to);
    var av = dirVec(conn.arrive, to, from).map(function (c) { return -c; });

    // bundle seating: spread ARRIVAL ANGLES around the target so every
    // strand still points at the node center (the exemplar braid pattern);
    // spread is degrees between adjacent strands.
    var spreadDeg = btune.spread != null ? btune.spread : (params.fanSpread != null ? params.fanSpread : 12);
    if (conn.bundle && conn.seat != null && conn.seats != null && conn.seats > 1) {
      var mid = (conn.seats - 1) / 2;
      var rot = (conn.seat - mid) * spreadDeg * Math.PI / 180;
      var ca = Math.cos(rot), sa = Math.sin(rot);
      av = [av[0] * ca - av[1] * sa, av[0] * sa + av[1] * ca];
    }
    // arrive names the travel direction at entry; the entry point sits on
    // the boundary opposite that travel direction.
    var p0 = boundaryPoint(from, dv);
    var p3 = boundaryPoint(to, av.map(function (c) { return -c; }));

    var dist = Math.hypot(p3.x - p0.x, p3.y - p0.y);
    var k1 = (tune.departK != null ? tune.departK : params.departK != null ? params.departK : 0.35);
    var k2 = (tune.arriveK != null ? tune.arriveK : params.arriveK != null ? params.arriveK : 0.35);
    var c1 = { x: p0.x + dv[0] * k1 * dist, y: p0.y + dv[1] * k1 * dist };
    var c2 = { x: p3.x - av[0] * k2 * dist, y: p3.y - av[1] * k2 * dist };

    // hand-tune: a single (dx,dy) bends the whole curve by moving both
    // control points; bundles share one via tune[bundleId].
    var dx = (tune.dx || 0) + (btune.dx || 0);
    var dy = (tune.dy || 0) + (btune.dy || 0);
    c1.x += dx; c1.y += dy; c2.x += dx; c2.y += dy;

    var f = function (n) { return Math.round(n * 100) / 100; };
    return {
      id: conn.id,
      cls: conn.class || '',
      d: 'M ' + f(p0.x) + ' ' + f(p0.y) +
         ' C ' + f(c1.x) + ' ' + f(c1.y) + ', ' + f(c2.x) + ' ' + f(c2.y) +
         ', ' + f(p3.x) + ' ' + f(p3.y),
    };
  }

  /* ----------------------------------------------------- ortho routing */
  // Distill's wiring dialect (augmented-rnns): straight H/V runs joined by
  // quarter-circle arcs, shared corridors ridden as parallel lanes. Every
  // arrival is axis-aligned, so grazing entries can't happen.

  // The augmented-rnns arrowhead glyph, tip at origin, pointing UP.
  var ARROW_D = 'M0,0a27.2,27.2,0,0,0,4.28,7.69L0,6.14l-4.28,1.55A27.18,27.18,0,0,0,0,0Z';

  function orthoDir(name, from, to) {
    if (name && DIR[name]) return DIR[name];
    var dx = to.x - from.x, dy = to.y - from.y;
    return Math.abs(dx) >= Math.abs(dy) ? [dx >= 0 ? 1 : -1, 0] : [0, dy >= 0 ? 1 : -1];
  }

  function connStyle(conn, spec) {
    return conn.style || (spec.params && spec.params.style) || 'ortho';
  }

  // Lane offsets per corridor, matching the exemplars' two stackings
  // (rnn_adaptive_01): wires that MERGE into a node at the corridor's end
  // stack by ride length — longest rider farthest from the source side, so
  // each joiner rises through vacant lanes only. Wires that PEEL OFF the
  // corridor stack by exit order — earliest exit nearest the exit side, so
  // each departure crosses only lanes already vacated.
  function computeLanes(spec) {
    var out = {};
    var gap = (spec.params && spec.params.laneGap) != null ? spec.params.laneGap : 4;
    Object.keys(spec.corridors || {}).forEach(function (name) {
      var c = spec.corridors[name];
      var t = (spec.tune || {})[name] || {};
      var g = t.laneGap != null ? t.laneGap : gap;
      var members = (spec.connectors || []).filter(function (k) {
        return (k.via || []).indexOf(name) >= 0 && connStyle(k, spec) !== 'curve' && k.lane == null;
      });
      var m = {};
      if (members.length) {
        var horiz = c.axis !== 'v';
        var info = members.map(function (k) {
          var from = spec.nodes[k.from], to = spec.nodes[k.to];
          var toPerp = horiz ? to.y : to.x;
          var toHalf = horiz ? (to.h != null ? to.h / 2 : to.r) : (to.w != null ? to.w / 2 : to.r);
          return {
            id: k.id,
            join: horiz ? from.x : from.y,
            exit: horiz ? to.x : to.y,
            srcSide: ((horiz ? from.y : from.x) - c.pos) >= 0 ? 1 : -1,
            exitSide: (toPerp - c.pos) >= 0 ? 1 : -1,
            merges: Math.abs(toPerp - c.pos) <= (toHalf || 0) + 2,
          };
        });
        if (info.every(function (i) { return i.merges; })) {
          info.sort(function (a, b) { return Math.abs(b.exit - b.join) - Math.abs(a.exit - a.join); });
          info.forEach(function (i, idx) { m[i.id] = (info.length - 1 - idx) * g * (-i.srcSide); });
        } else {
          var dir = info.reduce(function (s, i) { return s + Math.sign(i.exit - i.join); }, 0) >= 0 ? 1 : -1;
          var E = info.reduce(function (s, i) { return s + (i.merges ? 0 : i.exitSide); }, 0) >= 0 ? 1 : -1;
          info.sort(function (a, b) { return dir * (a.exit - b.exit); });
          info.forEach(function (i, idx) { m[i.id] = (info.length - 1 - idx) * g * E; });
        }
      }
      out[name] = m;
    });
    return out;
  }

  function orthoConnector(conn, spec, lanes) {
    var params = spec.params || {};
    var tune = (spec.tune || {})[conn.id] || {};
    var r = tune.radius != null ? tune.radius : (params.radius != null ? params.radius : 10);
    var from = spec.nodes[conn.from], to = spec.nodes[conn.to];
    if (!from || !to) throw new Error('unknown node in connector ' + conn.id);

    var u = orthoDir(conn.depart, from, to);          // travel leaving source
    var w = orthoDir(conn.arrive, from, to);          // travel entering target
    var p0 = boundaryPoint(from, u);
    var pn = boundaryPoint(to, [-w[0], -w[1]]);       // entry sits on the side faced against travel

    // Constraint lines the wire rides, in travel order. A vertical line is
    // {ax:'v', pos:x}; travel on it is vertical. anchor = the known
    // along-coordinate (used to place auto-jogs between parallel lines).
    var lines = [u[0] === 0 ? { ax: 'v', pos: p0.x, anchor: p0.y }
                            : { ax: 'h', pos: p0.y, anchor: p0.x }];
    (conn.via || []).forEach(function (name) {
      var c = (spec.corridors || {})[name];
      if (!c) throw new Error('unknown corridor ' + name + ' in ' + conn.id);
      var ct = (spec.tune || {})[name] || {};
      var off = conn.lane != null ? conn.lane : ((lanes[name] || {})[conn.id] || 0);
      lines.push({ ax: c.axis === 'v' ? 'v' : 'h', pos: c.pos + (ct.dpos || 0) + off, corr: name });
    });

    // If the last corridor already travels the arrival axis, it carries the
    // wire straight into the node at its lane height (stacked arrivals, as
    // in the exemplar); otherwise a final constraint line aims at the entry.
    var wVert = w[0] === 0;
    var last = lines[lines.length - 1];
    if (last.corr && ((last.ax === 'v') === wVert)) {
      // the corridor carries the wire straight in; if the lane falls outside
      // the node, clamp AND ride at the clamped height so the run stays
      // axis-aligned (a lane/entry mismatch would emit a diagonal)
      if (wVert) {
        var hw = to.w != null ? to.w / 2 : to.r;
        last.pos = Math.max(to.x - hw + 2, Math.min(to.x + hw - 2, last.pos));
        pn = { x: last.pos, y: pn.y };
      } else {
        var hh = to.h != null ? to.h / 2 : to.r;
        last.pos = Math.max(to.y - hh + 2, Math.min(to.y + hh - 2, last.pos));
        pn = { x: pn.x, y: last.pos };
      }
    } else {
      lines.push(wVert ? { ax: 'v', pos: pn.x, anchor: pn.y }
                       : { ax: 'h', pos: pn.y, anchor: pn.x });
    }

    // Insert a perpendicular jog between consecutive parallel lines
    // (Z-shapes; midway between known anchors).
    var full = [lines[0]];
    for (var i = 1; i < lines.length; i++) {
      var prev = full[full.length - 1], cur = lines[i];
      if (prev.ax === cur.ax) {
        var fb = prev.ax === 'h' ? (p0.x + pn.x) / 2 : (p0.y + pn.y) / 2;
        var a1 = prev.anchor != null ? prev.anchor : fb;
        var a2 = cur.anchor != null ? cur.anchor : fb;
        full.push({ ax: prev.ax === 'h' ? 'v' : 'h', pos: (a1 + a2) / 2 });
      }
      full.push(cur);
    }

    // Waypoints: consecutive perpendicular lines intersect at the corner.
    var pts = [[p0.x, p0.y]];
    for (var j = 1; j < full.length; j++) {
      var A = full[j - 1], B = full[j];
      pts.push(A.ax === 'v' ? [A.pos, B.pos] : [B.pos, A.pos]);
    }
    pts.push([pn.x, pn.y]);
    // Drop coincident and collinear-middle points.
    var clean = [pts[0]];
    pts.slice(1).forEach(function (p) {
      var q = clean[clean.length - 1];
      if (Math.abs(p[0] - q[0]) > 0.01 || Math.abs(p[1] - q[1]) > 0.01) clean.push(p);
    });
    var wp = [clean[0]];
    for (var k = 1; k < clean.length - 1; k++) {
      var a = wp[wp.length - 1], b = clean[k], c2 = clean[k + 1];
      var col = (Math.abs(a[0] - b[0]) < 0.01 && Math.abs(b[0] - c2[0]) < 0.01) ||
                (Math.abs(a[1] - b[1]) < 0.01 && Math.abs(b[1] - c2[1]) < 0.01);
      if (!col) wp.push(b);
    }
    if (clean.length > 1) wp.push(clean[clean.length - 1]);

    // Arrowhead: glyph at the entry point, wire pulled back into its tail
    // (the exemplar overlaps wire and glyph by ~5.4px).
    var f = function (n) { return Math.round(n * 100) / 100; };
    var arrow = null;
    var end = wp[wp.length - 1];
    if (conn.arrow !== false && wp.length > 1) {
      var pv = wp[wp.length - 2];
      var td = norm([end[0] - pv[0], end[1] - pv[1]]);
      var inset = params.arrowInset != null ? params.arrowInset : 5.4;
      var ang = Math.atan2(td[1], td[0]) * 180 / Math.PI + 90; // glyph points up at 0°
      arrow = { d: ARROW_D, transform: 'translate(' + f(end[0]) + ' ' + f(end[1]) + ') rotate(' + f(ang) + ')' };
      wp[wp.length - 1] = [end[0] - td[0] * inset, end[1] - td[1] * inset];
    }

    // Emit: straight runs, corners as circular arcs (radius clamped so
    // adjacent corners on a short run cannot overlap).
    var d = 'M ' + f(wp[0][0]) + ' ' + f(wp[0][1]);
    for (var s = 1; s < wp.length; s++) {
      var p = wp[s];
      if (s < wp.length - 1) {
        var q2 = wp[s + 1];
        var din = norm([p[0] - wp[s - 1][0], p[1] - wp[s - 1][1]]);
        var dout = norm([q2[0] - p[0], q2[1] - p[1]]);
        var len1 = Math.hypot(p[0] - wp[s - 1][0], p[1] - wp[s - 1][1]);
        var len2 = Math.hypot(q2[0] - p[0], q2[1] - p[1]);
        var re = Math.max(0.5, Math.min(r, len1 / 2, len2 / 2));
        d += ' L ' + f(p[0] - din[0] * re) + ' ' + f(p[1] - din[1] * re);
        var sweep = (din[0] * dout[1] - din[1] * dout[0]) > 0 ? 1 : 0;
        d += ' a ' + f(re) + ' ' + f(re) + ' 0 0 ' + sweep + ' ' +
             f(din[0] * re + dout[0] * re) + ' ' + f(din[1] * re + dout[1] * re);
      } else {
        d += ' L ' + f(p[0]) + ' ' + f(p[1]);
      }
    }
    return { id: conn.id, cls: conn.class || '', d: d, arrow: arrow };
  }

  function generate(spec) {
    var lanes = computeLanes(spec);
    // annotate bundle seat counts (curve style)
    var counts = {};
    (spec.connectors || []).forEach(function (c) {
      if (c.bundle) counts[c.bundle] = (counts[c.bundle] || 0) + 1;
    });
    return (spec.connectors || []).map(function (c) {
      if (connStyle(c, spec) === 'curve') {
        if (c.bundle) c = Object.assign({}, c, { seats: counts[c.bundle] });
        return computeConnector(c, spec);
      }
      return orthoConnector(c, spec, lanes);
    });
  }

  /* ---------------------------------------------------------------- lint */
  // SVG arc endpoint → center parameterization (W3C F.6.5), so arc corners
  // sample correctly instead of being skipped (skipping desyncs the pen).
  function arcToCenter(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) return null;
    var phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    var dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    var x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
    var lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
    if (lam > 1) { var sc = Math.sqrt(lam); rx *= sc; ry *= sc; }
    var den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    if (!den) return null;
    var co = Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den)) * (fa === fs ? -1 : 1);
    var cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
    var cx = cp * cxp - sp * cyp + (x1 + x2) / 2;
    var cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
    var a0 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
    var a1 = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx);
    var da = a1 - a0;
    if (!fs && da > 0) da -= 2 * Math.PI;
    if (fs && da < 0) da += 2 * Math.PI;
    return { type: 'A', c: [cx, cy], rr: [rx, ry], phi: phi, a0: a0, da: da };
  }

  // Parse enough SVG path syntax for our figures + the exemplars.
  function parsePath(d) {
    var tokens = d.match(/[MmLlHhVvCcQqSsZzAa]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
    var i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, px = null, py = null;
    var segs = []; // {type:'L'|'C', pts:[[x,y],...]} absolute
    function num() { return parseFloat(tokens[i++]); }
    while (i < tokens.length) {
      var t = tokens[i];
      if (/[A-Za-z]/.test(t)) { cmd = t; i++; } // implicit repeats keep cmd
      var rel = cmd === cmd.toLowerCase();
      var C = cmd.toUpperCase();
      if (C === 'M') {
        var nx = num(), ny = num();
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; sx = x; sy = y;
        cmd = rel ? 'l' : 'L'; px = py = null;
      } else if (C === 'L') {
        var lx = num(), ly = num();
        var tx = rel ? x + lx : lx, ty = rel ? y + ly : ly;
        segs.push({ type: 'L', pts: [[x, y], [tx, ty]] }); x = tx; y = ty; px = py = null;
      } else if (C === 'H') {
        var hx = num(); var thx = rel ? x + hx : hx;
        segs.push({ type: 'L', pts: [[x, y], [thx, y]] }); x = thx; px = py = null;
      } else if (C === 'V') {
        var vy = num(); var tvy = rel ? y + vy : vy;
        segs.push({ type: 'L', pts: [[x, y], [x, tvy]] }); y = tvy; px = py = null;
      } else if (C === 'C' || C === 'S') {
        var c1x, c1y;
        if (C === 'S') {
          c1x = px != null ? 2 * x - px : x; c1y = py != null ? 2 * y - py : y;
        } else { c1x = num(); c1y = num(); if (rel) { c1x += x; c1y += y; } }
        var c2x = num(), c2y = num(), ex = num(), ey = num();
        if (rel) { c2x += x; c2y += y; ex += x; ey += y; }
        segs.push({ type: 'C', pts: [[x, y], [c1x, c1y], [c2x, c2y], [ex, ey]] });
        px = c2x; py = c2y; x = ex; y = ey;
      } else if (C === 'Q') {
        var qx = num(), qy = num(), qex = num(), qey = num();
        if (rel) { qx += x; qy += y; qex += x; qey += y; }
        // promote to cubic
        segs.push({ type: 'C', pts: [[x, y],
          [x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y)],
          [qex + 2 / 3 * (qx - qex), qey + 2 / 3 * (qy - qey)], [qex, qey]] });
        px = qx; py = qy; x = qex; y = qey;
      } else if (C === 'A') {
        var arx = num(), ary = num(), aphi = num(), afa = num(), afs = num(), aex = num(), aey = num();
        if (rel) { aex += x; aey += y; }
        var arc = arcToCenter(x, y, arx, ary, aphi, afa, afs, aex, aey);
        segs.push(arc || { type: 'L', pts: [[x, y], [aex, aey]] });
        x = aex; y = aey; px = py = null;
      } else if (C === 'Z') {
        segs.push({ type: 'L', pts: [[x, y], [sx, sy]] }); x = sx; y = sy; px = py = null;
      } else { i++; } // unsupported: skip token
    }
    return segs;
  }

  function sampleSegs(segs, per) {
    per = per || 24;
    var pts = [];
    segs.forEach(function (s) {
      if (s.type === 'L') {
        var a = s.pts[0], b = s.pts[1];
        for (var t = 0; t <= per; t++) pts.push([a[0] + (b[0] - a[0]) * t / per, a[1] + (b[1] - a[1]) * t / per]);
      } else if (s.type === 'A') {
        var cpA = Math.cos(s.phi), spA = Math.sin(s.phi);
        for (var v2 = 0; v2 <= per; v2++) {
          var th = s.a0 + s.da * v2 / per;
          var ex = s.rr[0] * Math.cos(th), ey = s.rr[1] * Math.sin(th);
          pts.push([s.c[0] + ex * cpA - ey * spA, s.c[1] + ex * spA + ey * cpA]);
        }
      } else {
        var p = s.pts;
        for (var u = 0; u <= per; u++) {
          var t2 = u / per, mt = 1 - t2;
          pts.push([
            mt * mt * mt * p[0][0] + 3 * mt * mt * t2 * p[1][0] + 3 * mt * t2 * t2 * p[2][0] + t2 * t2 * t2 * p[3][0],
            mt * mt * mt * p[0][1] + 3 * mt * mt * t2 * p[1][1] + 3 * mt * t2 * t2 * p[2][1] + t2 * t2 * t2 * p[3][1],
          ]);
        }
      }
    });
    return pts;
  }

  function parseSvgPaths(svgText) {
    // defs/symbol/marker contents are templates at local coordinates, not
    // strokes on the canvas — linting them produces phantom crossings.
    svgText = svgText.replace(/<defs\b[\s\S]*?<\/defs>/g, '')
                     .replace(/<symbol\b[\s\S]*?<\/symbol>/g, '')
                     .replace(/<marker\b[\s\S]*?<\/marker>/g, '');
    var out = [];
    var re = /<path\b[^>]*>/g, m;
    while ((m = re.exec(svgText))) {
      var tag = m[0];
      if (/\bfill="(?!none)[^"]+"\s/.test(tag) && !/\bstroke=/.test(tag)) continue; // filled glyphs, not lines
      if (/\bdata-conn-arrow=/.test(tag)) continue; // arrowhead glyphs, not lines
      var dm = tag.match(/\bd="([^"]+)"/);
      if (!dm) continue;
      var idm = tag.match(/\bdata-conn="([^"]+)"/) || tag.match(/\bid="([^"]+)"/);
      var marker = /marker-(?:end|start)/.test(tag);
      var dash = /stroke-dasharray/.test(tag);
      out.push({ id: idm ? idm[1] : 'path@' + m.index, d: dm[1], marker: marker, dash: dash, tag: tag });
    }
    return out;
  }

  function parseSvgNodes(svgText) {
    var nodes = [];
    // <use> instances (Distill exemplars build nodes from <symbol>s)
    var ure = /<use\b[^>]*>/g, um;
    while ((um = ure.exec(svgText))) {
      var utag = um[0];
      var tr = utag.match(/translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/);
      var uw = utag.match(/\bwidth="([\d.]+)"/), uh = utag.match(/\bheight="([\d.]+)"/);
      var ux = utag.match(/\bx="(-?[\d.]+)"/), uy = utag.match(/\by="(-?[\d.]+)"/);
      var w = uw ? parseFloat(uw[1]) : 24, h = uh ? parseFloat(uh[1]) : 24;
      var x = tr ? parseFloat(tr[1]) : (ux ? parseFloat(ux[1]) : null);
      var y = tr ? parseFloat(tr[2]) : (uy ? parseFloat(uy[1]) : null);
      if (x != null && y != null) {
        nodes.push({ x: x + w / 2, y: y + h / 2, w: w, h: h, kind: 'rect' });
      }
    }
    var re = /<(circle|rect)\b[^>]*>/g, m;
    while ((m = re.exec(svgText))) {
      var tag = m[0];
      function attr(n) { var a = tag.match(new RegExp('\\b' + n + '="([^"]+)"')); return a ? parseFloat(a[1]) : null; }
      if (m[1] === 'circle') {
        var r = attr('r');
        if (r != null && r >= 4) nodes.push({ x: attr('cx') || 0, y: attr('cy') || 0, r: r, kind: 'circle' });
      } else {
        var w = attr('width'), h = attr('height');
        if (w != null && h != null && w >= 14 && h >= 14 && w < 400 && h < 400) {
          nodes.push({ x: (attr('x') || 0) + w / 2, y: (attr('y') || 0) + h / 2, w: w, h: h, kind: 'rect' });
        }
      }
    }
    return nodes;
  }

  function segIntersect(a1, a2, b1, b2) {
    var d1x = a2[0] - a1[0], d1y = a2[1] - a1[1], d2x = b2[0] - b1[0], d2y = b2[1] - b1[1];
    var den = d1x * d2y - d1y * d2x;
    if (Math.abs(den) < 1e-9) return null;
    var t = ((b1[0] - a1[0]) * d2y - (b1[1] - a1[1]) * d2x) / den;
    var u = ((b1[0] - a1[0]) * d1y - (b1[1] - a1[1]) * d1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    var ang = Math.abs(Math.atan2(d1y, d1x) - Math.atan2(d2y, d2x)) * 180 / Math.PI;
    ang = ang % 180; if (ang > 90) ang = 180 - ang;
    return { x: a1[0] + d1x * t, y: a1[1] + d1y * t, angle: ang };
  }

  function distPtRect(p, n) {
    var dx = Math.max(Math.abs(p[0] - n.x) - (n.w || 0) / 2, 0);
    var dy = Math.max(Math.abs(p[1] - n.y) - (n.h || 0) / 2, 0);
    return Math.hypot(dx, dy);
  }

  function distPtNode(p, n) {
    if (n.kind === 'rect') return distPtRect(p, n);
    return Math.max(0, Math.hypot(p[0] - n.x, p[1] - n.y) - n.r);
  }

  var DEFAULTS = {
    arriveAngleMax: 40,   // deg between end tangent and node-center direction
    grazeAngleMin: 20,    // deg minimum crossing angle (calibrated on exemplars)
    clearanceMin: 3.5,    // px from a non-terminal node
    sagMinLen: 130,       // only long strokes can sag
    sagFlatDegMax: 22,    // chord within this of horizontal
    sagDevMin: 2.5,       // more than "straight"
    sagDevMaxFrac: 0.05,  // ...but shallower than a real arc (calibrated: adaptive_01's 5.6% sweep is fine)
    wiggleMax: 1,         // inflections allowed per stroke
    endSnap: 14,          // px: endpoint within node_r + endSnap = terminal
  };

  function lint(svgText, opts) {
    var cfg = Object.assign({}, DEFAULTS, opts || {});
    var paths = parseSvgPaths(svgText).map(function (p) {
      var segs = parsePath(p.d);
      return Object.assign(p, { segs: segs, samples: sampleSegs(segs, 16) });
    }).filter(function (p) { return p.samples.length > 1; });
    var nodes = cfg.nodes || parseSvgNodes(svgText);
    var v = [];
    var warn = [];

    // 0. ortho grammar: in an ortho-styled figure a declared connector may
    // contain only axis-aligned runs and circular arcs — a hand-drawn
    // bézier or diagonal segment is a violation by itself.
    var orthoIds = (cfg.orthoIds || []);
    if (orthoIds.length) {
      paths.forEach(function (p) {
        var dm = (p.tag || '').match(/\bdata-conn="([^"]+)"/);
        if (!dm || orthoIds.indexOf(dm[1]) < 0) return;
        if (/[CcQqSsTt]/.test(p.d.replace(/^\s*[Mm]/, ''))) {
          v.push(p.id + ': curve command in an ortho connector — regenerate with figlines gen');
          return;
        }
        p.segs.forEach(function (sg) {
          if (sg.type !== 'L') return;
          var ddx = Math.abs(sg.pts[1][0] - sg.pts[0][0]);
          var ddy = Math.abs(sg.pts[1][1] - sg.pts[0][1]);
          if (ddx > 0.5 && ddy > 0.5) {
            v.push(p.id + ': diagonal segment in an ortho connector — runs must be horizontal or vertical');
          }
        });
      });
    }

    paths.forEach(function (p) {
      var s = p.samples;
      var a = s[0], b = s[s.length - 1];
      var chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (chord < 8) return; // decorations
      // terminals
      function nearest(pt) {
        var best = null, bd = Infinity;
        nodes.forEach(function (n) {
          var d = distPtNode(pt, n);
          if (d < bd) { bd = d; best = n; }
        });
        return bd <= cfg.endSnap ? best : null;
      }
      p.termA = nearest(a); p.termB = nearest(b);

      // 1. arrival tangent: an arrow that touches a node must POINT at one.
      // Associate by pointing, not proximity — among nodes near the
      // endpoint, take the one best aligned with the tangent; if even the
      // best is off by more than the limit, the entry is a graze.
      var authoritative = !!(opts && opts.nodes) || /data-conn=/.test(p.tag || '');
      var sink = authoritative ? v : warn;
      if (p.marker && p.termB) {
        var tan = norm([b[0] - s[s.length - 2][0], b[1] - s[s.length - 2][1]]);
        var bestAng = Infinity, bestNode = null;
        nodes.forEach(function (n) {
          if (distPtNode(b, n) > cfg.endSnap * 2.5) return;
          var toC = norm([n.x - b[0], n.y - b[1]]);
          var dot = Math.max(-1, Math.min(1, tan[0] * toC[0] + tan[1] * toC[1]));
          var ang = Math.acos(dot) * 180 / Math.PI;
          if (ang < bestAng) { bestAng = ang; bestNode = n; }
        });
        if (bestNode && bestAng > cfg.arriveAngleMax) {
          sink.push(p.id + ': arrives near node(' + Math.round(bestNode.x) + ',' + Math.round(bestNode.y) +
            ') pointing ' + Math.round(bestAng) + '° away from it (max ' + cfg.arriveAngleMax +
            '°) — grazing entry');
        }
      }

      // 2. sag: long, near-horizontal, shallow arc
      var chordAng = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
      if (chordAng > 90) chordAng = 180 - chordAng;
      var dev = 0;
      s.forEach(function (pt) {
        var t = ((pt[0] - a[0]) * (b[0] - a[0]) + (pt[1] - a[1]) * (b[1] - a[1])) / (chord * chord);
        var proj = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        dev = Math.max(dev, Math.hypot(pt[0] - proj[0], pt[1] - proj[1]));
      });
      if (chord > cfg.sagMinLen && chordAng < cfg.sagFlatDegMax &&
          dev > cfg.sagDevMin && dev < cfg.sagDevMaxFrac * chord) {
        // authoritative for declared connectors; foreign near-flat paths
        // are usually data curves (plots), not sagging wires
        sink.push(p.id + ': sagging near-horizontal arc (' + Math.round(chord) + 'px long, ' +
          Math.round(chordAng) + '° from horizontal, bulge ' + Math.round(dev) + 'px) — straighten or curve decisively');
      }

      // 5. wiggles (inflections) on curved paths
      var signs = 0, last = 0;
      for (var i = 2; i < s.length; i++) {
        var v1 = [s[i - 1][0] - s[i - 2][0], s[i - 1][1] - s[i - 2][1]];
        var v2 = [s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]];
        var cr = v1[0] * v2[1] - v1[1] * v2[0];
        var l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
        if (!l1 || !l2) continue;
        var sin = cr / (l1 * l2); // scale-invariant turn per sample
        if (Math.abs(sin) < 0.035) continue; // ~2°: below = sampling noise
        var sg = sin > 0 ? 1 : -1;
        if (last !== 0 && sg !== last) signs++;
        last = sg;
      }
      if (signs > cfg.wiggleMax) {
        (p.marker ? sink : warn).push(p.id + ': ' + signs + ' inflections — wiggling curve (max ' + cfg.wiggleMax + ')');
      }

      // 4. clearance vs non-terminal nodes (authoritative nodes only —
      // inferred nodes on foreign SVGs produce false touches)
      nodes.forEach(function (n) {
        if (n === p.termA || n === p.termB) return;
        var min = Infinity, at = null;
        s.forEach(function (pt) {
          var d = distPtNode(pt, n);
          if (d < min) { min = d; at = pt; }
        });
        if (min < cfg.clearanceMin) {
          sink.push(p.id + ': passes ' + min.toFixed(1) + 'px from unrelated node(' +
            Math.round(n.x) + ',' + Math.round(n.y) + ') — reads as ' +
            (min < 0.001 ? 'passing through it' : 'touching') + ' (min ' + cfg.clearanceMin + 'px)');
        }
      });
    });

    // 3. grazing crossings, pairwise (bbox prefilter keeps this tractable)
    paths.forEach(function (p) {
      var bb = [Infinity, Infinity, -Infinity, -Infinity];
      p.samples.forEach(function (pt) {
        bb[0] = Math.min(bb[0], pt[0]); bb[1] = Math.min(bb[1], pt[1]);
        bb[2] = Math.max(bb[2], pt[0]); bb[3] = Math.max(bb[3], pt[1]);
      });
      p.bbox = bb;
    });
    // Foreign SVGs (exemplars) build one visual stroke from several
    // overlapping fragments, which reads as 0° "crossings" — so the
    // crossing check runs only when at least one path is a declared
    // connector (data-conn) or explicit nodes were provided (our figures).
    var specMode = !!(opts && opts.nodes);
    for (var i2 = 0; i2 < paths.length; i2++) {
      for (var j = i2 + 1; j < paths.length; j++) {
        if (!specMode && !/data-conn=/.test(paths[i2].tag) && !/data-conn=/.test(paths[j].tag)) continue;
        var b1 = paths[i2].bbox, b2 = paths[j].bbox;
        if (b1[2] < b2[0] - 2 || b2[2] < b1[0] - 2 ||
            b1[3] < b2[1] - 2 || b2[3] < b1[1] - 2) continue;
        var A = paths[i2].samples, B = paths[j].samples;
        var reported = false;
        for (var k = 4; k < A.length - 4 && !reported; k += 3) {
          for (var l = 4; l < B.length - 4 && !reported; l += 3) {
            var hit = segIntersect(A[k - 3], A[k], B[l - 3], B[l]);
            if (hit) {
              // converging bundle strands meet near their shared terminal
              // node — that is the exemplars' own pattern, not a graze.
              var nearTerminal = nodes.some(function (n) {
                return distPtNode([hit.x, hit.y], n) < cfg.endSnap + 8;
              });
              if (nearTerminal) continue;
            }
            if (hit && hit.angle < cfg.grazeAngleMin) {
              // fork exemption: two wires that run truly coincident (a shared
              // trunk / bus tap, the exemplars' own pattern) then split are
              // not grazing each other. Coincidence is exact (<0.25px) over a
              // real stretch (>=10px) — a genuine shallow graze only hovers
              // near the other line for a few px around the hit.
              var span = [Infinity, -Infinity], coincident = 0;
              for (var fa = 0; fa < A.length; fa++) {
                if (Math.hypot(A[fa][0] - hit.x, A[fa][1] - hit.y) > 60) continue;
                var fd = Infinity;
                for (var fb = 1; fb < B.length; fb++) {
                  var bx = B[fb][0] - B[fb - 1][0], by = B[fb][1] - B[fb - 1][1];
                  var bl = bx * bx + by * by;
                  var ft = bl ? Math.max(0, Math.min(1,
                    ((A[fa][0] - B[fb - 1][0]) * bx + (A[fa][1] - B[fb - 1][1]) * by) / bl)) : 0;
                  var fe = Math.hypot(A[fa][0] - (B[fb - 1][0] + bx * ft),
                                      A[fa][1] - (B[fb - 1][1] + by * ft));
                  if (fe < fd) fd = fe;
                }
                if (fd < 0.25) {
                  coincident++;
                  var along = Math.abs(A[fa][0] - hit.x) + Math.abs(A[fa][1] - hit.y);
                  span[0] = Math.min(span[0], along); span[1] = Math.max(span[1], along);
                }
              }
              if (coincident >= 3 && span[1] - span[0] >= 10) continue;
              v.push(paths[i2].id + ' × ' + paths[j].id + ': grazing crossing at (' +
                Math.round(hit.x) + ',' + Math.round(hit.y) + '), ' + Math.round(hit.angle) +
                '° (min ' + cfg.grazeAngleMin + '°)');
              reported = true;
            }
          }
        }
      }
    }
    return { violations: v, warnings: warn };
  }

  /* ------------------------------------------------------- patch/apply */
  // A PATCH is a small scoped delta against a spec — the unit agents emit
  // instead of regenerating candidates ("keep everything, change this"):
  // {
  //   "params":     { "laneGap": 6 },                 // merged by key
  //   "nodes":      { "h1": {"y": 120}, "old": null } // merge; null deletes
  //   "corridors":  { "bus": {"pos": 210} },          // merge; null deletes
  //   "connectors": { "o1": {"arrive": "up"}, "o2": null }, // by id; null deletes
  //   "addConnectors": [ {"id": "new1", ...} ],
  //   "tune":       { "o1": {"radius": 8} }
  // }
  // spec.locks (array of connector ids / node names / corridor names) is
  // the reader's "this is final": a patch touching a locked id is refused.
  function applyPatch(spec, patch) {
    var out = JSON.parse(JSON.stringify(spec));
    var touched = [];
    var mergeMap = function (dst, src) {
      Object.keys(src || {}).forEach(function (k) {
        touched.push(k);
        if (src[k] === null) delete dst[k];
        else dst[k] = Object.assign({}, dst[k] || {}, src[k]);
      });
    };
    if (patch.params) Object.keys(patch.params).forEach(function (k) {
      if (patch.params[k] === null) delete (out.params = out.params || {})[k];
      else (out.params = out.params || {})[k] = patch.params[k];
    });
    mergeMap(out.nodes = out.nodes || {}, patch.nodes);
    mergeMap(out.corridors = out.corridors || {}, patch.corridors);
    mergeMap(out.tune = out.tune || {}, patch.tune);
    if (patch.connectors) {
      out.connectors = out.connectors || [];
      Object.keys(patch.connectors).forEach(function (id) {
        touched.push(id);
        var i = out.connectors.findIndex(function (c) { return c.id === id; });
        if (patch.connectors[id] === null) {
          if (i >= 0) out.connectors.splice(i, 1);
        } else if (i >= 0) {
          out.connectors[i] = Object.assign({}, out.connectors[i], patch.connectors[id]);
        } else {
          throw new Error('patch targets unknown connector: ' + id);
        }
      });
    }
    (patch.addConnectors || []).forEach(function (c) {
      if (!c.id) throw new Error('addConnectors entry missing id');
      if ((out.connectors || []).some(function (k) { return k.id === c.id; }))
        throw new Error('addConnectors id already exists: ' + c.id);
      (out.connectors = out.connectors || []).push(c);
    });
    var locks = spec.locks || [];
    var violations = touched.filter(function (id) { return locks.indexOf(id) >= 0; });
    return { spec: out, touched: touched, lockViolations: violations };
  }

  // Regenerate a spec's connectors inside an SVG string: update every
  // data-conn path (insert new ones, remove orphans), keep arrowheads in
  // step, and rewrite the embedded spec.
  function applyToSvg(svgText, spec) {
    var paths = generate(spec);
    var have = {};
    paths.forEach(function (p) { have[p.id] = true; });
    // remove paths whose connector no longer exists (line + arrow)
    svgText = svgText.replace(/<path\b[^>]*data-conn(?:-arrow)?="([^"]+)"[^>]*\/?>(?:<\/path>)?\s*/g,
      function (m, id) { return have[id] ? m : ''; });
    paths.forEach(function (p) {
      var lineRe = new RegExp('(<path[^>]*data-conn="' + p.id + '"[^>]*\\bd=")[^"]*(")');
      if (lineRe.test(svgText)) {
        svgText = svgText.replace(lineRe, '$1' + p.d + '$2');
      } else {
        // new connector: insert before the spec script (or </svg>)
        var tag = '<path data-conn="' + p.id + '" class="' + p.cls + '" fill="none" d="' + p.d + '"/>\n';
        svgText = /<script type="application\/json" data-figlines/.test(svgText)
          ? svgText.replace(/<script type="application\/json" data-figlines/, tag + '<script type="application/json" data-figlines')
          : svgText.replace(/<\/svg>\s*$/, tag + '</svg>');
      }
      var arrowRe = new RegExp('(<path[^>]*data-conn-arrow="' + p.id + '"[^>]*\\btransform=")[^"]*(")');
      if (p.arrow) {
        if (arrowRe.test(svgText)) {
          svgText = svgText.replace(arrowRe, '$1' + p.arrow.transform + '$2');
        } else {
          var atag = '<path data-conn-arrow="' + p.id + '" class="' + (p.cls ? p.cls + ' ' : '') +
            'arrowhead" d="' + p.arrow.d + '" transform="' + p.arrow.transform + '"/>\n';
          svgText = svgText.replace(new RegExp('(<path[^>]*data-conn="' + p.id + '"[^>]*\\/>)'),
            '$1\n' + atag);
        }
      } else {
        svgText = svgText.replace(new RegExp('<path[^>]*data-conn-arrow="' + p.id + '"[^>]*\\/?>(?:<\\/path>)?\\s*'), '');
      }
    });
    svgText = svgText.replace(/(<script type="application\/json" data-figlines(?:="[^"]*")?>)[\s\S]*?(<\/script>)/,
      '$1\n' + JSON.stringify(spec, null, 1) + '\n$2');
    return svgText;
  }

  return { generate: generate, computeConnector: computeConnector, lint: lint,
           applyPatch: applyPatch, applyToSvg: applyToSvg,
           parseSvgPaths: parseSvgPaths, parseSvgNodes: parseSvgNodes, DEFAULTS: DEFAULTS };
}));

/* ------------------------------------------------------------------ CLI */
if (typeof module === 'object' && require.main === module) {
  var fs = require('fs');
  var fl = module.exports;
  var mode = process.argv[2];
  if (mode === 'gen') {
    var spec = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
    fl.generate(spec).forEach(function (p) {
      console.log('<path data-conn="' + p.id + '" class="' + p.cls + '" d="' + p.d + '"/>');
      if (p.arrow) {
        console.log('<path data-conn-arrow="' + p.id + '" class="' + (p.cls ? p.cls + ' ' : '') +
          'arrowhead" d="' + p.arrow.d + '" transform="' + p.arrow.transform + '"/>');
      }
    });
  } else if (mode === 'lint') {
    var text = fs.readFileSync(process.argv[3], 'utf8');
    var figId = process.argv[4];
    if (figId) {
      var m = text.match(new RegExp('<figure[^>]*id="' + figId + '"[\\s\\S]*?</figure>'));
      if (!m) { console.error('figure not found: ' + figId); process.exit(2); }
      text = m[0];
    }
    // a figure carrying its connector spec gets authoritative nodes
    var opts = {};
    var sm = text.match(/<script type="application\/json" data-figlines(?:="[^"]*")?>([\s\S]*?)<\/script>/);
    if (sm) {
      try {
        var spec = JSON.parse(sm[1]);
        if (spec.nodes) opts.nodes = Object.values(spec.nodes).map(function (n) {
          return Object.assign({ kind: n.w != null ? 'rect' : 'circle' }, n);
        });
        opts.orthoIds = (spec.connectors || []).filter(function (c) {
          return (c.style || (spec.params && spec.params.style) || 'ortho') !== 'curve';
        }).map(function (c) { return c.id; });
      } catch (e) { /* fall back to inference */ }
    }
    var out = fl.lint(text, opts);
    out.warnings.forEach(function (l) { console.log('WARN ' + l); });
    if (out.violations.length) {
      out.violations.forEach(function (l) { console.log('LINT ' + l); });
      process.exit(1);
    }
    console.log('clean: no line violations' + (out.warnings.length ? ' (' + out.warnings.length + ' warnings)' : ''));
  } else if (mode === 'apply') {
    // apply <file.svg> <patch.json> — the agent's edit primitive: a scoped
    // spec delta, regenerated in place, lock-checked, then linted.
    var svgFile = process.argv[3];
    var svgText0 = fs.readFileSync(svgFile, 'utf8');
    var specMatch = svgText0.match(/<script type="application\/json" data-figlines(?:="[^"]*")?>([\s\S]*?)<\/script>/);
    if (!specMatch) { console.error('no embedded data-figlines spec in ' + svgFile); process.exit(2); }
    var curSpec = JSON.parse(specMatch[1]);
    var patch = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
    var applied;
    try { applied = fl.applyPatch(curSpec, patch); } catch (e) {
      console.error('PATCH ERROR: ' + (e.message || e)); process.exit(2);
    }
    if (applied.lockViolations.length) {
      console.error('LOCKED: the reader locked [' + applied.lockViolations.join(', ') +
        '] — this patch may not touch them. Leave locked elements alone.');
      process.exit(2);
    }
    var newText;
    try { newText = fl.applyToSvg(svgText0, applied.spec); } catch (e) {
      console.error('APPLY ERROR: ' + (e.message || e)); process.exit(2);
    }
    fs.writeFileSync(svgFile, newText);
    console.log('applied: touched [' + applied.touched.join(', ') + ']');
    var lintOpts = { orthoIds: (applied.spec.connectors || []).filter(function (c) {
      return (c.style || (applied.spec.params && applied.spec.params.style) || 'ortho') !== 'curve';
    }).map(function (c) { return c.id; }) };
    if (applied.spec.nodes) lintOpts.nodes = Object.values(applied.spec.nodes).map(function (n) {
      return Object.assign({ kind: n.w != null ? 'rect' : 'circle' }, n);
    });
    var lres = fl.lint(newText, lintOpts);
    lres.warnings.forEach(function (l) { console.log('WARN ' + l); });
    if (lres.violations.length) {
      lres.violations.forEach(function (l) { console.log('LINT ' + l); });
      console.log('file written but lint FAILED — fix with another patch');
      process.exit(1);
    }
    console.log('clean: no line violations');
  } else {
    console.log('usage: figlines.js gen <spec.json> | lint <file> [figId] | apply <file.svg> <patch.json>');
    process.exit(2);
  }
}
