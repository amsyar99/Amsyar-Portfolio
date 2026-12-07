/* Amsyar Omar — "Smoked Glass" interactions. No dependencies.
   Order matters: content-critical behaviour first, GPU effects last and guarded,
   so a failure in an effect can never leave the page hidden. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const mq = (q) => window.matchMedia && matchMedia(q).matches;
  const reduceMotion = mq('(prefers-reduced-motion: reduce)');
  const finePointer = mq('(hover: hover) and (pointer: fine)');
  const safe = (fn) => { try { fn(); } catch (err) { console.warn(err); } };

  /* ─── Year ─────────────────────────────────────────────────────────── */
  safe(() => { $('#yr').textContent = new Date().getFullYear(); });

  /* ─── Theme ────────────────────────────────────────────────────────── */
  const themeHooks = [];
  safe(() => {
    const btn = $('#theme-toggle');
    const meta = $('meta[name="theme-color"]');
    const sync = () => {
      const t = root.getAttribute('data-theme');
      btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      meta.setAttribute('content', t === 'dark' ? '#0b0b0c' : '#ecebe8');
      themeHooks.forEach((fn) => fn(t));
    };
    const apply = (t) => {
      root.setAttribute('data-theme', t);
      try { localStorage.setItem('theme', t); } catch (e) {}
      sync();
    };
    sync();
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      if (!document.startViewTransition || reduceMotion) { apply(next); return; }
      // The new theme pours outward from the toggle.
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      root.style.setProperty('--tx', `${x}px`);
      root.style.setProperty('--ty', `${y}px`);
      root.style.setProperty('--tr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
      document.startViewTransition(() => apply(next));
    });
  });

  /* ─── Mobile nav ───────────────────────────────────────────────────── */
  safe(() => {
    const toggle = $('.nav-toggle');
    const links = $('#nav-links');
    const setMenu = (open) => {
      links.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setMenu(!links.classList.contains('open')));
    links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
    document.addEventListener('click', (e) => {
      if (links.classList.contains('open') && !e.target.closest('.nav')) setMenu(false);
    });

    // Active section, and a denser bar once the page moves
    const anchors = $$('a', links);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        anchors.forEach((a) => {
          if (a.getAttribute('href') === `#${entry.target.id}`) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach((s) => spy.observe(s));

    const wrap = $('.nav-wrap');
    const onScroll = () => wrap.classList.toggle('scrolled', scrollY > 40);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
  });

  /* ─── Copy email ───────────────────────────────────────────────────── */
  safe(() => {
    const btn = $('#copy-email');
    const status = $('#copy-status');
    btn.addEventListener('click', async () => {
      const label = $('span', btn);
      try {
        await navigator.clipboard.writeText(btn.dataset.email);
        label.textContent = 'Copied';
        status.textContent = 'Email address copied to clipboard.';
      } catch {
        label.textContent = btn.dataset.email;
        status.textContent = 'Could not copy automatically. The address is shown on the button.';
      }
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { label.textContent = 'Copy email'; status.textContent = ''; }, 2400);
    });
  });

  /* ─── Hero: split the name into letters for the intro ──────────────── */
  safe(() => {
    let i = 0;
    $$('.hero-name .line').forEach((line) => {
      const text = line.textContent.trim();
      line.textContent = '';
      for (const c of text) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', i++);
        s.textContent = c;
        line.append(s);
      }
    });
    // Stagger in visual reading order (top to bottom, then left to right).
    $$('[data-intro]')
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .sort((a, b) => (Math.abs(a.r.top - b.r.top) > 24 ? a.r.top - b.r.top : a.r.left - b.r.left))
      .forEach(({ el }, n) => el.style.setProperty('--n', Math.min(n, 5)));
  });

  /* ─── Intro: loader counter, then the sheet lifts into the hero ────── */
  safe(() => {
    if (!root.classList.contains('intro')) return;
    const play = () => root.classList.add('intro-play');
    const done = () => { try { sessionStorage.setItem('intro-seen', '1'); } catch (e) {} };

    if (!root.classList.contains('loading')) { requestAnimationFrame(play); return; }

    const loader = $('.loader');
    const fill = $('.loader-fill');
    const num = $('#loader-n');
    const img = $('.portrait img');
    let ready = false;
    const timeout = new Promise((r) => setTimeout(r, 2400));
    Promise.race([
      Promise.all([
        document.fonts ? document.fonts.ready : null,
        img && img.decode ? img.decode().catch(() => {}) : null,
      ]),
      timeout,
    ]).then(() => { ready = true; });

    const MIN = 1100;
    const t0 = performance.now();
    let shown = 0;
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const tick = (now) => {
      const elapsed = now - t0;
      const cap = ready && elapsed >= MIN ? 1 : 0.92;
      const goal = Math.min(cap, ease(Math.min(1, elapsed / MIN)) * 0.92 + (cap === 1 ? 0.08 : 0));
      shown += (goal - shown) * 0.18;
      if (cap === 1 && goal - shown < 0.004) shown = 1;
      fill.style.setProperty('--p', shown.toFixed(4));
      num.textContent = Math.round(shown * 100);
      if (shown < 1) { requestAnimationFrame(tick); return; }
      loader.classList.add('leaving');
      setTimeout(play, 120);
      setTimeout(() => { root.classList.remove('loading'); done(); }, 1000);
    };
    requestAnimationFrame(tick);
  });

  /* ─── Focus-pull reveals ───────────────────────────────────────────── */
  safe(() => {
    const items = $$('.rv');
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    const groups = new Map();
    items.forEach((el) => {
      const i = groups.get(el.parentElement) || 0;
      el.style.setProperty('--d', `${Math.min(i, 4) * 80}ms`);
      groups.set(el.parentElement, i + 1);
    });
    root.classList.add('rv-ready');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  });

  /* ─── Experience rail fills with scroll; roles light as it passes ──── */
  safe(() => {
    const ledger = $('.ledger');
    const fill = $('.ledger-fill');
    const roles = $$('.role', ledger);
    let queued = false;
    const update = () => {
      queued = false;
      const r = ledger.getBoundingClientRect();
      const line = innerHeight * 0.62;
      const p = Math.max(0, Math.min(1, (line - r.top) / r.height));
      fill.style.setProperty('--fill', p.toFixed(4));
      roles.forEach((role) => role.classList.toggle('lit', role.getBoundingClientRect().top + 44 < line));
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    update();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue, { passive: true });
  });

  /* ─── Stack belts: clone each list until the loop is seamless ──────── */
  safe(() => {
    const belts = $$('.belt');
    const wrap = $('.belts');
    const btn = $('#marquee-toggle');
    if (reduceMotion) { btn.hidden = true; return; }

    const build = () => {
      belts.forEach((belt) => {
        $$('ul[aria-hidden]', belt).forEach((u) => u.remove());
        belt.classList.remove('running');
        const list = $('ul', belt);
        const track = belt.parentElement;
        const unit = list.getBoundingClientRect().width;
        if (!unit) return;
        let total = unit;
        while (total < track.clientWidth + unit) {
          const copy = list.cloneNode(true);
          copy.setAttribute('aria-hidden', 'true');
          belt.append(copy);
          total += unit;
        }
        belt.style.setProperty('--belt-shift', `${unit}px`);
        belt.style.setProperty('--belt-dur', `${(unit / 38).toFixed(1)}s`);
        belt.classList.add('running');
      });
    };
    let t;
    const rebuild = () => { clearTimeout(t); t = setTimeout(build, 200); };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(build);
    addEventListener('resize', rebuild, { passive: true });

    btn.addEventListener('click', () => {
      const paused = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(paused));
      $('span', btn).textContent = paused ? 'Play motion' : 'Pause motion';
      wrap.classList.toggle('paused', paused);
    });
  });

  /* ─── Light pooling under the pointer on frosted glass ─────────────── */
  safe(() => {
    if (!finePointer) return;
    $$('.glass').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      }, { passive: true });
    });
  });

  /* ─── Hero lens: drifts over the name, follows a fine pointer ──────── */
  safe(() => {
    const hero = $('.hero');
    const stage = $('.hero-stage');
    const lens = $('.lens');
    let W = 0, H = 0, S = 0;
    const measure = () => { W = stage.clientWidth; H = stage.clientHeight; S = lens.offsetWidth; };
    measure();
    addEventListener('resize', measure, { passive: true });

    const place = (x, y) => {
      lens.style.setProperty('--lx', `${x.toFixed(1)}px`);
      lens.style.setProperty('--ly', `${y.toFixed(1)}px`);
    };
    // Rest position: overlapping the end of the second line, so the name
    // reads whole while the lens still bends its last letter.
    const line2 = $('.hero-name .line-2');
    // The line is a full-width block; the name ends where its last letter does.
    const tail = () => {
      const last = line2.lastElementChild || line2;
      const lr = last.getBoundingClientRect(), fr = (line2.firstElementChild || line2).getBoundingClientRect();
      return { left: fr.left, right: lr.right, top: lr.top, bottom: lr.bottom, height: lr.height };
    };
    const rest = () => {
      const st = stage.getBoundingClientRect(), r = tail();
      const x = Math.min(W - S, r.right - st.left - S * 0.28);
      return { x, y: r.top - st.top + r.height / 2 - S / 2 };
    };
    // With motion reduced the lens holds still, so it parks clear of the
    // letters: past the end of "Omar", or below the name where space is short.
    const park = () => {
      const st = stage.getBoundingClientRect(), r = tail();
      const end = r.right - st.left + 16;
      if (end + S <= W) return { x: end, y: r.top - st.top + r.height / 2 - S / 2 };
      return { x: W - S, y: r.bottom - st.top + 12 };
    };
    if (reduceMotion) {
      const p = park(); place(p.x, p.y);
      addEventListener('resize', () => { const q = park(); place(q.x, q.y); }, { passive: true });
      return;
    }

    let x = rest().x, y = rest().y, pointer = null, last = performance.now(), raf = 0, visible = true;
    const born = performance.now() + 2600; // the drift begins after the intro settles
    place(x, y);
    if (finePointer) {
      hero.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        pointer = { x: e.clientX - r.left - S / 2, y: e.clientY - r.top - S / 2 };
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { pointer = null; });
    }
    const loop = (now) => {
      const dt = Math.min(64, now - last); last = now;
      const t = now / 1000;
      const drift = {
        x: W * 0.4 - S / 2 + W * 0.3 * Math.sin(t * 0.21),
        y: H * 0.5 - S / 2 + H * 0.3 * Math.sin(t * 0.33 + 1.2),
      };
      const warm = Math.min(1, (now - born) / 6000);
      const r0 = rest();
      const target = pointer || { x: r0.x + (drift.x - r0.x) * warm, y: r0.y + (drift.y - r0.y) * warm };
      const k = 1 - Math.exp(-dt * (pointer ? 0.006 : 0.0025));
      x += (target.x - x) * k;
      y += (target.y - y) * k;
      place(x, y);
      raf = requestAnimationFrame(loop);
    };
    const run = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? run() : stop(); }).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
    run();
  });

  /* ─── Refraction: per-element displacement maps (Chromium) ─────────── */
  safe(() => {
    const ua = navigator.userAgent;
    const brands = navigator.userAgentData && navigator.userAgentData.brands;
    const chromium = brands && brands.length
      ? brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Opera|Brave/i.test(b.brand))
      : /(Chrome|Chromium|Edg)\/\d+/.test(ua) && !/Firefox|FxiOS|CriOS|EdgiOS/.test(ua);
    if (!chromium || mq('(prefers-reduced-transparency: reduce)')) return;

    const defs = $('#lens-defs');
    const NS = 'http://www.w3.org/2000/svg';
    let uid = 0;

    // Signed distance to a rounded box, with its outward normal.
    const field = (px, py, hw, hh, r) => {
      const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      const d = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
      let nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = (qx / l) * Math.sign(px); ny = (qy / l) * Math.sign(py); }
      else if (qx > qy) { nx = Math.sign(px) || 1; ny = 0; }
      else { nx = 0; ny = Math.sign(py) || 1; }
      return { d, nx, ny };
    };

    // Convex lip: full bend at the rim, easing to none across the bezel.
    const makeMap = (w, h, r, bezel) => {
      const k = w * h > 160000 ? 0.5 : w * h > 40000 ? 1 : 2;
      const mw = Math.max(2, Math.round(w * k)), mh = Math.max(2, Math.round(h * k));
      const c = document.createElement('canvas');
      c.width = mw; c.height = mh;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(mw, mh);
      const data = img.data;
      const hw = w / 2, hh = h / 2;
      for (let j = 0; j < mh; j++) {
        const py = (j + 0.5) / k - hh;
        for (let i = 0; i < mw; i++) {
          const px = (i + 0.5) / k - hw;
          const o = (j * mw + i) * 4;
          const { d, nx, ny } = field(px, py, hw, hh, r);
          const depth = Math.min(1, Math.max(0, -d / bezel));
          // Rises from zero at the very edge, peaks just inside the rim, then
          // fades to the flat centre: strong bend, no tearing at the lip.
          const ramp = Math.min(1, depth / 0.16);
          const ease = ramp * ramp * (3 - 2 * ramp);
          const edge = d > 0 ? 0 : Math.pow(1 - depth, 1.6) * ease;
          data[o] = Math.round(128 - nx * edge * 127);
          data[o + 1] = Math.round(128 - ny * edge * 127);
          data[o + 2] = 128;
          data[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      // Soften the map so glyph edges bend smoothly instead of stepping.
      const soft = document.createElement('canvas');
      soft.width = mw; soft.height = mh;
      const sctx = soft.getContext('2d');
      sctx.fillStyle = 'rgb(128,128,128)';
      sctx.fillRect(0, 0, mw, mh);
      sctx.filter = `blur(${Math.max(1, Math.round(k * 1.5))}px)`;
      sctx.drawImage(c, 0, 0);
      return soft.toDataURL();
    };

    const presets = {
      lens: (w, h) => ({ r: w / 2, bezel: w * 0.36, scale: w * 0.3 }),
      work: (w, h) => ({ r: 32, bezel: 26, scale: 34 }),
      btn: (w, h) => ({ r: h / 2, bezel: Math.min(18, h * 0.42), scale: h * 0.55 }),
      nav: (w, h) => ({ r: h / 2, bezel: Math.min(22, h * 0.4), scale: h * 0.5 }),
      knob: (w, h) => ({ r: w / 2, bezel: w * 0.35, scale: w * 0.5 }),
    };

    const apply = (el) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      const key = `${w}x${h}`;
      if (el._lensKey === key) return;
      el._lensKey = key;
      const { r, bezel, scale } = presets[el.dataset.lens](w, h);
      const id = el._lensId || (el._lensId = `lg-${++uid}`);
      let f = defs.querySelector(`#${id}`);
      if (!f) {
        f = document.createElementNS(NS, 'filter');
        f.id = id;
        f.setAttribute('filterUnits', 'userSpaceOnUse');
        f.setAttribute('primitiveUnits', 'userSpaceOnUse');
        f.setAttribute('color-interpolation-filters', 'sRGB');
        f.setAttribute('x', '0'); f.setAttribute('y', '0');
        const fi = document.createElementNS(NS, 'feImage');
        fi.setAttribute('x', '0'); fi.setAttribute('y', '0');
        fi.setAttribute('preserveAspectRatio', 'none');
        fi.setAttribute('result', 'map');
        const fd = document.createElementNS(NS, 'feDisplacementMap');
        fd.setAttribute('in', 'SourceGraphic');
        fd.setAttribute('in2', 'map');
        fd.setAttribute('xChannelSelector', 'R');
        fd.setAttribute('yChannelSelector', 'G');
        f.append(fi, fd);
        defs.append(f);
      }
      f.setAttribute('width', w); f.setAttribute('height', h);
      const fi = f.querySelector('feImage');
      fi.setAttribute('width', w); fi.setAttribute('height', h);
      fi.setAttribute('href', makeMap(w, h, Math.min(r, w / 2, h / 2), Math.max(4, bezel)));
      f.querySelector('feDisplacementMap').setAttribute('scale', scale.toFixed(1));
      el.style.setProperty('--lens-filter', `url(#${id})`);
      el.classList.add('has-lens');
    };

    const els = $$('[data-lens]');
    const ro = new ResizeObserver((entries) => entries.forEach((e) => apply(e.target)));
    const start = () => { root.classList.add('refract'); els.forEach((el) => { apply(el); ro.observe(el); }); };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  });

  /* ─── Ambient smoke (WebGL) ────────────────────────────────────────── */
  safe(() => {
    const canvas = $('#smoke');
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;

    const vert = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
    const frag = `
      precision mediump float;
      uniform vec2 uRes; uniform float uTime; uniform vec3 uBg; uniform vec3 uSmoke; uniform float uAmt;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes;
        vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * 1.5;
        float t = uTime * 0.03;
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + 0.6 * t), fbm(p + 3.0 * q + vec2(8.3, 2.8) - 0.4 * t));
        float f = fbm(p + 2.4 * r);
        float s = smoothstep(0.38, 0.98, f) * mix(0.45, 1.0, uv.y);
        vec3 col = mix(uBg, uSmoke, s * uAmt);
        col = mix(col * 0.94, col, smoothstep(1.15, 0.25, length(uv - vec2(0.5, 0.6))));
        gl_FragColor = vec4(col, 1.0);
      }`;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, vert), fs = compile(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    const uRes = u('uRes'), uTime = u('uTime'), uBg = u('uBg'), uSmoke = u('uSmoke'), uAmt = u('uAmt');

    const palettes = {
      dark: { bg: [11, 11, 12], smoke: [96, 94, 90], amt: 0.62 },
      light: { bg: [236, 235, 232], smoke: [255, 255, 255], amt: 0.9 },
    };
    const toVec = (a) => a.map((v) => v / 255);
    const cur = { bg: toVec(palettes.dark.bg), smoke: toVec(palettes.dark.smoke), amt: 0.62 };
    let goal = null;
    const setGoal = (t, instant) => {
      const p = palettes[t] || palettes.dark;
      goal = { bg: toVec(p.bg), smoke: toVec(p.smoke), amt: p.amt };
      if (instant) { Object.assign(cur, { bg: goal.bg.slice(), smoke: goal.smoke.slice(), amt: goal.amt }); }
    };
    setGoal(root.getAttribute('data-theme'), true);
    themeHooks.push((t) => { setGoal(t, reduceMotion || !!document.startViewTransition); if (!raf) draw(performance.now()); });

    const SCALE = 0.5;
    let w = 0, h = 0;
    const resize = () => {
      w = Math.max(1, Math.floor(innerWidth * SCALE));
      h = Math.max(1, Math.floor(innerHeight * SCALE));
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    };
    resize();

    const lerp = (a, b, k) => a + (b - a) * k;
    const draw = (now) => {
      if (goal) {
        cur.bg = cur.bg.map((v, i) => lerp(v, goal.bg[i], 0.08));
        cur.smoke = cur.smoke.map((v, i) => lerp(v, goal.smoke[i], 0.08));
        cur.amt = lerp(cur.amt, goal.amt, 0.08);
      }
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, reduceMotion ? 40 : now / 1000);
      gl.uniform3fv(uBg, cur.bg);
      gl.uniform3fv(uSmoke, cur.smoke);
      gl.uniform1f(uAmt, cur.amt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let raf = 0, frame = 0;
    if (reduceMotion) {
      draw(0);
      addEventListener('resize', () => { resize(); draw(0); }, { passive: true });
    } else {
      addEventListener('resize', resize, { passive: true });
      // Smoke moves slowly: drawing every other frame halves the GPU cost.
      const loop = (t) => { if (frame++ % 2 === 0) draw(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
        else if (!raf) raf = requestAnimationFrame(loop);
      });
    }
    requestAnimationFrame(() => canvas.classList.add('ready'));
  });
})();
