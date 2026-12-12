/* ============================================================================
   90 Grados — Precisión en Obra (PWA 100% Offline, es-MX)
   Módulos: Piso, Plafón/Tablaroca, Muros/Boquillas/Columnas, Simuladores Canvas,
            Seguridad SHA-256 + WebAuthn, Consejos Inteligentes, Historial e Informe
   ============================================================================ */
(() => {
  'use strict';

  const STORAGE_KEYS = {
    PROFILE: '90g_profile_v1',
    ONBOARDED: '90g_onboarded_v1',
    THEME: '90g_theme_v1',
    SECURITY: '90g_security_v1',
    HISTORY: '90g_history_v1',
    USAGE: '90g_usage_v1'
  };

  const TRADE_META = {
    ingenieria: { label: 'Profesional / Ingeniería', short: 'Ingeniería' },
    albanileria: { label: 'Albañilería', short: 'Albañilería' },
    tablaroca: { label: 'Tablaroca y Plafón', short: 'Tablaroca' },
    piso: { label: 'Colocación de Piso', short: 'Piso' }
  };

  const CATALOG_DESIGNS = [
    { id: 'cajillo', name: 'Cajillo Perimetral LED', desc: 'Foseado perimetral con luz indirecta' },
    { id: 'isla', name: 'Isla Flotante Central', desc: 'Plafón central con luz perimetral' },
    { id: 'reticula', name: 'Retícula Casetonada', desc: 'Cuadrícula geométrica moderna' },
    { id: 'boveda', name: 'Bóveda / Cañón Curvo', desc: 'Arco decorativo central en techo' },
    { id: 'listones', name: 'Listones / Vigas Paralelas', desc: 'Vigas lineales contemporáneas' }
  ];

  const state = {
    profile: { nombre: '', tel: '', empresa: '', telEmpresa: '' },
    theme: 'ingenieria',
    security: { lockEnabled: false, bioEnabled: false, pinHash: '', credId: '' },
    history: [],
    usage: { piso: 0, plafon: 0, muros: 0 },
    pinBuffer: '',
    bioAttempts: 0,
    lastPisoCalc: null,
    lastPlafonCalc: null,
    lastMurosCalc: null,
    activeReportData: null,
    currentWaText: '',
    selectedCatalog: 'cajillo',
    murosItems: [],
    vanosItems: [],
    colsItems: [],
    calibPhoto: {
      img: null,
      refPts: [],
      wallPts: [],
      lastResult: null
    },
    images: {
      pisoArea: null,
      pisoPieza: null,
      plafPanel: null,
      plafTecho: null,
      catTecho: null
    },
    icons: { png192: '', png512: '' }
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const fmt = (n, dec = 2) => Number(n || 0).toFixed(dec);

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function safeRead(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      showToast('Espacio de almacenamiento local lleno');
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /* ==========================================================================
     1. LOGOTIPO OFICIAL SVG Y GENERADOR DE PNG DINÁMICO (192x192 y 512x512)
     ========================================================================== */
  function getLogoSVG(size = 120) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">
      <rect width="120" height="120" rx="22" fill="#0F172A"/>
      <g stroke="#1E293B" stroke-width="1">
        <path d="M20 0v120M40 0v120M60 0v120M80 0v120M100 0v120M0 20h120M0 40h120M0 60h120M0 80h120M0 100h120"/>
      </g>
      <path d="M24 20 H40 V80 H100 V96 H24 Z" fill="#F59E0B"/>
      <path d="M28 24 H36 V84 H96 V92 H28 Z" fill="#FBBF24" opacity="0.35"/>
      <g stroke="#0F172A" stroke-width="1.6">
        <line x1="24" y1="36" x2="31" y2="36"/><line x1="24" y1="52" x2="31" y2="52"/><line x1="24" y1="68" x2="31" y2="68"/>
        <line x1="56" y1="96" x2="56" y2="89"/><line x1="72" y1="96" x2="72" y2="89"/><line x1="88" y1="96" x2="88" y2="89"/>
      </g>
      <path d="M40 54 A26 26 0 0 1 66 80" fill="none" stroke="#06B6D4" stroke-width="3.5" stroke-dasharray="4 3"/>
      <text x="53" y="64" fill="#06B6D4" font-family="system-ui, Arial, sans-serif" font-weight="900" font-size="25">90°</text>
    </svg>`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLogoOnCanvas(ctx, x, y, size) {
    const s = size / 120;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, 0, 0, 120, 120, 22);
    ctx.fill();

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    for (let g = 20; g < 120; g += 20) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 120); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(120, g); ctx.stroke();
    }

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(24, 20); ctx.lineTo(40, 20); ctx.lineTo(40, 80);
    ctx.lineTo(100, 80); ctx.lineTo(100, 96); ctx.lineTo(24, 96);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    [36, 52, 68].forEach((yy) => {
      ctx.beginPath(); ctx.moveTo(24, yy); ctx.lineTo(31, yy); ctx.stroke();
    });
    [56, 72, 88].forEach((xx) => {
      ctx.beginPath(); ctx.moveTo(xx, 96); ctx.lineTo(xx, 89); ctx.stroke();
    });

    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(40, 80, 26, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#06B6D4';
    ctx.font = '900 25px system-ui, Arial, sans-serif';
    ctx.fillText('90°', 52, 64);

    ctx.restore();
  }

  function generatePngIcon(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawLogoOnCanvas(ctx, 0, 0, size);
    return c.toDataURL('image/png');
  }

  function initIconsAndManifest() {
    $('splash-logo').innerHTML = getLogoSVG(120);
    $('onboarding-logo').innerHTML = getLogoSVG(58);
    $('lock-logo').innerHTML = getLogoSVG(58);
    $('header-logo').innerHTML = getLogoSVG(38);

    state.icons.png192 = generatePngIcon(192);
    state.icons.png512 = generatePngIcon(512);

    const fav = $('app-favicon');
    const apple = $('app-apple-icon');
    if (fav) fav.href = state.icons.png192;
    if (apple) apple.href = state.icons.png192;

    if (location.protocol.startsWith('http')) {
      try {
        const dynamicManifest = {
          name: '90 Grados — Precisión en Obra',
          short_name: '90 Grados',
          start_url: location.href,
          display: 'standalone',
          background_color: '#0F172A',
          theme_color: '#0F172A',
          lang: 'es-MX',
          icons: [
            { src: state.icons.png192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
            { src: state.icons.png512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
          ]
        };
        const blob = new Blob([JSON.stringify(dynamicManifest)], { type: 'application/json' });
        $('app-manifest').href = URL.createObjectURL(blob);
      } catch {
        // Conserva manifest.json estático
      }
    }
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Descargado: ${filename}`);
  }

  /* ==========================================================================
     2. SHA-256 PURO JS + CRYPTO.SUBTLE + WEBAUTHN LOCAL
     ========================================================================== */
  function sha256Fallback(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const words = [];
    for (let i = 0; i < utf8.length; i++) {
      words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
    }
    const bitLen = utf8.length * 8;
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[((bitLen + 64 >> 9) << 4) + 15] = bitLen;

    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const rrot = (n, x) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < words.length; i += 16) {
      const W = new Array(64);
      for (let t = 0; t < 16; t++) W[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rrot(7, W[t - 15]) ^ rrot(18, W[t - 15]) ^ (W[t - 15] >>> 3);
        const s1 = rrot(17, W[t - 2]) ^ rrot(19, W[t - 2]) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rrot(6, e) ^ rrot(11, e) ^ rrot(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rrot(2, a) ^ rrot(13, a) ^ rrot(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H = [
        (H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0,
        (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0
      ];
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  async function hashPin(pin) {
    const salted = `90grados_mx_${pin}_obra`;
    if (window.crypto && window.crypto.subtle) {
      try {
        const buf = new TextEncoder().encode(salted);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        return sha256Fallback(salted);
      }
    }
    return sha256Fallback(salted);
  }

  function bufToB64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function registerLocalWebAuthn() {
    if (!window.PublicKeyCredential || !navigator.credentials) {
      return { ok: false, msg: 'Biometría WebAuthn no disponible en este navegador o sin HTTPS.' };
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new Uint8Array(16);
      crypto.getRandomValues(userId);
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: '90 Grados — Precisión en Obra' },
          user: { id: userId, name: 'usuario-local', displayName: state.profile.nombre || 'Maestro de Obra' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'preferred' },
          timeout: 45000
        }
      });
      if (cred && cred.rawId) {
        return { ok: true, credId: bufToB64(cred.rawId) };
      }
      return { ok: false, msg: 'No se pudo registrar credencial biométrica.' };
    } catch {
      return { ok: false, msg: 'Registro biométrico cancelado o no compatible en este entorno.' };
    }
  }

  async function verifyLocalWebAuthn() {
    if (!window.PublicKeyCredential || !navigator.credentials || !state.security.credId) {
      return false;
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: 'public-key', id: b64ToBuf(state.security.credId) }],
          userVerification: 'preferred',
          timeout: 45000
        }
      });
      return !!assertion;
    } catch {
      return false;
    }
  }

  /* ==========================================================================
     3. TEMAS VISUALES POR OFICIO Y ESCENAS SVG DINÁMICAS DE FONDO
     ========================================================================== */
  function getThemeBgSVG(theme) {
    if (theme === 'albanileria') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#F97316" fill="none" stroke-width="1.5">
          <rect x="40" y="380" width="120" height="55"/><rect x="165" y="380" width="120" height="55"/>
          <rect x="100" y="320" width="120" height="55"/><rect x="225" y="320" width="120" height="55"/>
          <line x1="60" y1="300" x2="680" y2="300" stroke-dasharray="8 6"/>
          <line x1="630" y1="60" x2="630" y2="270" stroke="#FACC15"/>
          <polygon points="630,300 618,270 642,270" fill="#FACC15"/>
          <path d="M440 160 L510 110 L545 145 L475 195 Z" stroke="#F97316"/>
          <line x1="527" y1="127" x2="570" y2="85"/>
        </g>
      </svg>`;
    }
    if (theme === 'tablaroca') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#38BDF8" fill="none" stroke-width="1.3">
          <path d="M0 100h800M0 200h800M0 300h800M0 400h800M0 500h800"/>
          <path d="M120 0v600M240 0v600M360 0v600M480 0v600M600 0v600M720 0v600"/>
          <rect x="120" y="100" width="240" height="400" stroke="#F59E0B" stroke-width="2" stroke-dasharray="10 6"/>
          <line x1="240" y1="0" x2="240" y2="600" stroke="#F59E0B" stroke-width="2"/>
        </g>
      </svg>`;
    }
    if (theme === 'piso') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#10B981" fill="none" stroke-width="1.4">
          <path d="M50 350 L400 180 L750 350 L400 520 Z"/>
          <path d="M137 308 L487 478M225 265 L575 435M312 222 L662 392"/>
          <path d="M137 392 L487 222M225 435 L575 265M312 478 L662 308"/>
          <path d="M560 90 h70 v45 h-70 Z" stroke="#F59E0B"/>
          <path d="M560 135 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8" stroke="#F59E0B"/>
          <path d="M130 110 h30 M145 95 v30" stroke="#F59E0B" stroke-width="3"/>
        </g>
      </svg>`;
    }
    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
      <g stroke="#06B6D4" fill="none" stroke-width="1.2">
        <rect x="90" y="90" width="620" height="420"/>
        <line x1="90" y1="60" x2="710" y2="60" stroke="#F59E0B"/>
        <line x1="90" y1="50" x2="90" y2="70" stroke="#F59E0B"/>
        <line x1="710" y1="50" x2="710" y2="70" stroke="#F59E0B"/>
        <line x1="90" y1="300" x2="710" y2="300" stroke="#EF4444" stroke-dasharray="12 6"/>
        <line x1="400" y1="90" x2="400" y2="510" stroke="#EF4444" stroke-dasharray="12 6"/>
        <circle cx="400" cy="300" r="85" stroke-dasharray="5 5"/>
      </g>
    </svg>`;
  }

  function applyTheme(themeKey) {
    const valid = TRADE_META[themeKey] ? themeKey : 'ingenieria';
    state.theme = valid;
    document.body.className = `theme-${valid}`;
    $('theme-bg-layer').innerHTML = getThemeBgSVG(valid);
    $('header-trade-label').textContent = TRADE_META[valid].label;

    document.querySelectorAll('#theme-selector .theme-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === valid);
    });
    safeWrite(STORAGE_KEYS.THEME, valid);
  }

  /* ==========================================================================
     4. MOTOR GEOMÉTRICO (HERÓN + CUADRILÁTERO REAL + TOLERANCIAS)
     ========================================================================== */
  function validTriangle(a, b, c) {
    return a > 0 && b > 0 && c > 0 && a + b > c && a + c > b && b + c > a;
  }

  function heronArea(a, b, c) {
    const s = (a + b + c) / 2;
    return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
  }

  function angleBetweenVec(v1, v2) {
    const dot = v1.x * v2.x + v1.y * v2.y;
    const m1 = Math.hypot(v1.x, v1.y);
    const m2 = Math.hypot(v2.x, v2.y);
    if (!m1 || !m2) return 90;
    return (Math.acos(clamp(dot / (m1 * m2), -1, 1)) * 180) / Math.PI;
  }

  function solveQuadrilateral(frente, fondo, izq, der, d1, d2) {
    if ([frente, fondo, izq, der, d1, d2].some((v) => !isFinite(v) || v <= 0)) {
      return { valid: false, error: 'Todas las medidas deben ser mayores a cero.' };
    }
    if (!validTriangle(frente, der, d1) || !validTriangle(fondo, izq, d1) ||
        !validTriangle(frente, izq, d2) || !validTriangle(fondo, der, d2)) {
      return {
        valid: false,
        error: 'Las medidas no cierran geométricamente (revisa que las diagonales coincidan con los 4 lados).'
      };
    }

    const area1 = heronArea(frente, der, d1) + heronArea(fondo, izq, d1);
    const area2 = heronArea(frente, izq, d2) + heronArea(fondo, der, d2);
    const area = (area1 + area2) / 2;

    const P0 = { x: 0, y: 0, name: 'Esq. Frente-Izq' };
    const P1 = { x: frente, y: 0, name: 'Esq. Frente-Der' };

    const cosA = clamp((frente * frente + d1 * d1 - der * der) / (2 * frente * d1), -1, 1);
    const alpha = Math.acos(cosA);
    const P2 = { x: d1 * Math.cos(alpha), y: d1 * Math.sin(alpha), name: 'Esq. Fondo-Der' };

    const cosB = clamp((d1 * d1 + izq * izq - fondo * fondo) / (2 * d1 * izq), -1, 1);
    const beta = Math.acos(cosB);
    const P3 = { x: izq * Math.cos(alpha + beta), y: izq * Math.sin(alpha + beta), name: 'Esq. Fondo-Izq' };

    const pts = [P0, P1, P2, P3];
    const sidePairs = [
      [frente, izq],
      [frente, der],
      [der, fondo],
      [fondo, izq]
    ];

    const corners = pts.map((p, i) => {
      const prev = pts[(i + 3) % 4];
      const next = pts[(i + 1) % 4];
      const ang = angleBetweenVec(
        { x: prev.x - p.x, y: prev.y - p.y },
        { x: next.x - p.x, y: next.y - p.y }
      );
      const diffDeg = Math.abs(ang - 90);
      const devCm = Math.max(...sidePairs[i]) * Math.abs(Math.sin((ang - 90) * Math.PI / 180)) * 100;
      return { index: i, name: p.name, x: p.x, y: p.y, angleDeg: ang, diffDeg, devCm };
    });

    const d2Calc = Math.hypot(P1.x - P3.x, P1.y - P3.y);
    const closureDiffCm = Math.abs(d2Calc - d2) * 100;
    const diagDiffCm = Math.abs(d1 - d2) * 100;

    let criticalCorner = corners[0];
    corners.forEach((c) => {
      if (c.devCm > criticalCorner.devCm) criticalCorner = c;
    });

    const descuadreMaxCm = Math.max(criticalCorner.devCm, diagDiffCm);
    const perimetro = frente + fondo + izq + der;

    let status = { level: 'ok', label: 'Dentro de tolerancia (<= 1.5 cm)', merma: 0.10 };
    if (descuadreMaxCm > 3.0) {
      status = { level: 'crit', label: 'Descuadre Crítico (> 3.0 cm)', merma: 0.15 };
    } else if (descuadreMaxCm > 1.5) {
      status = { level: 'warn', label: 'Descuadre Moderado (1.5 a 3.0 cm)', merma: 0.10 };
    }

    return {
      valid: true,
      sides: { frente, fondo, izq, der, d1, d2 },
      area,
      perimetro,
      pts,
      corners,
      criticalCorner,
      diagDiffCm,
      closureDiffCm,
      descuadreMaxCm,
      status
    };
  }

  /* ==========================================================================
     5. MÓDULO 1: PISO (CÁLCULO, SVG DARK/LIGHT Y RESULTADOS)
     ========================================================================== */
  function getPisoTileSpec() {
    const val = $('piso-formato').value;
    if (val === '60x60') return { w: 60, l: 60, name: '60 x 60 cm', defCaja: 1.44, llana: '10 x 10 mm o 12 x 12 mm (doble encolado)' };
    if (val === '45x45') return { w: 45, l: 45, name: '45 x 45 cm', defCaja: 1.62, llana: '8 x 8 mm o 10 x 10 mm' };
    if (val === '33x33') return { w: 33, l: 33, name: '33 x 33 cm', defCaja: 1.52, llana: '6 x 6 mm u 8 x 8 mm' };
    if (val === '20x120') return { w: 20, l: 120, name: '20 x 120 cm (Duela)', defCaja: 1.44, llana: '10 x 10 mm / 12 x 12 mm + niveladores' };
    const cw = Math.max(5, parseFloat($('piso-custom-w').value) || 60);
    const cl = Math.max(5, parseFloat($('piso-custom-l').value) || 60);
    const maxDim = Math.max(cw, cl);
    const llana = maxDim >= 50 ? '10 x 10 mm o 12 x 12 mm (doble encolado)' : maxDim >= 38 ? '8 x 8 mm' : '6 x 6 mm';
    return { w: cw, l: cl, name: `${cw} x ${cl} cm`, defCaja: 1.44, llana };
  }

  function renderRoomSVG(geom, opts = {}) {
    const {
      light = false,
      tileW = 0.60,
      tileL = 0.60,
      mode = 'piso',
      antiCut = null
    } = opts;

    const pts = geom.pts;
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs, 0);
    const maxX = Math.max(...xs, geom.sides.frente);
    const minY = Math.min(...ys, 0);
    const maxY = Math.max(...ys, geom.sides.izq);

    const spanX = Math.max(maxX - minX, 0.5);
    const spanY = Math.max(maxY - minY, 0.5);
    const pad = Math.max(spanX, spanY) * 0.22;

    const vbX = minX - pad;
    const vbY = -maxY - pad;
    const vbW = spanX + pad * 2;
    const vbH = spanY + pad * 2;

    const bg = light ? '#FFFFFF' : '#070D19';
    const textCol = light ? '#0F172A' : '#E2E8F0';
    const idealCol = light ? '#059669' : '#10B981';
    const realCol = light ? '#D97706' : '#F59E0B';
    const gridCol = light ? '#CBD5E1' : '#1E293B';
    const masterCol = light ? '#0284C7' : '#06B6D4';
    const critCol = '#EF4444';

    const sx = (x) => x;
    const sy = (y) => -y;
    const polyPts = pts.map((p) => `${sx(p.x).toFixed(3)},${sy(p.y).toFixed(3)}`).join(' ');

    const idealW = (geom.sides.frente + geom.sides.fondo) / 2;
    const idealH = (geom.sides.izq + geom.sides.der) / 2;
    const crit = geom.criticalCorner;
    const sw = Math.max(spanX, spanY) * 0.008;
    const fs = Math.max(spanX, spanY) * 0.042;
    const clipId = `clip_${mode}_${light ? 'L' : 'D'}_${Math.floor(Math.random() * 9999)}`;

    let gridLines = '';
    if (mode === 'piso') {
      for (let gx = minX - tileW; gx <= maxX + tileW; gx += tileW) {
        gridLines += `<line x1="${gx.toFixed(3)}" y1="${(-maxY - 1).toFixed(3)}" x2="${gx.toFixed(3)}" y2="${(-minY + 1).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.65}"/>`;
      }
      for (let gy = minY - tileL; gy <= maxY + tileL; gy += tileL) {
        gridLines += `<line x1="${(minX - 1).toFixed(3)}" y1="${(-gy).toFixed(3)}" x2="${(maxX + 1).toFixed(3)}" y2="${(-gy).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.65}"/>`;
      }
    } else if (antiCut) {
      const cx = idealW / 2;
      const cy = idealH / 2;
      const offX = antiCut.x.shiftHalf ? antiCut.x.mod / 2 : 0;
      const offY = antiCut.y.shiftHalf ? antiCut.y.mod / 2 : 0;
      for (let gx = cx + offX; gx <= maxX + 1; gx += antiCut.x.mod) {
        gridLines += `<line x1="${gx.toFixed(3)}" y1="${(-maxY - 1).toFixed(3)}" x2="${gx.toFixed(3)}" y2="${(-minY + 1).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.7}"/>`;
      }
      for (let gx = cx + offX - antiCut.x.mod; gx >= minX - 1; gx -= antiCut.x.mod) {
        gridLines += `<line x1="${gx.toFixed(3)}" y1="${(-maxY - 1).toFixed(3)}" x2="${gx.toFixed(3)}" y2="${(-minY + 1).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.7}"/>`;
      }
      for (let gy = cy + offY; gy <= maxY + 1; gy += antiCut.y.mod) {
        gridLines += `<line x1="${(minX - 1).toFixed(3)}" y1="${(-gy).toFixed(3)}" x2="${(maxX + 1).toFixed(3)}" y2="${(-gy).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.7}"/>`;
      }
      for (let gy = cy + offY - antiCut.y.mod; gy >= minY - 1; gy -= antiCut.y.mod) {
        gridLines += `<line x1="${(minX - 1).toFixed(3)}" y1="${(-gy).toFixed(3)}" x2="${(maxX + 1).toFixed(3)}" y2="${(-gy).toFixed(3)}" stroke="${gridCol}" stroke-width="${sw * 0.7}"/>`;
      }
    }

    const maestroLine = mode === 'piso'
      ? `<line x1="${(-0.15).toFixed(3)}" y1="${(-0.35).toFixed(3)}" x2="${(idealW + 0.15).toFixed(3)}" y2="${(-0.35).toFixed(3)}" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <text x="${(idealW * 0.5).toFixed(3)}" y="${(-0.42).toFixed(3)}" fill="${masterCol}" font-size="${fs * 0.85}" text-anchor="middle" font-weight="bold">HILO MAESTRO DE ARRANQUE</text>`
      : `<line x1="${(idealW / 2).toFixed(3)}" y1="${(-idealH - 0.15).toFixed(3)}" x2="${(idealW / 2).toFixed(3)}" y2="${(0.15).toFixed(3)}" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <line x1="${(-0.15).toFixed(3)}" y1="${(-idealH / 2).toFixed(3)}" x2="${(idealW + 0.15).toFixed(3)}" y2="${(-idealH / 2).toFixed(3)}" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <text x="${(idealW / 2).toFixed(3)}" y="${(-idealH / 2 - fs * 0.4).toFixed(3)}" fill="${masterCol}" font-size="${fs * 0.82}" text-anchor="middle" font-weight="bold">EJE MAESTRO</text>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(3)} ${vbY.toFixed(3)} ${vbW.toFixed(3)} ${vbH.toFixed(3)}">
      <defs>
        <clipPath id="${clipId}">
          <polygon points="${polyPts}"/>
        </clipPath>
      </defs>
      <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${bg}"/>
      <g clip-path="url(#${clipId})">${gridLines}</g>
      <rect x="0" y="${(-idealH).toFixed(3)}" width="${idealW.toFixed(3)}" height="${idealH.toFixed(3)}" fill="none" stroke="${idealCol}" stroke-width="${sw}" stroke-dasharray="${sw * 2.5} ${sw * 2}"/>
      <polygon points="${polyPts}" fill="none" stroke="${realCol}" stroke-width="${sw * 1.5}"/>
      ${maestroLine}
      <circle cx="${sx(crit.x).toFixed(3)}" cy="${sy(crit.y).toFixed(3)}" r="${(sw * 4.5).toFixed(3)}" fill="${critCol}" fill-opacity="0.28" stroke="${critCol}" stroke-width="${sw * 1.3}"/>
      <text x="${sx(crit.x).toFixed(3)}" y="${(sy(crit.y) - sw * 6).toFixed(3)}" fill="${critCol}" font-size="${fs * 0.88}" font-weight="bold" text-anchor="middle">
        ${fmt(crit.angleDeg, 1)}° (${fmt(crit.devCm, 1)} cm)
      </text>
      <text x="${(geom.sides.frente / 2).toFixed(3)}" y="${(fs * 1.4).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="middle" font-weight="bold">Frente: ${fmt(geom.sides.frente)} m</text>
      <text x="${((pts[2].x + pts[3].x) / 2).toFixed(3)}" y="${(-Math.max(pts[2].y, pts[3].y) - fs * 0.6).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="middle" font-weight="bold">Fondo: ${fmt(geom.sides.fondo)} m</text>
      <text x="${(-fs * 1.1).toFixed(3)}" y="${(-geom.sides.izq / 2).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="end">Izq: ${fmt(geom.sides.izq)}m</text>
      <text x="${(Math.max(pts[1].x, pts[2].x) + fs * 0.8).toFixed(3)}" y="${(-geom.sides.der / 2).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="start">Der: ${fmt(geom.sides.der)}m</text>
    </svg>`;
  }

  function calculatePiso(saveToHistory = true) {
    const f = parseFloat($('piso-frente').value);
    const c = parseFloat($('piso-fondo').value);
    const i = parseFloat($('piso-izq').value);
    const d = parseFloat($('piso-der').value);
    const d1 = parseFloat($('piso-d1').value);
    const d2 = parseFloat($('piso-d2').value);

    const geom = solveQuadrilateral(f, c, i, d, d1, d2);
    if (!geom.valid) {
      showToast(geom.error);
      return;
    }

    const tile = getPisoTileSpec();
    const tileArea = (tile.w / 100) * (tile.l / 100);
    const merma = geom.status.merma;
    const areaConMerma = geom.area * (1 + merma);
    const piezas = Math.ceil(areaConMerma / tileArea);

    const cajaInput = parseFloat($('piso-caja-m2').value);
    const m2Caja = cajaInput > 0 ? cajaInput : tile.defCaja;
    const cajas = Math.ceil(areaConMerma / m2Caja);

    const puertasM = Math.max(0, parseFloat($('piso-puertas').value) || 0);
    const zocloMl = Math.max(0, geom.perimetro - puertasM);

    const desnivelCm = Math.max(0, parseFloat($('piso-desnivel').value) || 0);
    const kgPorM2 = 4.8 + desnivelCm * 1.4;
    const sacosAdhesivo = Math.ceil((geom.area * kgPorM2) / 20);

    const result = {
      type: 'piso',
      timestamp: Date.now(),
      geom,
      tile,
      mermaPct: Math.round(merma * 100),
      areaConMerma,
      piezas,
      m2Caja,
      cajaCustom: cajaInput > 0,
      cajas,
      puertasM,
      zocloMl,
      desnivelCm,
      sacosAdhesivo
    };

    state.lastPisoCalc = result;
    renderPisoResults(result);

    if (saveToHistory) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'piso',
        title: `Piso ${fmt(geom.area)} m² (${tile.name})`,
        summary: `Descuadre: ${fmt(geom.descuadreMaxCm, 1)} cm | ${piezas} pzas (${cajas} cajas) | Merma ${result.mermaPct}%`,
        descuadreMaxCm: geom.descuadreMaxCm,
        inputs: {
          frente: f, fondo: c, izq: i, der: d, d1, d2,
          formato: $('piso-formato').value,
          customW: $('piso-custom-w').value,
          customL: $('piso-custom-l').value,
          cajaM2: $('piso-caja-m2').value,
          puertas: $('piso-puertas').value,
          desnivel: $('piso-desnivel').value
        },
        result
      });
      bumpUsage('piso');
    }
  }

  function renderPisoResults(r) {
    $('piso-results-wrap').classList.remove('hidden');

    const banner = $('piso-alert-box');
    banner.className = `status-banner status-${r.geom.status.level}`;
    banner.textContent = `${r.geom.status.label} — Merma recomendada: ${r.mermaPct}% | Esquina crítica: ${r.geom.criticalCorner.name} (${fmt(r.geom.criticalCorner.angleDeg, 1)}°)`;

    $('piso-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real (Herón)</span><span class="m-val">${fmt(r.geom.area)} m²</span></div>
      <div class="metric-item ${r.geom.descuadreMaxCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre Máximo</span><span class="m-val">${fmt(r.geom.descuadreMaxCm, 1)} cm</span></div>
      <div class="metric-item"><span class="m-label">Dif. Diagonales</span><span class="m-val">${fmt(r.geom.diagDiffCm, 1)} cm</span></div>
      <div class="metric-item highlight"><span class="m-label">Piezas (${r.mermaPct}% merma)</span><span class="m-val">${r.piezas} pzas</span></div>
      <div class="metric-item"><span class="m-label">Cajas (${fmt(r.m2Caja)} m²/caja)</span><span class="m-val">${r.cajas} cajas</span></div>
      <div class="metric-item"><span class="m-label">Zoclo / Rodapié</span><span class="m-val">${fmt(r.zocloMl)} ml</span></div>
      <div class="metric-item"><span class="m-label">Adhesivo (20 kg)</span><span class="m-val">${r.sacosAdhesivo} sacos</span></div>
      <div class="metric-item"><span class="m-label">Área c/ Merma</span><span class="m-val">${fmt(r.areaConMerma)} m²</span></div>
      <div class="metric-item"><span class="m-label">Formato</span><span class="m-val">${escapeHtml(r.tile.name)}</span></div>
    `;

    let closureNote = '';
    if (r.geom.closureDiffCm > 15) {
      closureNote = `<p style="color:#FCD34D;"><strong>Nota de campo:</strong> Diferencia de ${fmt(r.geom.closureDiffCm, 1)} cm en el cierre de Diagonal 2. Verifica la lectura con flexómetro.</p>`;
    }

    $('piso-extra-notes').innerHTML = `
      <p><strong>Llana dentada recomendada:</strong> ${escapeHtml(r.tile.llana)}.</p>
      <p><strong>Ángulos por esquina:</strong> ${r.geom.corners.map((c) => `${c.name}: ${fmt(c.angleDeg, 1)}°`).join(' | ')}.</p>
      ${closureNote}
    `;

    $('piso-svg-container').innerHTML = renderRoomSVG(r.geom, {
      light: false,
      tileW: r.tile.w / 100,
      tileL: r.tile.l / 100,
      mode: 'piso'
    });
  }

  /* ==========================================================================
     6. MÓDULO 2: FALSO PLAFÓN Y TABLAROCA (ANTI-CUCHILLAS + MATERIALES)
     ========================================================================== */
  function solveAntiCuchillas(span, mod) {
    if (span <= mod) {
      return { mod, shiftHalf: false, edgeCutCm: (span * 100) / 2, modeText: '1 pieza central recortada', cuchillaOk: span >= 0.15 };
    }
    const kJoint = 2 * Math.floor((span / 2) / mod);
    const cutJoint = (span - kJoint * mod) / 2;

    const kCenter = 2 * Math.floor(((span - mod) / 2) / mod);
    const cutCenter = (span - (kCenter + 1) * mod) / 2;

    if (cutJoint >= 0.15 && (cutJoint >= cutCenter || cutCenter < 0.15)) {
      return { mod, shiftHalf: false, edgeCutCm: cutJoint * 100, modeText: 'Junta al Eje Maestro', cuchillaOk: cutJoint >= 0.15 };
    }
    if (cutCenter >= 0.15 || cutCenter > cutJoint) {
      return { mod, shiftHalf: true, edgeCutCm: cutCenter * 100, modeText: 'Centro de módulo en Eje Maestro (+1/2 módulo)', cuchillaOk: cutCenter >= 0.15 };
    }
    return { mod, shiftHalf: false, edgeCutCm: cutJoint * 100, modeText: 'Junta al Eje Maestro', cuchillaOk: cutJoint >= 0.15 };
  }

  function calculatePlafon(saveToHistory = true) {
    const f = parseFloat($('plaf-frente').value);
    const c = parseFloat($('plaf-fondo').value);
    const i = parseFloat($('plaf-izq').value);
    const d = parseFloat($('plaf-der').value);
    const d1 = parseFloat($('plaf-d1').value);
    const d2 = parseFloat($('plaf-d2').value);

    const geom = solveQuadrilateral(f, c, i, d, d1, d2);
    if (!geom.valid) {
      showToast(geom.error);
      return;
    }

    const sistema = $('plaf-sistema').value;
    const bastidor = parseFloat($('plaf-bastidor').value) || 0.61;
    const anchoProm = (f + c) / 2;
    const largoProm = (i + d) / 2;
    const merma = geom.status.merma;
    const areaMerma = geom.area * (1 + merma);

    let antiCut;
    let materials = [];
    let mainQtyLabel = '';
    let mainQtyVal = '';

    if (sistema === 'reticular') {
      antiCut = {
        x: solveAntiCuchillas(anchoProm, 0.61),
        y: solveAntiCuchillas(largoProm, 0.61)
      };
      const paneles = Math.ceil(areaMerma / (0.61 * 0.61));
      const anguloPerim = Math.ceil(geom.perimetro / 3.05);
      const teesPrin = Math.ceil((largoProm * Math.ceil(anchoProm / 1.22)) / 3.66);
      const tees122 = Math.ceil(geom.area / (1.22 * 0.61));
      const tees061 = Math.ceil(geom.area / (1.22 * 0.61));
      const colgantes = Math.ceil(anchoProm / 1.22) * Math.ceil(largoProm / 1.22);

      mainQtyLabel = 'Paneles 61x61 cm';
      mainQtyVal = `${paneles} pzas`;
      materials = [
        `Paneles / galletas reticulares (61 x 61 cm): <strong>${paneles} pzas</strong> (incl. ${Math.round(merma * 100)}% merma)`,
        `Tee Principal 3.66 m (@ 1.22 m): <strong>${teesPrin} pzas</strong>`,
        `Tee Secundaria 1.22 m (@ 0.61 m): <strong>${tees122} pzas</strong>`,
        `Tee Secundaria 0.61 m: <strong>${tees061} pzas</strong>`,
        `Ángulo perimetral 3.05 m: <strong>${anguloPerim} pzas</strong>`,
        `Colgantes (alambre galv. #12 + taquetes): <strong>${colgantes} puntos</strong>`
      ];
    } else {
      antiCut = {
        x: solveAntiCuchillas(anchoProm, 1.22),
        y: solveAntiCuchillas(largoProm, 2.44)
      };
      const hojas = Math.ceil(areaMerma / (1.22 * 2.44));
      const canalListon = Math.ceil((anchoProm * (Math.floor(largoProm / bastidor) + 1)) / 3.05);
      const canaletaCarga = Math.ceil((largoProm * Math.ceil(anchoProm / 1.22)) / 3.05);
      const postes = Math.ceil(geom.perimetro / 2.44) + Math.ceil((anchoProm / 1.22) * (largoProm / 1.22));
      const anguloAmarres = Math.ceil(geom.perimetro / 3.05);
      const cintaRollos = Math.max(1, Math.ceil((geom.area * 1.4) / 75));
      const cubetasPasta = Math.max(1, Math.ceil(geom.area / 24));
      const tornillosPlaca = Math.ceil(hojas * 34);
      const tornillosEstruc = Math.ceil(geom.area * 16);

      mainQtyLabel = 'Hojas 1.22x2.44 m';
      mainQtyVal = `${hojas} hojas`;
      materials = [
        `Hojas de Tablaroca (1.22 x 2.44 m): <strong>${hojas} hojas</strong> (incl. ${Math.round(merma * 100)}% merma)`,
        `Canal Listón 3.05 m (@ ${Math.round(bastidor * 100)} cm): <strong>${canalListon} pzas</strong>`,
        `Canaleta de carga / amarre 3.05 m: <strong>${canaletaCarga} pzas</strong>`,
        `Postes / colgantes de suspensión: <strong>${postes} pzas</strong>`,
        `Ángulos perimetrales 3.05 m: <strong>${anguloAmarres} pzas</strong>`,
        `Cinta de papel o malla (rollo 75 m): <strong>${cintaRollos} rollos</strong>`,
        `Pasta Redimix (cubeta 28 kg): <strong>${cubetasPasta} cubetas</strong>`,
        `Tornillos punta fina (placa): <strong>${tornillosPlaca} pzas</strong> (~${Math.ceil(tornillosPlaca / 100)} cientos)`,
        `Tornillos punta broca (estructura): <strong>${tornillosEstruc} pzas</strong> (~${Math.ceil(tornillosEstruc / 100)} cientos)`
      ];
    }

    const result = {
      type: 'plafon',
      timestamp: Date.now(),
      geom,
      sistema,
      sistemaNombre: sistema === 'reticular' ? 'Plafón Reticular 61x61' : 'Tablaroca Placa Corrida',
      bastidor,
      antiCut,
      mermaPct: Math.round(merma * 100),
      mainQtyLabel,
      mainQtyVal,
      materials
    };

    state.lastPlafonCalc = result;
    renderPlafonResults(result);

    if (saveToHistory) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'plafon',
        title: `${result.sistemaNombre} ${fmt(geom.area)} m²`,
        summary: `${mainQtyVal} | Cortes X: ${fmt(antiCut.x.edgeCutCm, 1)} cm / Y: ${fmt(antiCut.y.edgeCutCm, 1)} cm | Descuadre ${fmt(geom.descuadreMaxCm, 1)} cm`,
        descuadreMaxCm: geom.descuadreMaxCm,
        inputs: { frente: f, fondo: c, izq: i, der: d, d1, d2, sistema, bastidor: $('plaf-bastidor').value },
        result
      });
      bumpUsage('plafon');
    }
  }

  function renderPlafonResults(r) {
    $('plafon-results-wrap').classList.remove('hidden');
    const banner = $('plafon-alert-box');
    banner.className = `status-banner status-${r.geom.status.level}`;
    banner.textContent = `${r.geom.status.label} — Modulación Anti-Cuchillas lista (${r.antiCut.x.modeText} en ancho).`;

    $('plafon-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real</span><span class="m-val">${fmt(r.geom.area)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">${escapeHtml(r.mainQtyLabel)}</span><span class="m-val">${escapeHtml(r.mainQtyVal)}</span></div>
      <div class="metric-item ${r.geom.descuadreMaxCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre Máx.</span><span class="m-val">${fmt(r.geom.descuadreMaxCm, 1)} cm</span></div>
      <div class="metric-item"><span class="m-label">Corte Perim. Ancho</span><span class="m-val">${fmt(r.antiCut.x.edgeCutCm, 1)} cm</span></div>
      <div class="metric-item"><span class="m-label">Corte Perim. Largo</span><span class="m-val">${fmt(r.antiCut.y.edgeCutCm, 1)} cm</span></div>
      <div class="metric-item"><span class="m-label">Perímetro Ángulo</span><span class="m-val">${fmt(r.geom.perimetro)} ml</span></div>
    `;

    $('plafon-materials-list').innerHTML = `
      <p><strong>Estrategia Anti-Cuchillas:</strong> Eje X: ${r.antiCut.x.modeText} (remate ${fmt(r.antiCut.x.edgeCutCm, 1)} cm) | Eje Y: ${r.antiCut.y.modeText} (remate ${fmt(r.antiCut.y.edgeCutCm, 1)} cm).</p>
      <ul>${r.materials.map((m) => `<li>${m}</li>`).join('')}</ul>
    `;

    $('plafon-svg-container').innerHTML = renderRoomSVG(r.geom, {
      light: false,
      mode: 'plafon',
      antiCut: r.antiCut
    });
  }

  /* ==========================================================================
     7. SIMULADORES VISUALES EN CANVAS 100% OFFLINE (MEMBRETADOS)
     ========================================================================== */
  function loadImageFile(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => cb(img);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function drawCoverImage(ctx, img, dx, dy, dw, dh) {
    const ir = img.width / img.height;
    const dr = dw / dh;
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (ir > dr) {
      sw = img.height * dr;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / dr;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function drawLetterheadFrame(ctx, W, H, titleText, subtitleText) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, 112);
    drawLogoOnCanvas(ctx, 24, 16, 80);

    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 26px system-ui, Arial, sans-serif';
    ctx.fillText('90 GRADOS — PRECISIÓN EN OBRA', 120, 44);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 18px system-ui, Arial, sans-serif';
    ctx.fillText(titleText, 120, 72);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '15px system-ui, Arial, sans-serif';
    ctx.fillText(subtitleText, 120, 96);

    const profName = state.profile.nombre || state.profile.empresa || 'Profesional de Obra';
    const profTel = state.profile.tel || state.profile.telEmpresa || '';
    const dateStr = new Date().toLocaleDateString('es-MX');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#06B6D4';
    ctx.font = 'bold 17px system-ui, Arial, sans-serif';
    ctx.fillText(profName, W - 24, 44);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '14px system-ui, Arial, sans-serif';
    if (state.profile.empresa && state.profile.nombre) {
      ctx.fillText(state.profile.empresa, W - 24, 68);
    }
    ctx.fillText(`${profTel ? 'Tel: ' + profTel + ' | ' : ''}${dateStr}`, W - 24, 92);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 112, W, 4);

    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, H - 52, W, 52);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, H - 52, W, 2);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 15px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra', W / 2, H - 20);
    ctx.textAlign = 'left';
  }

  function renderPisoSimulation() {
    if (!state.images.pisoArea || !state.images.pisoPieza) {
      showToast('Sube primero las 2 fotos (área actual y pieza de piso).');
      return;
    }
    const canvas = $('canvas-piso-sim');
    const W = 1200, H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    drawLetterheadFrame(ctx, W, H, 'SIMULACIÓN VISUAL DE COLOCACIÓN DE PISO', 'Previsualización técnica de acabado y boquillas en sitio');

    const imgX = 28, imgY = 134, imgW = W - 56, imgH = H - 210;
    ctx.save();
    roundRectPath(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.clip();

    drawCoverImage(ctx, state.images.pisoArea, imgX, imgY, imgW, imgH);

    const horizonPct = parseInt($('piso-sim-horizon').value, 10) / 100;
    const cols = parseInt($('piso-sim-scale').value, 10);
    const groutCol = $('piso-sim-grout').value;

    const floorTopY = imgY + imgH * horizonPct;
    const floorBottomY = imgY + imgH;
    const rows = Math.max(4, Math.round(cols * 0.85));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(imgX, floorTopY);
    ctx.lineTo(imgX + imgW, floorTopY);
    ctx.lineTo(imgX + imgW, floorBottomY);
    ctx.lineTo(imgX, floorBottomY);
    ctx.closePath();
    ctx.clip();

    const tileImg = state.images.pisoPieza;
    const vpX = imgX + imgW / 2;
    const topSpread = 0.72;
    const botSpread = 1.45;

    for (let r = 0; r < rows; r++) {
      const t0 = Math.pow(r / rows, 1.35);
      const t1 = Math.pow((r + 1) / rows, 1.35);
      const y0 = floorTopY + (floorBottomY - floorTopY) * t0;
      const y1 = floorTopY + (floorBottomY - floorTopY) * t1;
      const spread0 = topSpread + (botSpread - topSpread) * t0;
      const spread1 = topSpread + (botSpread - topSpread) * t1;

      for (let c = -1; c <= cols; c++) {
        const u0 = c / cols - 0.5;
        const u1 = (c + 1) / cols - 0.5;
        const x00 = vpX + u0 * imgW * spread0;
        const x10 = vpX + u1 * imgW * spread0;
        const x01 = vpX + u0 * imgW * spread1;
        const x11 = vpX + u1 * imgW * spread1;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x00, y0); ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1); ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.clip();

        ctx.globalAlpha = 0.88;
        const minBx = Math.min(x00, x01);
        const maxBx = Math.max(x10, x11);
        ctx.drawImage(tileImg, minBx, y0, maxBx - minBx, y1 - y0);

        ctx.fillStyle = `rgba(15, 23, 42, ${(1 - t1) * 0.25})`;
        ctx.fillRect(minBx, y0, maxBx - minBx, y1 - y0);
        ctx.restore();

        ctx.strokeStyle = groutCol;
        ctx.lineWidth = Math.max(1.5, 3 * t1);
        ctx.beginPath();
        ctx.moveTo(x00, y0); ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1); ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    const thumbW = 190, thumbH = 128;
    const tx = imgX + imgW - thumbW - 18;
    const ty = imgY + 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, tx - 8, ty - 8, thumbW + 16, thumbH + 34, 10);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCoverImage(ctx, tileImg, tx, ty, thumbW, thumbH);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 13px system-ui, Arial, sans-serif';
    ctx.fillText('PIEZA SELECCIONADA', tx + 8, ty + thumbH + 18);

    ctx.restore();
    $('piso-sim-output').classList.remove('hidden');
    showToast('Simulación de piso generada');
  }

  function renderPlafonSimulation() {
    if (!state.images.plafPanel || !state.images.plafTecho) {
      showToast('Sube las 2 fotos: placa/panel y techo destino.');
      return;
    }
    const canvas = $('canvas-plaf-sim');
    const W = 1200, H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    drawLetterheadFrame(ctx, W, H, 'SIMULACIÓN VISUAL DE FALSO PLAFÓN', 'Previsualización de placa / panel reticular instalado');

    const imgX = 28, imgY = 134, imgW = W - 56, imgH = H - 210;
    ctx.save();
    roundRectPath(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.clip();

    drawCoverImage(ctx, state.images.plafTecho, imgX, imgY, imgW, imgH);

    const zonePct = parseInt($('plaf-sim-zone').value, 10) / 100;
    const cols = parseInt($('plaf-sim-scale').value, 10);
    const ceilTop = imgY;
    const ceilBot = imgY + imgH * zonePct;
    const rows = Math.max(3, Math.round(cols * 0.65));

    ctx.save();
    ctx.beginPath();
    ctx.rect(imgX, ceilTop, imgW, ceilBot - ceilTop);
    ctx.clip();

    const vpX = imgX + imgW / 2;
    const topSpread = 1.4;
    const botSpread = 0.78;
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows;
      const t1 = (r + 1) / rows;
      const y0 = ceilTop + (ceilBot - ceilTop) * t0;
      const y1 = ceilTop + (ceilBot - ceilTop) * t1;
      const sp0 = topSpread + (botSpread - topSpread) * t0;
      const sp1 = topSpread + (botSpread - topSpread) * t1;

      for (let c = -1; c <= cols; c++) {
        const u0 = c / cols - 0.5;
        const u1 = (c + 1) / cols - 0.5;
        const x00 = vpX + u0 * imgW * sp0;
        const x10 = vpX + u1 * imgW * sp0;
        const x01 = vpX + u0 * imgW * sp1;
        const x11 = vpX + u1 * imgW * sp1;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x00, y0); ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1); ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = 0.86;
        const minBx = Math.min(x00, x01);
        const maxBx = Math.max(x10, x11);
        ctx.drawImage(state.images.plafPanel, minBx, y0, maxBx - minBx, y1 - y0);
        ctx.restore();

        ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x00, y0); ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1); ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    const thumbW = 190, thumbH = 122;
    const tx = imgX + imgW - thumbW - 18;
    const ty = imgY + imgH - thumbH - 42;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, tx - 8, ty - 8, thumbW + 16, thumbH + 34, 10);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCoverImage(ctx, state.images.plafPanel, tx, ty, thumbW, thumbH);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 13px system-ui, Arial, sans-serif';
    ctx.fillText('PLACA / PANEL BASE', tx + 8, ty + thumbH + 18);

    ctx.restore();
    $('plaf-sim-output').classList.remove('hidden');
    showToast('Simulación de plafón generada');
  }

  /* ==========================================================================
     8. CATÁLOGO DECORATIVO DE PLAFÓN (5 DISEÑOS EN CANVAS)
     ========================================================================== */
  function getCatalogThumbSVG(id) {
    const svgs = {
      cajillo: `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#1E293B"/><rect x="12" y="10" width="136" height="70" fill="#E2E8F0"/><rect x="28" y="22" width="104" height="46" fill="#94A3B8" stroke="#FDE68A" stroke-width="3"/></svg>`,
      isla: `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#334155"/><rect x="34" y="20" width="92" height="50" rx="4" fill="#F8FAFC" stroke="#FDE68A" stroke-width="4"/></svg>`,
      reticula: `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#475569"/><g fill="#F1F5F9" stroke="#1E293B" stroke-width="2"><rect x="15" y="12" width="40" height="30"/><rect x="60" y="12" width="40" height="30"/><rect x="105" y="12" width="40" height="30"/><rect x="15" y="48" width="40" height="30"/><rect x="60" y="48" width="40" height="30"/><rect x="105" y="48" width="40" height="30"/></g></svg>`,
      boveda: `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#334155"/><path d="M22 72 Q80 12 138 72 Z" fill="#F8FAFC" stroke="#FDE68A" stroke-width="3"/></svg>`,
      listones: `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="#1E293B"/><g fill="#D97706"><rect x="18" y="12" width="124" height="10"/><rect x="18" y="30" width="124" height="10"/><rect x="18" y="48" width="124" height="10"/><rect x="18" y="66" width="124" height="10"/></g></svg>`
    };
    return svgs[id] || svgs.cajillo;
  }

  function renderCatalogGrid() {
    $('catalog-grid').innerHTML = CATALOG_DESIGNS.map((d) => `
      <button type="button" class="cat-card ${d.id === state.selectedCatalog ? 'active' : ''}" data-cat="${d.id}">
        ${getCatalogThumbSVG(d.id)}
        <strong>${escapeHtml(d.name)}</strong>
        <small>${escapeHtml(d.desc)}</small>
      </button>
    `).join('');

    $('catalog-grid').querySelectorAll('.cat-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCatalog = btn.dataset.cat;
        renderCatalogGrid();
      });
    });
  }

  function renderDecorativeCatalog() {
    const canvas = $('canvas-cat-sim');
    const W = 1200, H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const designObj = CATALOG_DESIGNS.find((d) => d.id === state.selectedCatalog) || CATALOG_DESIGNS[0];
    drawLetterheadFrame(ctx, W, H, `PROPUESTA DECORATIVA: ${designObj.name.toUpperCase()}`, designObj.desc);

    const imgX = 28, imgY = 134, imgW = W - 56, imgH = H - 210;
    ctx.save();
    roundRectPath(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.clip();

    if (state.images.catTecho) {
      drawCoverImage(ctx, state.images.catTecho, imgX, imgY, imgW, imgH);
    } else {
      const grad = ctx.createLinearGradient(0, imgY, 0, imgY + imgH);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(0.5, '#1E293B');
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.fillRect(imgX, imgY, imgW, imgH);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(imgX, imgY, imgW, imgH * 0.44);
    }

    const posY = parseInt($('cat-pos-y').value, 10) / 100;
    const posX = parseInt($('cat-pos-x').value, 10) / 100;
    const scale = parseInt($('cat-scale').value, 10) / 100;
    const ledColor = $('cat-led-color').value;

    const cx = imgX + imgW * (0.5 + posX);
    const cy = imgY + imgH * posY;
    const dw = imgW * 0.72 * scale;
    const dh = imgH * 0.28 * scale;
    const left = cx - dw / 2;
    const top = cy - dh / 2;

    ctx.save();
    ctx.shadowColor = ledColor;
    ctx.shadowBlur = 28;

    if (state.selectedCatalog === 'cajillo') {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.beginPath();
      ctx.moveTo(left - 50, top - 25);
      ctx.lineTo(left + dw + 50, top - 25);
      ctx.lineTo(left + dw + 10, top + dh + 20);
      ctx.lineTo(left - 10, top + dh + 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.moveTo(left + 35, top + 12);
      ctx.lineTo(left + dw - 35, top + 12);
      ctx.lineTo(left + dw - 55, top + dh - 14);
      ctx.lineTo(left + 55, top + dh - 14);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = ledColor;
      ctx.lineWidth = 6;
      ctx.stroke();
    } else if (state.selectedCatalog === 'isla') {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      ctx.strokeStyle = ledColor;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(left + 35, top);
      ctx.lineTo(left + dw - 35, top);
      ctx.lineTo(left + dw, top + dh);
      ctx.lineTo(left, top + dh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = ledColor;
      for (let s = 1; s <= 4; s++) {
        ctx.beginPath();
        ctx.arc(left + (dw * s) / 5, top + dh * 0.5, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.selectedCatalog === 'reticula') {
      const cols = 4, rows = 3;
      for (let r = 0; r < rows; r++) {
        const y0 = top + (dh * r) / rows;
        const y1 = top + (dh * (r + 1)) / rows;
        for (let c = 0; c < cols; c++) {
          const x0 = left + (dw * c) / cols;
          const x1 = left + (dw * (c + 1)) / cols;
          ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
          ctx.fillRect(x0 + 6, y0 + 5, x1 - x0 - 12, y1 - y0 - 10);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 5;
          ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    } else if (state.selectedCatalog === 'boveda') {
      const grad = ctx.createLinearGradient(left, top, left, top + dh);
      grad.addColorStop(0, '#F8FAFC');
      grad.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = grad;
      ctx.strokeStyle = ledColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(left, top + dh);
      ctx.quadraticCurveTo(cx, top - dh * 0.45, left + dw, top + dh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      const count = 6;
      for (let k = 0; k < count; k++) {
        const ly = top + (dh * k) / count;
        ctx.fillStyle = '#B45309';
        ctx.fillRect(left, ly, dw, dh / (count * 1.6));
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(left, ly, dw, 4);
      }
    }
    ctx.restore();
    ctx.restore();

    $('cat-output').classList.remove('hidden');
    showToast(`Diseño "${designObj.name}" aplicado`);
  }

  /* ==========================================================================
     9. MÓDULO 3: MUROS, BOQUILLAS, COLUMNAS Y FOTO CALIBRADA (SHOELACE)
     ========================================================================== */
  function recalculateMuros(saveToHistory = false) {
    const criterio = document.querySelector('input[name="muro-criterio"]:checked').value;
    const sumarCols = $('col-sumar-acabado').checked;

    const areaBrutaMuros = state.murosItems.reduce((acc, m) => acc + m.area, 0);
    const areaVanos = state.vanosItems.reduce((acc, v) => acc + v.areaTotal, 0);
    const mlBoquillas = state.vanosItems.reduce((acc, v) => acc + v.boquillaTotal, 0);

    const areaCols = state.colsItems.reduce((acc, c) => acc + c.areaLateral, 0);
    const volCols = state.colsItems.reduce((acc, c) => acc + c.volumen, 0);
    const mlAristasCols = state.colsItems.reduce((acc, c) => acc + c.aristasMl, 0);

    const areaDescontada = criterio === 'descontar' ? areaVanos : 0;
    const areaNetMuros = Math.max(0, areaBrutaMuros - areaDescontada);
    const areaTotalAcabados = areaNetMuros + (sumarCols ? areaCols : 0);

    const litrosPintura = Math.ceil((areaTotalAcabados * 2) / 9);
    const bultosYesoPasta = Math.ceil(areaTotalAcabados / 10);
    const totalEsquinerosMl = mlBoquillas + mlAristasCols;
    const piezasEsquinero = Math.ceil(totalEsquinerosMl / 2.44);

    const res = {
      type: 'muros',
      timestamp: Date.now(),
      criterio,
      sumarCols,
      areaBrutaMuros,
      areaVanos,
      areaDescontada,
      areaCols,
      volCols,
      mlBoquillas,
      mlAristasCols,
      totalEsquinerosMl,
      piezasEsquinero,
      areaTotalAcabados,
      litrosPintura,
      bultosYesoPasta,
      muros: [...state.murosItems],
      vanos: [...state.vanosItems],
      cols: [...state.colsItems]
    };

    state.lastMurosCalc = res;

    $('muros-metrics-grid').innerHTML = `
      <div class="metric-item"><span class="m-label">Muros/Techos Brutos</span><span class="m-val">${fmt(areaBrutaMuros)} m²</span></div>
      <div class="metric-item"><span class="m-label">Vanos (${criterio === 'descontar' ? 'Descontados' : 'Parejo'})</span><span class="m-val">${fmt(areaDescontada)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">Total Netos Acabados</span><span class="m-val">${fmt(areaTotalAcabados)} m²</span></div>
      <div class="metric-item highlight"><span class="m-label">Boquillas Vanos</span><span class="m-val">${fmt(mlBoquillas)} ml</span></div>
      <div class="metric-item"><span class="m-label">Área Lateral Columnas</span><span class="m-val">${fmt(areaCols)} m²</span></div>
      <div class="metric-item"><span class="m-label">Concreto Columnas</span><span class="m-val">${fmt(volCols, 3)} m³</span></div>
    `;

    $('muros-yields').innerHTML = `
      <p><strong>Rendimientos orientativos sobre ${fmt(areaTotalAcabados)} m² netos:</strong></p>
      <ul>
        <li>Pintura vinílica (2 manos): <strong>~${litrosPintura} litros</strong></li>
        <li>Yeso / Estuco / Pasta (bulto 40 kg): <strong>~${bultosYesoPasta} bultos</strong></li>
        <li>Boquillas + aristas columnas: <strong>${fmt(totalEsquinerosMl)} ml</strong> (~${piezasEsquinero} esquineros de 2.44 m)</li>
      </ul>
    `;

    if (saveToHistory && (state.murosItems.length || state.colsItems.length)) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'muros',
        title: `Muros y Columnas ${fmt(areaTotalAcabados)} m²`,
        summary: `Criterio: ${criterio === 'descontar' ? 'Descontando vanos' : 'Parejo'} | Boquillas: ${fmt(mlBoquillas)} ml | Concreto cols: ${fmt(volCols, 2)} m³`,
        descuadreMaxCm: 0,
        inputs: {
          criterio, sumarCols,
          muros: JSON.parse(JSON.stringify(state.murosItems)),
          vanos: JSON.parse(JSON.stringify(state.vanosItems)),
          cols: JSON.parse(JSON.stringify(state.colsItems))
        },
        result: res
      });
      bumpUsage('muros');
    }
  }

  function renderMurosLists() {
    $('lista-muros').innerHTML = state.murosItems.map((m, idx) => `
      <div class="item-chip">
        <span><strong>${escapeHtml(m.nombre)}</strong> (${fmt(m.largo)} x ${fmt(m.alto)} m) = <strong>${fmt(m.area)} m²</strong></span>
        <button type="button" data-del-muro="${idx}">Quitar</button>
      </div>
    `).join('') || '<p class="small-note">Sin muros o techos agregados.</p>';

    $('lista-vanos').innerHTML = state.vanosItems.map((v, idx) => `
      <div class="item-chip">
        <span><strong>${escapeHtml(v.nombre)}</strong> x${v.cant} (${v.tipo === 'puerta' ? '3 lados' : '4 lados'}) | -${fmt(v.areaTotal)} m² | Boquilla: <strong>${fmt(v.boquillaTotal)} ml</strong></span>
        <button type="button" data-del-vano="${idx}">Quitar</button>
      </div>
    `).join('') || '<p class="small-note">Sin puertas o ventanas registradas.</p>';

    $('lista-cols').innerHTML = state.colsItems.map((c, idx) => `
      <div class="item-chip">
        <span><strong>Col. ${c.tipo}</strong> x${c.cant} (H=${fmt(c.alto)}m) | Forro: <strong>${fmt(c.areaLateral)} m²</strong> | Concreto: ${fmt(c.volumen, 3)} m³</span>
        <button type="button" data-del-col="${idx}">Quitar</button>
      </div>
    `).join('') || '<p class="small-note">Sin columnas registradas.</p>';

    $('lista-muros').querySelectorAll('[data-del-muro]').forEach((b) => {
      b.onclick = () => { state.murosItems.splice(Number(b.dataset.delMuro), 1); renderMurosLists(); recalculateMuros(false); };
    });
    $('lista-vanos').querySelectorAll('[data-del-vano]').forEach((b) => {
      b.onclick = () => { state.vanosItems.splice(Number(b.dataset.delVano), 1); renderMurosLists(); recalculateMuros(false); };
    });
    $('lista-cols').querySelectorAll('[data-del-col]').forEach((b) => {
      b.onclick = () => { state.colsItems.splice(Number(b.dataset.delCol), 1); renderMurosLists(); recalculateMuros(false); };
    });
  }

  /* --- Sub-modo B: Foto con Referencia Calibrada (Shoelace) --- */
  function drawCalibCanvas() {
    const canvas = $('canvas-muro-foto');
    const cp = state.calibPhoto;
    if (!cp.img) {
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 18px system-ui, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sube una foto frontal del muro aquí', 320, 185);
      return;
    }

    const maxW = 900;
    const scale = Math.min(1, maxW / cp.img.width);
    canvas.width = Math.round(cp.img.width * scale);
    canvas.height = Math.round(cp.img.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(cp.img, 0, 0, canvas.width, canvas.height);

    if (cp.refPts.length > 0) {
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 4;
      if (cp.refPts.length === 2) {
        ctx.beginPath();
        ctx.moveTo(cp.refPts[0].x, cp.refPts[0].y);
        ctx.lineTo(cp.refPts[1].x, cp.refPts[1].y);
        ctx.stroke();
      }
      cp.refPts.forEach((p, idx) => {
        ctx.fillStyle = '#06B6D4';
        ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`R${idx + 1}`, p.x, p.y + 4);
      });
    }

    if (cp.wallPts.length > 0) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      cp.wallPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (cp.wallPts.length === 4) {
        ctx.closePath();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fill();
      }
      ctx.stroke();

      cp.wallPts.forEach((p, idx) => {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${idx + 1}`, p.x, p.y + 5);
      });
    }
    updateCalibStatus();
  }

  function updateCalibStatus() {
    const cp = state.calibPhoto;
    const status = $('calib-status');
    const resBox = $('foto-muro-result');
    if (!cp.img) {
      status.className = 'status-banner status-info mt-sm';
      status.textContent = 'Sube una foto frontal para calibrar.';
      resBox.classList.add('hidden');
      return;
    }
    if (cp.refPts.length < 2) {
      status.className = 'status-banner status-info mt-sm';
      status.textContent = `Paso 1: Toca los 2 extremos del objeto de referencia (${cp.refPts.length}/2).`;
      resBox.classList.add('hidden');
      return;
    }
    if (cp.wallPts.length < 4) {
      status.className = 'status-banner status-warn mt-sm';
      status.textContent = `Paso 2: Toca las 4 esquinas del muro en orden (${cp.wallPts.length}/4).`;
      resBox.classList.add('hidden');
      return;
    }

    const refMeters = Math.max(0.05, parseFloat($('ref-meters').value) || 0.28);
    const pxRef = Math.hypot(cp.refPts[1].x - cp.refPts[0].x, cp.refPts[1].y - cp.refPts[0].y);
    if (pxRef < 5) {
      status.className = 'status-banner status-crit mt-sm';
      status.textContent = 'Los 2 puntos de referencia están muy juntos. Reinicia y márcalos de nuevo.';
      return;
    }
    const mPerPx = refMeters / pxRef;

    const ptsM = cp.wallPts.map((p) => ({ x: p.x * mPerPx, y: p.y * mPerPx }));
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      sum += ptsM[i].x * ptsM[j].y - ptsM[j].x * ptsM[i].y;
    }
    const areaM2 = Math.abs(sum) / 2;
    const xs = ptsM.map((p) => p.x);
    const ys = ptsM.map((p) => p.y);
    const estW = Math.max(...xs) - Math.min(...xs);
    const estH = Math.max(...ys) - Math.min(...ys);

    cp.lastResult = { areaM2, estW, estH, refMeters };
    status.className = 'status-banner status-ok mt-sm';
    status.textContent = `Área calibrada lista: ${fmt(areaM2)} m² (Aprox. ${fmt(estW)} m x ${fmt(estH)} m).`;

    $('foto-muro-metrics').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área (Shoelace)</span><span class="m-val">${fmt(areaM2)} m²</span></div>
      <div class="metric-item"><span class="m-label">Ancho Aprox.</span><span class="m-val">${fmt(estW)} m</span></div>
      <div class="metric-item"><span class="m-label">Alto Aprox.</span><span class="m-val">${fmt(estH)} m</span></div>
    `;
    resBox.classList.remove('hidden');
  }

  /* ==========================================================================
     10. CONSEJOS INTELIGENTES, HISTORIAL E INFORME MEMBRETADO
     ========================================================================== */
  function bumpUsage(mod) {
    state.usage[mod] = (state.usage[mod] || 0) + 1;
    safeWrite(STORAGE_KEYS.USAGE, state.usage);
  }

  function openSmartTips() {
    const recentCrit = state.history.find((h) => h.descuadreMaxCm > 3);
    const entries = Object.entries(state.usage).sort((a, b) => b[1] - a[1]);
    const topMod = entries[0] && entries[0][1] > 0 ? entries[0][0] : 'piso';

    const tradeAdvice = {
      ingenieria: 'Verifica el cierre de diagonales en campo y documenta cualquier descuadre > 3 cm en bitácora antes de recibir frentes.',
      albanileria: 'Antes de aplanar o pegar block, corre reventones de hilo maestro con plomada en las 4 esquinas para repartir desplomes.',
      tablaroca: 'Nunca dejes cuchillas menores a 15 cm en perímetros; desplaza medio módulo tu eje maestro y respeta la modulación @ 61 cm.',
      piso: 'En formatos mayores a 60x60 cm usa doble encolado (pega-azulejo en firme y en espalda de pieza) y crucetas con nivelador.'
    }[state.theme];

    const modAdvice = {
      piso: 'Módulo más usado (Piso): Revisa que el firme esté barrido y húmedo (sin encharcar) para no quemar el adhesivo.',
      plafon: 'Módulo más usado (Plafón): Nivela primero tu ángulo perimetral con nivel láser o manguera transparente antes de colgar Tees o canaletas.',
      muros: 'Módulo más usado (Muros): Confirma por escrito con el cliente si el cobro es descontando vanos o parejo antes de iniciar el trabajo.'
    }[topMod];

    $('tips-content').innerHTML = `
      ${recentCrit ? `<div class="status-banner status-crit">Alerta reciente: Se detectó un descuadre de ${fmt(recentCrit.descuadreMaxCm, 1)} cm en "${escapeHtml(recentCrit.title)}". Prevé 15% de merma y arranca con hilo maestro separado del muro chueco.</div>` : ''}
      <h4>Recomendación por Oficio (${escapeHtml(TRADE_META[state.theme].label)})</h4>
      <p>${escapeHtml(tradeAdvice)}</p>
      <h4>Análisis de tu actividad en obra</h4>
      <p>${escapeHtml(modAdvice)}</p>
      <h4>Guía paso a paso para aprendices</h4>
      <ul>
        <li><strong>Paso 1 — Mide las 4 paredes y las 2 diagonales en cruz:</strong> Si las diagonales difieren más de 3 cm, el cuarto está fuera de escuadra.</li>
        <li><strong>Paso 2 — Traza el Hilo o Eje Maestro:</strong> Nunca pegues la primera hilada pegada a un muro chueco; traza tu escuadra con el método 3-4-5 o desde el centro.</li>
        <li><strong>Paso 3 — Evita cuchillas:</strong> Presenta piezas en seco o usa el cálculo Anti-Cuchillas para que los recortes de las orillas queden simétricos y mayores a 15 cm.</li>
        <li><strong>Paso 4 — Entrega respaldo técnico:</strong> Genera siempre el Informe Membretado en PDF o WhatsApp para justificar materiales y merma ante el cliente.</li>
      </ul>
    `;
    $('tips-modal').classList.remove('hidden');
  }

  function pushHistory(entry) {
    state.history.unshift(entry);
    if (state.history.length > 40) state.history = state.history.slice(0, 40);
    safeWrite(STORAGE_KEYS.HISTORY, state.history);
    renderHistory();
  }

  function renderHistory() {
    const list = $('history-list');
    if (!state.history.length) {
      list.innerHTML = '<div class="card"><p class="muted-text">Aún no hay mediciones guardadas. Realiza un cálculo en Piso, Plafón o Muros para guardarlo automáticamente aquí.</p></div>';
      return;
    }
    list.innerHTML = state.history.map((h, idx) => `
      <div class="history-card">
        <div class="history-top">
          <span class="hist-tag">${h.module.toUpperCase()}</span>
          <small class="muted-text">${new Date(h.result.timestamp).toLocaleString('es-MX')}</small>
        </div>
        <strong>${escapeHtml(h.title)}</strong>
        <p class="muted-text">${escapeHtml(h.summary)}</p>
        <div class="hist-actions">
          <button type="button" class="btn btn-primary small-btn" data-dup="${idx}">Duplicar</button>
          <button type="button" class="btn btn-cyan small-btn" data-rpt="${idx}">Ver Informe</button>
          <button type="button" class="btn btn-ghost small-btn" data-del="${idx}">Eliminar</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-dup]').forEach((b) => {
      b.onclick = () => duplicateHistoryItem(Number(b.dataset.dup));
    });
    list.querySelectorAll('[data-rpt]').forEach((b) => {
      b.onclick = () => openClientPrompt(state.history[Number(b.dataset.rpt)].result);
    });
    list.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = () => {
        state.history.splice(Number(b.dataset.del), 1);
        safeWrite(STORAGE_KEYS.HISTORY, state.history);
        renderHistory();
        showToast('Registro eliminado');
      };
    });
  }

  function duplicateHistoryItem(idx) {
    const h = state.history[idx];
    if (!h) return;
    const inp = h.inputs;
    if (h.module === 'piso') {
      $('piso-frente').value = inp.frente;
      $('piso-fondo').value = inp.fondo;
      $('piso-izq').value = inp.izq;
      $('piso-der').value = inp.der;
      $('piso-d1').value = inp.d1;
      $('piso-d2').value = inp.d2;
      $('piso-formato').value = inp.formato;
      $('piso-custom-dims').classList.toggle('hidden', inp.formato !== 'custom');
      $('piso-custom-w').value = inp.customW || 60;
      $('piso-custom-l').value = inp.customL || 60;
      $('piso-caja-m2').value = inp.cajaM2 || '';
      $('piso-puertas').value = inp.puertas || '';
      $('piso-desnivel').value = inp.desnivel || '';
      switchNav('view-piso');
      switchSubtab('piso', 'piso-calc');
      calculatePiso(false);
    } else if (h.module === 'plafon') {
      $('plaf-frente').value = inp.frente;
      $('plaf-fondo').value = inp.fondo;
      $('plaf-izq').value = inp.izq;
      $('plaf-der').value = inp.der;
      $('plaf-d1').value = inp.d1;
      $('plaf-d2').value = inp.d2;
      $('plaf-sistema').value = inp.sistema;
      $('plaf-bastidor').value = inp.bastidor;
      switchNav('view-plafon');
      switchSubtab('plafon', 'plafon-calc');
      calculatePlafon(false);
    } else if (h.module === 'muros') {
      state.murosItems = JSON.parse(JSON.stringify(inp.muros || []));
      state.vanosItems = JSON.parse(JSON.stringify(inp.vanos || []));
      state.colsItems = JSON.parse(JSON.stringify(inp.cols || []));
      const radio = document.querySelector(`input[name="muro-criterio"][value="${inp.criterio}"]`);
      if (radio) radio.checked = true;
      $('col-sumar-acabado').checked = !!inp.sumarCols;
      renderMurosLists();
      recalculateMuros(false);
      switchNav('view-muros');
      switchSubtab('muros', 'muros-rapidas');
    }
    showToast('Medición duplicada. Ajusta las medidas del nuevo cuarto.');
  }

  function openClientPrompt(reportData) {
    if (!reportData) {
      showToast('Primero realiza un cálculo para generar su informe.');
      return;
    }
    state.activeReportData = reportData;
    $('client-prompt-modal').classList.remove('hidden');
  }

  function buildMurosDiagramSVG(r) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180">
      <rect width="600" height="180" fill="#FFFFFF"/>
      <rect x="20" y="20" width="220" height="130" fill="#F8FAFC" stroke="#0F172A" stroke-width="2"/>
      <rect x="55" y="50" width="60" height="55" fill="#FFFFFF" stroke="#0284C7" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="145" y="45" width="55" height="105" fill="#FFFFFF" stroke="#D97706" stroke-width="2"/>
      <text x="130" y="168" font-size="12" fill="#0F172A" text-anchor="middle" font-weight="bold">Muros y Vanos (${fmt(r.areaTotalAcabados)} m² netos)</text>
      <rect x="310" y="30" width="65" height="120" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <circle cx="475" cy="90" r="45" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <text x="415" y="168" font-size="12" fill="#0F172A" text-anchor="middle" font-weight="bold">Columnas: ${fmt(r.areaCols)} m² | ${fmt(r.volCols, 3)} m³</text>
    </svg>`;
  }

  function renderReportPreview(cliente, espacio) {
    const r = state.activeReportData;
    if (!r) return;

    const now = new Date();
    const folio = `90G-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getTime()).slice(-4)}`;
    const fecha = now.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
    const profNombre = state.profile.nombre || 'Responsable Técnico de Obra';
    const profEmpresa = state.profile.empresa || '90 Grados — Precisión en Obra';
    const profTel = [state.profile.tel, state.profile.telEmpresa].filter(Boolean).join(' / ') || 'Uso local';

    let rowsHtml = '';
    let diagramHtml = '';
    let dictamen = '';
    let waText = `*INFORME TÉCNICO 90 GRADOS*\nFolio: ${folio}\nFecha: ${fecha}\n`;
    if (profNombre) waText += `Responsable: ${profNombre}\n`;
    if (cliente) waText += `Cliente: ${cliente}\n`;
    if (espacio) waText += `Espacio: ${espacio}\n`;

    if (r.type === 'piso') {
      diagramHtml = renderRoomSVG(r.geom, {
        light: true,
        tileW: r.tile.w / 100,
        tileL: r.tile.l / 100,
        mode: 'piso'
      });
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Superficie real (Fórmula de Herón)</td><td><strong>${fmt(r.geom.area)} m²</strong></td></tr>
        <tr><td>Medidas capturadas (m)</td><td>Frente ${fmt(r.geom.sides.frente)} | Fondo ${fmt(r.geom.sides.fondo)} | Izq ${fmt(r.geom.sides.izq)} | Der ${fmt(r.geom.sides.der)} | D1 ${fmt(r.geom.sides.d1)} | D2 ${fmt(r.geom.sides.d2)}</td></tr>
        <tr><td>Descuadre máximo / Tolerancia</td><td><strong>${fmt(r.geom.descuadreMaxCm, 1)} cm</strong> — ${escapeHtml(r.geom.status.label)} (Esquina crítica: ${escapeHtml(r.geom.criticalCorner.name)}, ${fmt(r.geom.criticalCorner.angleDeg, 1)}°)</td></tr>
        <tr><td>Formato seleccionado y merma</td><td>${escapeHtml(r.tile.name)} | Merma aplicada: <strong>${r.mermaPct}%</strong> (${fmt(r.areaConMerma)} m²)</td></tr>
        <tr><td>Material requerido (piezas y cajas)</td><td><strong>${r.piezas} piezas</strong> (~<strong>${r.cajas} cajas</strong> de ${fmt(r.m2Caja)} m²)</td></tr>
        <tr><td>Zoclo / Rodapié perimetral</td><td><strong>${fmt(r.zocloMl)} ml</strong> (descontando ${fmt(r.puertasM)} m de puertas)</td></tr>
        <tr><td>Adhesivo y llana dentada</td><td><strong>${r.sacosAdhesivo} sacos</strong> (20 kg, desnivel ${fmt(r.desnivelCm, 1)} cm) | Llana ${escapeHtml(r.tile.llana)}</td></tr>
      `;
      dictamen = r.geom.descuadreMaxCm > 3
        ? `Se detecta un descuadre crítico de ${fmt(r.geom.descuadreMaxCm, 1)} cm superior a la tolerancia recomendada (3.0 cm). Es indispensable trazar el hilo maestro de arranque desde el eje central/referencia a 90° y considerar 15% de merma para absorber los cortes perimetrales.`
        : `El área presenta un descuadre de ${fmt(r.geom.descuadreMaxCm, 1)} cm (${r.geom.status.label}). Se recomienda arrancar con hilo maestro guiado sobre el frente principal y respetar 10% de merma estándar.`;
      waText += `\n*COLOCACIÓN DE PISO*\n• Área real: ${fmt(r.geom.area)} m²\n• Descuadre máx: ${fmt(r.geom.descuadreMaxCm, 1)} cm (${r.geom.status.label})\n• Formato: ${r.tile.name} | Merma: ${r.mermaPct}%\n• Material: ${r.piezas} pzas (${r.cajas} cajas)\n• Zoclo: ${fmt(r.zocloMl)} ml\n• Adhesivo: ${r.sacosAdhesivo} sacos 20kg\n\n_${dictamen}_`;
    } else if (r.type === 'plafon') {
      diagramHtml = renderRoomSVG(r.geom, { light: true, mode: 'plafon', antiCut: r.antiCut });
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Sistema constructivo</td><td><strong>${escapeHtml(r.sistemaNombre)}</strong> (Bastidor @ ${Math.round(r.bastidor * 100)} cm)</td></tr>
        <tr><td>Superficie real del techo</td><td><strong>${fmt(r.geom.area)} m²</strong> | Perímetro: ${fmt(r.geom.perimetro)} ml</td></tr>
        <tr><td>Descuadre máximo</td><td><strong>${fmt(r.geom.descuadreMaxCm, 1)} cm</strong> — ${escapeHtml(r.geom.status.label)}</td></tr>
        <tr><td>Modulación Anti-Cuchillas (Eje Maestro)</td><td>Ancho: ${escapeHtml(r.antiCut.x.modeText)} (remate ${fmt(r.antiCut.x.edgeCutCm, 1)} cm) | Largo: ${escapeHtml(r.antiCut.y.modeText)} (remate ${fmt(r.antiCut.y.edgeCutCm, 1)} cm)</td></tr>
        <tr><td>Desglose de materiales (incl. ${r.mermaPct}% merma)</td><td><ul>${r.materials.map((m) => `<li>${m}</li>`).join('')}</ul></td></tr>
      `;
      dictamen = `Modulación calculada con algoritmo Anti-Cuchillas para evitar recortes perimetrales menores a 15 cm. Cortar remates simétricos de ${fmt(r.antiCut.x.edgeCutCm, 1)} cm en ancho y ${fmt(r.antiCut.y.edgeCutCm, 1)} cm en largo.`;
      waText += `\n*${r.sistemaNombre.toUpperCase()}*\n• Área: ${fmt(r.geom.area)} m²\n• ${r.mainQtyLabel}: ${r.mainQtyVal}\n• Descuadre: ${fmt(r.geom.descuadreMaxCm, 1)} cm\n• Cortes Anti-Cuchillas: ${fmt(r.antiCut.x.edgeCutCm, 1)} cm x ${fmt(r.antiCut.y.edgeCutCm, 1)} cm\n\n_${dictamen}_`;
    } else {
      diagramHtml = buildMurosDiagramSVG(r);
      const criterioTxt = r.criterio === 'descontar' ? 'Descontando vanos' : 'Medición pareja (sin descontar vanos)';
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Criterio de medición</td><td><strong>${criterioTxt}</strong></td></tr>
        <tr><td>Superficie bruta de muros y techos</td><td>${fmt(r.areaBrutaMuros)} m² (${r.muros.length} elementos)</td></tr>
        <tr><td>Vanos (puertas/ventanas)</td><td>-${fmt(r.areaDescontada)} m² descontados | Boquillas: <strong>${fmt(r.mlBoquillas)} ml</strong></td></tr>
        <tr><td>Columnas (${r.cols.length} registros)</td><td>Área lateral: <strong>${fmt(r.areaCols)} m²</strong> (${r.sumarCols ? 'Sumada a acabados' : 'Solo informativa'}) | Concreto: <strong>${fmt(r.volCols, 3)} m³</strong></td></tr>
        <tr><td>Superficie neta total de acabados</td><td><strong>${fmt(r.areaTotalAcabados)} m²</strong></td></tr>
        <tr><td>Boquillas y esquineros totales</td><td><strong>${fmt(r.totalEsquinerosMl)} ml</strong> (~${r.piezasEsquinero} esquineros de 2.44 m)</td></tr>
        <tr><td>Rendimiento orientativo</td><td>Pintura (2 manos): ~${r.litrosPintura} L | Yeso/Estuco/Pasta: ~${r.bultosYesoPasta} bultos (40 kg)</td></tr>
      `;
      dictamen = `Cuantificación de muros bajo criterio "${criterioTxt}" con ${fmt(r.areaTotalAcabados)} m² netos de acabado, ${fmt(r.mlBoquillas)} ml de boquillas en vanos y ${fmt(r.volCols, 3)} m³ de concreto en columnas.`;
      waText += `\n*MUROS, BOQUILLAS Y COLUMNAS*\n• Criterio: ${criterioTxt}\n• Área neta total: ${fmt(r.areaTotalAcabados)} m²\n• Boquillas vanos: ${fmt(r.mlBoquillas)} ml\n• Esquineros totales: ${fmt(r.totalEsquinerosMl)} ml\n• Concreto columnas: ${fmt(r.volCols, 3)} m³\n• Pintura est.: ~${r.litrosPintura} L | Pasta/Yeso: ~${r.bultosYesoPasta} bultos`;
    }

    state.currentWaText = waText;

    $('report-sheet').innerHTML = `
      <header class="rpt-header">
        <div class="rpt-brand">
          <div style="width:54px;height:54px;flex-shrink:0;">${getLogoSVG(54)}</div>
          <div>
            <h1>${escapeHtml(profEmpresa)}</h1>
            <p><strong>Profesional:</strong> ${escapeHtml(profNombre)}</p>
            <p><strong>Contacto:</strong> ${escapeHtml(profTel)}</p>
          </div>
        </div>
        <div class="rpt-meta">
          <p><strong>FOLIO:</strong> ${folio}</p>
          <p><strong>FECHA:</strong> ${fecha}</p>
          <p><strong>OFICIO:</strong> ${escapeHtml(TRADE_META[state.theme].label)}</p>
        </div>
      </header>

      <section class="rpt-client-box">
        <div><strong>Cliente:</strong> ${escapeHtml(cliente || 'Público en general / Obra')}</div>
        <div><strong>Espacio evaluado:</strong> ${escapeHtml(espacio || 'Área general')}</div>
      </section>

      <section class="rpt-diagram">${diagramHtml}</section>

      <table class="rpt-table">${rowsHtml}</table>

      <section class="rpt-dictamen">
        <strong>Dictamen Técnico:</strong> ${escapeHtml(dictamen)}
      </section>

      <footer class="rpt-footer">
        Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra
      </footer>
    `;

    $('report-modal').classList.remove('hidden');
  }

  /* ==========================================================================
     11. NAVEGACIÓN, SEGURIDAD, GUÍAS Y ARRANQUE
     ========================================================================== */
  function switchNav(viewId) {
    document.querySelectorAll('.module-view').forEach((v) => v.classList.toggle('active', v.id === viewId));
    document.querySelectorAll('.bottom-nav .nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewId));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchSubtab(group, panelId) {
    const bar = document.querySelector(`.subtab-bar[data-group="${group}"]`);
    if (!bar) return;
    bar.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.subtab === panelId));
    bar.parentElement.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === panelId));
  }

  function syncProfileUI() {
    $('cfg-nombre').value = state.profile.nombre || '';
    $('cfg-tel').value = state.profile.tel || '';
    $('cfg-empresa').value = state.profile.empresa || '';
    $('cfg-tel-empresa').value = state.profile.telEmpresa || '';
    $('cfg-lock-enabled').checked = !!state.security.lockEnabled;
    $('cfg-bio-enabled').checked = !!state.security.bioEnabled;
  }

  function renderPinDots() {
    const len = state.pinBuffer.length;
    let html = '';
    for (let i = 0; i < 6; i++) {
      html += `<span class="pin-dot ${i < len ? 'filled' : ''}"></span>`;
    }
    $('pin-dots').innerHTML = html;
  }

  function enterMainApp() {
    $('splash-screen').classList.add('hidden');
    $('onboarding-screen').classList.add('hidden');
    $('lock-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
  }

  function showLockScreen() {
    $('splash-screen').classList.add('hidden');
    $('onboarding-screen').classList.add('hidden');
    $('lock-screen').classList.remove('hidden');
    state.pinBuffer = '';
    state.bioAttempts = 0;
    renderPinDots();

    const bioBox = $('biometric-box');
    const pinBox = $('pin-pad-box');
    if (state.security.bioEnabled && state.security.credId) {
      bioBox.classList.remove('hidden');
      pinBox.classList.add('hidden');
      $('lock-status').textContent = 'Usa Huella / FaceID o ingresa tu PIN';
      $('bio-attempts-text').textContent = 'Intentos disponibles: 3';
    } else {
      bioBox.classList.add('hidden');
      pinBox.classList.remove('hidden');
      $('lock-status').textContent = 'Ingresa tu PIN de seguridad';
    }
  }

  function openInfoModal(mode) {
    if (mode === 'privacy') {
      $('info-modal-title').textContent = 'Política de Privacidad y Uso Local';
      $('info-modal-body').innerHTML = `
        <p><strong>100% Privado y Offline:</strong> 90 Grados funciona íntegramente en tu dispositivo sin servidores externos, sin rastreadores y sin conexión a internet.</p>
        <ul>
          <li><strong>Datos en LocalStorage:</strong> Tu membrete, historial de mediciones y preferencias se almacenan únicamente en la memoria local de este navegador.</li>
          <li><strong>Fotografías y Canvas:</strong> Las imágenes que cargas para simulación visual o medición calibrada se procesan en HTML5 Canvas dentro de tu teléfono y jamás se suben a la nube.</li>
          <li><strong>Seguridad SHA-256:</strong> Tu PIN se guarda únicamente como resumen criptográfico SHA-256; la biometría usa WebAuthn local del sistema.</li>
        </ul>
      `;
    } else {
      $('info-modal-title').textContent = 'Guía de Instalación (Android / iOS / Huawei)';
      $('info-modal-body').innerHTML = `
        <h4>Android (Google Chrome / Edge)</h4>
        <ul>
          <li>Toca el menú de 3 puntos (⋮) arriba a la derecha.</li>
          <li>Selecciona <strong>"Instalar aplicación"</strong> o <strong>"Agregar a pantalla principal"</strong>.</li>
        </ul>
        <h4>iPhone / iPad (iOS Safari)</h4>
        <ul>
          <li>Toca el botón <strong>Compartir</strong> (cuadro con flecha hacia arriba) en la barra inferior.</li>
          <li>Desliza y elige <strong>"Agregar a inicio"</strong>.</li>
        </ul>
        <h4>Huawei (HarmonyOS / Navegador Huawei)</h4>
        <ul>
          <li>Abre el menú inferior (cuatro puntos o tres líneas).</li>
          <li>Selecciona <strong>"Agregar a pantalla de inicio"</strong> o <strong>"Instalar app web"</strong>.</li>
        </ul>
        <h4>Empaquetado APK / IPA (PWABuilder o Capacitor)</h4>
        <p>Descarga los archivos <code>icon-192.png</code> e <code>icon-512.png</code> desde Configuración y colócalos en la carpeta raíz junto a los 5 archivos base.</p>
      `;
    }
    $('info-modal').classList.remove('hidden');
  }

  function bindEvents() {
    // Onboarding
    $('onboarding-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('ob-nombre').value.trim(),
        tel: $('ob-tel').value.trim(),
        empresa: $('ob-empresa').value.trim(),
        telEmpresa: $('ob-tel-empresa').value.trim()
      };
      safeWrite(STORAGE_KEYS.PROFILE, state.profile);
      safeWrite(STORAGE_KEYS.ONBOARDED, true);
      syncProfileUI();
      enterMainApp();
      showToast('Membrete guardado localmente');
    });

    $('btn-ob-skip').addEventListener('click', () => {
      safeWrite(STORAGE_KEYS.ONBOARDED, true);
      enterMainApp();
    });

    // Lock Keypad & WebAuthn
    document.querySelectorAll('.keypad .key-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.key;
        if (k === 'clear') state.pinBuffer = '';
        else if (k === 'back') state.pinBuffer = state.pinBuffer.slice(0, -1);
        else if (state.pinBuffer.length < 6) state.pinBuffer += k;
        renderPinDots();
      });
    });

    $('btn-switch-pin').addEventListener('click', () => {
      $('biometric-box').classList.add('hidden');
      $('pin-pad-box').classList.remove('hidden');
      $('lock-status').textContent = 'Ingresa tu PIN de seguridad';
    });

    $('btn-try-biometric').addEventListener('click', async () => {
      const ok = await verifyLocalWebAuthn();
      if (ok) {
        enterMainApp();
        showToast('Acceso biométrico concedido');
      } else {
        state.bioAttempts += 1;
        const left = 3 - state.bioAttempts;
        if (left <= 0) {
          $('biometric-box').classList.add('hidden');
          $('pin-pad-box').classList.remove('hidden');
          $('lock-status').textContent = '3 intentos biométricos fallidos. Ingresa tu PIN.';
        } else {
          $('bio-attempts-text').textContent = `Intento fallido. Restan ${left} intentos.`;
        }
      }
    });

    $('btn-pin-enter').addEventListener('click', async () => {
      if (state.pinBuffer.length < 4) {
        showToast('Ingresa de 4 a 6 dígitos');
        return;
      }
      const h = await hashPin(state.pinBuffer);
      if (h === state.security.pinHash) {
        enterMainApp();
      } else {
        state.pinBuffer = '';
        renderPinDots();
        $('lock-status').textContent = 'PIN incorrecto. Intenta de nuevo.';
      }
    });

    // Navegación principal & subtabs
    document.querySelectorAll('.bottom-nav .nav-btn').forEach((b) => {
      b.addEventListener('click', () => switchNav(b.dataset.view));
    });
    $('btn-go-settings').addEventListener('click', () => switchNav('view-ajustes'));
    $('btn-open-tips').addEventListener('click', openSmartTips);

    document.querySelectorAll('.subtab-bar .subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = btn.closest('.subtab-bar').dataset.group;
        switchSubtab(group, btn.dataset.subtab);
      });
    });

    // Módulo 1: Piso
    $('piso-formato').addEventListener('change', (e) => {
      $('piso-custom-dims').classList.toggle('hidden', e.target.value !== 'custom');
    });
    $('btn-calc-piso').addEventListener('click', () => calculatePiso(true));
    $('btn-piso-report').addEventListener('click', () => openClientPrompt(state.lastPisoCalc));

    $('piso-foto-area').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('piso-foto-area-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.pisoArea = img; });
    });
    $('piso-foto-pieza').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('piso-foto-pieza-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.pisoPieza = img; });
    });
    $('btn-render-piso-sim').addEventListener('click', renderPisoSimulation);
    $('btn-dl-piso-sim').addEventListener('click', () => {
      downloadDataUrl($('canvas-piso-sim').toDataURL('image/png'), 'simulacion-piso-90grados.png');
    });

    // Módulo 2: Plafón y Catálogo
    $('btn-calc-plafon').addEventListener('click', () => calculatePlafon(true));
    $('btn-plafon-report').addEventListener('click', () => openClientPrompt(state.lastPlafonCalc));

    $('plaf-foto-panel').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('plaf-foto-panel-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.plafPanel = img; });
    });
    $('plaf-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('plaf-foto-techo-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.plafTecho = img; });
    });
    $('btn-render-plaf-sim').addEventListener('click', renderPlafonSimulation);
    $('btn-dl-plaf-sim').addEventListener('click', () => {
      downloadDataUrl($('canvas-plaf-sim').toDataURL('image/png'), 'simulacion-plafon-90grados.png');
    });

    $('cat-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('cat-foto-techo-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.catTecho = img; });
    });
    $('btn-render-cat').addEventListener('click', renderDecorativeCatalog);
    $('btn-dl-cat-sim').addEventListener('click', () => {
      downloadDataUrl($('canvas-cat-sim').toDataURL('image/png'), `plafon-decorativo-${state.selectedCatalog}-90grados.png`);
    });

    // Módulo 3: Muros, Vanos, Columnas
    document.querySelectorAll('input[name="muro-criterio"]').forEach((r) => {
      r.addEventListener('change', () => recalculateMuros(false));
    });
    $('col-sumar-acabado').addEventListener('change', () => recalculateMuros(false));
    $('col-tipo').addEventListener('change', (e) => {
      const isRed = e.target.value === 'redonda';
      $('col-dims-cuad').classList.toggle('hidden', isRed);
      $('col-dims-red').classList.toggle('hidden', !isRed);
    });

    $('btn-add-muro').addEventListener('click', () => {
      const largo = parseFloat($('muro-largo').value);
      const alto = parseFloat($('muro-alto').value);
      if (!(largo > 0 && alto > 0)) {
        showToast('Ingresa largo y alto válidos del muro/techo.');
        return;
      }
      const nombre = $('muro-nombre').value.trim() || `Muro ${state.murosItems.length + 1}`;
      state.murosItems.push({ nombre, largo, alto, area: largo * alto });
      $('muro-nombre').value = '';
      $('muro-largo').value = '';
      $('muro-alto').value = '';
      renderMurosLists();
      recalculateMuros(true);
    });

    $('btn-add-vano').addEventListener('click', () => {
      const ancho = parseFloat($('vano-ancho').value);
      const alto = parseFloat($('vano-alto').value);
      const cant = Math.max(1, parseInt($('vano-cant').value, 10) || 1);
      const tipo = $('vano-tipo').value;
      if (!(ancho > 0 && alto > 0)) {
        showToast('Ingresa ancho y alto válidos del vano.');
        return;
      }
      const nombre = $('vano-nombre').value.trim() || (tipo === 'puerta' ? 'Puerta' : 'Ventana');
      const areaUnit = ancho * alto;
      const boqUnit = tipo === 'puerta' ? (2 * alto + ancho) : (2 * alto + 2 * ancho);
      state.vanosItems.push({
        nombre, tipo, ancho, alto, cant,
        areaTotal: areaUnit * cant,
        boquillaTotal: boqUnit * cant
      });
      $('vano-nombre').value = '';
      $('vano-ancho').value = '';
      $('vano-alto').value = '';
      $('vano-cant').value = '1';
      renderMurosLists();
      recalculateMuros(true);
    });

    $('btn-add-col').addEventListener('click', () => {
      const tipo = $('col-tipo').value;
      const alto = parseFloat($('col-alto').value);
      const cant = Math.max(1, parseInt($('col-cant').value, 10) || 1);
      if (!(alto > 0)) {
        showToast('Ingresa la altura de la columna.');
        return;
      }
      let perim = 0, areaSec = 0, aristasUnit = 0;
      if (tipo === 'cuadrada') {
        const a = parseFloat($('col-lado-a').value);
        const b = parseFloat($('col-lado-b').value);
        if (!(a > 0 && b > 0)) {
          showToast('Ingresa Lado A y Lado B de la columna.');
          return;
        }
        perim = 2 * (a + b);
        areaSec = a * b;
        aristasUnit = 4 * alto;
      } else {
        const diam = parseFloat($('col-diametro').value);
        if (!(diam > 0)) {
          showToast('Ingresa el diámetro de la columna.');
          return;
        }
        perim = Math.PI * diam;
        areaSec = Math.PI * Math.pow(diam / 2, 2);
        aristasUnit = 0;
      }
      state.colsItems.push({
        tipo, alto, cant,
        areaLateral: perim * alto * cant,
        volumen: areaSec * alto * cant,
        aristasMl: aristasUnit * cant
      });
      $('col-alto').value = '';
      $('col-cant').value = '1';
      renderMurosLists();
      recalculateMuros(true);
    });

    $('btn-muros-report').addEventListener('click', () => {
      recalculateMuros(false);
      openClientPrompt(state.lastMurosCalc);
    });

    // Sub-modo B: Foto calibrada Muros
    $('foto-muro-input').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('foto-muro-name').textContent = f.name;
      loadImageFile(f, (img) => {
        state.calibPhoto.img = img;
        state.calibPhoto.refPts = [];
        state.calibPhoto.wallPts = [];
        state.calibPhoto.lastResult = null;
        drawCalibCanvas();
      });
    });

    $('ref-preset').addEventListener('change', (e) => {
      if (e.target.value !== 'custom') {
        $('ref-meters').value = e.target.value;
      }
      updateCalibStatus();
    });
    $('ref-meters').addEventListener('input', updateCalibStatus);

    $('canvas-muro-foto').addEventListener('pointerdown', (e) => {
      const cp = state.calibPhoto;
      if (!cp.img) return;
      const canvas = $('canvas-muro-foto');
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);

      if (cp.refPts.length < 2) {
        cp.refPts.push({ x, y });
      } else if (cp.wallPts.length < 4) {
        cp.wallPts.push({ x, y });
      }
      drawCalibCanvas();
    });

    $('btn-foto-undo').addEventListener('click', () => {
      const cp = state.calibPhoto;
      if (cp.wallPts.length > 0) cp.wallPts.pop();
      else if (cp.refPts.length > 0) cp.refPts.pop();
      drawCalibCanvas();
    });

    $('btn-foto-reset').addEventListener('click', () => {
      state.calibPhoto.refPts = [];
      state.calibPhoto.wallPts = [];
      state.calibPhoto.lastResult = null;
      drawCalibCanvas();
    });

    $('btn-foto-to-list').addEventListener('click', () => {
      const r = state.calibPhoto.lastResult;
      if (!r) return;
      state.murosItems.push({
        nombre: `Muro Foto ${state.murosItems.length + 1}`,
        largo: r.estW,
        alto: r.areaM2 / Math.max(0.1, r.estW),
        area: r.areaM2
      });
      renderMurosLists();
      recalculateMuros(true);
      switchSubtab('muros', 'muros-rapidas');
      showToast(`Agregado muro de ${fmt(r.areaM2)} m² a Medidas Rápidas`);
    });

    $('btn-foto-report').addEventListener('click', () => {
      const r = state.calibPhoto.lastResult;
      if (!r) return;
      const tempMuro = { nombre: 'Muro medido por fotografía calibrada', largo: r.estW, alto: r.estH, area: r.areaM2 };
      const prev = [...state.murosItems];
      state.murosItems = [tempMuro];
      recalculateMuros(false);
      const reportCopy = JSON.parse(JSON.stringify(state.lastMurosCalc));
      state.murosItems = prev;
      recalculateMuros(false);
      openClientPrompt(reportCopy);
    });

    // Historial
    $('btn-clear-history').addEventListener('click', () => {
      state.history = [];
      safeWrite(STORAGE_KEYS.HISTORY, []);
      renderHistory();
      showToast('Historial borrado');
    });

    // Configuración: Temas, Perfil, Seguridad, Íconos
    document.querySelectorAll('#theme-selector .theme-card').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
    });

    $('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('cfg-nombre').value.trim(),
        tel: $('cfg-tel').value.trim(),
        empresa: $('cfg-empresa').value.trim(),
        telEmpresa: $('cfg-tel-empresa').value.trim()
      };
      safeWrite(STORAGE_KEYS.PROFILE, state.profile);
      showToast('Perfil y membrete actualizados');
    });

    $('cfg-lock-enabled').addEventListener('change', (e) => {
      if (e.target.checked && !state.security.pinHash) {
        e.target.checked = false;
        $('sec-msg').textContent = 'Primero crea un PIN de 4 a 6 dígitos para activar el bloqueo.';
        showToast('Crea un PIN primero');
        return;
      }
      state.security.lockEnabled = e.target.checked;
      safeWrite(STORAGE_KEYS.SECURITY, state.security);
      showToast(e.target.checked ? 'Bloqueo al iniciar activado' : 'Bloqueo desactivado');
    });

    $('cfg-bio-enabled').addEventListener('change', async (e) => {
      if (e.target.checked) {
        if (!state.security.pinHash) {
          e.target.checked = false;
          showToast('Primero guarda un PIN de respaldo');
          return;
        }
        const res = await registerLocalWebAuthn();
        if (res.ok) {
          state.security.bioEnabled = true;
          state.security.credId = res.credId;
          safeWrite(STORAGE_KEYS.SECURITY, state.security);
          $('sec-msg').textContent = 'Huella / FaceID local activado correctamente.';
          showToast('Biometría activada');
        } else {
          e.target.checked = false;
          $('sec-msg').textContent = res.msg;
          showToast(res.msg);
        }
      } else {
        state.security.bioEnabled = false;
        safeWrite(STORAGE_KEYS.SECURITY, state.security);
        showToast('Desbloqueo biométrico desactivado');
      }
    });

    $('btn-save-pin').addEventListener('click', async () => {
      const p1 = $('cfg-pin-new').value.trim();
      const p2 = $('cfg-pin-confirm').value.trim();
      if (!/^\d{4,6}$/.test(p1)) {
        $('sec-msg').textContent = 'El PIN debe tener entre 4 y 6 dígitos numéricos.';
        return;
      }
      if (p1 !== p2) {
        $('sec-msg').textContent = 'Los PIN no coinciden.';
        return;
      }
      state.security.pinHash = await hashPin(p1);
      state.security.lockEnabled = true;
      safeWrite(STORAGE_KEYS.SECURITY, state.security);
      $('cfg-lock-enabled').checked = true;
      $('cfg-pin-new').value = '';
      $('cfg-pin-confirm').value = '';
      $('sec-msg').textContent = 'PIN guardado con cifrado SHA-256 y bloqueo activado.';
      showToast('PIN guardado');
    });

    $('btn-dl-icon-192').addEventListener('click', () => downloadDataUrl(state.icons.png192, 'icon-192.png'));
    $('btn-dl-icon-512').addEventListener('click', () => downloadDataUrl(state.icons.png512, 'icon-512.png'));
    $('btn-open-install').addEventListener('click', () => openInfoModal('install'));
    $('btn-open-privacy').addEventListener('click', () => openInfoModal('privacy'));

    // Modales e Informe
    $('client-prompt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const cli = $('rpt-cliente').value.trim();
      const esp = $('rpt-espacio').value.trim();
      $('client-prompt-modal').classList.add('hidden');
      renderReportPreview(cli, esp);
    });

    $('btn-print-pdf').addEventListener('click', () => {
      window.print();
    });

    $('btn-share-wa').addEventListener('click', () => {
      const url = `https://wa.me/?text=${encodeURIComponent(state.currentWaText)}`;
      window.open(url, '_blank', 'noopener');
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $(btn.dataset.close).classList.add('hidden');
      });
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    state.profile = safeRead(STORAGE_KEYS.PROFILE, state.profile);
    state.theme = safeRead(STORAGE_KEYS.THEME, 'ingenieria');
    state.security = safeRead(STORAGE_KEYS.SECURITY, state.security);
    state.history = safeRead(STORAGE_KEYS.HISTORY, []);
    state.usage = safeRead(STORAGE_KEYS.USAGE, { piso: 0, plafon: 0, muros: 0 });

    initIconsAndManifest();
    applyTheme(state.theme);
    syncProfileUI();
    renderCatalogGrid();
    renderMurosLists();
    recalculateMuros(false);
    renderHistory();
    drawCalibCanvas();
    bindEvents();
    registerServiceWorker();

    // Pantalla Splash de 1 segundo exacto
    setTimeout(() => {
      const onboarded = safeRead(STORAGE_KEYS.ONBOARDED, false);
      if (state.security.lockEnabled && state.security.pinHash) {
        showLockScreen();
      } else if (!onboarded) {
        $('splash-screen').classList.add('hidden');
        $('onboarding-screen').classList.remove('hidden');
      } else {
        enterMainApp();
      }
    }, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
