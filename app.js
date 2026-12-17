/* ============================================================================
   90 Grados — Precisión en Obra (Híbrida Beta) | app.js
   - Puente window.App90G para estudio.js (Imagina tu Espacio)
   - Temas SVG dinámicos por oficio + conversión Metros / Pulgadas
   - Splash, Onboarding, Bloqueo local (SHA-256 + fallback HTTP + WebAuthn)
   - Piso y Descuadre (Herón, Cosenos, línea maestra SVG, entortado, sim 2 fotos)
   - Plafón y Tablaroca (Algoritmo Anti-Cuchillas, despiece, sim 2 fotos)
   - Muros, Boquillas y Columnas + Medición calibrada en foto
   - Historial persistente, Asistente IA offline ($0) e Informes membretados
   ============================================================================ */
(() => {
  'use strict';

  const KEYS = {
    profile: '90g_profile_v2',
    theme: '90g_theme_v2',
    unit: '90g_unit_v2',
    history: '90g_history_v2',
    sec: '90g_sec_v2',
    onboarded: '90g_onboarded_v2',
    muros: '90g_muros_data_v2'
  };

  const INCH = 0.0254;
  const THEME_LABELS = {
    ingenieria: 'Ingeniería y Trazo · Beta',
    albanileria: 'Albañilería · Beta',
    tablaroca: 'Tablaroca y Plafón · Beta',
    piso: 'Colocación de Piso · Beta'
  };

  const DEFAULT_PROFILE = {
    nombre: '',
    tel: '',
    empresa: '',
    telEmpresa: ''
  };

  const DEFAULT_SEC = {
    lockEnabled: false,
    bioEnabled: false,
    pinHash: '',
    pinLen: 4,
    credId: ''
  };

  const DEFAULT_PISO_QUAD = [
    { x: 0.14, y: 0.56 }, { x: 0.86, y: 0.56 },
    { x: 0.96, y: 0.95 }, { x: 0.04, y: 0.95 }
  ];

  const DEFAULT_PLAF_QUAD = [
    { x: 0.04, y: 0.04 }, { x: 0.96, y: 0.04 },
    { x: 0.84, y: 0.42 }, { x: 0.16, y: 0.42 }
  ];

  const state = {
    profile: loadJSON(KEYS.profile, { ...DEFAULT_PROFILE }),
    theme: localStorage.getItem(KEYS.theme) || 'ingenieria',
    unit: localStorage.getItem(KEYS.unit) || 'm',
    history: loadJSON(KEYS.history, []),
    sec: loadJSON(KEYS.sec, { ...DEFAULT_SEC }),
    murosData: loadJSON(KEYS.muros, { muros: [], vanos: [], cols: [], criterio: 'descontar' }),
    pinEntry: '',
    bioAttempts: 0,
    lastPiso: null,
    lastPlafon: null,
    lastMuros: null,
    lastFotoMuro: null,
    pendingReport: null,
    currentReportText: '',
    logoImg: null,
    pisoSim: {
      areaImg: null,
      tileImg: null,
      quad: cloneQuad(DEFAULT_PISO_QUAD),
      dragIdx: -1
    },
    plafSim: {
      panelImg: null,
      techoImg: null,
      quad: cloneQuad(DEFAULT_PLAF_QUAD),
      dragIdx: -1
    },
    fotoMuro: {
      img: null,
      pts: [] // 0..1: referencia, 2..5: 4 esquinas del muro
    }
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cloneQuad = (q) => q.map((p) => ({ x: p.x, y: p.y }));

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function downloadDataUrl(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `90grados-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function loadImgFromSrc(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }

  function loadFileImg(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => cb(img);
      img.onerror = () => toast('No se pudo leer la imagen.');
      img.src = e.target.result;
    };
    reader.onerror = () => toast('Error al abrir el archivo.');
    reader.readAsDataURL(file);
  }

  function pushHistory(entry) {
    const item = {
      id: entry.id || Date.now(),
      tipo: entry.tipo || 'Cálculo',
      titulo: entry.titulo || 'Registro de obra',
      fecha: entry.fecha || new Date().toLocaleString('es-MX'),
      resumen: entry.resumen || '',
      payload: entry.payload || null
    };
    state.history.unshift(item);
    if (state.history.length > 60) state.history.length = 60;
    saveJSON(KEYS.history, state.history);
    renderHistory();
  }

  // Puente público para estudio.js
  window.App90G = {
    esc,
    toast,
    getProfile: () => ({ ...state.profile }),
    downloadDataUrl,
    loadFileImg,
    pushHistory
  };

  /* -------------------- SHA-256 (WebCrypto + Fallback HTTP) -------------------- */
  function sha256Pure(ascii) {
    function rightRotate(val, amt) { return (val >>> amt) | (val << (32 - amt)); }
    const maxWord = Math.pow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let cand = 2; primeCounter < 64; cand++) {
      if (!isComposite[cand]) {
        for (let i = 0; i < 313; i += cand) isComposite[i] = cand;
        hash[primeCounter] = (Math.pow(cand, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(cand, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ (~e & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function hashPin(pin) {
    const salted = `90grados_salt_v2::${pin}`;
    if (window.crypto && crypto.subtle && window.isSecureContext) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Pure(salted);
  }

  /* -------------------- Temas SVG dinámicos por oficio -------------------- */
  function buildBgSvg(theme) {
    if (theme === 'albanileria') {
      return `<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="p" width="120" height="80" patternUnits="userSpaceOnUse">
        <rect width="120" height="80" fill="none" stroke="#F97316" stroke-width="1"/>
        <path d="M0 40h120M60 0v40M30 40v40M90 40v40" stroke="#FACC15" stroke-width="0.9" fill="none"/>
        <circle cx="15" cy="20" r="2" fill="#F97316"/><path d="M100 10l4 20-8 0z" stroke="#F97316" fill="none"/>
      </pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
    }
    if (theme === 'tablaroca') {
      return `<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="p" width="90" height="90" patternUnits="userSpaceOnUse">
        <path d="M0 0h90v90H0zM45 0v90M0 45h90" stroke="#38BDF8" stroke-width="0.9" fill="none"/>
        <path d="M45 45l12 12M45 45l-12-12" stroke="#F59E0B" stroke-width="0.8"/>
      </pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
    }
    if (theme === 'piso') {
      return `<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="p" width="84" height="84" patternUnits="userSpaceOnUse">
        <rect x="3" y="3" width="78" height="78" fill="none" stroke="#10B981" stroke-width="1"/>
        <path d="M42 0v84M0 42h84" stroke="#10B981" stroke-width="0.5" stroke-dasharray="4 4"/>
        <path d="M42 36v12M36 42h12" stroke="#F59E0B" stroke-width="1.2"/>
      </pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="p" width="100" height="100" patternUnits="userSpaceOnUse">
      <path d="M0 0h100v100H0z" fill="none" stroke="#F59E0B" stroke-width="0.6"/>
      <path d="M20 0v100M40 0v100M60 0v100M80 0v100M0 20h100M0 40h100M0 60h100M0 80h100" stroke="#06B6D4" stroke-width="0.35"/>
      <path d="M0 100L100 0" stroke="#F59E0B" stroke-width="0.6" stroke-dasharray="5 5"/>
    </pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
  }

  function applyTheme(theme) {
    const valid = ['ingenieria', 'albanileria', 'tablaroca', 'piso'].includes(theme) ? theme : 'ingenieria';
    state.theme = valid;
    localStorage.setItem(KEYS.theme, valid);
    document.body.className = `theme-${valid}`;
    const bg = $('dynamic-bg-layer');
    if (bg) bg.innerHTML = buildBgSvg(valid);
    if ($('header-trade-label')) $('header-trade-label').textContent = THEME_LABELS[valid];
    document.querySelectorAll('#theme-selector .theme-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.theme === valid);
    });
  }

  /* -------------------- Unidades Metros / Pulgadas -------------------- */
  const UNIT_INPUT_IDS = [
    'piso-frente', 'piso-fondo', 'piso-izq', 'piso-der', 'piso-d1', 'piso-d2',
    'plaf-frente', 'plaf-fondo', 'plaf-izq', 'plaf-der', 'plaf-d1', 'plaf-d2',
    'muro-largo', 'muro-alto', 'vano-ancho', 'vano-alto',
    'col-alto', 'col-lado-a', 'col-lado-b', 'col-diametro'
  ];

  function toMeters(val) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return 0;
    return state.unit === 'in' ? n * INCH : n;
  }

  function fmtLen(meters) {
    if (state.unit === 'in') return `${(meters / INCH).toFixed(1)} in`;
    return `${meters.toFixed(2)} m`;
  }

  function setUnit(nextUnit, convertInputs = true) {
    const prev = state.unit;
    if (nextUnit !== 'm' && nextUnit !== 'in') return;
    if (convertInputs && prev !== nextUnit) {
      const factor = nextUnit === 'in' ? (1 / INCH) : INCH;
      UNIT_INPUT_IDS.forEach((id) => {
        const el = $(id);
        if (!el || el.value === '') return;
        const n = parseFloat(el.value);
        if (Number.isFinite(n) && n > 0) {
          el.value = (n * factor).toFixed(nextUnit === 'in' ? 1 : 2);
        }
      });
    }
    state.unit = nextUnit;
    localStorage.setItem(KEYS.unit, nextUnit);
    document.querySelectorAll('.unit-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.unit === nextUnit);
    });
    document.querySelectorAll('.unit-label').forEach((s) => { s.textContent = nextUnit; });
    renderMurosSummary();
  }

  /* -------------------- Red Online / Offline -------------------- */
  function updateNetPill() {
    const pill = $('net-pill');
    if (!pill) return;
    const on = navigator.onLine;
    pill.classList.toggle('online', on);
    pill.classList.toggle('offline', !on);
    pill.textContent = on ? '● Online · Híbrida' : '● Offline local';
  }

  /* -------------------- Navegación y Modales -------------------- */
  function showView(viewId) {
    document.querySelectorAll('.module-view').forEach((v) => v.classList.remove('active'));
    const target = $(viewId) || $('view-home');
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (viewId === 'view-estudio' && window.Estudio90G && window.Estudio90G.onOpen) {
      window.Estudio90G.onOpen();
    } else if (viewId === 'view-historial') {
      renderHistory();
    } else if (viewId === 'view-muros') {
      renderMurosLists();
      renderMurosSummary();
    } else if (viewId === 'view-ajustes') {
      fillSettingsForm();
    }
  }

  function openModal(id) { $(id)?.classList.remove('hidden'); }
  function closeModal(id) { $(id)?.classList.add('hidden'); }

  /* -------------------- Onboarding y Bloqueo -------------------- */
  function enterApp() {
    $('splash-screen')?.classList.add('hidden');
    $('onboarding-screen')?.classList.add('hidden');
    $('lock-screen')?.classList.add('hidden');
    $('app-shell')?.classList.remove('hidden');
    showView('view-home');
  }

  function renderPinDots() {
    const box = $('pin-dots');
    if (!box) return;
    const len = state.sec.pinLen || 4;
    let html = '';
    for (let i = 0; i < len; i++) {
      html += `<span class="pin-dot ${i < state.pinEntry.length ? 'filled' : ''}"></span>`;
    }
    box.innerHTML = html;
  }

  function openLockScreen() {
    $('splash-screen')?.classList.add('hidden');
    $('app-shell')?.classList.add('hidden');
    $('lock-screen')?.classList.remove('hidden');
    state.pinEntry = '';
    state.bioAttempts = 0;
    renderPinDots();

    const useBio = state.sec.bioEnabled && !!state.sec.credId && !!window.PublicKeyCredential;
    $('biometric-box')?.classList.toggle('hidden', !useBio);
    $('pin-pad-box')?.classList.toggle('hidden', useBio);
    if ($('lock-status')) {
      $('lock-status').textContent = useBio ? 'Usa tu Huella / FaceID o cambia a PIN' : 'Ingresa tu PIN de seguridad';
    }
  }

  async function tryBiometric() {
    if (!window.PublicKeyCredential || !state.sec.credId) return false;
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const rawId = Uint8Array.from(atob(state.sec.credId), (c) => c.charCodeAt(0));
      const res = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ id: rawId, type: 'public-key' }],
          userVerification: 'preferred',
          timeout: 60000
        }
      });
      if (res) { enterApp(); return true; }
    } catch {
      state.bioAttempts++;
      if ($('bio-attempts-text')) $('bio-attempts-text').textContent = `Intento fallido (${state.bioAttempts}/3)`;
      if (state.bioAttempts >= 3) {
        $('biometric-box')?.classList.add('hidden');
        $('pin-pad-box')?.classList.remove('hidden');
        if ($('lock-status')) $('lock-status').textContent = 'Usa tu PIN de respaldo';
      }
    }
    return false;
  }

  async function verifyPin() {
    if (state.pinEntry.length < 4) {
      if ($('lock-status')) $('lock-status').textContent = 'Ingresa mínimo 4 dígitos.';
      return;
    }
    const h = await hashPin(state.pinEntry);
    if (h === state.sec.pinHash) {
      state.pinEntry = '';
      enterApp();
    } else {
      state.pinEntry = '';
      renderPinDots();
      if ($('lock-status')) $('lock-status').textContent = 'PIN incorrecto. Intenta de nuevo.';
    }
  }

  /* -------------------- Geometría Común (Herón + Cosenos + SVG) -------------------- */
  function heronArea(s1, s2, s3) {
    if (s1 + s2 <= s3 || s1 + s3 <= s2 || s2 + s3 <= s1) return NaN;
    const p = (s1 + s2 + s3) / 2;
    return Math.sqrt(Math.max(0, p * (p - s1) * (p - s2) * (p - s3)));
  }

  function angleDeg(adj1, adj2, opp) {
    const c = clamp((adj1 * adj1 + adj2 * adj2 - opp * opp) / (2 * adj1 * adj2), -1, 1);
    return (Math.acos(c) * 180) / Math.PI;
  }

  function solveQuad(a, b, c, d, d1, d2) {
    if ([a, b, c, d, d1, d2].some((n) => !Number.isFinite(n) || n <= 0)) {
      return { ok: false, msg: 'Ingresa valores positivos en los 4 lados y 2 diagonales.' };
    }
    const a1 = heronArea(a, b, d1);
    const a2 = heronArea(c, d, d1);
    const a3 = heronArea(a, d, d2);
    const a4 = heronArea(b, c, d2);
    const valid1 = Number.isFinite(a1) && Number.isFinite(a2);
    const valid2 = Number.isFinite(a3) && Number.isFinite(a4);
    if (!valid1 && !valid2) {
      return { ok: false, msg: 'Las medidas no cierran geométricamente (revisa lados y diagonales).' };
    }
    const area = (valid1 && valid2) ? ((a1 + a2 + a3 + a4) / 2) : (valid1 ? (a1 + a2) : (a3 + a4));
    const perim = a + b + c + d;
    const descCm = Math.abs(d1 - d2) * 100;

    const angs = [
      { label: 'Frente-Izq', deg: angleDeg(a, d, d2) },
      { label: 'Frente-Der', deg: angleDeg(a, b, d1) },
      { label: 'Fondo-Der', deg: angleDeg(b, c, d2) },
      { label: 'Fondo-Izq', deg: angleDeg(c, d, d1) }
    ];
    let worstIdx = 0;
    let maxDev = 0;
    angs.forEach((ang, idx) => {
      const dev = Math.abs(ang.deg - 90);
      if (dev > maxDev) { maxDev = dev; worstIdx = idx; }
    });

    // Coordenadas reales (P0=(0,0), P1=(a,0))
    const p0 = { x: 0, y: 0 };
    const p1 = { x: a, y: 0 };
    const x2 = (d1 * d1 - b * b + a * a) / (2 * a);
    const y2 = Math.sqrt(Math.max(0.01, d1 * d1 - x2 * x2));
    const p2 = { x: x2, y: y2 };
    const x3 = (d * d - d2 * d2 + a * a) / (2 * a);
    const y3 = Math.sqrt(Math.max(0.01, d * d - x3 * x3));
    const p3 = { x: x3, y: y3 };

    return {
      ok: true, a, b, c, d, d1, d2, area, perim, descCm,
      angs, worstIdx, maxDev, pts: [p0, p1, p2, p3],
      avgW: (a + c) / 2, avgL: (b + d) / 2
    };
  }

  function renderQuadPlanSVG(q) {
    const W = 520, H = 330, pad = 48;
    const idealW = q.avgW, idealL = q.avgL;
    const allX = [...q.pts.map((p) => p.x), 0, idealW];
    const allY = [...q.pts.map((p) => p.y), 0, idealL];
    const minX = Math.min(...allX), maxX = Math.max(...allX);
    const minY = Math.min(...allY), maxY = Math.max(...allY);
    const sc = Math.min((W - pad * 2) / Math.max(0.1, maxX - minX), (H - pad * 2) / Math.max(0.1, maxY - minY));
    const ox = (W - (maxX - minX) * sc) / 2 - minX * sc;
    const oy = (H - (maxY - minY) * sc) / 2 - minY * sc;
    const sx = (x) => (x * sc + ox).toFixed(1);
    const sy = (y) => (H - (y * sc + oy)).toFixed(1);

    const realPoly = q.pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
    const idealPoly = `${sx(0)},${sy(0)} ${sx(idealW)},${sy(0)} ${sx(idealW)},${sy(idealL)} ${sx(0)},${sy(idealL)}`;
    const wc = q.pts[q.worstIdx];

    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="background:#0B1220">
      <defs><pattern id="gp" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="1"/></pattern></defs>
      <rect width="${W}" height="${H}" fill="url(#gp)"/>
      <polygon points="${idealPoly}" fill="rgba(6,182,212,0.08)" stroke="#06B6D4" stroke-width="2" stroke-dasharray="6 4"/>
      <polygon points="${realPoly}" fill="rgba(249,115,22,0.12)" stroke="#F97316" stroke-width="2.5"/>
      <line x1="${sx(q.pts[0].x)}" y1="${sy(q.pts[0].y)}" x2="${sx(q.pts[2].x)}" y2="${sy(q.pts[2].y)}" stroke="rgba(245,158,11,0.55)" stroke-width="1.3" stroke-dasharray="4 4"/>
      <line x1="${sx(q.pts[1].x)}" y1="${sy(q.pts[1].y)}" x2="${sx(q.pts[3].x)}" y2="${sy(q.pts[3].y)}" stroke="rgba(245,158,11,0.55)" stroke-width="1.3" stroke-dasharray="4 4"/>
      <line x1="${sx(idealW / 2)}" y1="${sy(0) + 12}" x2="${sx(idealW / 2)}" y2="${sy(idealL) - 12}" stroke="#10B981" stroke-width="2" stroke-dasharray="7 4"/>
      <text x="${sx(idealW / 2)}" y="${sy(idealL) - 16}" fill="#6EE7B7" font-size="10" font-weight="700" text-anchor="middle">Hilo maestro</text>
      <circle cx="${sx(wc.x)}" cy="${sy(wc.y)}" r="8" fill="rgba(239,68,68,0.3)" stroke="#EF4444" stroke-width="2"/>
      ${q.pts.map((p, i) => `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="4" fill="${i === q.worstIdx ? '#EF4444' : '#F8FAFC'}"/>`).join('')}
      <text x="${sx((q.pts[0].x + q.pts[1].x) / 2)}" y="${+sy(0) + 18}" fill="#F8FAFC" font-size="11" font-weight="700" text-anchor="middle">Frente ${fmtLen(q.a)}</text>
      <text x="${sx((q.pts[2].x + q.pts[3].x) / 2)}" y="${+sy((q.pts[2].y + q.pts[3].y) / 2) - 10}" fill="#F8FAFC" font-size="11" font-weight="700" text-anchor="middle">Fondo ${fmtLen(q.c)}</text>
      <text x="${+sx(q.pts[0].x) - 10}" y="${sy(q.d / 2)}" fill="#FCD34D" font-size="10" text-anchor="end">${fmtLen(q.d)}</text>
      <text x="${+sx(Math.max(q.pts[1].x, q.pts[2].x)) + 10}" y="${sy(q.b / 2)}" fill="#FCD34D" font-size="10" text-anchor="start">${fmtLen(q.b)}</text>
      <text x="${W / 2}" y="${H - 8}" fill="#94A3B8" font-size="10" text-anchor="middle">D1: ${fmtLen(q.d1)} · D2: ${fmtLen(q.d2)} · Descuadre: ${q.descCm.toFixed(1)} cm · Crítica: ${q.angs[q.worstIdx].label} (${q.angs[q.worstIdx].deg.toFixed(1)}°)</text>
    </svg>`;
  }

  /* -------------------- Módulo: Piso y Descuadre -------------------- */
  function calcPiso(saveHist = true) {
    const a = toMeters($('piso-frente')?.value);
    const c = toMeters($('piso-fondo')?.value);
    const d = toMeters($('piso-izq')?.value);
    const b = toMeters($('piso-der')?.value);
    const d1 = toMeters($('piso-d1')?.value);
    const d2 = toMeters($('piso-d2')?.value);
    const q = solveQuad(a, b, c, d, d1, d2);

    const wrap = $('piso-results-wrap');
    if (!q.ok) {
      wrap?.classList.remove('hidden');
      const alertBox = $('piso-alert-box');
      if (alertBox) { alertBox.className = 'status-banner status-crit'; alertBox.textContent = q.msg; }
      return;
    }

    const fmt = $('piso-formato')?.value || '60x60';
    let pw = 0.6, pl = 0.6, fmtLabel = '60 × 60 cm';
    if (fmt === '45x45') { pw = 0.45; pl = 0.45; fmtLabel = '45 × 45 cm'; }
    else if (fmt === '33x33') { pw = 0.33; pl = 0.33; fmtLabel = '33 × 33 cm'; }
    else if (fmt === '20x120') { pw = 0.20; pl = 1.20; fmtLabel = '20 × 120 cm (duela)'; }
    else if (fmt === 'custom') {
      pw = Math.max(0.05, (parseFloat($('piso-custom-w')?.value) || 60) / 100);
      pl = Math.max(0.05, (parseFloat($('piso-custom-l')?.value) || 60) / 100);
      fmtLabel = `${(pw * 100).toFixed(0)} × ${(pl * 100).toFixed(0)} cm`;
    }

    const wastePct = q.descCm > 2.5 ? 0.15 : 0.10;
    const areaTotal = q.area * (1 + wastePct);
    const pieceArea = pw * pl;
    const piezas = Math.ceil(areaTotal / pieceArea);

    const cajaIn = parseFloat($('piso-caja-m2')?.value);
    const stdBox = { '60x60': 1.44, '45x45': 1.62, '33x33': 1.50, '20x120': 1.20 }[fmt] || 1.44;
    const cajaM2 = Number.isFinite(cajaIn) && cajaIn > 0 ? cajaIn : stdBox;
    const cajas = Math.ceil(areaTotal / cajaM2);

    const puertas = Math.max(0, parseFloat($('piso-puertas')?.value) || 0);
    const zocloMl = Math.max(0, q.perim - puertas) * 1.10;
    const desnivelCm = Math.max(0, parseFloat($('piso-desnivel')?.value) || 0);

    const bultosPeg = Math.ceil((q.area * (pw >= 0.6 || pl >= 0.6 ? 6.0 : 5.0)) / 20);
    const boqKg = Math.ceil(q.area * 0.35);
    const crucetas = Math.ceil(piezas * 4);

    let entortadoHtml = '';
    let entortadoTxt = '';
    if (desnivelCm > 0) {
      const espM = (desnivelCm / 2) / 100;
      const vol = q.area * espM;
      const cem = Math.ceil(vol * 6.5);
      const arena = (vol * 1.05).toFixed(2);
      entortadoTxt = `Entortado medio (${(desnivelCm / 2).toFixed(1)} cm): ${cem} bultos cemento (50 kg) + ${arena} m³ arena`;
      entortadoHtml = `<li><strong>Entortado / nivelación (${(desnivelCm / 2).toFixed(1)} cm prom.):</strong> ${vol.toFixed(2)} m³ · ${cem} bultos cemento 50 kg y ${arena} m³ arena.</li>`;
    }

    let statusClass = 'status-ok';
    let dictamen = `Cuadratura óptima (${q.descCm.toFixed(1)} cm entre diagonales). Desperdicio sugerido: ${(wastePct * 100).toFixed(0)}%.`;
    if (q.descCm > 3.0) {
      statusClass = 'status-crit';
      dictamen = `Descuadre severo (${q.descCm.toFixed(1)} cm). Esquina crítica: ${q.angs[q.worstIdx].label} (${q.angs[q.worstIdx].deg.toFixed(1)}°). Traza escuadra maestra 3-4-5, arranca centrado y manda los cortes al muro menos visible. Desperdicio ajustado a 15%.`;
    } else if (q.descCm > 1.0) {
      statusClass = 'status-warn';
      dictamen = `Descuadre moderado (${q.descCm.toFixed(1)} cm). Esquina crítica: ${q.angs[q.worstIdx].label} (${q.angs[q.worstIdx].deg.toFixed(1)}°). Centra hilo maestro para repartir la variación y ocultarla bajo el zoclo.`;
    }

    wrap?.classList.remove('hidden');
    const ab = $('piso-alert-box');
    if (ab) { ab.className = `status-banner ${statusClass}`; ab.textContent = dictamen; }

    $('piso-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área real</span><span class="m-val">${q.area.toFixed(2)} m²</span></div>
      <div class="metric-item ${q.descCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre D1−D2</span><span class="m-val">${q.descCm.toFixed(1)} cm</span></div>
      <div class="metric-item"><span class="m-label">Área + ${(wastePct * 100).toFixed(0)}% desp.</span><span class="m-val">${areaTotal.toFixed(2)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">Piezas (${fmtLabel})</span><span class="m-val">${piezas} pzas</span></div>
      <div class="metric-item"><span class="m-label">Cajas (${cajaM2.toFixed(2)} m²)</span><span class="m-val">${cajas} cajas</span></div>
      <div class="metric-item"><span class="m-label">Zoclo (+10%)</span><span class="m-val">${zocloMl.toFixed(1)} ml</span></div>`;

    $('piso-extra-notes').innerHTML = `
      <p><strong>Ángulos por esquina:</strong> ${q.angs.map((an) => `${an.label}: ${an.deg.toFixed(1)}°`).join(' · ')}</p>
      <ul>
        <li><strong>Adhesivo / pegazulejo:</strong> ${bultosPeg} bultos de 20 kg (${pw >= 0.6 || pl >= 0.6 ? 'llana dentada 10-12 mm / doble encolado' : 'consumo estándar ~5 kg/m²'}).</li>
        <li><strong>Boquilla / emboquillador:</strong> ~${boqKg} kg · <strong>Crucetas:</strong> ~${crucetas} pzas.</li>
        <li><strong>Perímetro neto (sin puertas):</strong> ${Math.max(0, q.perim - puertas).toFixed(2)} ml.</li>
        ${entortadoHtml}
      </ul>`;

    const svg = renderQuadPlanSVG(q);
    $('piso-svg-container').innerHTML = svg;

    state.lastPiso = {
      title: `Cálculo de Piso (${fmtLabel})`,
      area: q.area, descCm: q.descCm, wastePct, areaTotal, piezas, cajas, cajaM2,
      zocloMl, bultosPeg, boqKg, crucetas, fmtLabel, dictamen, entortadoTxt, svg,
      rows: [
        ['Formato seleccionado', fmtLabel],
        ['Medidas capturadas', `Frente ${fmtLen(a)} · Fondo ${fmtLen(c)} · Izq ${fmtLen(d)} · Der ${fmtLen(b)}`],
        ['Diagonales / Descuadre', `D1 ${fmtLen(d1)} · D2 ${fmtLen(d2)} · Diferencia: ${q.descCm.toFixed(1)} cm`],
        ['Esquina crítica', `${q.angs[q.worstIdx].label} (${q.angs[q.worstIdx].deg.toFixed(1)}°)`],
        ['Área real / Con desperdicio', `${q.area.toFixed(2)} m² / ${areaTotal.toFixed(2)} m² (+${(wastePct * 100).toFixed(0)}%)`],
        ['Piezas y cajas', `${piezas} piezas · ${cajas} cajas (${cajaM2.toFixed(2)} m²/caja)`],
        ['Adhesivo y boquilla', `${bultosPeg} bultos pegazulejo (20 kg) · ~${boqKg} kg boquilla · ~${crucetas} crucetas`],
        ['Zoclo estimado', `${zocloMl.toFixed(1)} ml (incluye +10%)`]
      ]
    };
    if (entortadoTxt) state.lastPiso.rows.push(['Nivelación / Entortado', entortadoTxt]);

    if (saveHist) {
      pushHistory({
        tipo: 'Piso y Descuadre',
        titulo: `${fmtLabel} · ${q.area.toFixed(2)} m²`,
        resumen: `Descuadre ${q.descCm.toFixed(1)} cm · ${piezas} pzas (${cajas} cajas) · ${bultosPeg} bultos pegazulejo`,
        payload: {
          mod: 'piso',
          inputs: {
            frente: a, fondo: c, izq: d, der: b, d1, d2,
            formato: fmt, customW: $('piso-custom-w')?.value, customL: $('piso-custom-l')?.value,
            cajaM2: $('piso-caja-m2')?.value, puertas: $('piso-puertas')?.value, desnivel: $('piso-desnivel')?.value
          }
        }
      });
    }
  }

  /* -------------------- Módulo: Plafón y Tablaroca (Anti-Cuchillas) -------------------- */
  function calcGridAxis(dim, mod) {
    const half = dim / 2;
    const remA = half % mod;
    const cutA = remA < 1e-4 ? mod : remA;
    const innerB = half - mod / 2;
    let cutB = half;
    if (innerB > 1e-4) {
      const remB = innerB % mod;
      cutB = remB < 1e-4 ? mod : remB;
    }
    const useB = cutB > cutA + 1e-4;
    const edgeCut = useB ? cutB : cutA;
    const segs = [];
    if (dim <= mod) {
      segs.push([0, dim]);
    } else {
      let cur = 0;
      if (edgeCut < mod - 1e-4) { segs.push([0, edgeCut]); cur = edgeCut; }
      while (cur < dim - 1e-4) {
        const next = Math.min(dim, cur + mod);
        segs.push([cur, next]);
        cur = next;
      }
    }
    return {
      dim, mod, edgeCut, count: segs.length, segs,
      offsetMode: useB ? 'Eje al centro del módulo (½ desp.)' : 'Eje sobre junta',
      isCuchilla: edgeCut < 0.15
    };
  }

  function renderPlafonSVG(axX, axY, sistema) {
    const W = 520, H = 330, pad = 44;
    const sc = Math.min((W - pad * 2) / Math.max(0.1, axX.dim), (H - pad * 2) / Math.max(0.1, axY.dim));
    const ox = (W - axX.dim * sc) / 2;
    const oy = (H - axY.dim * sc) / 2;
    let rects = '';
    axX.segs.forEach(([x0, x1]) => {
      axY.segs.forEach(([y0, y1]) => {
        const isEdge = (x1 - x0 < axX.mod - 0.01) || (y1 - y0 < axY.mod - 0.01);
        const isTiny = (x1 - x0 < 0.15) || (y1 - y0 < 0.15);
        const fill = isTiny ? 'rgba(239,68,68,0.28)' : isEdge ? 'rgba(245,158,11,0.16)' : 'rgba(56,189,248,0.12)';
        const stroke = isTiny ? '#EF4444' : '#38BDF8';
        rects += `<rect x="${(ox + x0 * sc).toFixed(1)}" y="${(oy + y0 * sc).toFixed(1)}" width="${((x1 - x0) * sc).toFixed(1)}" height="${((y1 - y0) * sc).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
      });
    });
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="background:#0B1220">
      ${rects}
      <line x1="${W / 2}" y1="${oy - 10}" x2="${W / 2}" y2="${oy + axY.dim * sc + 10}" stroke="#10B981" stroke-width="1.8" stroke-dasharray="6 4"/>
      <line x1="${ox - 10}" y1="${H / 2}" x2="${ox + axX.dim * sc + 10}" y2="${H / 2}" stroke="#10B981" stroke-width="1.8" stroke-dasharray="6 4"/>
      <text x="${W / 2}" y="${oy - 14}" fill="#7DD3FC" font-size="10" font-weight="700" text-anchor="middle">${sistema === 'reticular' ? 'Retícula 61×61' : 'Modulación Hojas'} · ${axX.count} col · Borde: ${(axX.edgeCut * 100).toFixed(1)} cm</text>
      <text x="${W / 2}" y="${H - 10}" fill="#94A3B8" font-size="10" text-anchor="middle">Largo: ${fmtLen(axX.dim)} × Ancho: ${fmtLen(axY.dim)} · ${axY.count} filas · Borde Y: ${(axY.edgeCut * 100).toFixed(1)} cm</text>
    </svg>`;
  }

  function calcPlafon(saveHist = true) {
    const a = toMeters($('plaf-frente')?.value);
    const c = toMeters($('plaf-fondo')?.value);
    const d = toMeters($('plaf-izq')?.value);
    const b = toMeters($('plaf-der')?.value);
    const d1 = toMeters($('plaf-d1')?.value);
    const d2 = toMeters($('plaf-d2')?.value);
    const q = solveQuad(a, b, c, d, d1, d2);

    const wrap = $('plafon-results-wrap');
    if (!q.ok) {
      wrap?.classList.remove('hidden');
      const ab = $('plafon-alert-box');
      if (ab) { ab.className = 'status-banner status-crit'; ab.textContent = q.msg; }
      return;
    }

    const sistema = $('plaf-sistema')?.value || 'reticular';
    const bastidor = parseFloat($('plaf-bastidor')?.value) || 0.61;
    const modX = sistema === 'reticular' ? 0.61 : 1.22;
    const modY = sistema === 'reticular' ? 0.61 : 2.44;
    const axX = calcGridAxis(q.avgW, modX);
    const axY = calcGridAxis(q.avgL, modY);
    const areaDesp = q.area * 1.10;

    let itemsHtml = '';
    let metricsHtml = '';
    let rows = [];

    if (sistema === 'reticular') {
      const placas = Math.ceil(areaDesp / (0.61 * 0.61));
      const angPerim = Math.ceil((q.perim / 3.05) * 1.05);
      const teesPrin = Math.ceil((Math.ceil(q.avgL / 1.22) * q.avgW) / 3.66);
      const teesSec = Math.ceil(placas * 0.92);
      const teesTer = Math.ceil(placas * 0.85);
      const colgantes = Math.ceil(q.area / (1.22 * 1.22));
      metricsHtml = `
        <div class="metric-item highlight"><span class="m-label">Área de techo</span><span class="m-val">${q.area.toFixed(2)} m²</span></div>
        <div class="metric-item highlight"><span class="m-label">Placas 61×61 (+10%)</span><span class="m-val">${placas} pzas</span></div>
        <div class="metric-item ${axX.isCuchilla || axY.isCuchilla ? 'danger' : ''}"><span class="m-label">Corte borde X / Y</span><span class="m-val">${(axX.edgeCut * 100).toFixed(0)} / ${(axY.edgeCut * 100).toFixed(0)} cm</span></div>
        <div class="metric-item"><span class="m-label">Ángulo perimetral</span><span class="m-val">${angPerim} pzas</span></div>
        <div class="metric-item"><span class="m-label">Tee principal 3.66 m</span><span class="m-val">${teesPrin} pzas</span></div>
        <div class="metric-item"><span class="m-label">Colgantes (@ 1.22 m)</span><span class="m-val">${colgantes} pts</span></div>`;
      itemsHtml = `<ul>
        <li><strong>Eje X (${axX.offsetMode}):</strong> ${axX.count} módulos, cortes laterales de ${(axX.edgeCut * 100).toFixed(1)} cm.</li>
        <li><strong>Eje Y (${axY.offsetMode}):</strong> ${axY.count} módulos, cortes laterales de ${(axY.edgeCut * 100).toFixed(1)} cm.</li>
        <li><strong>Suspensión:</strong> ${teesPrin} Tee principal (3.66 m), ~${teesSec} Tee secundaria (1.22 m), ~${teesTer} Tee terciaria (0.61 m).</li>
        <li><strong>Fijación:</strong> ${colgantes} colgantes (alambre galv. cal. 12 + clavos / taquetes) y ${angPerim} ángulos de 3.05 m.</li>
      </ul>`;
      rows = [
        ['Sistema', 'Plafón Reticular Modular (61 × 61 cm)'],
        ['Área / Descuadre', `${q.area.toFixed(2)} m² · ${q.descCm.toFixed(1)} cm entre diagonales`],
        ['Ejes anti-cuchillas', `X: ${axX.offsetMode} (${(axX.edgeCut * 100).toFixed(1)} cm) · Y: ${axY.offsetMode} (${(axY.edgeCut * 100).toFixed(1)} cm)`],
        ['Placas 61×61 (+10%)', `${placas} piezas`],
        ['Estructura', `${angPerim} ángulos 3.05 m · ${teesPrin} Tee 3.66 m · ~${teesSec} Tee 1.22 m · ~${teesTer} Tee 0.61 m`],
        ['Colgantes / Anclaje', `${colgantes} puntos @ 1.22 × 1.22 m`]
      ];
    } else {
      const hojas = Math.ceil(areaDesp / (1.22 * 2.44));
      const canalAmarre = Math.ceil((q.perim / 3.05) * 1.05);
      const canalListon = Math.ceil(((Math.ceil(q.avgL / bastidor) + 1) * q.avgW) / 3.05);
      const canaletaCarga = Math.ceil(((Math.ceil(q.avgW / 1.22) + 1) * q.avgL) / 3.05);
      const colgantes = Math.ceil(q.area / (1.22 * 1.22));
      const tornPanel = hojas * 32;
      const cintaMl = Math.ceil(hojas * 3.8);
      const cubetas = Math.max(1, Math.ceil(q.area / 32));
      metricsHtml = `
        <div class="metric-item highlight"><span class="m-label">Área de techo</span><span class="m-val">${q.area.toFixed(2)} m²</span></div>
        <div class="metric-item highlight"><span class="m-label">Hojas 1.22×2.44</span><span class="m-val">${hojas} hojas</span></div>
        <div class="metric-item"><span class="m-label">Canal listón 3.05 m</span><span class="m-val">${canalListon} pzas</span></div>
        <div class="metric-item"><span class="m-label">Canaleta carga 3.05 m</span><span class="m-val">${canaletaCarga} pzas</span></div>
        <div class="metric-item"><span class="m-label">Canal amarre 3.05 m</span><span class="m-val">${canalAmarre} pzas</span></div>
        <div class="metric-item"><span class="m-label">Redimix / Compuesto</span><span class="m-val">${cubetas} cubeta(s)</span></div>`;
      itemsHtml = `<ul>
        <li><strong>Separación bastidor:</strong> @ ${(bastidor * 100).toFixed(1)} cm · ${colgantes} colgantes (alambre/varilla).</li>
        <li><strong>Tornillería:</strong> ~${tornPanel} pijas p/tablaroca 1" (32/hoja) + ~150 pijas framer/tek.</li>
        <li><strong>Tratamiento de juntas:</strong> ~${cintaMl} ml cinta de papel o malla · ${cubetas} cubeta(s) compuesto (21.8 kg).</li>
        <li><strong>Modulación hoja:</strong> X (${axX.offsetMode}): ${(axX.edgeCut * 100).toFixed(1)} cm · Y: ${(axY.edgeCut * 100).toFixed(1)} cm.</li>
      </ul>`;
      rows = [
        ['Sistema', `Tablaroca Placa Corrida (1.22 × 2.44 m · bastidor @ ${(bastidor * 100).toFixed(1)} cm)`],
        ['Área / Descuadre', `${q.area.toFixed(2)} m² · ${q.descCm.toFixed(1)} cm entre diagonales`],
        ['Hojas 1.22×2.44 (+10%)', `${hojas} hojas`],
        ['Estructura metálica', `${canalAmarre} canal amarre · ${canalListon} canal listón · ${canaletaCarga} canaleta carga (tramos 3.05 m)`],
        ['Acabado juntas', `~${cintaMl} ml cinta · ${cubetas} cubeta(s) compuesto · ~${tornPanel} tornillos 1"`],
        ['Colgantes', `${colgantes} puntos @ 1.22 × 1.22 m`]
      ];
    }

    const cuchilla = axX.isCuchilla || axY.isCuchilla;
    const dictamen = cuchilla
      ? `Atención: aún desplazando ½ módulo, algún corte queda menor a 15 cm (${(Math.min(axX.edgeCut, axY.edgeCut) * 100).toFixed(1)} cm). Verifica cenefa o cajillo perimetral para evitar cuchillas.`
      : `Modulación Anti-Cuchillas aprobada. Cortes perimetrales equilibrados: X = ${(axX.edgeCut * 100).toFixed(1)} cm, Y = ${(axY.edgeCut * 100).toFixed(1)} cm. Descuadre: ${q.descCm.toFixed(1)} cm.`;

    wrap?.classList.remove('hidden');
    const ab = $('plafon-alert-box');
    if (ab) { ab.className = `status-banner ${cuchilla ? 'status-warn' : 'status-ok'}`; ab.textContent = dictamen; }
    $('plafon-metrics-grid').innerHTML = metricsHtml;
    $('plafon-materials-list').innerHTML = itemsHtml;
    const svg = renderPlafonSVG(axX, axY, sistema);
    $('plafon-svg-container').innerHTML = svg;

    state.lastPlafon = {
      title: sistema === 'reticular' ? 'Plafón Reticular 61×61' : 'Plafón Tablaroca 1.22×2.44',
      area: q.area, descCm: q.descCm, dictamen, svg, rows
    };

    if (saveHist) {
      pushHistory({
        tipo: 'Plafón y Tablaroca',
        titulo: `${state.lastPlafon.title} · ${q.area.toFixed(2)} m²`,
        resumen: `Descuadre ${q.descCm.toFixed(1)} cm · Bordes ${(axX.edgeCut * 100).toFixed(0)} / ${(axY.edgeCut * 100).toFixed(0)} cm`,
        payload: {
          mod: 'plafon',
          inputs: { frente: a, fondo: c, izq: d, der: b, d1, d2, sistema, bastidor: String(bastidor) }
        }
      });
    }
  }

  /* -------------------- Módulo: Muros, Boquillas y Columnas -------------------- */
  function saveMuros() { saveJSON(KEYS.muros, state.murosData); }

  function renderMurosLists() {
    const lm = $('lista-muros'), lv = $('lista-vanos'), lc = $('lista-cols');
    if (lm) {
      lm.innerHTML = state.murosData.muros.map((m, i) => `
        <div class="item-chip">
          <span><strong>${esc(m.nombre)}</strong> — ${fmtLen(m.largo)} × ${fmtLen(m.alto)} = ${(m.largo * m.alto).toFixed(2)} m²</span>
          <button type="button" data-del-muro="${i}">Quitar</button>
        </div>`).join('');
      lm.querySelectorAll('[data-del-muro]').forEach((b) => {
        b.onclick = () => { state.murosData.muros.splice(+b.dataset.delMuro, 1); saveMuros(); renderMurosLists(); renderMurosSummary(); };
      });
    }
    if (lv) {
      lv.innerHTML = state.murosData.vanos.map((v, i) => {
        const area = v.ancho * v.alto * v.cant;
        const ml = (v.tipo === 'ventana' ? 2 * (v.ancho + v.alto) : (v.ancho + 2 * v.alto)) * v.cant;
        return `<div class="item-chip">
          <span><strong>${esc(v.nombre)}</strong> (${v.tipo}, ×${v.cant}) — ${area.toFixed(2)} m² · Boq: ${ml.toFixed(2)} ml</span>
          <button type="button" data-del-vano="${i}">Quitar</button>
        </div>`;
      }).join('');
      lv.querySelectorAll('[data-del-vano]').forEach((b) => {
        b.onclick = () => { state.murosData.vanos.splice(+b.dataset.delVano, 1); saveMuros(); renderMurosLists(); renderMurosSummary(); };
      });
    }
    if (lc) {
      lc.innerHTML = state.murosData.cols.map((co, i) => {
        const area = co.tipo === 'redonda'
          ? Math.PI * co.diam * co.alto * co.cant
          : 2 * (co.ladoA + co.ladoB) * co.alto * co.cant;
        const desc = co.tipo === 'redonda' ? `Ø ${fmtLen(co.diam)} × h ${fmtLen(co.alto)}` : `${fmtLen(co.ladoA)}×${fmtLen(co.ladoB)} × h ${fmtLen(co.alto)}`;
        return `<div class="item-chip">
          <span><strong>Col. ${co.tipo}</strong> (×${co.cant}) — ${desc} = ${area.toFixed(2)} m²</span>
          <button type="button" data-del-col="${i}">Quitar</button>
        </div>`;
      }).join('');
      lc.querySelectorAll('[data-del-col]').forEach((b) => {
        b.onclick = () => { state.murosData.cols.splice(+b.dataset.delCol, 1); saveMuros(); renderMurosLists(); renderMurosSummary(); };
      });
    }
  }

  function renderMurosSummary() {
    const grid = $('muros-metrics-grid'), yields = $('muros-yields');
    if (!grid || !yields) return;

    const crit = state.murosData.criterio || 'descontar';
    const sumarCols = $('col-sumar-acabado') ? $('col-sumar-acabado').checked : true;

    const gross = state.murosData.muros.reduce((s, m) => s + m.largo * m.alto, 0);
    const vanosArea = state.murosData.vanos.reduce((s, v) => s + v.ancho * v.alto * v.cant, 0);
    const boqMl = state.murosData.vanos.reduce((s, v) => {
      return s + (v.tipo === 'ventana' ? 2 * (v.ancho + v.alto) : (v.ancho + 2 * v.alto)) * v.cant;
    }, 0);
    const colsArea = state.murosData.cols.reduce((s, co) => {
      return s + (co.tipo === 'redonda' ? Math.PI * co.diam * co.alto : 2 * (co.ladoA + co.ladoB) * co.alto) * co.cant;
    }, 0);

    const netBase = crit === 'descontar' ? Math.max(0, gross - vanosArea) : gross;
    const totalM2 = netBase + (sumarCols ? colsArea : 0);

    const pintL = Math.ceil(totalM2 / 5); // 2 manos aprox.
    const sellL = Math.ceil(totalM2 / 11);
    const yesoB = Math.ceil(totalM2 / 6);
    const estucoB = Math.ceil(totalM2 / 11);
    const hojasTR = Math.ceil((totalM2 * 1.10) / (1.22 * 2.44));
    const esquineros = Math.ceil(boqMl / 3.05);

    grid.innerHTML = `
      <div class="metric-item"><span class="m-label">Muros brutos</span><span class="m-val">${gross.toFixed(2)} m²</span></div>
      <div class="metric-item"><span class="m-label">Vanos (desc.)</span><span class="m-val">${vanosArea.toFixed(2)} m²</span></div>
      <div class="metric-item"><span class="m-label">Columnas</span><span class="m-val">${colsArea.toFixed(2)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">Total acabados</span><span class="m-val">${totalM2.toFixed(2)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">Boquillas lineales</span><span class="m-val">${boqMl.toFixed(2)} ml</span></div>
      <div class="metric-item"><span class="m-label">Esquineros 3.05 m</span><span class="m-val">${esquineros} pzas</span></div>`;

    yields.innerHTML = totalM2 <= 0 && boqMl <= 0
      ? '<p class="small-note">Agrega muros, vanos o columnas para calcular rendimientos de materiales.</p>'
      : `<ul>
          <li><strong>Pintura vinílica (2 manos):</strong> ~${pintL} L (cubeta 19 L ≈ 95 m²) · Sellador: ~${sellL} L.</li>
          <li><strong>Yeso (1 cm aprox.):</strong> ~${yesoB} bultos de 40 kg · <strong>Estuco / acabado fino:</strong> ~${estucoB} bultos de 40 kg.</li>
          <li><strong>Forro en Tablaroca (+10%):</strong> ~${hojasTR} hojas de 1.22 × 2.44 m.</li>
          <li><strong>Criterio activo:</strong> ${crit === 'descontar' ? 'Descontar vanos (+ boquillas ml)' : 'Medir parejo (sin descontar vanos)'}.</li>
        </ul>`;

    state.lastMuros = {
      title: 'Muros, Boquillas y Columnas',
      totalM2, boqMl,
      dictamen: `Total cuantificado: ${totalM2.toFixed(2)} m² (${crit === 'descontar' ? 'descontando vanos' : 'parejo'}) y ${boqMl.toFixed(2)} ml de boquillas en puertas/ventanas.`,
      rows: [
        ['Muros y techos (bruto)', `${gross.toFixed(2)} m² (${state.murosData.muros.length} partidas)`],
        ['Puertas y ventanas (vanos)', `${vanosArea.toFixed(2)} m² · ${boqMl.toFixed(2)} ml de boquillas`],
        ['Columnas', `${colsArea.toFixed(2)} m² (${sumarCols ? 'sumadas' : 'separadas'})`],
        ['Total acabados', `${totalM2.toFixed(2)} m²`],
        ['Pintura y sellador', `~${pintL} L pintura (2 manos) · ~${sellL} L sellador`],
        ['Yeso / Estuco', `~${yesoB} bultos yeso 40 kg · ~${estucoB} bultos estuco 40 kg`],
        ['Tablaroca y esquineros', `~${hojasTR} hojas 1.22×2.44 · ${esquineros} esquineros 3.05 m`]
      ]
    };
  }

  /* -------------------- Homografía Proyectiva para Sim 2 Fotos -------------------- */
  function solveHomography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const sx = src[i].x, sy = src[i].y, dx = dst[i].x, dy = dst[i].y;
      A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]); b.push(dx);
      A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]); b.push(dy);
    }
    for (let i = 0; i < 8; i++) {
      let max = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[max][i])) max = r;
      [A[i], A[max]] = [A[max], A[i]];
      [b[i], b[max]] = [b[max], b[i]];
      const piv = A[i][i] || 1e-12;
      for (let c = i; c < 8; c++) A[i][c] /= piv;
      b[i] /= piv;
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i];
        for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    return (u, v) => {
      const w = b[6] * u + b[7] * v + 1;
      return { x: (b[0] * u + b[1] * v + b[2]) / w, y: (b[3] * u + b[4] * v + b[5]) / w };
    };
  }

  function drawTri(ctx, img, s0, s1, s2, d0, d1, d2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(d0.x, d0.y); ctx.lineTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y);
    ctx.closePath();
    ctx.clip();
    const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
    if (Math.abs(denom) > 1e-5) {
      const m11 = (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) / denom;
      const m12 = (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) / denom;
      const m21 = (d0.x * (s2.x - s1.x) + d1.x * (s0.x - s2.x) + d2.x * (s1.x - s0.x)) / denom;
      const m22 = (d0.y * (s2.x - s1.x) + d1.y * (s0.x - s2.x) + d2.y * (s1.x - s0.x)) / denom;
      const dx = (d0.x * (s1.x * s2.y - s2.x * s1.y) + d1.x * (s2.x * s0.y - s0.x * s2.y) + d2.x * (s0.x * s1.y - s1.x * s0.y)) / denom;
      const dy = (d0.y * (s1.x * s2.y - s2.x * s1.y) + d1.y * (s2.x * s0.y - s0.x * s2.y) + d2.y * (s0.x * s1.y - s1.x * s0.y)) / denom;
      ctx.transform(m11, m12, m21, m22, dx, dy);
      ctx.drawImage(img, 0, 0);
    }
    ctx.restore();
  }

  function warpIntoQuad(ctx, tex, quadPx, segs = 10) {
    const W = tex.width, H = tex.height;
    const map = solveHomography([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], quadPx);
    for (let j = 0; j < segs; j++) {
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs, u1 = (i + 1) / segs, v0 = j / segs, v1 = (j + 1) / segs;
        drawTri(ctx, tex, { x: u0 * W, y: v0 * H }, { x: u1 * W, y: v0 * H }, { x: u1 * W, y: v1 * H }, map(u0, v0), map(u1, v0), map(u1, v1));
        drawTri(ctx, tex, { x: u0 * W, y: v0 * H }, { x: u1 * W, y: v1 * H }, { x: u0 * W, y: v1 * H }, map(u0, v0), map(u1, v1), map(u0, v1));
      }
    }
  }

  function drawGuideCanvas(cvId, bgImg, quad, color = '#06B6D4') {
    const cv = $(cvId);
    if (!cv) return;
    const W = cv.width, H = cv.height;
    const x = cv.getContext('2d');
    x.fillStyle = '#070D19';
    x.fillRect(0, 0, W, H);
    if (bgImg) {
      x.drawImage(bgImg, 0, 0, W, H);
    } else {
      x.strokeStyle = 'rgba(148,163,184,0.16)';
      for (let gx = 0; gx < W; gx += 45) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
      for (let gy = 0; gy < H; gy += 45) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      x.fillStyle = '#94A3B8';
      x.font = '600 18px system-ui';
      x.textAlign = 'center';
      x.fillText('Sube la foto del área para ajustar las 4 esquinas', W / 2, H / 2);
    }
    x.fillStyle = 'rgba(6,182,212,0.18)';
    x.strokeStyle = color;
    x.lineWidth = 3;
    x.beginPath();
    quad.forEach((p, idx) => (idx ? x.lineTo(p.x * W, p.y * H) : x.moveTo(p.x * W, p.y * H)));
    x.closePath();
    x.fill();
    x.stroke();
    quad.forEach((p, idx) => {
      x.fillStyle = color;
      x.beginPath(); x.arc(p.x * W, p.y * H, 15, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#070D19'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#070D19'; x.font = '900 13px system-ui';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(idx + 1), p.x * W, p.y * H);
    });
  }

  function wireQuadEditor(cvId, store, color, getBg) {
    const cv = $(cvId);
    if (!cv) return;
    const norm = (ev) => {
      const r = cv.getBoundingClientRect();
      return { x: clamp((ev.clientX - r.left) / r.width, 0, 1), y: clamp((ev.clientY - r.top) / r.height, 0, 1) };
    };
    cv.addEventListener('pointerdown', (e) => {
      const p = norm(e);
      let hit = -1, best = 0.08;
      store.quad.forEach((pt, idx) => {
        const d = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (d < best) { best = d; hit = idx; }
      });
      if (hit >= 0) { store.dragIdx = hit; cv.setPointerCapture(e.pointerId); }
    });
    cv.addEventListener('pointermove', (e) => {
      if (store.dragIdx < 0) return;
      store.quad[store.dragIdx] = norm(e);
      drawGuideCanvas(cvId, getBg(), store.quad, color);
    });
    cv.addEventListener('pointerup', () => { store.dragIdx = -1; });
    cv.addEventListener('pointercancel', () => { store.dragIdx = -1; });
    drawGuideCanvas(cvId, getBg(), store.quad, color);
  }

  function makeTiledCanvas(img, cols, rows, groutColor) {
    const c = document.createElement('canvas');
    c.width = 720; c.height = 540;
    const x = c.getContext('2d');
    x.fillStyle = groutColor || '#cbd5e1';
    x.fillRect(0, 0, c.width, c.height);
    const tw = c.width / cols, th = c.height / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        x.drawImage(img, col * tw + 2, r * th + 2, tw - 4, th - 4);
      }
    }
    return c;
  }

  async function renderMembreteCanvas(outCv, bgImg, tileImg, quad, scale, grout, label) {
    const W = 960, H = 600, footH = 92;
    outCv.width = W; outCv.height = H + footH;
    const ctx = outCv.getContext('2d');
    ctx.drawImage(bgImg, 0, 0, W, H);
    const tex = makeTiledCanvas(tileImg, scale, scale, grout);
    const qp = quad.map((p) => ({ x: p.x * W, y: p.y * H }));
    ctx.save();
    ctx.globalAlpha = 0.92;
    warpIntoQuad(ctx, tex, qp, 10);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(bgImg, 0, 0, W, H);
    ctx.restore();

    ctx.fillStyle = '#0B101B'; ctx.fillRect(0, H, W, footH);
    ctx.fillStyle = '#F59E0B'; ctx.fillRect(0, H, W, 4);
    if (!state.logoImg) {
      try { state.logoImg = await loadImgFromSrc('./icon-192.png'); } catch {}
    }
    if (state.logoImg) ctx.drawImage(state.logoImg, 18, H + 12, 68, 68);
    ctx.fillStyle = '#F59E0B'; ctx.font = 'bold 22px system-ui';
    ctx.fillText(state.profile.empresa || '90 Grados — Precisión en Obra', state.logoImg ? 100 : 20, H + 40);
    ctx.fillStyle = '#67E8F9'; ctx.font = '600 15px system-ui';
    ctx.fillText([state.profile.nombre, state.profile.tel || state.profile.telEmpresa, label].filter(Boolean).join(' · '), state.logoImg ? 100 : 20, H + 68);
  }

  /* -------------------- Medición de Muro en Foto con Referencia -------------------- */
  function drawFotoMuro() {
    const cv = $('canvas-muro-foto');
    if (!cv) return;
    const W = cv.width, H = cv.height;
    const x = cv.getContext('2d');
    x.fillStyle = '#070D19';
    x.fillRect(0, 0, W, H);
    if (state.fotoMuro.img) {
      x.drawImage(state.fotoMuro.img, 0, 0, W, H);
    } else {
      x.fillStyle = '#94A3B8';
      x.font = '600 18px system-ui';
      x.textAlign = 'center';
      x.fillText('Sube una foto frontal del muro para calibrar', W / 2, H / 2);
      return;
    }

    const pts = state.fotoMuro.pts;
    if (pts.length >= 2) {
      x.strokeStyle = '#06B6D4'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(pts[0].x * W, pts[0].y * H); x.lineTo(pts[1].x * W, pts[1].y * H); x.stroke();
    }
    if (pts.length >= 3) {
      x.strokeStyle = '#F59E0B'; x.lineWidth = 3; x.fillStyle = 'rgba(245,158,11,0.18)';
      x.beginPath();
      for (let i = 2; i < pts.length; i++) (i === 2 ? x.moveTo(pts[i].x * W, pts[i].y * H) : x.lineTo(pts[i].x * W, pts[i].y * H));
      if (pts.length === 6) { x.closePath(); x.fill(); }
      x.stroke();
    }
    pts.forEach((p, idx) => {
      const isRef = idx < 2;
      x.fillStyle = isRef ? '#06B6D4' : '#F59E0B';
      x.beginPath(); x.arc(p.x * W, p.y * H, 13, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#070D19'; x.font = '900 12px system-ui';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(isRef ? `R${idx + 1}` : `M${idx - 1}`, p.x * W, p.y * H);
    });

    const status = $('calib-status');
    const resBox = $('foto-muro-result');
    if (pts.length < 2) {
      status.textContent = `Paso 1: marca 2 puntos sobre la referencia conocida (${pts.length}/2).`;
      resBox?.classList.add('hidden');
    } else if (pts.length < 6) {
      status.textContent = `Paso 2: marca las 4 esquinas del muro en orden (${pts.length - 2}/4).`;
      resBox?.classList.add('hidden');
    } else {
      const refM = Math.max(0.05, parseFloat($('ref-meters')?.value) || 0.28);
      const refPx = Math.hypot((pts[1].x - pts[0].x) * W, (pts[1].y - pts[0].y) * H);
      const pxPerM = refPx / refM;
      const wp = pts.slice(2, 6).map((p) => ({ x: p.x * W, y: p.y * H }));
      let areaPx = 0;
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        areaPx += wp[i].x * wp[j].y - wp[j].x * wp[i].y;
      }
      const areaM2 = Math.abs(areaPx / 2) / (pxPerM * pxPerM);
      const s0 = Math.hypot(wp[1].x - wp[0].x, wp[1].y - wp[0].y) / pxPerM;
      const s1 = Math.hypot(wp[2].x - wp[1].x, wp[2].y - wp[1].y) / pxPerM;
      const s2 = Math.hypot(wp[3].x - wp[2].x, wp[3].y - wp[2].y) / pxPerM;
      const s3 = Math.hypot(wp[0].x - wp[3].x, wp[0].y - wp[3].y) / pxPerM;
      const avgW = (s0 + s2) / 2;
      const avgH = (s1 + s3) / 2;

      status.textContent = 'Calibración lista. Revisa el resultado abajo.';
      resBox?.classList.remove('hidden');
      $('foto-muro-metrics').innerHTML = `
        <div class="metric-item highlight"><span class="m-label">Ancho aprox.</span><span class="m-val">${fmtLen(avgW)}</span></div>
        <div class="metric-item highlight"><span class="m-label">Alto aprox.</span><span class="m-val">${fmtLen(avgH)}</span></div>
        <div class="metric-item highlight"><span class="m-label">Área muro</span><span class="m-val">${areaM2.toFixed(2)} m²</span></div>`;
      state.lastFotoMuro = {
        avgW, avgH, areaM2,
        title: 'Medición de Muro por Foto Calibrada',
        dictamen: `Muro medido con referencia de ${refM.toFixed(2)} m: ${avgW.toFixed(2)} m × ${avgH.toFixed(2)} m = ${areaM2.toFixed(2)} m² (aproximación frontal).`,
        rows: [
          ['Referencia usada', `${refM.toFixed(2)} m`],
          ['Dimensiones estimadas', `${avgW.toFixed(2)} m ancho × ${avgH.toFixed(2)} m alto`],
          ['Área calculada', `${areaM2.toFixed(2)} m²`]
        ]
      };
    }
  }

  /* -------------------- Historial -------------------- */
  function renderHistory() {
    const list = $('history-list');
    if (!list) return;
    if (!state.history.length) {
      list.innerHTML = '<div class="card"><p class="muted-text">Aún no hay mediciones ni fotomontajes guardados.</p></div>';
      return;
    }
    list.innerHTML = state.history.map((h, i) => `
      <div class="history-card">
        <div class="history-top">
          <span class="hist-tag">${esc(h.tipo)}</span>
          <small class="muted-text">${esc(h.fecha)}</small>
        </div>
        <strong>${esc(h.titulo)}</strong>
        <p class="small-note">${esc(h.resumen)}</p>
        <div class="hist-actions">
          ${h.payload ? `<button type="button" class="btn btn-secondary small-btn" data-hist-load="${i}">Cargar / Duplicar</button>` : ''}
          <button type="button" class="btn btn-ghost small-btn" data-hist-del="${i}">Borrar</button>
        </div>
      </div>`).join('');

    list.querySelectorAll('[data-hist-del]').forEach((b) => {
      b.onclick = () => {
        state.history.splice(+b.dataset.histDel, 1);
        saveJSON(KEYS.history, state.history);
        renderHistory();
      };
    });

    list.querySelectorAll('[data-hist-load]').forEach((b) => {
      b.onclick = () => {
        const entry = state.history[+b.dataset.histLoad];
        if (!entry?.payload) return;
        const p = entry.payload;
        if (p.mod === 'piso') {
          const inp = p.inputs;
          setUnit('m', false);
          $('piso-frente').value = inp.frente.toFixed(2);
          $('piso-fondo').value = inp.fondo.toFixed(2);
          $('piso-izq').value = inp.izq.toFixed(2);
          $('piso-der').value = inp.der.toFixed(2);
          $('piso-d1').value = inp.d1.toFixed(2);
          $('piso-d2').value = inp.d2.toFixed(2);
          $('piso-formato').value = inp.formato;
          $('piso-custom-dims')?.classList.toggle('hidden', inp.formato !== 'custom');
          showView('view-piso');
          calcPiso(false);
          toast('Medición de piso cargada');
        } else if (p.mod === 'plafon') {
          const inp = p.inputs;
          setUnit('m', false);
          $('plaf-frente').value = inp.frente.toFixed(2);
          $('plaf-fondo').value = inp.fondo.toFixed(2);
          $('plaf-izq').value = inp.izq.toFixed(2);
          $('plaf-der').value = inp.der.toFixed(2);
          $('plaf-d1').value = inp.d1.toFixed(2);
          $('plaf-d2').value = inp.d2.toFixed(2);
          $('plaf-sistema').value = inp.sistema;
          $('plaf-bastidor').value = inp.bastidor;
          showView('view-plafon');
          calcPlafon(false);
          toast('Medición de plafón cargada');
        }
      };
    });
  }

  /* -------------------- Informes Membretados -------------------- */
  function openClientPrompt(data) {
    if (!data) return toast('Primero realiza el cálculo para generar el informe.');
    state.pendingReport = data;
    openModal('client-prompt-modal');
  }

  function renderReportModal(cliente, espacio) {
    const r = state.pendingReport;
    if (!r) return;
    const p = state.profile;
    const empresa = p.empresa || '90 Grados — Precisión en Obra';
    const contacto = [p.nombre, p.tel, p.telEmpresa].filter(Boolean).join(' · ') || 'Informe técnico generado en sitio';
    const fecha = new Date().toLocaleString('es-MX');

    $('report-sheet').innerHTML = `
      <header class="rpt-header">
        <div class="rpt-brand">
          <img src="./icon-192.png" alt="Logo" width="54" height="54" style="border-radius:12px">
          <div>
            <h1>${esc(empresa)}</h1>
            <p>${esc(contacto)}</p>
          </div>
        </div>
        <div class="rpt-meta">
          <p><strong>${esc(r.title)}</strong></p>
          <p>${esc(fecha)}</p>
        </div>
      </header>
      <div class="rpt-client-box">
        <span><strong>Cliente:</strong> ${esc(cliente || 'Por definir')}</span>
        <span><strong>Espacio:</strong> ${esc(espacio || 'General')}</span>
      </div>
      ${r.svg ? `<div class="rpt-diagram">${r.svg}</div>` : ''}
      <table class="rpt-table">
        <tbody>
          ${r.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="rpt-dictamen"><strong>Dictamen técnico:</strong> ${esc(r.dictamen)}</div>
      <footer class="rpt-footer">90 Grados — Precisión en Obra (Híbrida Beta) · Cálculos locales verificables</footer>`;

    state.currentReportText = [
      `*${empresa}*`,
      `${r.title} (${fecha})`,
      cliente ? `Cliente: ${cliente}` : '',
      espacio ? `Espacio: ${espacio}` : '',
      '',
      ...r.rows.map(([k, v]) => `• ${k}: ${v}`),
      '',
      `Dictamen: ${r.dictamen}`
    ].filter(Boolean).join('\n');

    closeModal('client-prompt-modal');
    openModal('report-modal');
  }

  /* -------------------- Asistente IA Offline ($0) -------------------- */
  function answerAI(qRaw) {
    const q = qRaw.toLowerCase();
    // Detector inteligente de cajas/piezas por m²
    const m2Match = q.match(/(\d+(?:[.,]\d+)?)\s*m(?:2|²|\^2)/i);
    if (m2Match && (q.includes('caja') || q.includes('60x60') || q.includes('60×60') || q.includes('45x45') || q.includes('piso'))) {
      const m2 = parseFloat(m2Match[1].replace(',', '.'));
      const is45 = q.includes('45');
      const box = is45 ? 1.62 : 1.44;
      const pArea = is45 ? 0.2025 : 0.36;
      const total = m2 * 1.10;
      const cajas = Math.ceil(total / box);
      const pzas = Math.ceil(total / pArea);
      const peg = Math.ceil((m2 * (is45 ? 5 : 6)) / 20);
      return `Para ${m2.toFixed(1)} m² con +10% desperdicio (${total.toFixed(2)} m²) en formato ${is45 ? '45×45' : '60×60'} cm:\n• ${cajas} cajas aprox. (${box} m²/caja estándar; confirma la etiqueta de tu caja).\n• ${pzas} piezas individuales.\n• Adhesivo estimado: ${peg} bultos de 20 kg.\n• Boquilla: ~${Math.ceil(m2 * 0.35)} kg.`;
    }
    if (q.includes('descuadre') || q.includes('escuadra') || q.includes('diagonal')) {
      const extra = state.lastPiso ? `\n(En tu último cálculo de piso traes ${state.lastPiso.descCm.toFixed(1)} cm de descuadre.)` : '';
      return `Para corregir descuadre en piso:${extra}\n1. Traza una escuadra maestra 3-4-5 desde el acceso principal o muro más visible.\n2. Si es de 1 a 3 cm, centra el hilo maestro para repartir el ajuste entre ambos lados y cubrirlo con zoclo.\n3. Si supera 3 cm, manda los cortes finos a muros secundarios o debajo de muebles y sube el desperdicio al 15%.`;
    }
    if (q.includes('tablaroca') || q.includes('plafon') || q.includes('plafón') || q.includes('desperdicio')) {
      return `Desperdicio recomendado:\n• Tablaroca placa corrida (1.22×2.44): 10% en áreas rectas y 12–15% con cajillos o diagonales.\n• Plafón reticular 61×61: 10% adicional.\n• Regla anti-cuchillas: si al centrar la junta el corte lateral queda < 15 cm, desplaza ½ módulo (30.5 cm) para ampliar ambos bordes.`;
    }
    if (q.includes('boquilla') || q.includes('vano') || q.includes('ventana') || q.includes('puerta')) {
      return `Medición estándar de boquillas en obra (ml):\n• Ventana / cancel (4 lados): 2 × (Ancho + Alto).\n• Puerta (3 lados, sin umbral): Ancho + 2 × Alto.\nEn el módulo Muros puedes elegir si descuentas los vanos de los m² o mides parejo, y el sistema te suma los esquineros de 3.05 m.`;
    }
    if (q.includes('entortado') || q.includes('nivelar') || q.includes('mortero') || q.includes('cemento')) {
      return `Para entortado o nivelación promedio (proporción 1:5 cemento-arena):\n• Volumen = m² × (espesor promedio en cm ÷ 100).\n• Consumo aprox. por m³: 6.5 bultos de cemento (50 kg) + 1.05 m³ de arena fina/cribada.\nConsejo: humedece la losa y aplica lechada de adherencia antes de colar.`;
    }
    if (q.includes('pintura') || q.includes('yeso') || q.includes('estuco')) {
      return `Rendimientos rápidos de referencia:\n• Pintura vinílica (2 manos): ~5 m²/L (cubeta 19 L ≈ 95 m²).\n• Sellador vinílico: ~10–12 m²/L.\n• Yeso a 1 cm: ~6 m² por bulto de 40 kg.\n• Estuco / pasta fina: ~10–12 m² por bulto de 40 kg.`;
    }
    return 'Puedo calcular y resolver dudas sobre: descuadres y trazo 3-4-5, cajas de piso (ej. "¿cuántas cajas de 60x60 llevo para 18 m2?"), pegazulejo, entortado, desperdicio en tablaroca/plafón, boquillas ml y rendimientos de pintura o yeso.';
  }

  function renderTips() {
    const items = [];
    if (state.lastPiso) {
      items.push(`<strong>Según tu último piso (${state.lastPiso.area.toFixed(2)} m²):</strong> ${state.lastPiso.descCm > 2 ? 'Verifica cortes en la entrada antes de preparar todo el pegazulejo.' : 'Tienes buena escuadra; usa doble encolado si manejas formato 60×60 o mayor.'}`);
    }
    if (state.lastPlafon) {
      items.push(`<strong>Según tu último plafón (${state.lastPlafon.area.toFixed(2)} m²):</strong> Revisa el nivel láser perimetral antes de colgar el primer bastidor o ángulo.`);
    }
    items.push(
      '<strong>Regla 3-4-5:</strong> 3 m en un cateto y 4 m en el otro deben dar exactamente 5.00 m en la diagonal para validar 90°.',
      '<strong>Imagina tu Espacio:</strong> Usa el Pincel Protector para resguardar lámparas, muebles o cortinas y luego activa Antes / Después para cerrar la venta con el cliente.',
      '<strong>Respaldo de obra:</strong> Antes de colar entortado o comprar cajas extra, guarda tu cálculo en el Historial o comparte el PDF membretado por WhatsApp.'
    );
    $('tips-content').innerHTML = `<div class="info-list-card"><ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
  }

  /* -------------------- Configuración e Íconos PWA -------------------- */
  function fillSettingsForm() {
    $('cfg-nombre').value = state.profile.nombre || '';
    $('cfg-tel').value = state.profile.tel || '';
    $('cfg-empresa').value = state.profile.empresa || '';
    $('cfg-tel-empresa').value = state.profile.telEmpresa || '';
    $('cfg-lock-enabled').checked = !!state.sec.lockEnabled;
    $('cfg-bio-enabled').checked = !!state.sec.bioEnabled;
  }

  async function downloadIconSize(size) {
    const path = `./icon-${size}.png`;
    try {
      const res = await fetch(path);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        downloadDataUrl(url, `icon-${size}.png`);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
    } catch {}
    // Fallback generador si el PNG aún no está en carpeta
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = '#111827'; x.fillRect(0, 0, size, size);
    x.strokeStyle = '#F59E0B'; x.lineWidth = size * 0.08;
    x.strokeRect(size * 0.14, size * 0.14, size * 0.72, size * 0.72);
    x.fillStyle = '#F59E0B'; x.font = `900 ${Math.round(size * 0.34)}px system-ui`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('90°', size / 2, size / 2);
    downloadDataUrl(c.toDataURL('image/png'), `icon-${size}.png`);
  }

  /* -------------------- Inicialización de Eventos -------------------- */
  function wireEvents() {
    // Home & nav
    $('btn-brand-home')?.addEventListener('click', () => showView('view-home'));
    $('btn-brand-home')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') showView('view-home'); });
    $('btn-go-settings')?.addEventListener('click', () => showView('view-ajustes'));
    $('btn-open-ai')?.addEventListener('click', () => openModal('ai-modal'));
    $('btn-open-tips')?.addEventListener('click', () => { renderTips(); openModal('tips-modal'); });

    document.querySelectorAll('[data-view]').forEach((b) => {
      b.addEventListener('click', () => showView(b.dataset.view));
    });
    document.querySelectorAll('[data-go-home]').forEach((b) => {
      b.addEventListener('click', () => showView('view-home'));
    });

    // Subpestañas por módulo
    document.querySelectorAll('.subtab-bar').forEach((bar) => {
      bar.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          bar.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
          const section = bar.closest('.module-view');
          if (!section) return;
          section.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.subtab));
        });
      });
    });

    // Unidades
    document.querySelectorAll('.unit-btn').forEach((b) => {
      b.addEventListener('click', () => setUnit(b.dataset.unit, true));
    });

    // Modales cierre
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => closeModal(b.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(bd.id); });
    });

    // Onboarding
    $('onboarding-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('ob-nombre').value.trim(),
        tel: $('ob-tel').value.trim(),
        empresa: $('ob-empresa').value.trim(),
        telEmpresa: $('ob-tel-empresa').value.trim()
      };
      saveJSON(KEYS.profile, state.profile);
      localStorage.setItem(KEYS.onboarded, '1');
      enterApp();
      toast('Membrete guardado localmente');
    });
    $('btn-ob-skip')?.addEventListener('click', () => {
      localStorage.setItem(KEYS.onboarded, '1');
      enterApp();
    });

    // Lock / PIN / Biometría
    document.querySelectorAll('.key-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.key;
        if (k === 'clear') state.pinEntry = '';
        else if (k === 'back') state.pinEntry = state.pinEntry.slice(0, -1);
        else if (state.pinEntry.length < (state.sec.pinLen || 4)) state.pinEntry += k;
        renderPinDots();
      });
    });
    $('btn-pin-enter')?.addEventListener('click', verifyPin);
    $('btn-switch-pin')?.addEventListener('click', () => {
      $('biometric-box')?.classList.add('hidden');
      $('pin-pad-box')?.classList.remove('hidden');
    });
    $('btn-try-biometric')?.addEventListener('click', tryBiometric);

    // Piso cálculo
    $('piso-formato')?.addEventListener('change', (e) => {
      $('piso-custom-dims')?.classList.toggle('hidden', e.target.value !== 'custom');
    });
    $('btn-calc-piso')?.addEventListener('click', () => calcPiso(true));
    $('btn-piso-report')?.addEventListener('click', () => openClientPrompt(state.lastPiso));

    // Piso sim 2 fotos
    wireQuadEditor('canvas-piso-guide', state.pisoSim, '#10B981', () => state.pisoSim.areaImg);
    $('piso-foto-area')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('piso-foto-area-name').textContent = f.name;
      loadFileImg(f, (img) => { state.pisoSim.areaImg = img; drawGuideCanvas('canvas-piso-guide', img, state.pisoSim.quad, '#10B981'); });
    });
    $('piso-foto-pieza')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('piso-foto-pieza-name').textContent = f.name;
      loadFileImg(f, (img) => { state.pisoSim.tileImg = img; });
    });
    $('piso-sim-horizon')?.addEventListener('input', (e) => {
      const topY = clamp((+e.target.value) / 100, 0.35, 0.75);
      state.pisoSim.quad[0].y = topY; state.pisoSim.quad[1].y = topY;
      drawGuideCanvas('canvas-piso-guide', state.pisoSim.areaImg, state.pisoSim.quad, '#10B981');
    });
    $('btn-piso-quad-reset')?.addEventListener('click', () => {
      state.pisoSim.quad = cloneQuad(DEFAULT_PISO_QUAD);
      drawGuideCanvas('canvas-piso-guide', state.pisoSim.areaImg, state.pisoSim.quad, '#10B981');
    });
    $('btn-render-piso-sim')?.addEventListener('click', async () => {
      if (!state.pisoSim.areaImg || !state.pisoSim.tileImg) return toast('Sube ambas fotos (piso y loseta).');
      await renderMembreteCanvas(
        $('canvas-piso-sim'), state.pisoSim.areaImg, state.pisoSim.tileImg,
        state.pisoSim.quad, +$('piso-sim-scale').value, $('piso-sim-grout').value, 'Simulación de Piso'
      );
      $('piso-sim-output')?.classList.remove('hidden');
    });
    $('btn-dl-piso-sim')?.addEventListener('click', () => {
      downloadDataUrl($('canvas-piso-sim').toDataURL('image/png'), `90grados-piso-${Date.now()}.png`);
    });

    // Plafón cálculo
    $('btn-calc-plafon')?.addEventListener('click', () => calcPlafon(true));
    $('btn-plafon-report')?.addEventListener('click', () => openClientPrompt(state.lastPlafon));

    // Plafón sim 2 fotos
    wireQuadEditor('canvas-plaf-guide', state.plafSim, '#38BDF8', () => state.plafSim.techoImg);
    $('plaf-foto-panel')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('plaf-foto-panel-name').textContent = f.name;
      loadFileImg(f, (img) => { state.plafSim.panelImg = img; });
    });
    $('plaf-foto-techo')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('plaf-foto-techo-name').textContent = f.name;
      loadFileImg(f, (img) => { state.plafSim.techoImg = img; drawGuideCanvas('canvas-plaf-guide', img, state.plafSim.quad, '#38BDF8'); });
    });
    $('plaf-sim-zone')?.addEventListener('input', (e) => {
      const botY = clamp((+e.target.value) / 100, 0.25, 0.65);
      state.plafSim.quad[2].y = botY; state.plafSim.quad[3].y = botY;
      drawGuideCanvas('canvas-plaf-guide', state.plafSim.techoImg, state.plafSim.quad, '#38BDF8');
    });
    $('btn-plaf-quad-reset')?.addEventListener('click', () => {
      state.plafSim.quad = cloneQuad(DEFAULT_PLAF_QUAD);
      drawGuideCanvas('canvas-plaf-guide', state.plafSim.techoImg, state.plafSim.quad, '#38BDF8');
    });
    $('btn-render-plaf-sim')?.addEventListener('click', async () => {
      if (!state.plafSim.panelImg || !state.plafSim.techoImg) return toast('Sube la foto de la placa y la del techo.');
      await renderMembreteCanvas(
        $('canvas-plaf-sim'), state.plafSim.techoImg, state.plafSim.panelImg,
        state.plafSim.quad, +$('plaf-sim-scale').value, '#cbd5e1', 'Simulación de Plafón'
      );
      $('plaf-sim-output')?.classList.remove('hidden');
    });
    $('btn-dl-plaf-sim')?.addEventListener('click', () => {
      downloadDataUrl($('canvas-plaf-sim').toDataURL('image/png'), `90grados-plafon-${Date.now()}.png`);
    });

    // Muros, vanos y columnas
    document.querySelectorAll('input[name="muro-criterio"]').forEach((r) => {
      r.checked = r.value === (state.murosData.criterio || 'descontar');
      r.addEventListener('change', () => {
        state.murosData.criterio = r.value; saveMuros(); renderMurosSummary();
      });
    });
    $('col-tipo')?.addEventListener('change', (e) => {
      const red = e.target.value === 'redonda';
      $('col-dims-cuad')?.classList.toggle('hidden', red);
      $('col-dims-red')?.classList.toggle('hidden', !red);
    });
    $('col-sumar-acabado')?.addEventListener('change', renderMurosSummary);

    $('btn-add-muro')?.addEventListener('click', () => {
      const largo = toMeters($('muro-largo').value);
      const alto = toMeters($('muro-alto').value);
      if (largo <= 0 || alto <= 0) return toast('Ingresa largo y alto válidos.');
      const nombre = $('muro-nombre').value.trim() || `Muro ${state.murosData.muros.length + 1}`;
      state.murosData.muros.push({ nombre, largo, alto });
      $('muro-nombre').value = ''; $('muro-largo').value = ''; $('muro-alto').value = '';
      saveMuros(); renderMurosLists(); renderMurosSummary();
    });
    $('btn-add-vano')?.addEventListener('click', () => {
      const ancho = toMeters($('vano-ancho').value);
      const alto = toMeters($('vano-alto').value);
      const cant = Math.max(1, parseInt($('vano-cant').value, 10) || 1);
      if (ancho <= 0 || alto <= 0) return toast('Ingresa ancho y alto del vano.');
      const tipo = $('vano-tipo').value;
      const nombre = $('vano-nombre').value.trim() || (tipo === 'ventana' ? 'Ventana' : 'Puerta');
      state.murosData.vanos.push({ nombre, tipo, ancho, alto, cant });
      $('vano-nombre').value = ''; $('vano-ancho').value = ''; $('vano-alto').value = ''; $('vano-cant').value = '1';
      saveMuros(); renderMurosLists(); renderMurosSummary();
    });
    $('btn-add-col')?.addEventListener('click', () => {
      const tipo = $('col-tipo').value;
      const alto = toMeters($('col-alto').value);
      const cant = Math.max(1, parseInt($('col-cant').value, 10) || 1);
      if (alto <= 0) return toast('Ingresa la altura de la columna.');
      if (tipo === 'redonda') {
        const diam = toMeters($('col-diametro').value);
        if (diam <= 0) return toast('Ingresa el diámetro.');
        state.murosData.cols.push({ tipo, alto, cant, diam });
      } else {
        const ladoA = toMeters($('col-lado-a').value);
        const ladoB = toMeters($('col-lado-b').value);
        if (ladoA <= 0 || ladoB <= 0) return toast('Ingresa ambos lados de la columna.');
        state.murosData.cols.push({ tipo, alto, cant, ladoA, ladoB });
      }
      saveMuros(); renderMurosLists(); renderMurosSummary();
    });
    $('btn-muros-report')?.addEventListener('click', () => {
      if (state.lastMuros && state.lastMuros.totalM2 > 0) {
        pushHistory({
          tipo: 'Muros y Columnas',
          titulo: `Acabados ${state.lastMuros.totalM2.toFixed(2)} m²`,
          resumen: `Boquillas: ${state.lastMuros.boqMl.toFixed(2)} ml · ${state.murosData.muros.length} muros`
        });
      }
      openClientPrompt(state.lastMuros);
    });

    // Foto muro con referencia
    $('foto-muro-input')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('foto-muro-name').textContent = f.name;
      loadFileImg(f, (img) => { state.fotoMuro.img = img; state.fotoMuro.pts = []; drawFotoMuro(); });
    });
    $('ref-preset')?.addEventListener('change', (e) => {
      if (e.target.value !== 'custom') $('ref-meters').value = e.target.value;
      drawFotoMuro();
    });
    $('ref-meters')?.addEventListener('input', drawFotoMuro);
    $('canvas-muro-foto')?.addEventListener('pointerdown', (e) => {
      if (!state.fotoMuro.img || state.fotoMuro.pts.length >= 6) return;
      const cv = $('canvas-muro-foto');
      const r = cv.getBoundingClientRect();
      state.fotoMuro.pts.push({ x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) });
      drawFotoMuro();
    });
    $('btn-foto-undo')?.addEventListener('click', () => { state.fotoMuro.pts.pop(); drawFotoMuro(); });
    $('btn-foto-reset')?.addEventListener('click', () => { state.fotoMuro.pts = []; drawFotoMuro(); });
    $('btn-foto-to-list')?.addEventListener('click', () => {
      if (!state.lastFotoMuro) return;
      state.murosData.muros.push({
        nombre: `Muro Foto ${state.murosData.muros.length + 1}`,
        largo: state.lastFotoMuro.avgW,
        alto: state.lastFotoMuro.avgH
      });
      saveMuros(); renderMurosLists(); renderMurosSummary();
      toast('Muro agregado a Medidas Rápidas');
    });
    $('btn-foto-report')?.addEventListener('click', () => openClientPrompt(state.lastFotoMuro));

    // Historial
    $('btn-clear-history')?.addEventListener('click', () => {
      if (!state.history.length) return;
      if (confirm('¿Eliminar todo el historial guardado en este dispositivo?')) {
        state.history = [];
        saveJSON(KEYS.history, state.history);
        renderHistory();
      }
    });

    // Ajustes
    document.querySelectorAll('#theme-selector .theme-card').forEach((card) => {
      card.addEventListener('click', () => { applyTheme(card.dataset.theme); toast('Tema actualizado'); });
    });
    $('profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('cfg-nombre').value.trim(),
        tel: $('cfg-tel').value.trim(),
        empresa: $('cfg-empresa').value.trim(),
        telEmpresa: $('cfg-tel-empresa').value.trim()
      };
      saveJSON(KEYS.profile, state.profile);
      toast('Membrete actualizado');
    });
    $('cfg-lock-enabled')?.addEventListener('change', (e) => {
      if (e.target.checked && !state.sec.pinHash) {
        e.target.checked = false;
        $('sec-msg').textContent = 'Primero guarda un PIN de 4 a 6 dígitos.';
        return;
      }
      state.sec.lockEnabled = e.target.checked;
      saveJSON(KEYS.sec, state.sec);
      $('sec-msg').textContent = e.target.checked ? 'Bloqueo al iniciar activado.' : 'Bloqueo desactivado.';
    });
    $('cfg-bio-enabled')?.addEventListener('change', async (e) => {
      if (!e.target.checked) {
        state.sec.bioEnabled = false; saveJSON(KEYS.sec, state.sec);
        $('sec-msg').textContent = 'Biometría desactivada.'; return;
      }
      if (!window.PublicKeyCredential || !window.isSecureContext) {
        e.target.checked = false;
        $('sec-msg').textContent = 'Huella/FaceID requiere HTTPS y navegador compatible.';
        return;
      }
      try {
        const challenge = new Uint8Array(32); crypto.getRandomValues(challenge);
        const userId = new Uint8Array(16); crypto.getRandomValues(userId);
        const cred = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: '90 Grados' },
            user: { id: userId, name: 'usuario@90grados.local', displayName: state.profile.nombre || '90 Grados' },
            pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
            authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'preferred' },
            timeout: 60000
          }
        });
        state.sec.credId = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
        state.sec.bioEnabled = true;
        saveJSON(KEYS.sec, state.sec);
        $('sec-msg').textContent = 'Huella / FaceID activado localmente.';
      } catch {
        e.target.checked = false;
        $('sec-msg').textContent = 'No se pudo registrar biometría en este dispositivo.';
      }
    });
    $('btn-save-pin')?.addEventListener('click', async () => {
      const p1 = $('cfg-pin-new').value.trim();
      const p2 = $('cfg-pin-confirm').value.trim();
      if (!/^\d{4,6}$/.test(p1)) { $('sec-msg').textContent = 'El PIN debe tener entre 4 y 6 números.'; return; }
      if (p1 !== p2) { $('sec-msg').textContent = 'Los PIN no coinciden.'; return; }
      state.sec.pinHash = await hashPin(p1);
      state.sec.pinLen = p1.length;
      state.sec.lockEnabled = true;
      saveJSON(KEYS.sec, state.sec);
      $('cfg-lock-enabled').checked = true;
      $('cfg-pin-new').value = ''; $('cfg-pin-confirm').value = '';
      $('sec-msg').textContent = 'PIN cifrado con SHA-256 y guardado localmente.';
      toast('PIN guardado');
    });

    $('btn-dl-icon-192')?.addEventListener('click', () => downloadIconSize(192));
    $('btn-dl-icon-512')?.addEventListener('click', () => downloadIconSize(512));
    $('btn-open-install')?.addEventListener('click', () => {
      $('info-modal-title').textContent = 'Cómo instalar 90 Grados (PWA)';
      $('info-modal-body').innerHTML = `<ul>
        <li><strong>Android (Chrome):</strong> Toca el menú ⋮ y elige <em>"Instalar aplicación"</em> o <em>"Agregar a pantalla principal"</em>.</li>
        <li><strong>iPhone / iPad (Safari):</strong> Toca el botón Compartir y selecciona <em>"Agregar a inicio"</em>.</li>
        <li><strong>Huawei / Otros:</strong> Menú del navegador → <em>"Añadir a pantalla de inicio"</em>.</li>
        <li>Una vez abierta con conexión, tu <em>Service Worker v4</em> guarda el núcleo para trabajar <strong>offline en obra</strong>.</li>
      </ul>`;
      openModal('info-modal');
    });
    $('btn-open-privacy')?.addEventListener('click', () => {
      $('info-modal-title').textContent = 'Privacidad y Uso 100% Local';
      $('info-modal-body').innerHTML = `<p>Todos tus cálculos, fotos cargadas, membretes, historial y el PIN (cifrado con SHA-256) permanecen únicamente en el almacenamiento local de este dispositivo (<code>localStorage</code> / memoria del navegador).</p>
        <p class="mt-sm">Ninguna foto ni dato personal se envía a servidores externos. Si borras los datos del navegador o desinstalas la app, se elimina tu información local.</p>`;
      openModal('info-modal');
    });

    // Informe
    $('client-prompt-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      renderReportModal($('rpt-cliente').value.trim(), $('rpt-espacio').value.trim());
    });
    $('btn-print-pdf')?.addEventListener('click', () => window.print());
    $('btn-share-wa')?.addEventListener('click', () => {
      const txt = encodeURIComponent(state.currentReportText || 'Informe técnico 90 Grados');
      window.open(`https://wa.me/?text=${txt}`, '_blank', 'noopener');
    });

    // Asistente IA
    const sendAI = (msg) => {
      const text = (msg ?? $('ai-input').value).trim();
      if (!text) return;
      const box = $('ai-chat-box');
      const uDiv = document.createElement('div'); uDiv.className = 'ai-msg user'; uDiv.textContent = text;
      box.appendChild(uDiv);
      if (msg == null) $('ai-input').value = '';
      const bDiv = document.createElement('div'); bDiv.className = 'ai-msg bot'; bDiv.textContent = answerAI(text);
      box.appendChild(bDiv);
      box.scrollTop = box.scrollHeight;
    };
    $('btn-ai-send')?.addEventListener('click', () => sendAI());
    $('ai-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendAI(); } });
    document.querySelectorAll('.quick-q').forEach((chip) => {
      chip.addEventListener('click', () => sendAI(chip.dataset.q));
    });

    window.addEventListener('online', updateNetPill);
    window.addEventListener('offline', updateNetPill);
  }

  function boot() {
    applyTheme(state.theme);
    setUnit(state.unit, false);
    updateNetPill();
    wireEvents();
    drawFotoMuro();
    renderMurosLists();
    renderMurosSummary();
    renderHistory();

    setTimeout(() => {
      const onboarded = localStorage.getItem(KEYS.onboarded) === '1';
      if (!onboarded) {
        $('splash-screen')?.classList.add('hidden');
        $('onboarding-screen')?.classList.remove('hidden');
      } else if (state.sec.lockEnabled && state.sec.pinHash) {
        openLockScreen();
      } else {
        enterApp();
      }
    }, 650);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
