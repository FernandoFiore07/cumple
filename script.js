/* Cuenta regresiva de cumpleaños
 * Sin dependencias: la alarma se genera con Web Audio y los fuegos con <canvas>.
 * Link compartible: ?n=Nombre&f=AAAA-MM-DD&h=HH:MM
 */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const DAY = 86400000;
  const STORE_KEY = 'cumple-countdown:v1';
  const pad = (n) => String(n).padStart(2, '0');
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const els = {
    views: { setup: $('setup'), countdown: $('countdown'), party: $('party') },
    form: $('form'), name: $('name'), date: $('date'), time: $('time'), error: $('form-error'),
    demo: $('demo'),
    who: $('who'), d: $('d'), h: $('h'), m: $('m'), s: $('s'),
    track: $('track'), rocket: $('rocket'), when: $('when'), note: $('note'),
    sound: $('sound'), share: $('share'), test: $('test'), edit: $('edit'),
    partyTitle: $('party-title'), partySub: $('party-sub'),
    partySound: $('party-sound'), stop: $('stop'), back: $('back'),
  };

  /* =========================================================
   * Sonido (Web Audio): alarma, melodía y explosiones
   * ======================================================= */
  const Sound = {
    ctx: null,
    master: null,
    bus: null,        // canal de la alarma; existe solo mientras suena
    timer: 0,
    until: 0,
    noiseBuf: null,
    onchange: null,
    onend: null,

    get ready() { return !!this.ctx && this.ctx.state === 'running'; },
    get ringing() { return !!this.bus; },

    // Los navegadores exigen un toque/click antes de reproducir audio.
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);
        this.ctx.onstatechange = () => this.onchange && this.onchange();
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      // "Blip" silencioso: desbloquea el audio en iOS
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      g.gain.value = 0;
      o.connect(g).connect(this.master);
      o.start();
      o.stop(this.ctx.currentTime + 0.02);
      if (this.onchange) this.onchange();
    },

    tone(freq, start, dur, type, vol, dest) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
      g.gain.setValueAtTime(vol, Math.max(start + 0.013, start + dur - 0.04));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g).connect(dest || this.bus || this.master);
      o.start(start);
      o.stop(start + dur + 0.02);
    },

    // Bip corto para los últimos 5 segundos
    tick() {
      if (!this.ready) return;
      this.tone(880, this.ctx.currentTime + 0.01, 0.07, 'sine', 0.18, this.master);
    },

    // Bip-bip de despertador: 3 tandas de 4
    beeps(t) {
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 4; i++) {
          this.tone(i % 2 ? 1318.5 : 1046.5, t, 0.11, 'square', 0.14);
          t += 0.17;
        }
        t += 0.35;
      }
      return t;
    },

    // "Cumpleaños feliz" (melodía de dominio público, 1893)
    melody(t) {
      const G4 = 392, A4 = 440, B4 = 493.88, C5 = 523.25, D5 = 587.33,
            E5 = 659.25, F5 = 698.46, G5 = 783.99;
      const notes = [
        [G4, .75], [G4, .25], [A4, 1], [G4, 1], [C5, 1], [B4, 2],
        [G4, .75], [G4, .25], [A4, 1], [G4, 1], [D5, 1], [C5, 2],
        [G4, .75], [G4, .25], [G5, 1], [E5, 1], [C5, 1], [B4, 1], [A4, 2],
        [F5, .75], [F5, .25], [E5, 1], [C5, 1], [D5, 1], [C5, 2.5],
      ];
      const beat = 0.36;
      for (const [f, b] of notes) {
        const d = b * beat;
        this.tone(f, t, d * 0.92, 'triangle', 0.32);
        this.tone(f * 2, t, d * 0.92, 'sine', 0.05);
        t += d;
      }
      return t;
    },

    startAlarm(maxMs = 120000) {
      if (!this.ctx) return false;
      this.stopAlarm(true);
      this.bus = this.ctx.createGain();
      this.bus.gain.value = 1;
      this.bus.connect(this.master);
      this.until = Date.now() + maxMs;
      this.loop();
      return true;
    },

    loop() {
      if (!this.bus) return;
      const now = this.ctx.currentTime;
      let t = now + 0.05;
      t = this.beeps(t);
      t = this.melody(t + 0.25);
      this.timer = setTimeout(() => {
        if (Date.now() < this.until) this.loop();
        else this.stopAlarm();
      }, (t - now + 1) * 1000);
    },

    stopAlarm(silent) {
      clearTimeout(this.timer);
      if (!this.bus) return;
      const g = this.bus;
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.08);
      setTimeout(() => g.disconnect(), 250);
      this.bus = null;
      if (!silent && this.onend) this.onend();
    },

    // Estallido de fuego artificial (solo mientras suena la alarma)
    pop() {
      if (!this.ready || !this.bus) return;
      const c = this.ctx;
      if (!this.noiseBuf) {
        this.noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 1.2), c.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const t = c.currentTime + rand(0.05, 0.25); // el sonido llega un poco después del destello
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(rand(1400, 2600), t);
      f.frequency.exponentialRampToValueAtTime(250, t + 0.7);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(rand(0.18, 0.35), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + rand(0.6, 1.1));
      src.connect(f).connect(g).connect(this.bus);
      src.start(t);
      src.stop(t + 1.2);
    },
  };

  /* =========================================================
   * Fuegos artificiales (canvas)
   * ======================================================= */
  const FX = (() => {
    const canvas = $('fx');
    const ctx = canvas.getContext('2d');
    // [color principal, punta brillante]
    const PALETTES = [
      ['#FFC94D', '#FFE7A3'], ['#FF5D8F', '#FFB3C9'], ['#5FD8FF', '#D6F6FF'],
      ['#B98CFF', '#E3D2FF'], ['#6DF2A8', '#D2FFE6'], ['#FF8A3D', '#FFD0A8'],
      ['#FF4D4D', '#FFB0A8'], ['#4D8BFF', '#B8D0FF'], ['#C6FF4D', '#EEFFC2'],
      ['#FF4DE3', '#FFC2F5'], ['#FFFFFF', '#FFF4E0'],
    ];
    let W = 0, H = 0;
    let rockets = [], sparks = [], flashes = [];
    let raf = 0, last = 0, active = false, startT = 0, nextT = 0;
    let onBurst = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    function launch(o = {}) {
      const x0 = o.x ?? rand(W * 0.2, W * 0.8);
      const y0 = o.y ?? H + 10;
      const tx = o.tx ?? clamp(x0 + rand(-W * 0.15, W * 0.15), W * 0.1, W * 0.9);
      const ty = o.ty ?? rand(H * 0.1, H * 0.42);
      const G = 380;
      const vy = -Math.sqrt(2 * G * Math.max(60, y0 - ty));
      const t = -vy / G;
      rockets.push({ x: x0, y: y0, px: x0, py: y0, vx: (tx - x0) / t, vy, g: G, c: pick(PALETTES)[1] });
    }

    function burst(x, y) {
      const reduce = reducedMotion.matches;
      const kind = reduce
        ? pick(['peony', 'rainbow'])
        : pick(['peony', 'peony', 'rainbow', 'rainbow', 'ring', 'willow', 'crossette', 'double']);
      const pal = pick(PALETTES);
      const pal2 = Math.random() < 0.55 ? pick(PALETTES) : pal;
      // Algunas chispas cambian de color al apagarse
      const shift = !reduce && Math.random() < 0.45 ? pick(PALETTES)[0] : null;
      const base = rand(0.32, 0.45) * Math.max(300, Math.min(W, H)) * (reduce ? 0.8 : 1);

      const make = (vx, vy, color, o = {}) => sparks.push({
        x, y, px: x, py: y, vx, vy,
        age: 0,
        life: rand(...(o.life || [1.1, 1.8])),
        color,
        color2: o.color2 || null,
        drag: o.drag || 0.22,
        g: o.g || 90,
        w: o.w || 2.1,
        twinkle: !reduce && !o.noTwinkle && Math.random() < 0.35,
        split: o.split ? rand(0.5, 0.75) : 0,
        tip: o.tip || '#FFFFFF',
      });

      // Proyección de una esfera: más densidad en el borde
      const sphere = (count, speed, colorAt, o) => {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const u = rand(-1, 1);
          const s = speed * Math.sqrt(1 - u * u) * rand(0.9, 1.05);
          make(Math.cos(a) * s, Math.sin(a) * s, colorAt(i), o);
        }
      };
      const two = (i) => (i % 2 ? pal[0] : pal2[0]);
      const any = () => pick(PALETTES)[0];

      switch (kind) {
        case 'ring': {
          const n = 64, tilt = rand(0.35, 1), rot = rand(0, Math.PI);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const vx = Math.cos(a) * base, vy = Math.sin(a) * base * tilt;
            make(vx * Math.cos(rot) - vy * Math.sin(rot), vx * Math.sin(rot) + vy * Math.cos(rot),
              two(i), { color2: shift, tip: pal[1], noTwinkle: true });
          }
          break;
        }
        case 'willow':
          sphere(90, base, () => pick(['#FFC94D', '#FFE7A3', '#FF8A3D']),
            { life: [2.2, 3], drag: 0.5, g: 60, w: 1.6, noTwinkle: true, tip: '#FFF4E0' });
          break;
        case 'crossette':
          sphere(22, base, two, { split: true, tip: pal[1] });
          break;
        case 'rainbow':
          sphere(reduce ? 40 : 110, base, any, { color2: shift });
          break;
        case 'double':
          sphere(80, base, () => pal[0], { color2: shift, tip: pal[1] });
          sphere(45, base * 0.5, pal2 === pal ? any : () => pal2[0], { tip: pal2[1] });
          break;
        default:
          sphere(reduce ? 40 : Math.round(rand(80, 120)), base, two, { color2: shift, tip: pal[1] });
      }
      if (!reduce) flashes.push({ x, y, age: 0 });
      if (onBurst) onBurst(x, y);
    }

    function line(x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    function schedule(t) {
      const elapsed = t - startT;
      if (reducedMotion.matches) {
        launch();
        nextT = t + rand(1800, 3200);
      } else if (elapsed < 45000) {
        const salvo = Math.random() < 0.3 ? Math.ceil(rand(1, 3)) : 1;
        for (let i = 0; i < salvo; i++) launch();
        nextT = t + rand(300, 900);
      } else {
        launch();
        nextT = t + rand(1800, 4000);
      }
    }

    function frame(t) {
      const dt = Math.min((t - last) / 1000 || 0.016, 0.05);
      last = t;

      // Desvanecer el cuadro anterior (deja estelas) sin tapar el fondo CSS
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${reducedMotion.matches ? 0.4 : 0.22})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      if (active && t >= nextT) schedule(t);

      // Cohetes subiendo
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.px = r.x; r.py = r.y;
        r.vy += r.g * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = r.c;
        ctx.lineWidth = 2.4;
        line(r.px, r.py, r.x, r.y);
        if (r.vy >= -40) {
          rockets.splice(i, 1);
          burst(r.x, r.y);
        }
      }

      // Chispas
      const born = [];
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        if (s.age >= s.life) {
          sparks.splice(i, 1);
          continue;
        }
        const k = Math.pow(s.drag, dt);
        s.vx *= k;
        s.vy = s.vy * k + s.g * dt;
        s.px = s.x; s.py = s.y;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        if (s.split && s.age >= s.split) {
          s.split = 0;
          s.life = s.age + 0.05;
          for (let j = 0; j < 4; j++) {
            const a = (j / 4) * Math.PI * 2 + rand(0, 0.6);
            const sp = rand(80, 140);
            born.push({
              x: s.x, y: s.y, px: s.x, py: s.y,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              age: 0, life: rand(0.5, 0.8), color: s.tip, color2: null,
              drag: 0.3, g: 80, w: 1.6, twinkle: false, split: 0, tip: s.tip,
            });
          }
        }

        const left = 1 - s.age / s.life;
        if (s.twinkle && left < 0.5 && Math.random() < 0.5) continue;
        ctx.globalAlpha = Math.min(1, left * 1.6);
        ctx.strokeStyle = left > 0.85 ? s.tip : s.color2 && left < 0.5 ? s.color2 : s.color;
        ctx.lineWidth = s.w;
        line(s.px, s.py, s.x, s.y);
      }
      if (born.length) sparks.push(...born);

      // Destello de la explosión
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        if (f.age > 0.15) { flashes.splice(i, 1); continue; }
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 140);
        grad.addColorStop(0, 'rgba(255,240,200,0.5)');
        grad.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.globalAlpha = 1 - f.age / 0.15;
        ctx.fillStyle = grad;
        ctx.fillRect(f.x - 140, f.y - 140, 280, 280);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (active || rockets.length || sparks.length || flashes.length) {
        raf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, W, H);
        raf = 0;
      }
    }

    return {
      set onBurst(fn) { onBurst = fn; },
      start(origin) {
        active = true;
        startT = performance.now();
        nextT = startT + (origin ? 1100 : 0);
        if (origin) launch({ x: origin.x, y: origin.y, tx: W * 0.5, ty: H * 0.28 });
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      stop(now) {
        active = false;
        if (now) {
          rockets = []; sparks = []; flashes = [];
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          ctx.clearRect(0, 0, W, H);
        }
      },
    };
  })();

  FX.onBurst = () => Sound.pop();

  /* =========================================================
   * Fechas
   * ======================================================= */
  function parseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    if (d > new Date(y, mo, 0).getDate()) return null; // ej. 29/2 en año no bisiesto
    return { y, mo, d };
  }

  function parseTime(str) {
    const m = /^(\d{1,2}):(\d{2})/.exec(str || '');
    if (!m) return { hh: 0, mm: 0 };
    return { hh: clamp(+m[1], 0, 23), mm: clamp(+m[2], 0, 59) };
  }

  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

  // El cumple en un año dado (29/2 → 28/2 en años no bisiestos)
  function occurrence(year, p, t) {
    const d = p.mo === 2 && p.d === 29 && !isLeap(year) ? 28 : p.d;
    return new Date(year, p.mo - 1, d, t.hh, t.mm, 0, 0).getTime();
  }

  // Calcula el próximo cumple. Si hoy es el cumple y ya pasó la hora,
  // devuelve el de hoy (se festeja durante 24 h).
  function computeInfo(s, now = Date.now()) {
    const p = parseDate(s.date);
    const t = parseTime(s.time);
    const exact = occurrence(p.y, p, t);
    let year;

    if (exact > now || now - exact < DAY) {
      year = p.y; // fecha futura (o es hoy): se usa tal cual
    } else {
      year = new Date(now).getFullYear();
      if (now - occurrence(year, p, t) >= DAY) year++;
      else if (now < occurrence(year, p, t) && now - occurrence(year - 1, p, t) < DAY) year--;
    }

    const target = occurrence(year, p, t);
    const age = year - p.y;
    return {
      target,
      prev: occurrence(year - 1, p, t),
      age: age >= 1 && age <= 130 ? age : null,
      name: s.name || '',
      demo: false,
    };
  }

  function describe(info) {
    const t = new Date(info.target);
    const sameYear = t.getFullYear() === new Date().getFullYear();
    const fecha = new Intl.DateTimeFormat('es-UY', {
      weekday: 'long', day: 'numeric', month: 'long',
      ...(sameYear ? {} : { year: 'numeric' }),
    }).format(t).replace(',', '');
    const hora = `${t.getHours() === 1 ? 'a la' : 'a las'} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
    const cuando = `el ${fecha} ${hora}`;
    if (info.name && info.age) return `${info.name} cumple ${info.age} ${cuando}.`;
    if (info.name) return `El cumple de ${info.name} es ${cuando}.`;
    if (info.age) return `Cumple ${info.age} ${cuando}.`;
    return `El cumple es ${cuando}.`;
  }

  function validate(s) {
    if (!s || !s.date) return 'Elegí una fecha.';
    const p = parseDate(s.date);
    if (!p) return 'La fecha no es válida.';
    if (p.y < 1900 || p.y > 2200) return 'Elegí un año entre 1900 y 2200.';
    return '';
  }

  /* =========================================================
   * Guardado y link compartible
   * ======================================================= */
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch { return null; }
  }
  function store(s) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* modo privado */ }
  }
  function shareUrl(s) {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    if (s.name) u.searchParams.set('n', s.name);
    u.searchParams.set('f', s.date);
    if (s.time && s.time !== '00:00') u.searchParams.set('h', s.time);
    return u.toString();
  }
  function setUrl(s) {
    try { history.replaceState(null, '', shareUrl(s)); } catch { /* file:// */ }
  }

  /* =========================================================
   * Pantalla encendida mientras corre la cuenta (si el navegador lo permite)
   * ======================================================= */
  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch { /* no soportado o rechazado */ }
  }
  function releaseAwake() {
    if (wakeLock) wakeLock.release().catch(() => {});
    wakeLock = null;
  }

  /* =========================================================
   * App
   * ======================================================= */
  let saved = null;     // { name, date, time }
  let info = null;      // { target, prev, age, name, demo }
  let timer = 0;
  let lastSec = -1;
  let wasCounting = false;
  let celebrating = false;
  let pendingAlarm = false;

  function show(view) {
    for (const [k, el] of Object.entries(els.views)) el.hidden = k !== view;
    document.body.dataset.view = view;
    if (view !== 'countdown') delete document.body.dataset.final;
  }

  function updateSoundUI() {
    const need = !Sound.ready;
    els.sound.hidden = !need;
    els.partySound.hidden = !need || !pendingAlarm;
    els.note.textContent = need
      ? 'Tocá «Activar sonido» para que la alarma pueda sonar. Dejá esta página abierta.'
      : 'Sonido activado. La alarma suena solo si esta página está abierta.';
  }

  function updateAlarmUI() {
    els.stop.hidden = !(Sound.ringing || pendingAlarm);
    updateSoundUI();
  }

  function begin(next) {
    info = next;
    lastSec = -1;
    wasCounting = false;
    celebrating = false;
    pendingAlarm = false;
    Sound.stopAlarm(true);
    FX.stop(true);
    els.rocket.classList.remove('gone');

    els.who.textContent = info.demo
      ? 'Prueba: faltan'
      : info.name ? `Faltan para el cumple de ${info.name}` : 'Faltan para el cumple';
    els.when.textContent = info.demo
      ? 'Cuando llegue a cero suena la alarma y arrancan los fuegos artificiales.'
      : describe(info);
    els.share.hidden = info.demo;
    els.test.hidden = info.demo;
    updateSoundUI();

    show('countdown');
    clearInterval(timer);
    tick();
    timer = setInterval(tick, 200);
    keepAwake();
  }

  function tick() {
    if (!info) return;
    const now = Date.now();

    // Terminó el día del cumple → cuenta para el año siguiente
    if (!info.demo && saved && now - info.target >= DAY) {
      begin(computeInfo(saved, now));
      return;
    }

    const diff = info.target - now;
    if (diff > 0) {
      renderClock(diff, now);
      wasCounting = true;
      return;
    }
    if (!celebrating) {
      celebrating = true;
      party(wasCounting); // alarma solo si se vio llegar a cero
    }
  }

  function digits(el, str) {
    if (el.dataset.v === str) return;
    el.dataset.v = str;
    el.innerHTML = [...str].map((c) => `<span class="dg">${c}</span>`).join('');
  }

  function renderClock(diff, now) {
    const total = Math.ceil(diff / 1000);
    if (total !== lastSec) {
      lastSec = total;
      const d = Math.floor(total / 86400);
      const h = Math.floor((total % 86400) / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      digits(els.d, String(d));
      digits(els.h, pad(h));
      digits(els.m, pad(m));
      digits(els.s, pad(s));
      document.title = `${d ? d + 'd ' : ''}${pad(h)}:${pad(m)}:${pad(s)} – ${info.name ? 'Cumple de ' + info.name : 'Cumpleaños'}`;
      if (total <= 10) document.body.dataset.final = '';
      else delete document.body.dataset.final;
      if (total <= 5 && wasCounting) Sound.tick();
    }
    const p = clamp((now - info.prev) / (info.target - info.prev), 0, 1);
    els.track.style.setProperty('--p', p.toFixed(5));
  }

  function party(live) {
    const r = els.rocket.getBoundingClientRect();
    const origin = live && r.width ? { x: r.left + r.width / 2, y: r.top + 8 } : null;
    els.rocket.classList.add('gone');

    const title = info.name ? `¡Feliz cumple, ${info.name}!` : '¡Feliz cumpleaños!';
    els.partyTitle.textContent = title;
    els.partySub.textContent = info.demo
      ? 'Esto fue una prueba. Así se va a ver y escuchar cuando llegue el momento.'
      : info.age ? `Hoy cumple ${info.age}.` : 'Hoy es el día.';
    els.back.textContent = info.demo ? 'Volver' : 'Cambiar fecha';
    document.title = title;

    show('party');
    FX.start(origin);

    if (live) {
      if (Sound.ready) Sound.startAlarm();
      else pendingAlarm = true;
    }
    updateAlarmUI();
  }

  function stopParty() {
    Sound.stopAlarm(true);
    pendingAlarm = false;
    FX.stop(true);
  }

  function openSetup(focus) {
    clearInterval(timer);
    info = null;
    stopParty();
    releaseAwake();
    if (saved) {
      els.name.value = saved.name || '';
      els.date.value = saved.date;
      els.time.value = saved.time || '00:00';
    }
    document.title = 'Cuenta regresiva de cumpleaños';
    show('setup');
    if (focus) els.date.focus();
  }

  function startDemo(name) {
    Sound.unlock();
    const now = Date.now();
    begin({ target: now + 10000, prev: now, age: null, name: name || '', demo: true });
  }

  /* ---------- Eventos ---------- */
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    Sound.unlock();
    const s = {
      name: els.name.value.trim().slice(0, 40),
      date: els.date.value,
      time: els.time.value || '00:00',
    };
    const err = validate(s);
    els.error.hidden = !err;
    els.error.textContent = err;
    els.date.setAttribute('aria-invalid', err ? 'true' : 'false');
    if (err) { els.date.focus(); return; }
    saved = s;
    store(s);
    setUrl(s);
    begin(computeInfo(s));
  });

  els.demo.addEventListener('click', () => startDemo(els.name.value.trim() || (saved && saved.name)));
  els.test.addEventListener('click', () => startDemo(info && info.name));
  els.edit.addEventListener('click', () => openSetup(true));

  els.sound.addEventListener('click', () => Sound.unlock());
  els.partySound.addEventListener('click', () => Sound.unlock());

  els.stop.addEventListener('click', () => {
    pendingAlarm = false;
    Sound.stopAlarm(true);
    updateAlarmUI();
    els.back.focus();
  });

  els.back.addEventListener('click', () => {
    stopParty();
    if (info && info.demo && saved) begin(computeInfo(saved));
    else openSetup(true);
  });

  els.share.addEventListener('click', async () => {
    if (!saved) return;
    const url = shareUrl(saved);
    const label = els.share.textContent;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      els.share.textContent = 'Link copiado';
      setTimeout(() => { els.share.textContent = label; }, 2000);
    } catch (err) {
      if (err && err.name === 'AbortError') return; // canceló el menú de compartir
      window.prompt('Copiá este link:', url);
    }
  });

  // Cualquier toque desbloquea el audio; si la alarma estaba esperando, arranca.
  const unlockOnGesture = (e) => {
    if (e.target instanceof Element && e.target.closest('#stop')) pendingAlarm = false;
    if (!Sound.ready) Sound.unlock();
  };
  ['pointerdown', 'pointerup', 'keydown', 'touchend'].forEach((ev) =>
    document.addEventListener(ev, unlockOnGesture, { passive: true }));

  Sound.onchange = () => {
    if (Sound.ready && pendingAlarm) {
      pendingAlarm = false;
      Sound.startAlarm();
      updateAlarmUI();
    }
    updateSoundUI();
  };
  Sound.onend = updateAlarmUI;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && Sound.ringing) els.stop.click();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && info) {
      tick();
      keepAwake();
    }
  });

  /* ---------- Inicio ---------- */
  const q = new URLSearchParams(location.search);
  const fromUrl = q.has('f')
    ? { name: (q.get('n') || '').trim().slice(0, 40), date: q.get('f'), time: q.get('h') || '00:00' }
    : null;
  const stored = load();

  if (fromUrl && !validate(fromUrl)) saved = fromUrl;
  else if (stored && !validate(stored)) saved = stored;

  if (saved) {
    store(saved);
    setUrl(saved);
    els.name.value = saved.name || '';
    els.date.value = saved.date;
    els.time.value = saved.time || '00:00';
    begin(computeInfo(saved));
  } else {
    show('setup');
  }
})();
