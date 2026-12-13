```javascript
/* ============================================================================
   90 Grados — Precisión en Obra (PWA Híbrida Online/Offline, es-MX)
   Versión v2.2: Motor completo de cálculos geométricos (Herón, Anti-Cuchillas,
   muros/vanos/columnas, foto calibrada), selector Metros/Pulgadas, fotomontajes
   con fusión de iluminación real del espacio e informes membretados.
   ============================================================================ */
(() => {
  'use strict';

  const STORAGE_KEYS = {
    PROFILE: '90g_profile_v2',
    ONBOARDED: '90g_onboarded_v2',
    THEME: '90g_theme_v2',
    SECURITY: '90g_security_v2',
    HISTORY: '90g_history_v2',
    USAGE: '90g_usage_v2',
    UNIT: '90g_unit_v2',
    AI_KEY: '90g_ai_key_v2'
  };

  const M_TO_FT = 3.280839895;
  const M_TO_IN = 39.37007874;
  const M2_TO_FT2 = 10.763910417;
  const M3_TO_YD3 = 1.307950619;

  const TRADE_META = {
    ingenieria: { label: 'Ingeniería y Trazo', short: 'Ingeniería' },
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

  const DOMAIN_KEYWORDS = [
    'piso', 'loseta', 'azulejo', 'porcelanato', 'ceramica', 'cerámica', 'duela', 'zoclo', 'rodapie', 'rodapié',
    'boquilla', 'junta', 'adhesivo', 'pega', 'llana', 'cruceta', 'nivelador', 'descuadre', 'escuadra', 'diagonal',
    'plafon', 'plafón', 'tablaroca', 'panel', 'galleta', 'reticula', 'retícula', 'cajillo', 'isla', 'boveda', 'bóveda',
    'liston', 'listón', 'canal', 'canaleta', 'poste', 'tee', 'angulo', 'ángulo', 'cinta', 'pasta', 'tornillo',
    'muro', 'pared', 'techo', 'cielo', 'vano', 'puerta', 'ventana', 'columna', 'castillo', 'concreto', 'cemento',
    'mezcla', 'mortero', 'yeso', 'estuco', 'pintura', 'merma', 'cuchilla', 'hilo', 'plomada', 'nivel', 'laser', 'láser',
    'metro', 'metros', 'm2', 'm²', 'pulgada', 'pulgadas', 'pie', 'pies', 'ft', 'in', 'cm', 'centimetro', 'centímetro',
    'informe', 'membrete', 'pdf', 'whatsapp', 'historial', 'pin', 'huella', 'biometria', 'biometría', 'configuracion',
    'configuración', 'fotomontaje', 'simulador', '90 grados', '90grados', 'obra', 'albanileria', 'albañilería',
    'construccion', 'construcción'
  ];

  const SYSTEM_GUARDRAIL_PROMPT = `Eres el Asistente Técnico Experto de la aplicación "90 Grados — Precisión en Obra".
Tu única misión es ayudar a maestros de obra, instaladores, arquitectos, ingenieros y principiantes con:
1) Colocación de pisos, despieces, descuadres, diagonales, adhesivos, llanas y boquillas.
2) Falso plafón, tablaroca, modulación anti-cuchillas, bastidores, colgantes, acabados y diseños decorativos.
3) Medición de muros, vanos, boquillas, esquineros, columnas, concreto, aplanados, pintura y rendimientos.
4) Uso de las funciones de la app 90 Grados (cálculos, unidades m/cm y ft/in, fotomontajes, historial, seguridad e informes).

REGLA ESTRICTA DE DOMINIO:
Si el usuario hace una pregunta que NO esté relacionada con construcción/oficios de la app ni con el funcionamiento de 90 Grados, responde ÚNICAMENTE:
"Soy el asistente técnico de 90 Grados. Solo puedo ayudarte con dudas sobre colocación de pisos, plafones, tablaroca, muros, albañilería y el uso de esta aplicación."

Explica siempre con claridad, paso a paso, con términos prácticos de obra y fáciles de entender tanto para expertos como para quienes van empezando.`;

  const state = {
    profile: { nombre: '', tel: '', empresa: '', telEmpresa: '' },
    theme: 'ingenieria',
    unit: 'metric',
    aiKey: '',
    online: typeof navigator !== 'undefined' ? !!navigator.onLine : false,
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
    calibPhoto: { img: null, refPts: [], wallPts: [], lastResult: null },
    quads: {
      piso: { pts: null, dragIdx: -1 },
      plaf: { pts: null, dragIdx: -1 }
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

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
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
     1. SISTEMA DE UNIDADES
     ========================================================================== */
  function isImp() {
    return state.unit === 'imperial';
  }

  function userLenToMeters(val) {
    const n = parseFloat(val);
    if (!isFinite(n)) return NaN;
    return isImp() ? n / M_TO_FT : n;
  }

  function metersToUserLen(m) {
    return isImp() ? m * M_TO_FT : m;
  }

  function userSmallToMeters(val) {
    const n = parseFloat(val);
    if (!isFinite(n)) return NaN;
    return isImp() ? n / M_TO_IN : n / 100;
  }

  function userAreaToM2(val) {
    const n = parseFloat(val);
    if (!isFinite(n)) return NaN;
    return isImp() ? n / M2_TO_FT2 : n;
  }

  function fmtLen(m, dec = 2) {
    return `${metersToUserLen(m).toFixed(dec)} ${isImp() ? 'ft' : 'm'}`;
  }

  function fmtSmall(m, dec = 1) {
    const v = isImp() ? m * M_TO_IN : m * 100;
    return `${v.toFixed(dec)} ${isImp() ? 'in' : 'cm'}`;
  }

  function fmtArea(m2, dec = 2) {
    const v = isImp() ? m2 * M2_TO_FT2 : m2;
    return `${v.toFixed(dec)} ${isImp() ? 'ft²' : 'm²'}`;
  }

  function fmtVol(m3, dec = 3) {
    const v = isImp() ? m3 * M3_TO_YD3 : m3;
    return `${v.toFixed(dec)} ${isImp() ? 'yd³' : 'm³'}`;
  }

  function fmtNum(n, dec = 2) {
    return Number(n || 0).toFixed(dec);
  }

  function updateUnitLabelsAndInputs() {
    document.querySelectorAll('.unit-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.unit === state.unit);
    });
    document.querySelectorAll('.u-len').forEach((el) => { el.textContent = isImp() ? 'ft' : 'm'; });
    document.querySelectorAll('.u-area').forEach((el) => { el.textContent = isImp() ? 'ft²' : 'm²'; });
    document.querySelectorAll('.u-small').forEach((el) => { el.textContent = isImp() ? 'in' : 'cm'; });

    const sel = $('piso-formato');
    if (sel) {
      const cur = sel.value;
      sel.innerHTML = isImp()
        ? `
          <option value="60x60">24" × 24" (60 × 60 cm)</option>
          <option value="45x45">18" × 18" (45 × 45 cm)</option>
          <option value="33x33">13" × 13" (33 × 33 cm)</option>
          <option value="20x120">8" × 48" Duela (20 × 120 cm)</option>
          <option value="custom">Medida personalizada (in)</option>
        `
        : `
          <option value="60x60">60 × 60 cm (24" × 24")</option>
          <option value="45x45">45 × 45 cm (18" × 18")</option>
          <option value="33x33">33 × 33 cm (13" × 13")</option>
          <option value="20x120">20 × 120 cm (8" × 48" Duela)</option>
          <option value="custom">Medida personalizada (cm)</option>
        `;
      sel.value = cur || '60x60';
    }

    const refPreset = $('ref-preset');
    const refMetersInput = $('ref-meters');
    if (refPreset && refMetersInput && refPreset.value !== 'custom') {
      const metersVal = parseFloat(refPreset.value) || 0.28;
      refMetersInput.value = isImp() ? (metersVal * M_TO_FT).toFixed(2) : metersVal.toFixed(2);
    }

    if (state.lastPisoCalc) renderPisoResults(state.lastPisoCalc);
    if (state.lastPlafonCalc) renderPlafonResults(state.lastPlafonCalc);
    if (state.lastMurosCalc) recalculateMuros(false);
    renderMurosLists();
    updateCalibStatus();
  }

  /* ==========================================================================
     2. LOGOTIPO OFICIAL SVG Y PNG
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

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(24, 20); ctx.lineTo(40, 20); ctx.lineTo(40, 80);
    ctx.lineTo(100, 80); ctx.lineTo(100, 96); ctx.lineTo(24, 96);
    ctx.closePath();
    ctx.fill();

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
    drawLogoOnCanvas(c.getContext('2d'), 0, 0, size);
    return c.toDataURL('image/png');
  }

  function initIconsAndManifest() {
    $('splash-logo').innerHTML = getLogoSVG(120);
    $('onboarding-logo').innerHTML = getLogoSVG(56);
    $('lock-logo').innerHTML = getLogoSVG(56);
    $('header-logo').innerHTML = getLogoSVG(40);

    state.icons.png192 = generatePngIcon(192);
    state.icons.png512 = generatePngIcon(512);

    const fav = $('faviconLink');
    const apple = $('appleTouchIcon');
    if (fav) fav.href = state.icons.png192;
    if (apple) apple.href = state.icons.png192;

    if (location.protocol.startsWith('http') && $('manifestLink')) {
      try {
        const dynamicManifest = {
          name: '90 Grados — Precisión en Obra',
          short_name: '90 Grados',
          start_url: './',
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
        $('manifestLink').href = URL.createObjectURL(blob);
      } catch {}
    }
  }

  function downloadDataUrl(dataUrl, filename) {
    if (!dataUrl || dataUrl === 'data:,') {
      showToast('Primero genera la imagen antes de descargar.');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Descargado: ${filename}`);
  }

  /* ==========================================================================
     3. SEGURIDAD SHA-256 + WEBAUTHN LOCAL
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
      if (cred && cred.rawId) return { ok: true, credId: bufToB64(cred.rawId) };
      return { ok: false, msg: 'No se pudo registrar credencial biométrica.' };
    } catch {
      return { ok: false, msg: 'Registro biométrico cancelado o no compatible en este entorno.' };
    }
  }

  async function verifyLocalWebAuthn() {
    if (!window.PublicKeyCredential || !navigator.credentials || !state.security.credId) return false;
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
     4. FONDOS SVG DE HERRAMIENTAS POR OFICIO Y CONECTIVIDAD
     ========================================================================== */
  function getThemeBgSVG(theme) {
    if (theme === 'albanileria') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#F97316" fill="none" stroke-width="1.6">
          <rect x="45" y="390" width="130" height="58"/><rect x="180" y="390" width="130" height="58"/>
          <rect x="110" y="325" width="130" height="58"/><rect x="245" y="325" width="130" height="58"/>
          <path d="M430 175 L525 110 L565 150 L470 215 Z" stroke="#F97316"/>
          <path d="M545 130 L595 80" stroke="#FACC15" stroke-width="2.4"/>
          <circle cx="650" cy="110" r="10" stroke="#FACC15"/>
          <line x1="650" y1="120" x2="650" y2="285" stroke="#FACC15" stroke-dasharray="6 4"/>
          <polygon points="650,315 636,285 664,285" fill="#FACC15"/>
        </g>
      </svg>`;
    }
    if (theme === 'tablaroca') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#38BDF8" fill="none" stroke-width="1.4">
          <path d="M0 110h800M0 220h800M0 330h800M0 440h800"/>
          <path d="M140 0v600M280 0v600M420 0v600M560 0v600M700 0v600"/>
          <rect x="140" y="110" width="280" height="220" stroke="#F59E0B" stroke-width="2"/>
          <rect x="460" y="380" width="220" height="36" rx="8" stroke="#F59E0B" stroke-width="2"/>
          <rect x="550" y="390" width="40" height="16" rx="4" stroke="#38BDF8"/>
        </g>
      </svg>`;
    }
    if (theme === 'piso') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <g stroke="#10B981" fill="none" stroke-width="1.5">
          <path d="M70 360 L400 190 L730 360 L400 530 Z"/>
          <path d="M152 318 L482 488M235 275 L565 445M317 233 L647 403"/>
          <path d="M152 402 L482 232M235 445 L565 275M317 487 L647 317"/>
          <rect x="520" y="85" width="140" height="54" rx="4" stroke="#F59E0B" stroke-width="2"/>
          <path d="M520 139 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10" stroke="#F59E0B"/>
          <path d="M135 120 h36 M153 102 v36" stroke="#F59E0B" stroke-width="3"/>
        </g>
      </svg>`;
    }
    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
      <g stroke="#06B6D4" fill="none" stroke-width="1.3">
        <path d="M110 110 H165 V435 H490 V490 H110 Z" stroke="#F59E0B" stroke-width="2"/>
        <line x1="165" y1="75" x2="690" y2="75" stroke="#F59E0B"/>
        <line x1="165" y1="65" x2="165" y2="85" stroke="#F59E0B"/>
        <line x1="690" y1="65" x2="690" y2="85" stroke="#F59E0B"/>
        <line x1="110" y1="300" x2="710" y2="300" stroke="#38BDF8" stroke-dasharray="10 6"/>
        <line x1="400" y1="90" x2="400" y2="510" stroke="#38BDF8" stroke-dasharray="10 6"/>
        <circle cx="400" cy="300" r="80" stroke-dasharray="5 5"/>
      </g>
    </svg>`;
  }

  function applyTheme(themeKey) {
    const valid = TRADE_META[themeKey] ? themeKey : 'ingenieria';
    state.theme = valid;
    document.body.className = `theme-${valid}`;
    $('theme-bg-layer').innerHTML = getThemeBgSVG(valid);
    document.querySelectorAll('#theme-selector .theme-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === valid);
    });
    safeWrite(STORAGE_KEYS.THEME, valid);
  }

  function syncConnectivityUI() {
    state.online = typeof navigator !== 'undefined' ? !!navigator.onLine : false;
    const pill = $('net-status-pill');
    const aiBtn = $('btn-open-ai');
    const aiOnlyEls = document.querySelectorAll('.ai-online-only');

    if (state.online) {
      if (pill) {
        pill.textContent = '● Con Internet (IA Disponible)';
        pill.className = 'net-pill online';
      }
      if (aiBtn) aiBtn.classList.remove('hidden');
      aiOnlyEls.forEach((el) => el.classList.remove('hidden'));
    } else {
      if (pill) {
        pill.textContent = '● Sin Internet (Modo Local 100%)';
        pill.className = 'net-pill offline';
      }
      if (aiBtn) aiBtn.classList.add('hidden');
      aiOnlyEls.forEach((el) => el.classList.add('hidden'));
    }
  }

  /* ==========================================================================
     5. MOTOR GEOMÉTRICO (HERÓN + CUADRILÁTERO REAL + TOLERANCIAS)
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
      return { valid: false, error: 'Las medidas no cierran geométricamente. Revisa los 4 lados y las 2 diagonales.' };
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
    const sidePairs = [[frente, izq], [frente, der], [der, fondo], [fondo, izq]];
    const corners = pts.map((p, i) => {
      const prev = pts[(i + 3) % 4];
      const next = pts[(i + 1) % 4];
      const ang = angleBetweenVec({ x: prev.x - p.x, y: prev.y - p.y }, { x: next.x - p.x, y: next.y - p.y });
      const devM = Math.max(...sidePairs[i]) * Math.abs(Math.sin((ang - 90) * Math.PI / 180));
      return { index: i, name: p.name, x: p.x, y: p.y, angleDeg: ang, devM };
    });

    const d2Calc = Math.hypot(P1.x - P3.x, P1.y - P3.y);
    const closureDiffM = Math.abs(d2Calc - d2);
    const diagDiffM = Math.abs(d1 - d2);

    let criticalCorner = corners[0];
    corners.forEach((c) => { if (c.devM > criticalCorner.devM) criticalCorner = c; });

    const descuadreMaxM = Math.max(criticalCorner.devM, diagDiffM);
    const perimetro = frente + fondo + izq + der;

    let status = { level: 'ok', label: 'Dentro de tolerancia (<= 1.5 cm / 0.6 in)', merma: 0.10 };
    if (descuadreMaxM > 0.03) {
      status = { level: 'crit', label: 'Descuadre Crítico (> 3.0 cm / 1.2 in)', merma: 0.15 };
    } else if (descuadreMaxM > 0.015) {
      status = { level: 'warn', label: 'Descuadre Moderado (1.5–3.0 cm)', merma: 0.10 };
    }

    return { valid: true, sides: { frente, fondo, izq, der, d1, d2 }, area, perimetro, pts, corners, criticalCorner, diagDiffM, closureDiffM, descuadreMaxM, status };
  }

  /* ==========================================================================
     6. MÓDULO 1: PISO
     ========================================================================== */
  function getPisoTileSpec() {
    const val = $('piso-formato').value;
    if (val === '60x60') return { w: 0.60, l: 0.60, name: isImp() ? '24" × 24"' : '60 × 60 cm', defCaja: 1.44, llana: '10 × 10 mm o 12 × 12 mm (doble encolado)' };
    if (val === '45x45') return { w: 0.45, l: 0.45, name: isImp() ? '18" × 18"' : '45 × 45 cm', defCaja: 1.62, llana: '8 × 8 mm o 10 × 10 mm' };
    if (val === '33x33') return { w: 0.33, l: 0.33, name: isImp() ? '13" × 13"' : '33 × 33 cm', defCaja: 1.52, llana: '6 × 6 mm u 8 × 8 mm' };
    if (val === '20x120') return { w: 0.20, l: 1.20, name: isImp() ? '8" × 48" (Duela)' : '20 × 120 cm (Duela)', defCaja: 1.44, llana: '10 × 10 mm / 12 × 12 mm + niveladores' };
    const cw = Math.max(0.05, userSmallToMeters($('piso-custom-w').value) || 0.60);
    const cl = Math.max(0.05, userSmallToMeters($('piso-custom-l').value) || 0.60);
    const maxDim = Math.max(cw, cl);
    const llana = maxDim >= 0.50 ? '10 × 10 mm o 12 × 12 mm (doble encolado)' : maxDim >= 0.38 ? '8 × 8 mm' : '6 × 6 mm';
    return { w: cw, l: cl, name: `${fmtSmall(cw, 1)} × ${fmtSmall(cl, 1)}`, defCaja: 1.44, llana };
  }

  function renderRoomSVG(geom, opts = {}) {
    const { light = false, tileW = 0.60, tileL = 0.60, mode = 'piso', antiCut = null } = opts;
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

    const polyPts = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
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
      ? `<line x1="-0.15" y1="-0.35" x2="${(idealW + 0.15).toFixed(3)}" y2="-0.35" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <text x="${(idealW * 0.5).toFixed(3)}" y="-0.42" fill="${masterCol}" font-size="${fs * 0.85}" text-anchor="middle" font-weight="bold">HILO MAESTRO DE ARRANQUE</text>`
      : `<line x1="${(idealW / 2).toFixed(3)}" y1="${(-idealH - 0.15).toFixed(3)}" x2="${(idealW / 2).toFixed(3)}" y2="0.15" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <line x1="-0.15" y1="${(-idealH / 2).toFixed(3)}" x2="${(idealW + 0.15).toFixed(3)}" y2="${(-idealH / 2).toFixed(3)}" stroke="${masterCol}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(3)} ${vbY.toFixed(3)} ${vbW.toFixed(3)} ${vbH.toFixed(3)}">
      <defs><clipPath id="${clipId}"><polygon points="${polyPts}"/></clipPath></defs>
      <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${bg}"/>
      <g clip-path="url(#${clipId})">${gridLines}</g>
      <rect x="0" y="${(-idealH).toFixed(3)}" width="${idealW.toFixed(3)}" height="${idealH.toFixed(3)}" fill="none" stroke="${idealCol}" stroke-width="${sw}" stroke-dasharray="${sw * 2.5} ${sw * 2}"/>
      <polygon points="${polyPts}" fill="none" stroke="${realCol}" stroke-width="${sw * 1.5}"/>
      ${maestroLine}
      <circle cx="${crit.x.toFixed(3)}" cy="${(-crit.y).toFixed(3)}" r="${(sw * 4.5).toFixed(3)}" fill="${critCol}" fill-opacity="0.28" stroke="${critCol}" stroke-width="${sw * 1.3}"/>
      <text x="${crit.x.toFixed(3)}" y="${(-crit.y - sw * 6).toFixed(3)}" fill="${critCol}" font-size="${fs * 0.88}" font-weight="bold" text-anchor="middle">
        ${fmtNum(crit.angleDeg, 1)}° (${fmtSmall(crit.devM, 1)})
      </text>
      <text x="${(geom.sides.frente / 2).toFixed(3)}" y="${(fs * 1.4).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="middle" font-weight="bold">Frente: ${fmtLen(geom.sides.frente)}</text>
      <text x="${((pts[2].x + pts[3].x) / 2).toFixed(3)}" y="${(-Math.max(pts[2].y, pts[3].y) - fs * 0.6).toFixed(3)}" fill="${textCol}" font-size="${fs}" text-anchor="middle" font-weight="bold">Fondo: ${fmtLen(geom.sides.fondo)}</text>
    </svg>`;
  }

  function calculatePiso(saveToHistory = true) {
    const f = userLenToMeters($('piso-frente').value);
    const c = userLenToMeters($('piso-fondo').value);
    const i = userLenToMeters($('piso-izq').value);
    const d = userLenToMeters($('piso-der').value);
    const d1 = userLenToMeters($('piso-d1').value);
    const d2 = userLenToMeters($('piso-d2').value);

    const geom = solveQuadrilateral(f, c, i, d, d1, d2);
    if (!geom.valid) {
      showToast(geom.error);
      return;
    }

    const tile = getPisoTileSpec();
    const merma = geom.status.merma;
    const areaConMerma = geom.area * (1 + merma);
    const piezas = Math.ceil(areaConMerma / (tile.w * tile.l));
    const cajaInputM2 = userAreaToM2($('piso-caja-m2').value);
    const m2Caja = cajaInputM2 > 0 ? cajaInputM2 : tile.defCaja;
    const cajas = Math.ceil(areaConMerma / m2Caja);
    const puertasM = Math.max(0, userLenToMeters($('piso-puertas').value) || 0);
    const zocloM = Math.max(0, geom.perimetro - puertasM);
    const desnivelM = Math.max(0, userSmallToMeters($('piso-desnivel').value) || 0);
    const kgPorM2 = 4.8 + (desnivelM * 100) * 1.4;
    const sacosAdhesivo = Math.ceil((geom.area * kgPorM2) / 20);

    const result = {
      type: 'piso', timestamp: Date.now(), geom, tile,
      mermaPct: Math.round(merma * 100), areaConMerma, piezas, m2Caja, cajas,
      puertasM, zocloM, desnivelM, sacosAdhesivo
    };

    state.lastPisoCalc = result;
    renderPisoResults(result);

    if (saveToHistory) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'piso',
        title: `Piso ${fmtArea(geom.area)} (${tile.name})`,
        summary: `Descuadre: ${fmtSmall(geom.descuadreMaxM, 1)} | ${piezas} pzas (${cajas} cajas) | Merma ${result.mermaPct}%`,
        descuadreMaxM: geom.descuadreMaxM,
        inputs: {
          frente: f, fondo: c, izq: i, der: d, d1, d2,
          formato: $('piso-formato').value, customW: tile.w * 100, customL: tile.l * 100,
          cajaM2: m2Caja, puertas: puertasM, desnivel: desnivelM * 100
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
    banner.textContent = `${r.geom.status.label} — Merma: ${r.mermaPct}% | Esquina crítica: ${r.geom.criticalCorner.name} (${fmtNum(r.geom.criticalCorner.angleDeg, 1)}°)`;

    $('piso-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real (Herón)</span><span class="m-val">${fmtArea(r.geom.area)}</span></div>
      <div class="metric-item ${r.geom.descuadreMaxM > 0.03 ? 'danger' : ''}"><span class="m-label">Descuadre Máximo</span><span class="m-val">${fmtSmall(r.geom.descuadreMaxM, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Dif. Diagonales</span><span class="m-val">${fmtSmall(r.geom.diagDiffM, 1)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Piezas (${r.mermaPct}% merma)</span><span class="m-val">${r.piezas} pzas</span></div>
      <div class="metric-item"><span class="m-label">Cajas (${fmtArea(r.m2Caja)}/caja)</span><span class="m-val">${r.cajas} cajas</span></div>
      <div class="metric-item"><span class="m-label">Zoclo / Rodapié</span><span class="m-val">${fmtLen(r.zocloM)}</span></div>
      <div class="metric-item"><span class="m-label">Adhesivo (20 kg)</span><span class="m-val">${r.sacosAdhesivo} sacos</span></div>
      <div class="metric-item"><span class="m-label">Área c/ Merma</span><span class="m-val">${fmtArea(r.areaConMerma)}</span></div>
      <div class="metric-item"><span class="m-label">Formato</span><span class="m-val">${escapeHtml(r.tile.name)}</span></div>
    `;

    $('piso-extra-notes').innerHTML = `
      <p><strong>Llana dentada recomendada:</strong> ${escapeHtml(r.tile.llana)}.</p>
      <p><strong>Ángulos por esquina:</strong> ${r.geom.corners.map((c) => `${c.name}: ${fmtNum(c.angleDeg, 1)}°`).join(' | ')}.</p>
    `;

    $('piso-svg-container').innerHTML = renderRoomSVG(r.geom, { light: false, tileW: r.tile.w, tileL: r.tile.l, mode: 'piso' });
  }

  /* ==========================================================================
     7. MÓDULO 2: FALSO PLAFÓN Y TABLAROCA
     ========================================================================== */
  function solveAntiCuchillas(spanM, modM) {
    const minCutM = 0.15;
    if (spanM <= modM) return { mod: modM, shiftHalf: false, edgeCutM: spanM / 2, modeText: '1 pieza central recortada' };
    const kJoint = 2 * Math.floor((spanM / 2) / modM);
    const cutJoint = (spanM - kJoint * modM) / 2;
    const kCenter = 2 * Math.floor(((spanM - modM) / 2) / modM);
    const cutCenter = (spanM - (kCenter + 1) * modM) / 2;

    if (cutJoint >= minCutM && (cutJoint >= cutCenter || cutCenter < minCutM)) {
      return { mod: modM, shiftHalf: false, edgeCutM: cutJoint, modeText: 'Junta al Eje Maestro' };
    }
    if (cutCenter >= minCutM || cutCenter > cutJoint) {
      return { mod: modM, shiftHalf: true, edgeCutM: cutCenter, modeText: 'Centro de módulo en Eje Maestro (+1/2 mod)' };
    }
    return { mod: modM, shiftHalf: false, edgeCutM: cutJoint, modeText: 'Junta al Eje Maestro' };
  }

  function calculatePlafon(saveToHistory = true) {
    const f = userLenToMeters($('plaf-frente').value);
    const c = userLenToMeters($('plaf-fondo').value);
    const i = userLenToMeters($('plaf-izq').value);
    const d = userLenToMeters($('plaf-der').value);
    const d1 = userLenToMeters($('plaf-d1').value);
    const d2 = userLenToMeters($('plaf-d2').value);

    const geom = solveQuadrilateral(f, c, i, d, d1, d2);
    if (!geom.valid) {
      showToast(geom.error);
      return;
    }

    const sistema = $('plaf-sistema').value;
    const bastidorM = parseFloat($('plaf-bastidor').value) || 0.61;
    const anchoProm = (f + c) / 2;
    const largoProm = (i + d) / 2;
    const merma = geom.status.merma;
    const areaMerma = geom.area * (1 + merma);

    let antiCut, materials = [], mainQtyLabel = '', mainQtyVal = '';

    if (sistema === 'reticular') {
      antiCut = { x: solveAntiCuchillas(anchoProm, 0.61), y: solveAntiCuchillas(largoProm, 0.61) };
      const paneles = Math.ceil(areaMerma / (0.61 * 0.61));
      const anguloPerim = Math.ceil(geom.perimetro / 3.05);
      const teesPrin = Math.ceil((largoProm * Math.ceil(anchoProm / 1.22)) / 3.66);
      const tees122 = Math.ceil(geom.area / (1.22 * 0.61));
      const tees061 = Math.ceil(geom.area / (1.22 * 0.61));
      const colgantes = Math.ceil(anchoProm / 1.22) * Math.ceil(largoProm / 1.22);

      mainQtyLabel = isImp() ? 'Paneles 24"×24"' : 'Paneles 61×61 cm';
      mainQtyVal = `${paneles} pzas`;
      materials = [
        `Paneles reticulares: <strong>${paneles} pzas</strong> (incl. ${Math.round(merma * 100)}% merma)`,
        `Tee Principal 12' (3.66 m): <strong>${teesPrin} pzas</strong>`,
        `Tee Secundaria 4' (1.22 m): <strong>${tees122} pzas</strong>`,
        `Tee Secundaria 2' (0.61 m): <strong>${tees061} pzas</strong>`,
        `Ángulo perimetral 10' (3.05 m): <strong>${anguloPerim} pzas</strong>`,
        `Colgantes (alambre #12 + taquete): <strong>${colgantes} puntos</strong>`
      ];
    } else {
      antiCut = { x: solveAntiCuchillas(anchoProm, 1.22), y: solveAntiCuchillas(largoProm, 2.44) };
      const hojas = Math.ceil(areaMerma / (1.22 * 2.44));
      const canalListon = Math.ceil((anchoProm * (Math.floor(largoProm / bastidorM) + 1)) / 3.05);
      const canaletaCarga = Math.ceil((largoProm * Math.ceil(anchoProm / 1.22)) / 3.05);
      const postes = Math.ceil(geom.perimetro / 2.44) + Math.ceil((anchoProm / 1.22) * (largoProm / 1.22));
      const anguloAmarres = Math.ceil(geom.perimetro / 3.05);
      const cintaRollos = Math.max(1, Math.ceil((geom.area * 1.4) / 75));
      const cubetasPasta = Math.max(1, Math.ceil(geom.area / 24));
      const tornillosPlaca = Math.ceil(hojas * 34);
      const tornillosEstruc = Math.ceil(geom.area * 16);

      mainQtyLabel = isImp() ? 'Hojas 4\'×8\'' : 'Hojas 1.22×2.44 m';
      mainQtyVal = `${hojas} hojas`;
      materials = [
        `Hojas de Tablaroca: <strong>${hojas} hojas</strong> (incl. ${Math.round(merma * 100)}% merma)`,
        `Canal Listón (cada ${fmtSmall(bastidorM, 1)}): <strong>${canalListon} pzas</strong>`,
        `Canaleta de carga / amarre: <strong>${canaletaCarga} pzas</strong>`,
        `Postes / colgantes de suspensión: <strong>${postes} pzas</strong>`,
        `Ángulos perimetrales: <strong>${anguloAmarres} pzas</strong>`,
        `Cinta de papel o malla: <strong>${cintaRollos} rollos</strong>`,
        `Pasta Redimix (cubeta 28 kg): <strong>${cubetasPasta} cubetas</strong>`,
        `Tornillos punta fina (placa): <strong>${tornillosPlaca} pzas</strong>`,
        `Tornillos punta broca (estructura): <strong>${tornillosEstruc} pzas</strong>`
      ];
    }

    const result = {
      type: 'plafon', timestamp: Date.now(), geom, sistema,
      sistemaNombre: sistema === 'reticular' ? 'Plafón Reticular' : 'Tablaroca Placa Corrida',
      bastidorM, antiCut, mermaPct: Math.round(merma * 100), mainQtyLabel, mainQtyVal, materials
    };

    state.lastPlafonCalc = result;
    renderPlafonResults(result);

    if (saveToHistory) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'plafon',
        title: `${result.sistemaNombre} ${fmtArea(geom.area)}`,
        summary: `${mainQtyVal} | Remates: ${fmtSmall(antiCut.x.edgeCutM, 1)} / ${fmtSmall(antiCut.y.edgeCutM, 1)}`,
        descuadreMaxM: geom.descuadreMaxM,
        inputs: { frente: f, fondo: c, izq: i, der: d, d1, d2, sistema, bastidorM },
        result
      });
      bumpUsage('plafon');
    }
  }

  function renderPlafonResults(r) {
    $('plafon-results-wrap').classList.remove('hidden');
    const banner = $('plafon-alert-box');
    banner.className = `status-banner status-${r.geom.status.level}`;
    banner.textContent = `${r.geom.status.label} — Anti-Cuchillas: ${r.antiCut.x.modeText}.`;

    $('plafon-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real</span><span class="m-val">${fmtArea(r.geom.area)}</span></div>
      <div class="metric-item highlight"><span class="m-label">${escapeHtml(r.mainQtyLabel)}</span><span class="m-val">${escapeHtml(r.mainQtyVal)}</span></div>
      <div class="metric-item ${r.geom.descuadreMaxM > 0.03 ? 'danger' : ''}"><span class="m-label">Descuadre Máx.</span><span class="m-val">${fmtSmall(r.geom.descuadreMaxM, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Remate Ancho</span><span class="m-val">${fmtSmall(r.antiCut.x.edgeCutM, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Remate Largo</span><span class="m-val">${fmtSmall(r.antiCut.y.edgeCutM, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Perímetro Ángulo</span><span class="m-val">${fmtLen(r.geom.perimetro)}</span></div>
    `;

    $('plafon-materials-list').innerHTML = `
      <p><strong>Anti-Cuchillas:</strong> Eje X: ${r.antiCut.x.modeText} (${fmtSmall(r.antiCut.x.edgeCutM, 1)}) | Eje Y: ${r.antiCut.y.modeText} (${fmtSmall(r.antiCut.y.edgeCutM, 1)}).</p>
      <ul>${r.materials.map((m) => `<li>${m}</li>`).join('')}</ul>
    `;

    $('plafon-svg-container').innerHTML = renderRoomSVG(r.geom, { light: false, mode: 'plafon', antiCut: r.antiCut });
  }

  /* ==========================================================================
     8. FOTOMONTAJES REALISTAS (4 ESQUINAS + ILUMINACIÓN REAL DEL ESPACIO)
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

  function defaultQuadForKind(kind, w, h) {
    if (kind === 'piso') {
      return [
        { x: w * 0.22, y: h * 0.52 },
        { x: w * 0.78, y: h * 0.52 },
        { x: w * 0.94, y: h * 0.90 },
        { x: w * 0.06, y: h * 0.90 }
      ];
    }
    return [
      { x: w * 0.14, y: h * 0.10 },
      { x: w * 0.86, y: h * 0.10 },
      { x: w * 0.74, y: h * 0.44 },
      { x: w * 0.26, y: h * 0.44 }
    ];
  }

  function setupGuideCanvas(kind) {
    const img = kind === 'piso' ? state.images.pisoArea : state.images.plafTecho;
    const wrap = $(kind === 'piso' ? 'piso-quad-editor-wrap' : 'plaf-quad-editor-wrap');
    const canvas = $(kind === 'piso' ? 'canvas-piso-guide' : 'canvas-plaf-guide');
    if (!img || !wrap || !canvas) return;

    const maxW = 800;
    const scale = Math.min(1, maxW / img.width);
    canvas.width = Math.max(320, Math.round(img.width * scale));
    canvas.height = Math.max(240, Math.round(img.height * scale));

    if (!state.quads[kind].pts) {
      state.quads[kind].pts = defaultQuadForKind(kind, canvas.width, canvas.height);
    }
    wrap.classList.remove('hidden');
    drawGuideCanvas(kind);
  }

  function drawGuideCanvas(kind) {
    const img = kind === 'piso' ? state.images.pisoArea : state.images.plafTecho;
    const canvas = $(kind === 'piso' ? 'canvas-piso-guide' : 'canvas-plaf-guide');
    const pts = state.quads[kind].pts;
    if (!img || !canvas || !pts) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(6, 182, 212, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 3;
    ctx.stroke();

    const labels = ['1', '2', '3', '4'];
    pts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px system-ui, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[idx], p.x, p.y);
    });
    ctx.restore();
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

  function getCleanCenterCrop(img, pctVal) {
    const ratio = clamp((parseInt(pctVal, 10) || 62) / 100, 0.25, 0.98);
    const side = Math.min(img.width, img.height) * ratio;
    return { sx: (img.width - side) / 2, sy: (img.height - side) / 2, sw: side, sh: side };
  }

  function buildRoomLightingMap(ctxBase, puntosQuad, ancho, alto) {
    const [SI, SD, ID, II] = puntosQuad;
    const minX = Math.max(0, Math.floor(Math.min(SI.x, SD.x, ID.x, II.x)));
    const maxX = Math.min(ancho, Math.ceil(Math.max(SI.x, SD.x, ID.x, II.x)));
    const minY = Math.max(0, Math.floor(Math.min(SI.y, SD.y, ID.y, II.y)));
    const maxY = Math.min(alto, Math.ceil(Math.max(SI.y, SD.y, ID.y, II.y)));

    const lienzoLuz = document.createElement('canvas');
    lienzoLuz.width = ancho;
    lienzoLuz.height = alto;
    const ctxLuz = lienzoLuz.getContext('2d');

    if (maxX <= minX || maxY <= minY) return lienzoLuz;

    const datosImg = ctxBase.getImageData(minX, minY, maxX - minX, maxY - minY);
    const pixeles = datosImg.data;

    for (let i = 0; i < pixeles.length; i += 4) {
      const luminancia = 0.299 * pixeles[i] + 0.587 * pixeles[i + 1] + 0.114 * pixeles[i + 2];
      const sombreado = clamp(luminancia * 1.15, 35, 255);
      pixeles[i] = sombreado;
      pixeles[i + 1] = sombreado;
      pixeles[i + 2] = sombreado;
      pixeles[i + 3] = 255;
    }

    const parche = document.createElement('canvas');
    parche.width = maxX - minX;
    parche.height = maxY - minY;
    parche.getContext('2d').putImageData(datosImg, 0, 0);

    ctxLuz.filter = 'blur(7px)';
    ctxLuz.drawImage(parche, minX, minY);
    ctxLuz.filter = 'none';
    return lienzoLuz;
  }

  function drawPerspectiveGrid(ctx, tileImg, crop, quadPts, cols, rows, groutCol, groutAlpha = 0.55, baseLineW = 1.8, blendMode = 'multiply', layerAlpha = 0.86) {
    const [SI, SD, ID, II] = quadPts;
    const interpolar = (u, v) => {
      const supX = SI.x + (SD.x - SI.x) * u;
      const supY = SI.y + (SD.y - SI.y) * u;
      const infX = II.x + (ID.x - II.x) * u;
      const infY = II.y + (ID.y - II.y) * u;
      return { x: supX + (infX - supX) * v, y: supY + (infY - supY) * v };
    };

    const ancho = ctx.canvas.width;
    const alto = ctx.canvas.height;

    const capaOff = document.createElement('canvas');
    capaOff.width = ancho;
    capaOff.height = alto;
    const ctxOff = capaOff.getContext('2d');

    for (let fila = 0; fila < rows; fila++) {
      const v0 = fila / rows;
      const v1 = (fila + 1) / rows;
      for (let col = 0; col < cols; col++) {
        const u0 = col / cols;
        const u1 = (col + 1) / cols;

        const p00 = interpolar(u0, v0);
        const p10 = interpolar(u1, v0);
        const p11 = interpolar(u1, v1);
        const p01 = interpolar(u0, v1);

        const s00 = { x: crop.sx, y: crop.sy };
        const s10 = { x: crop.sx + crop.sw, y: crop.sy };
        const s11 = { x: crop.sx + crop.sw, y: crop.sy + crop.sh };
        const s01 = { x: crop.sx, y: crop.sy + crop.sh };

        const dibujarTriangulo = (tA, tB, tC, sA, sB, sC) => {
          ctxOff.save();
          ctxOff.beginPath();
          ctxOff.moveTo(tA.x, tA.y);
          ctxOff.lineTo(tB.x, tB.y);
          ctxOff.lineTo(tC.x, tC.y);
          ctxOff.closePath();
          ctxOff.clip();

          const denom = (sA.x - sC.x) * (sB.y - sC.y) - (sB.x - sC.x) * (sA.y - sC.y);
          if (Math.abs(denom) > 1e-5) {
            const m11 = ((tA.x - tC.x) * (sB.y - sC.y) - (tB.x - tC.x) * (sA.y - sC.y)) / denom;
            const m12 = ((tB.x - tC.x) * (sA.x - sC.x) - (tA.x - tC.x) * (sB.x - sC.x)) / denom;
            const m21 = ((tA.y - tC.y) * (sB.y - sC.y) - (tB.y - tC.y) * (sA.y - sC.y)) / denom;
            const m22 = ((tB.y - tC.y) * (sA.x - sC.x) - (tA.y - tC.y) * (sB.x - sC.x)) / denom;
            const dx = tC.x - m11 * sC.x - m12 * sC.y;
            const dy = tC.y - m21 * sC.x - m22 * sC.y;
            ctxOff.transform(m11, m21, m12, m22, dx, dy);
            ctxOff.drawImage(tileImg, 0, 0);
          }
          ctxOff.restore();
        };

        dibujarTriangulo(p00, p10, p11, s00, s10, s11);
        dibujarTriangulo(p00, p11, p01, s00, s11, s01);
      }
    }

    ctxOff.save();
    ctxOff.beginPath();
    ctxOff.moveTo(SI.x, SI.y); ctxOff.lineTo(SD.x, SD.y); ctxOff.lineTo(ID.x, ID.y); ctxOff.lineTo(II.x, II.y);
    ctxOff.closePath();
    ctxOff.clip();
    ctxOff.strokeStyle = groutCol;
    for (let fila = 0; fila < rows; fila++) {
      const v0 = fila / rows;
      const v1 = (fila + 1) / rows;
      const factorProfundidad = 0.35 + 0.65 * v1;
      ctxOff.globalAlpha = groutAlpha * (0.45 + 0.55 * factorProfundidad);
      ctxOff.lineWidth = Math.max(0.8, baseLineW * factorProfundidad);
      for (let col = 0; col < cols; col++) {
        const u0 = col / cols;
        const u1 = (col + 1) / cols;
        const p00 = interpolar(u0, v0);
        const p10 = interpolar(u1, v0);
        const p11 = interpolar(u1, v1);
        const p01 = interpolar(u0, v1);
        ctxOff.beginPath();
        ctxOff.moveTo(p00.x, p00.y); ctxOff.lineTo(p10.x, p10.y);
        ctxOff.lineTo(p11.x, p11.y); ctxOff.lineTo(p01.x, p01.y);
        ctxOff.closePath();
        ctxOff.stroke();
      }
    }
    ctxOff.restore();

    const mapaLuz = buildRoomLightingMap(ctx, quadPts, ancho, alto);
    ctxOff.save();
    ctxOff.beginPath();
    ctxOff.moveTo(SI.x, SI.y); ctxOff.lineTo(SD.x, SD.y); ctxOff.lineTo(ID.x, ID.y); ctxOff.lineTo(II.x, II.y);
    ctxOff.closePath();
    ctxOff.clip();
    ctxOff.globalCompositeOperation = 'multiply';
    ctxOff.globalAlpha = 0.45;
    ctxOff.drawImage(mapaLuz, 0, 0);
    ctxOff.restore();

    ctxOff.save();
    ctxOff.globalCompositeOperation = 'destination-out';
    ctxOff.strokeStyle = 'rgba(0,0,0,0.45)';
    ctxOff.lineWidth = 8;
    ctxOff.beginPath();
    ctxOff.moveTo(SI.x, SI.y); ctxOff.lineTo(SD.x, SD.y); ctxOff.lineTo(ID.x, ID.y); ctxOff.lineTo(II.x, II.y);
    ctxOff.closePath();
    ctxOff.stroke();
    ctxOff.restore();

    ctx.save();
    ctx.globalCompositeOperation = blendMode;
    ctx.globalAlpha = layerAlpha;
    ctx.drawImage(capaOff, 0, 0);
    ctx.restore();
  }

  function bindQuadDrag(kind) {
    const canvas = $(kind === 'piso' ? 'canvas-piso-guide' : 'canvas-plaf-guide');
    if (!canvas) return;

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
    };

    canvas.addEventListener('pointerdown', (e) => {
      const pts = state.quads[kind].pts;
      if (!pts) return;
      const pos = getPos(e);
      let best = -1, bestDist = 34;
      pts.forEach((p, idx) => {
        const d = Math.hypot(p.x - pos.x, p.y - pos.y);
        if (d < bestDist) { bestDist = d; best = idx; }
      });
      if (best !== -1) { state.quads[kind].dragIdx = best; canvas.setPointerCapture(e.pointerId); }
    });

    canvas.addEventListener('pointermove', (e) => {
      const idx = state.quads[kind].dragIdx;
      const pts = state.quads[kind].pts;
      if (idx === -1 || !pts) return;
      const pos = getPos(e);
      pts[idx].x = clamp(pos.x, 0, canvas.width);
      pts[idx].y = clamp(pos.y, 0, canvas.height);
      drawGuideCanvas(kind);
    });

    const stopDrag = () => { state.quads[kind].dragIdx = -1; };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);
  }

  function drawLetterheadFrame(ctx, W, H, titleText, subtitleText) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, H);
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

    const profName = state.profile.nombre || state.profile.empresa || 'Responsable Técnico de Obra';
    const profTel = state.profile.tel || state.profile.telEmpresa || '';
    const dateStr = new Date().toLocaleDateString('es-MX');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#06B6D4';
    ctx.font = 'bold 17px system-ui, Arial, sans-serif';
    ctx.fillText(profName, W - 24, 44);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '14px system-ui, Arial, sans-serif';
    if (state.profile.empresa && state.profile.nombre) ctx.fillText(state.profile.empresa, W - 24, 68);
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

  function mapQuadToBox(quadPts, guideW, guideH, boxX, boxY, boxW, boxH) {
    const base = quadPts || defaultQuadForKind('piso', guideW || 800, guideH || 600);
    const gw = guideW || 800;
    const gh = guideH || 600;
    return base.map((p) => ({ x: boxX + (p.x / gw) * boxW, y: boxY + (p.y / gh) * boxH }));
  }

  function renderPisoSimulation() {
    if (!state.images.pisoArea || !state.images.pisoPieza) {
      showToast('Sube las 2 fotos: foto del piso actual y foto de la pieza.');
      return;
    }
    const canvas = $('canvas-piso-sim');
    const guide = $('canvas-piso-guide');
    const W = 1200, H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    drawLetterheadFrame(ctx, W, H, 'SIMULACIÓN VISUAL DE COLOCACIÓN DE PISO', 'Integración con iluminación real del espacio');

    const imgX = 28, imgY = 134, imgW = W - 56, imgH = H - 210;
    ctx.save();
    roundRectPath(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.clip();

    drawCoverImage(ctx, state.images.pisoArea, imgX, imgY, imgW, imgH);

    const cols = Math.max(2, parseInt($('piso-sim-scale').value, 10));
    const rows = Math.max(3, Math.round(cols * 0.85));
    const groutCol = $('piso-sim-grout').value;
    const crop = getCleanCenterCrop(state.images.pisoPieza, $('piso-sim-crop').value);
    const mappedQuad = mapQuadToBox(state.quads.piso.pts, guide.width, guide.height, imgX, imgY, imgW, imgH);

    drawPerspectiveGrid(ctx, state.images.pisoPieza, crop, mappedQuad, cols, rows, groutCol, 0.58, 1.8, 'multiply', 0.82);
    ctx.restore();

    $('piso-sim-output').classList.remove('hidden');
    showToast('Fotomontaje de piso generado');
  }

  function renderPlafonSimulation() {
    if (!state.images.plafPanel || !state.images.plafTecho) {
      showToast('Sube las 2 fotos: placa/panel y techo destino.');
      return;
    }
    const canvas = $('canvas-plaf-sim');
    const guide = $('canvas-plaf-guide');
    const W = 1200, H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    drawLetterheadFrame(ctx, W, H, 'SIMULACIÓN VISUAL DE FALSO PLAFÓN', 'Integración en cielo raso conservando iluminación');

    const imgX = 28, imgY = 134, imgW = W - 56, imgH = H - 210;
    ctx.save();
    roundRectPath(ctx, imgX, imgY, imgW, imgH, 12);
    ctx.clip();

    drawCoverImage(ctx, state.images.plafTecho, imgX, imgY, imgW, imgH);

    const cols = Math.max(2, parseInt($('plaf-sim-scale').value, 10));
    const rows = Math.max(2, Math.round(cols * 0.65));
    const crop = getCleanCenterCrop(state.images.plafPanel, $('plaf-sim-crop').value);
    const mappedQuad = mapQuadToBox(state.quads.plaf.pts, guide.width, guide.height, imgX, imgY, imgW, imgH);

    drawPerspectiveGrid(ctx, state.images.plafPanel, crop, mappedQuad, cols, rows, 'rgba(226, 232, 240, 0.55)', 0.52, 1.5, 'multiply', 0.76);
    ctx.restore();

    $('plaf-sim-output').classList.remove('hidden');
    showToast('Fotomontaje de plafón generado');
  }

  /* ==========================================================================
     9. CATÁLOGO DECORATIVO DE PLAFÓN (FUSIÓN SUAVE CON ILUMINACIÓN REAL)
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
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.fillRect(imgX, imgY, imgW, imgH);
    }

    const posY = parseInt($('cat-pos-y').value, 10) / 100;
    const posX = parseInt($('cat-pos-x').value, 10) / 100;
    const scale = parseInt($('cat-scale').value, 10) / 100;
    const skew = (parseInt($('cat-skew').value, 10) || 0) * 3.2;
    const ledColor = $('cat-led-color').value;

    const cx = imgX + imgW * (0.5 + posX);
    const cy = imgY + imgH * posY;
    const dw = imgW * 0.58 * scale;
    const dh = imgH * 0.20 * scale;
    const left = cx - dw / 2;
    const top = cy - dh / 2;
    const inset = dw * 0.08;

    const lightMap = buildRoomLightingMap(ctx, [
      { x: left + skew, y: top },
      { x: left + dw + skew, y: top },
      { x: left + dw, y: top + dh },
      { x: left, y: top + dh }
    ], W, H);

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const octx = off.getContext('2d');

    octx.save();
    if (state.selectedCatalog === 'cajillo') {
      octx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      octx.lineWidth = Math.max(12, inset * 0.65);
      octx.beginPath();
      octx.moveTo(left + inset + skew, top);
      octx.lineTo(left + dw - inset + skew, top);
      octx.lineTo(left + dw, top + dh);
      octx.lineTo(left, top + dh);
      octx.closePath();
      octx.stroke();
    } else if (state.selectedCatalog === 'isla') {
      octx.fillStyle = 'rgba(241, 245, 249, 0.42)';
      octx.strokeStyle = 'rgba(203, 213, 225, 0.8)';
      octx.lineWidth = 4;
      octx.beginPath();
      octx.moveTo(left + inset + skew, top);
      octx.lineTo(left + dw - inset + skew, top);
      octx.lineTo(left + dw, top + dh);
      octx.lineTo(left, top + dh);
      octx.closePath();
      octx.fill();
      octx.stroke();
    } else if (state.selectedCatalog === 'reticula') {
      const cols = 4, rows = 2;
      for (let r = 0; r < rows; r++) {
        const v0 = r / rows, v1 = (r + 1) / rows;
        const y0 = top + dh * v0, y1 = top + dh * v1;
        const s0 = skew * (1 - v0), s1 = skew * (1 - v1);
        for (let c = 0; c < cols; c++) {
          const u0 = c / cols, u1 = (c + 1) / cols;
          octx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
          octx.lineWidth = 3;
          octx.beginPath();
          octx.moveTo(left + dw * u0 + s0, y0);
          octx.lineTo(left + dw * u1 + s0, y0);
          octx.lineTo(left + dw * u1 + s1, y1);
          octx.lineTo(left + dw * u0 + s1, y1);
          octx.closePath();
          octx.stroke();
        }
      }
    } else if (state.selectedCatalog === 'boveda') {
      octx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
      octx.lineWidth = 5;
      octx.beginPath();
      octx.moveTo(left, top + dh);
      octx.quadraticCurveTo(cx + skew, top - dh * 0.35, left + dw, top + dh);
      octx.stroke();
    } else {
      const count = 5;
      for (let k = 0; k < count; k++) {
        const v = k / count;
        const ly = top + dh * v;
        const s = skew * (1 - v);
        octx.fillStyle = 'rgba(180, 83, 9, 0.58)';
        octx.fillRect(left + s, ly, dw, Math.max(4, dh / (count * 2.4)));
      }
    }

    octx.save();
    octx.globalCompositeOperation = 'multiply';
    octx.globalAlpha = 0.35;
    octx.drawImage(lightMap, 0, 0);
    octx.restore();

    octx.shadowColor = ledColor;
    octx.shadowBlur = 12;
    octx.strokeStyle = ledColor;
    octx.lineWidth = 2;
    if (state.selectedCatalog === 'cajillo' || state.selectedCatalog === 'isla') {
      octx.beginPath();
      octx.moveTo(left + inset + skew, top);
      octx.lineTo(left + dw - inset + skew, top);
      octx.lineTo(left + dw, top + dh);
      octx.lineTo(left, top + dh);
      octx.closePath();
      octx.stroke();
    }
    octx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.88;
    ctx.drawImage(off, 0, 0);
    ctx.restore();

    ctx.restore();
    $('cat-output').classList.remove('hidden');
    showToast(`Diseño "${designObj.name}" integrado con luz real`);
  }

  /* ==========================================================================
     10. MÓDULO 3: MUROS, VANOS, COLUMNAS Y FOTO CALIBRADA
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
    const totalEsquinerosM = mlBoquillas + mlAristasCols;
    const piezasEsquinero = Math.ceil(totalEsquinerosM / 2.44);

    const res = {
      type: 'muros', timestamp: Date.now(), criterio, sumarCols,
      areaBrutaMuros, areaVanos, areaDescontada, areaCols, volCols,
      mlBoquillas, mlAristasCols, totalEsquinerosM, piezasEsquinero,
      areaTotalAcabados, litrosPintura, bultosYesoPasta,
      muros: [...state.murosItems], vanos: [...state.vanosItems], cols: [...state.colsItems]
    };

    state.lastMurosCalc = res;

    $('muros-metrics-grid').innerHTML = `
      <div class="metric-item"><span class="m-label">Muros/Techos Brutos</span><span class="m-val">${fmtArea(areaBrutaMuros)}</span></div>
      <div class="metric-item"><span class="m-label">Vanos (${criterio === 'descontar' ? 'Descontados' : 'Parejo'})</span><span class="m-val">${fmtArea(areaDescontada)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Total Netos Acabados</span><span class="m-val">${fmtArea(areaTotalAcabados)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Boquillas Vanos</span><span class="m-val">${fmtLen(mlBoquillas)}</span></div>
      <div class="metric-item"><span class="m-label">Área Lateral Columnas</span><span class="m-val">${fmtArea(areaCols)}</span></div>
      <div class="metric-item"><span class="m-label">Concreto Columnas</span><span class="m-val">${fmtVol(volCols)}</span></div>
    `;

    $('muros-yields').innerHTML = `
      <p><strong>Rendimientos orientativos sobre ${fmtArea(areaTotalAcabados)} netos:</strong></p>
      <ul>
        <li>Pintura vinílica (2 manos): <strong>~${litrosPintura} litros</strong></li>
        <li>Yeso / Estuco / Pasta (bulto 40 kg): <strong>~${bultosYesoPasta} bultos</strong></li>
        <li>Boquillas + aristas columnas: <strong>${fmtLen(totalEsquinerosM)}</strong> (~${piezasEsquinero} esquineros de 2.44 m / 8')</li>
      </ul>
    `;

    if (saveToHistory && (state.murosItems.length || state.colsItems.length)) {
      pushHistory({
        id: `H-${Date.now()}`,
        module: 'muros',
        title: `Muros y Columnas ${fmtArea(areaTotalAcabados)}`,
        summary: `Boquillas: ${fmtLen(mlBoquillas)} | Concreto: ${fmtVol(volCols, 2)}`,
        descuadreMaxM: 0,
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
        <span><strong>${escapeHtml(m.nombre)}</strong> (${fmtLen(m.largo)} × ${fmtLen(m.alto)}) = <strong>${fmtArea(m.area)}</strong></span>
        <button type="button" data-del-muro="${idx}">Quitar</button>
      </div>
    `).join('') || '<p class="small-note">Sin muros o techos agregados.</p>';

    $('lista-vanos').innerHTML = state.vanosItems.map((v, idx) => `
      <div class="item-chip">
        <span><strong>${escapeHtml(v.nombre)}</strong> ×${v.cant} (${v.tipo === 'puerta' ? '3 lados' : '4 lados'}) | -${fmtArea(v.areaTotal)} | Boquilla: <strong>${fmtLen(v.boquillaTotal)}</strong></span>
        <button type="button" data-del-vano="${idx}">Quitar</button>
      </div>
    `).join('') || '<p class="small-note">Sin puertas o ventanas registradas.</p>';

    $('lista-cols').innerHTML = state.colsItems.map((c, idx) => `
      <div class="item-chip">
        <span><strong>Col. ${c.tipo}</strong> ×${c.cant} (H=${fmtLen(c.alto)}) | Forro: <strong>${fmtArea(c.areaLateral)}</strong> | Concreto: ${fmtVol(c.volumen)}</span>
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

  function drawCalibCanvas() {
    const canvas = $('canvas-muro-foto');
    const cp = state.calibPhoto;
    if (!cp.img) {
      canvas.width = 640; canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 18px system-ui, Arial, sans-serif'; ctx.textAlign = 'center';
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
      ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 4;
      if (cp.refPts.length === 2) {
        ctx.beginPath(); ctx.moveTo(cp.refPts[0].x, cp.refPts[0].y); ctx.lineTo(cp.refPts[1].x, cp.refPts[1].y); ctx.stroke();
      }
      cp.refPts.forEach((p, idx) => {
        ctx.fillStyle = '#06B6D4'; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`R${idx + 1}`, p.x, p.y + 4);
      });
    }

    if (cp.wallPts.length > 0) {
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4;
      ctx.beginPath();
      cp.wallPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (cp.wallPts.length === 4) { ctx.closePath(); ctx.fillStyle = 'rgba(245, 158, 11, 0.24)'; ctx.fill(); }
      ctx.stroke();

      cp.wallPts.forEach((p, idx) => {
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${idx + 1}`, p.x, p.y + 5);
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

    const refMeters = Math.max(0.02, userLenToMeters($('ref-meters').value) || 0.28);
    const pxRef = Math.hypot(cp.refPts[1].x - cp.refPts[0].x, cp.refPts[1].y - cp.refPts[0].y);
    if (pxRef < 5) {
      status.className = 'status-banner status-crit mt-sm';
      status.textContent = 'Los puntos de referencia están muy juntos. Reinicia y márcalos de nuevo.';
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

    cp.lastResult = { areaM2, estW, estH };
    status.className = 'status-banner status-ok mt-sm';
    status.textContent = `Área calibrada lista: ${fmtArea(areaM2)} (Aprox. ${fmtLen(estW)} × ${fmtLen(estH)}).`;

    $('foto-muro-metrics').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área (Shoelace)</span><span class="m-val">${fmtArea(areaM2)}</span></div>
      <div class="metric-item"><span class="m-label">Ancho Aprox.</span><span class="m-val">${fmtLen(estW)}</span></div>
      <div class="metric-item"><span class="m-label">Alto Aprox.</span><span class="m-val">${fmtLen(estH)}</span></div>
    `;
    resBox.classList.remove('hidden');
  }

  /* ==========================================================================
     11. ASISTENTE IA DE OBRA Y FLUJO SIN BLOQUEOS
     ========================================================================== */
  function isQuestionInDomain(text) {
    const clean = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return DOMAIN_KEYWORDS.some((kw) => clean.includes(kw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
  }

  function appendAiMessage(role, text) {
    const box = $('ai-chat-messages');
    const div = document.createElement('div');
    div.className = `ai-msg ${role}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function buildLocalExpertFallback(question) {
    const q = question.toLowerCase();
    if (q.includes('descuadr') || q.includes('piso') || q.includes('arranc')) {
      return `Cómo arrancar a pegar piso cuando el cuarto está descuadrado:\n1. Mide los 4 muros y las 2 diagonales en cruz en 90 Grados.\n2. Si el descuadre pasa de 3 cm (1.2 in), NO pegues la primera hilada pegada al muro chueco; traza tu hilo maestro.\n3. Presenta piezas en seco en las orillas para evitar cortes menores a 15 cm (6 in).\n4. Usa llana dentada acorde al formato y doble encolado en piezas grandes.`;
    }
    if (q.includes('tablaroca') || q.includes('plafon') || q.includes('plafón') || q.includes('bastidor')) {
      return `Paso a paso para armar bastidor de plafón / tablaroca:\n1. Marca la altura de nivel con láser o manguera en los 4 muros y fija el ángulo perimetral.\n2. Traza el eje maestro al centro y aplica el cálculo Anti-Cuchillas.\n3. Fija colgantes y nivela la canaleta de carga.\n4. Coloca canal listón cada 61 cm (24 in) o 40.6 cm (16 in), atornilla las hojas sin aplastar el cartón y encinta juntas.`;
    }
    return `En 90 Grados puedes calcular descuadres, materiales y modulación de piso, falso plafón/tablaroca y muros/boquillas/columnas, además de generar informes membretados en PDF o WhatsApp.`;
  }

  async function askAiAssistant(question) {
    if (!state.online) {
      showToast('El Asistente IA requiere conexión a Internet.');
      return;
    }
    const trimmed = (question || '').trim();
    if (!trimmed) return;

    appendAiMessage('user', trimmed);
    $('ai-user-input').value = '';

    if (!isQuestionInDomain(trimmed)) {
      appendAiMessage(
        'bot',
        'Soy el asistente técnico de 90 Grados. Solo puedo ayudarte con dudas sobre colocación de pisos, plafones, tablaroca, muros, albañilería y el uso de esta aplicación.'
      );
      return;
    }

    const apiKey = (state.aiKey || '').trim();
    if (!apiKey) {
      appendAiMessage('bot', buildLocalExpertFallback(trimmed));
      return;
    }

    appendAiMessage('bot', 'Consultando guía técnica de obra...');
    const box = $('ai-chat-messages');
    const pendingEl = box.lastChild;

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_GUARDRAIL_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: trimmed }] }]
        })
      });
      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      pendingEl.textContent = reply ? reply.trim() : buildLocalExpertFallback(trimmed);
    } catch {
      pendingEl.textContent = buildLocalExpertFallback(trimmed);
    }
  }

  function enhanceSimulationWithAi(kind) {
    if (!state.online) {
      showToast('Requiere conexión a Internet.');
      return;
    }
    if (kind === 'piso') renderPisoSimulation();
    else renderPlafonSimulation();
    showToast('Fotomontaje actualizado con fusión de iluminación en tu foto real');
  }

  /* ==========================================================================
     12. CONSEJOS CONTEXTUALES
     ========================================================================== */
  function getActiveViewId() {
    const active = document.querySelector('.module-view.active');
    return active ? active.id : 'view-home';
  }

  function openContextualTips() {
    const viewId = getActiveViewId();
    const lastCrit = state.history.find((h) => h.descuadreMaxM > 0.03);
    let html = '';

    if (lastCrit) {
      html += `<div class="status-banner status-crit">Alerta en historial: Descuadre de ${fmtSmall(lastCrit.descuadreMaxM, 1)} en "${escapeHtml(lastCrit.title)}". Prevé merma adicional y traza hilo maestro limpio.</div>`;
    }

    if (viewId === 'view-piso') {
      html += `
        <h4>Consejos de Colocación de Piso</h4>
        <ul>
          <li><strong>Mide en cruz (diagonales):</strong> Si las dos diagonales difieren más de 3 cm (1.2 in), el área está descuadrada.</li>
          <li><strong>Hilo maestro:</strong> No pegues la primera hilada pegada a una pared chueca; tira tu hilo guía a escuadra.</li>
          <li><strong>Evita cuchillas:</strong> Presenta en seco las orillas para evitar recortes menores a 15 cm (6 in).</li>
        </ul>
      `;
    } else if (viewId === 'view-plafon') {
      html += `
        <h4>Consejos de Falso Plafón y Tablaroca</h4>
        <ul>
          <li><strong>Anti-cuchillas:</strong> Evita recortes menores a 15 cm (6 in) en perímetros.</li>
          <li><strong>Nivel perimetral:</strong> Marca primero el nivel en los muros con láser o manguera antes de fijar el ángulo.</li>
          <li><strong>Bastidor:</strong> Usa 61 cm (24") estándar o 40.6 cm (16") reforzado.</li>
        </ul>
      `;
    } else if (viewId === 'view-muros') {
      html += `
        <h4>Consejos de Muros, Boquillas y Columnas</h4>
        <ul>
          <li><strong>Criterio de vanos:</strong> Define si descontarás puertas/ventanas o si cobrarás parejo.</li>
          <li><strong>Boquillas:</strong> Cuenta 3 lados en puertas y 4 lados en ventanas.</li>
          <li><strong>Foto calibrada:</strong> Coloca la referencia al mismo plano del muro.</li>
        </ul>
      `;
    } else {
      html += `
        <h4>Consejos Generales de Obra (90 Grados)</h4>
        <ul>
          <li><strong>Funciona Con y Sin Internet:</strong> Cálculos, planos, fotomontajes y reportes funcionan sin conexión; cuando hay internet se habilita el botón <strong>IA Obra</strong>.</li>
          <li><strong>Unidades:</strong> Alterna entre <strong>Metros (m/cm)</strong> y <strong>Pulgadas (ft/in)</strong> cuando lo necesites.</li>
        </ul>
      `;
    }

    $('tips-content').innerHTML = html;
    $('tips-modal').classList.remove('hidden');
  }

  /* ==========================================================================
     13. HISTORIAL E INFORME MEMBRETADO
     ========================================================================== */
  function bumpUsage(mod) {
    state.usage[mod] = (state.usage[mod] || 0) + 1;
    safeWrite(STORAGE_KEYS.USAGE, state.usage);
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
      list.innerHTML = '<div class="card"><p class="muted-text">Aún no hay mediciones guardadas.</p></div>';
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

    list.querySelectorAll('[data-dup]').forEach((b) => { b.onclick = () => duplicateHistoryItem(Number(b.dataset.dup)); });
    list.querySelectorAll('[data-rpt]').forEach((b) => { b.onclick = () => openClientPrompt(state.history[Number(b.dataset.rpt)].result); });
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
      $('piso-frente').value = metersToUserLen(inp.frente).toFixed(2);
      $('piso-fondo').value = metersToUserLen(inp.fondo).toFixed(2);
      $('piso-izq').value = metersToUserLen(inp.izq).toFixed(2);
      $('piso-der').value = metersToUserLen(inp.der).toFixed(2);
      $('piso-d1').value = metersToUserLen(inp.d1).toFixed(2);
      $('piso-d2').value = metersToUserLen(inp.d2).toFixed(2);
      $('piso-formato').value = inp.formato || '60x60';
      switchNav('view-piso'); switchSubtab('piso', 'piso-calc'); calculatePiso(false);
    } else if (h.module === 'plafon') {
      $('plaf-frente').value = metersToUserLen(inp.frente).toFixed(2);
      $('plaf-fondo').value = metersToUserLen(inp.fondo).toFixed(2);
      $('plaf-izq').value = metersToUserLen(inp.izq).toFixed(2);
      $('plaf-der').value = metersToUserLen(inp.der).toFixed(2);
      $('plaf-d1').value = metersToUserLen(inp.d1).toFixed(2);
      $('plaf-d2').value = metersToUserLen(inp.d2).toFixed(2);
      $('plaf-sistema').value = inp.sistema || 'tablaroca';
      switchNav('view-plafon'); switchSubtab('plafon', 'plafon-calc'); calculatePlafon(false);
    } else if (h.module === 'muros') {
      state.murosItems = JSON.parse(JSON.stringify(inp.muros || []));
      state.vanosItems = JSON.parse(JSON.stringify(inp.vanos || []));
      state.colsItems = JSON.parse(JSON.stringify(inp.cols || []));
      renderMurosLists(); recalculateMuros(false);
      switchNav('view-muros'); switchSubtab('muros', 'muros-rapidas');
    }
    showToast('Medición duplicada');
  }

  function openClientPrompt(reportData) {
    if (!reportData) { showToast('Primero realiza un cálculo para generar el informe.'); return; }
    state.activeReportData = reportData;
    $('client-prompt-modal').classList.remove('hidden');
  }

  function buildMurosDiagramSVG(r) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180">
      <rect width="600" height="180" fill="#FFFFFF"/>
      <rect x="20" y="20" width="230" height="130" fill="#F8FAFC" stroke="#0F172A" stroke-width="2"/>
      <rect x="60" y="50" width="60" height="55" fill="#FFFFFF" stroke="#0284C7" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="155" y="45" width="55" height="105" fill="#FFFFFF" stroke="#D97706" stroke-width="2"/>
      <text x="135" y="168" font-size="12" fill="#0F172A" text-anchor="middle" font-weight="bold">Muros Netos: ${fmtArea(r.areaTotalAcabados)}</text>
      <rect x="320" y="30" width="65" height="120" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <circle cx="480" cy="90" r="45" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
      <text x="420" y="168" font-size="12" fill="#0F172A" text-anchor="middle" font-weight="bold">Cols: ${fmtArea(r.areaCols)} | ${fmtVol(r.volCols)}</text>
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

    let rowsHtml = '', diagramHtml = '', dictamen = '';
    let waText = `*INFORME TÉCNICO 90 GRADOS*\nFolio: ${folio}\nFecha: ${fecha}\nResponsable: ${profNombre}\n`;
    if (cliente) waText += `Cliente: ${cliente}\n`;
    if (espacio) waText += `Espacio: ${espacio}\n`;

    if (r.type === 'piso') {
      diagramHtml = renderRoomSVG(r.geom, { light: true, tileW: r.tile.w, tileL: r.tile.l, mode: 'piso' });
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Superficie real (Herón)</td><td><strong>${fmtArea(r.geom.area)}</strong></td></tr>
        <tr><td>Descuadre máximo</td><td><strong>${fmtSmall(r.geom.descuadreMaxM, 1)}</strong> — ${escapeHtml(r.geom.status.label)}</td></tr>
        <tr><td>Formato y merma</td><td>${escapeHtml(r.tile.name)} | Merma: <strong>${r.mermaPct}%</strong> (${fmtArea(r.areaConMerma)})</td></tr>
        <tr><td>Material requerido</td><td><strong>${r.piezas} piezas</strong> (~<strong>${r.cajas} cajas</strong> de ${fmtArea(r.m2Caja)})</td></tr>
        <tr><td>Zoclo / Rodapié</td><td><strong>${fmtLen(r.zocloM)}</strong></td></tr>
        <tr><td>Adhesivo y llana</td><td><strong>${r.sacosAdhesivo} sacos</strong> (20 kg) | Llana ${escapeHtml(r.tile.llana)}</td></tr>
      `;
      dictamen = `Descuadre de ${fmtSmall(r.geom.descuadreMaxM, 1)} (${r.geom.status.label}). Trazar hilo maestro y aplicar ${r.mermaPct}% de merma.`;
      waText += `\n*PISO*\n• Área: ${fmtArea(r.geom.area)}\n• Descuadre máx: ${fmtSmall(r.geom.descuadreMaxM, 1)}\n• Material: ${r.piezas} pzas (${r.cajas} cajas)\n• Zoclo: ${fmtLen(r.zocloM)}\n• Adhesivo: ${r.sacosAdhesivo} sacos`;
    } else if (r.type === 'plafon') {
      diagramHtml = renderRoomSVG(r.geom, { light: true, mode: 'plafon', antiCut: r.antiCut });
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Sistema</td><td><strong>${escapeHtml(r.sistemaNombre)}</strong></td></tr>
        <tr><td>Área real</td><td><strong>${fmtArea(r.geom.area)}</strong> | Perímetro: ${fmtLen(r.geom.perimetro)}</td></tr>
        <tr><td>Descuadre máximo</td><td><strong>${fmtSmall(r.geom.descuadreMaxM, 1)}</strong></td></tr>
        <tr><td>Anti-Cuchillas</td><td>Ancho: ${escapeHtml(r.antiCut.x.modeText)} (${fmtSmall(r.antiCut.x.edgeCutM, 1)}) | Largo: ${escapeHtml(r.antiCut.y.modeText)} (${fmtSmall(r.antiCut.y.edgeCutM, 1)})</td></tr>
        <tr><td>Materiales (${r.mermaPct}% merma)</td><td><ul>${r.materials.map((m) => `<li>${m}</li>`).join('')}</ul></td></tr>
      `;
      dictamen = `Modulación Anti-Cuchillas calculada para remates perimetrales de ${fmtSmall(r.antiCut.x.edgeCutM, 1)} y ${fmtSmall(r.antiCut.y.edgeCutM, 1)}.`;
      waText += `\n*${r.sistemaNombre.toUpperCase()}*\n• Área: ${fmtArea(r.geom.area)}\n• ${r.mainQtyLabel}: ${r.mainQtyVal}\n• Descuadre: ${fmtSmall(r.geom.descuadreMaxM, 1)}`;
    } else {
      diagramHtml = buildMurosDiagramSVG(r);
      rowsHtml = `
        <tr><th>Concepto</th><th>Resultado Técnico</th></tr>
        <tr><td>Criterio vanos</td><td><strong>${r.criterio === 'descontar' ? 'Descontando vanos' : 'Cobrar parejo'}</strong></td></tr>
        <tr><td>Área neta acabados</td><td><strong>${fmtArea(r.areaTotalAcabados)}</strong></td></tr>
        <tr><td>Boquillas vanos</td><td><strong>${fmtLen(r.mlBoquillas)}</strong></td></tr>
        <tr><td>Esquineros totales</td><td><strong>${fmtLen(r.totalEsquinerosM)}</strong> (~${r.piezasEsquinero} pzas de 2.44 m / 8')</td></tr>
        <tr><td>Columnas</td><td>Lateral: <strong>${fmtArea(r.areaCols)}</strong> | Concreto: <strong>${fmtVol(r.volCols)}</strong></td></tr>
        <tr><td>Rendimiento est.</td><td>Pintura (2 manos): ~${r.litrosPintura} L | Yeso/Pasta: ~${r.bultosYesoPasta} bultos (40 kg)</td></tr>
      `;
      dictamen = `Cuantificación neta de ${fmtArea(r.areaTotalAcabados)}, ${fmtLen(r.mlBoquillas)} de boquillas en vanos y ${fmtVol(r.volCols)} de concreto en columnas.`;
      waText += `\n*MUROS Y COLUMNAS*\n• Área neta: ${fmtArea(r.areaTotalAcabados)}\n• Boquillas: ${fmtLen(r.mlBoquillas)}\n• Concreto cols: ${fmtVol(r.volCols)}`;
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
        <div><strong>Espacio:</strong> ${escapeHtml(espacio || 'Área general')}</div>
      </section>
      <section class="rpt-diagram">${diagramHtml}</section>
      <table class="rpt-table">${rowsHtml}</table>
      <section class="rpt-dictamen"><strong>Dictamen Técnico:</strong> ${escapeHtml(dictamen)}</section>
      <footer class="rpt-footer">Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra</footer>
    `;

    $('report-modal').classList.remove('hidden');
  }

  /* ==========================================================================
     14. NAVEGACIÓN, BLOQUEO, MODALES Y ARRANQUE
     ========================================================================== */
  function switchNav(viewId) {
    document.querySelectorAll('.module-view').forEach((v) => v.classList.toggle('active', v.id === viewId));
    const backBtn = $('btn-back-home');
    if (backBtn) backBtn.classList.toggle('hidden', viewId === 'view-home');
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
    $('cfg-ai-key').value = state.aiKey || '';
    $('cfg-lock-enabled').checked = !!state.security.lockEnabled;
    $('cfg-bio-enabled').checked = !!state.security.bioEnabled;
  }

  function renderPinDots() {
    const len = state.pinBuffer.length;
    let html = '';
    for (let i = 0; i < 6; i++) html += `<span class="pin-dot ${i < len ? 'filled' : ''}"></span>`;
    $('pin-dots').innerHTML = html;
  }

  function enterMainApp() {
    $('splash-screen').classList.add('hidden');
    $('onboarding-screen').classList.add('hidden');
    $('lock-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    syncConnectivityUI();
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
      bioBox.classList.remove('hidden'); pinBox.classList.add('hidden');
      $('lock-status').textContent = 'Usa Huella / FaceID o ingresa tu PIN';
      $('bio-attempts-text').textContent = 'Intentos disponibles: 3';
    } else {
      bioBox.classList.add('hidden'); pinBox.classList.remove('hidden');
      $('lock-status').textContent = 'Ingresa tu PIN de seguridad';
    }
  }

  function openInfoModalCustom(title, htmlBody) {
    $('info-modal-title').textContent = title;
    $('info-modal-body').innerHTML = htmlBody;
    $('info-modal').classList.remove('hidden');
  }

  function openInfoModal(mode) {
    if (mode === 'privacy') {
      openInfoModalCustom(
        'Privacidad Online / Offline',
        `<p><strong>Funciona Con Internet y Sin Internet:</strong> Todos los cálculos, planos, fotomontajes y reportes funcionan 100% sin conexión.</p>
         <ul>
           <li><strong>Datos locales:</strong> Tu membrete, historial, PIN y ajustes se guardan únicamente en tu teléfono y nunca se comparten.</li>
           <li><strong>Modo Online con IA:</strong> Solo cuando usas el Asistente IA se envía tu consulta para generar la respuesta.</li>
         </ul>`
      );
    } else {
      openInfoModalCustom(
        'Guía de Instalación y Empaquetado',
        `<p>En Chrome, Android, iOS o Huawei, abre el menú del navegador y elige <strong>"Instalar aplicación"</strong> o <strong>"Agregar a pantalla principal"</strong>.</p>
         <p>Para generar tu APK en PWABuilder, ingresa la URL de tu GitHub Pages y descarga el paquete Android.</p>`
      );
    }
  }

  function bindEvents() {
    window.addEventListener('online', syncConnectivityUI);
    window.addEventListener('offline', syncConnectivityUI);

    document.querySelectorAll('.unit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.unit = btn.dataset.unit === 'imperial' ? 'imperial' : 'metric';
        safeWrite(STORAGE_KEYS.UNIT, state.unit);
        updateUnitLabelsAndInputs();
        showToast(state.unit === 'imperial' ? 'Unidades: Pies y Pulgadas (ft / in)' : 'Unidades: Metros y Centímetros (m / cm)');
      });
    });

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
      showToast('Membrete guardado en tu equipo');
    });

    $('btn-ob-skip').addEventListener('click', () => {
      safeWrite(STORAGE_KEYS.ONBOARDED, true);
      enterMainApp();
    });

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
      if (ok) { enterMainApp(); showToast('Acceso biométrico concedido'); }
      else {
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
      if (state.pinBuffer.length < 4) { showToast('Ingresa de 4 a 6 dígitos'); return; }
      const h = await hashPin(state.pinBuffer);
      if (h === state.security.pinHash) enterMainApp();
      else { state.pinBuffer = ''; renderPinDots(); $('lock-status').textContent = 'PIN incorrecto. Intenta de nuevo.'; }
    });

    $('brand-home-btn').addEventListener('click', () => switchNav('view-home'));
    $('btn-back-home').addEventListener('click', () => switchNav('view-home'));
    document.querySelectorAll('[data-nav]').forEach((el) => { el.addEventListener('click', () => switchNav(el.dataset.nav)); });

    $('btn-go-settings').addEventListener('click', () => switchNav('view-ajustes'));
    $('btn-open-tips').addEventListener('click', openContextualTips);

    $('btn-open-ai').addEventListener('click', () => {
      if (!state.online) { showToast('Sin conexión a Internet'); return; }
      const box = $('ai-chat-messages');
      if (!box.children.length) {
        appendAiMessage('bot', 'Hola, soy el Asistente IA de 90 Grados. Pregúntame sobre colocación de pisos, plafones, tablaroca, muros, boquillas, columnas o cómo usar la app.');
      }
      $('ai-modal').classList.remove('hidden');
    });

    $('ai-chat-form').addEventListener('submit', (e) => { e.preventDefault(); askAiAssistant($('ai-user-input').value); });
    document.querySelectorAll('.quick-q').forEach((chip) => { chip.addEventListener('click', () => askAiAssistant(chip.dataset.q)); });

    document.querySelectorAll('.subtab-bar .subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = btn.closest('.subtab-bar').dataset.group;
        switchSubtab(group, btn.dataset.subtab);
      });
    });

    $('piso-formato').addEventListener('change', (e) => { $('piso-custom-dims').classList.toggle('hidden', e.target.value !== 'custom'); });
    $('btn-calc-piso').addEventListener('click', () => calculatePiso(true));
    $('btn-piso-report').addEventListener('click', () => openClientPrompt(state.lastPisoCalc));

    $('piso-foto-area').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('piso-foto-area-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.pisoArea = img; state.quads.piso.pts = null; setupGuideCanvas('piso'); });
    });
    $('piso-foto-pieza').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('piso-foto-pieza-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.pisoPieza = img; });
    });
    $('btn-reset-piso-quad').addEventListener('click', () => {
      const c = $('canvas-piso-guide');
      state.quads.piso.pts = defaultQuadForKind('piso', c.width, c.height);
      drawGuideCanvas('piso');
    });
    bindQuadDrag('piso');

    $('btn-render-piso-sim').addEventListener('click', renderPisoSimulation);
    $('btn-ai-piso-sim').addEventListener('click', () => enhanceSimulationWithAi('piso'));
    $('btn-dl-piso-sim').addEventListener('click', () => downloadDataUrl($('canvas-piso-sim').toDataURL('image/png'), 'simulacion-piso-90grados.png'));

    $('btn-calc-plafon').addEventListener('click', () => calculatePlafon(true));
    $('btn-plafon-report').addEventListener('click', () => openClientPrompt(state.lastPlafonCalc));

    $('plaf-foto-panel').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('plaf-foto-panel-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.plafPanel = img; });
    });
    $('plaf-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('plaf-foto-techo-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.plafTecho = img; state.quads.plaf.pts = null; setupGuideCanvas('plaf'); });
    });
    $('btn-reset-plaf-quad').addEventListener('click', () => {
      const c = $('canvas-plaf-guide');
      state.quads.plaf.pts = defaultQuadForKind('plaf', c.width, c.height);
      drawGuideCanvas('plaf');
    });
    bindQuadDrag('plaf');

    $('btn-render-plaf-sim').addEventListener('click', renderPlafonSimulation);
    $('btn-ai-plaf-sim').addEventListener('click', () => enhanceSimulationWithAi('plaf'));
    $('btn-dl-plaf-sim').addEventListener('click', () => downloadDataUrl($('canvas-plaf-sim').toDataURL('image/png'), 'simulacion-plafon-90grados.png'));

    $('cat-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('cat-foto-techo-name').textContent = f.name;
      loadImageFile(f, (img) => { state.images.catTecho = img; });
    });
    $('btn-render-cat').addEventListener('click', renderDecorativeCatalog);
    $('btn-dl-cat-sim').addEventListener('click', () => downloadDataUrl($('canvas-cat-sim').toDataURL('image/png'), `plafon-decorativo-${state.selectedCatalog}-90grados.png`));

    document.querySelectorAll('input[name="muro-criterio"]').forEach((r) => { r.addEventListener('change', () => recalculateMuros(false)); });
    $('col-sumar-acabado').addEventListener('change', () => recalculateMuros(false));
    $('col-tipo').addEventListener('change', (e) => {
      const isRed = e.target.value === 'redonda';
      $('col-dims-cuad').classList.toggle('hidden', isRed);
      $('col-dims-red').classList.toggle('hidden', !isRed);
    });

    $('btn-add-muro').addEventListener('click', () => {
      const largo = userLenToMeters($('muro-largo').value);
      const alto = userLenToMeters($('muro-alto').value);
      if (!(largo > 0 && alto > 0)) { showToast('Ingresa largo y alto válidos.'); return; }
      const nombre = $('muro-nombre').value.trim() || `Muro ${state.murosItems.length + 1}`;
      state.murosItems.push({ nombre, largo, alto, area: largo * alto });
      $('muro-nombre').value = ''; $('muro-largo').value = ''; $('muro-alto').value = '';
      renderMurosLists(); recalculateMuros(true);
    });

    $('btn-add-vano').addEventListener('click', () => {
      const ancho = userLenToMeters($('vano-ancho').value);
      const alto = userLenToMeters($('vano-alto').value);
      const cant = Math.max(1, parseInt($('vano-cant').value, 10) || 1);
      const tipo = $('vano-tipo').value;
      if (!(ancho > 0 && alto > 0)) { showToast('Ingresa ancho y alto válidos del vano.'); return; }
      const nombre = $('vano-nombre').value.trim() || (tipo === 'puerta' ? 'Puerta' : 'Ventana');
      const areaUnit = ancho * alto;
      const boqUnit = tipo === 'puerta' ? (2 * alto + ancho) : (2 * alto + 2 * ancho);
      state.vanosItems.push({ nombre, tipo, ancho, alto, cant, areaTotal: areaUnit * cant, boquillaTotal: boqUnit * cant });
      $('vano-nombre').value = ''; $('vano-ancho').value = ''; $('vano-alto').value = ''; $('vano-cant').value = '1';
      renderMurosLists(); recalculateMuros(true);
    });

    $('btn-add-col').addEventListener('click', () => {
      const tipo = $('col-tipo').value;
      const alto = userLenToMeters($('col-alto').value);
      const cant = Math.max(1, parseInt($('col-cant').value, 10) || 1);
      if (!(alto > 0)) { showToast('Ingresa la altura de la columna.'); return; }
      let perim = 0, areaSec = 0, aristasUnit = 0;
      if (tipo === 'cuadrada') {
        const a = userLenToMeters($('col-lado-a').value);
        const b = userLenToMeters($('col-lado-b').value);
        if (!(a > 0 && b > 0)) { showToast('Ingresa Lado A y Lado B.'); return; }
        perim = 2 * (a + b); areaSec = a * b; aristasUnit = 4 * alto;
      } else {
        const diam = userLenToMeters($('col-diametro').value);
        if (!(diam > 0)) { showToast('Ingresa el diámetro.'); return; }
        perim = Math.PI * diam; areaSec = Math.PI * Math.pow(diam / 2, 2);
      }
      state.colsItems.push({ tipo, alto, cant, areaLateral: perim * alto * cant, volumen: areaSec * alto * cant, aristasMl: aristasUnit * cant });
      $('col-alto').value = ''; $('col-cant').value = '1';
      renderMurosLists(); recalculateMuros(true);
    });

    $('btn-muros-report').addEventListener('click', () => { recalculateMuros(false); openClientPrompt(state.lastMurosCalc); });

    $('foto-muro-input').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('foto-muro-name').textContent = f.name;
      loadImageFile(f, (img) => { state.calibPhoto = { img, refPts: [], wallPts: [], lastResult: null }; drawCalibCanvas(); });
    });

    $('ref-preset').addEventListener('change', (e) => {
      if (e.target.value !== 'custom') {
        const mVal = parseFloat(e.target.value) || 0.28;
        $('ref-meters').value = isImp() ? (mVal * M_TO_FT).toFixed(2) : mVal.toFixed(2);
      }
      updateCalibStatus();
    });
    $('ref-meters').addEventListener('input', updateCalibStatus);

    $('canvas-muro-foto').addEventListener('pointerdown', (e) => {
      const cp = state.calibPhoto; if (!cp.img) return;
      const canvas = $('canvas-muro-foto');
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      if (cp.refPts.length < 2) cp.refPts.push({ x, y });
      else if (cp.wallPts.length < 4) cp.wallPts.push({ x, y });
      drawCalibCanvas();
    });

    $('btn-foto-undo').addEventListener('click', () => {
      const cp = state.calibPhoto;
      if (cp.wallPts.length > 0) cp.wallPts.pop();
      else if (cp.refPts.length > 0) cp.refPts.pop();
      drawCalibCanvas();
    });

    $('btn-foto-reset').addEventListener('click', () => {
      state.calibPhoto.refPts = []; state.calibPhoto.wallPts = []; state.calibPhoto.lastResult = null;
      drawCalibCanvas();
    });

    $('btn-foto-to-list').addEventListener('click', () => {
      const r = state.calibPhoto.lastResult; if (!r) return;
      state.murosItems.push({ nombre: `Muro Foto ${state.murosItems.length + 1}`, largo: r.estW, alto: r.areaM2 / Math.max(0.1, r.estW), area: r.areaM2 });
      renderMurosLists(); recalculateMuros(true); switchSubtab('muros', 'muros-rapidas');
      showToast(`Agregado muro de ${fmtArea(r.areaM2)}`);
    });

    $('btn-foto-report').addEventListener('click', () => {
      const r = state.calibPhoto.lastResult; if (!r) return;
      const prev = [...state.murosItems];
      state.murosItems = [{ nombre: 'Muro por fotografía calibrada', largo: r.estW, alto: r.estH, area: r.areaM2 }];
      recalculateMuros(false);
      const reportCopy = JSON.parse(JSON.stringify(state.lastMurosCalc));
      state.murosItems = prev;
      recalculateMuros(false);
      openClientPrompt(reportCopy);
    });

    $('btn-clear-history').addEventListener('click', () => {
      state.history = []; safeWrite(STORAGE_KEYS.HISTORY, []); renderHistory(); showToast('Historial borrado');
    });

    document.querySelectorAll('#theme-selector .theme-card').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
    });

    $('btn-save-ai-key').addEventListener('click', () => {
      state.aiKey = $('cfg-ai-key').value.trim();
      safeWrite(STORAGE_KEYS.AI_KEY, state.aiKey);
      showToast('Clave IA guardada en tu equipo');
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
        if (!state.security.pinHash) { e.target.checked = false; showToast('Primero guarda un PIN de respaldo'); return; }
        const res = await registerLocalWebAuthn();
        if (res.ok) {
          state.security.bioEnabled = true; state.security.credId = res.credId;
          safeWrite(STORAGE_KEYS.SECURITY, state.security);
          $('sec-msg').textContent = 'Huella / FaceID local activado.'; showToast('Biometría activada');
        } else {
          e.target.checked = false; $('sec-msg').textContent = res.msg; showToast(res.msg);
        }
      } else {
        state.security.bioEnabled = false; safeWrite(STORAGE_KEYS.SECURITY, state.security); showToast('Biometría desactivada');
      }
    });

    $('btn-save-pin').addEventListener('click', async () => {
      const p1 = $('cfg-pin-new').value.trim();
      const p2 = $('cfg-pin-confirm').value.trim();
      if (!/^\d{4,6}$/.test(p1)) { $('sec-msg').textContent = 'El PIN debe tener entre 4 y 6 dígitos.'; return; }
      if (p1 !== p2) { $('sec-msg').textContent = 'Los PIN no coinciden.'; return; }
      state.security.pinHash = await hashPin(p1);
      state.security.lockEnabled = true;
      safeWrite(STORAGE_KEYS.SECURITY, state.security);
      $('cfg-lock-enabled').checked = true;
      $('cfg-pin-new').value = ''; $('cfg-pin-confirm').value = '';
      $('sec-msg').textContent = 'PIN guardado con SHA-256 y bloqueo activado.';
      showToast('PIN guardado');
    });

    $('btn-dl-icon-192').addEventListener('click', () => downloadDataUrl(state.icons.png192, 'icon-192.png'));
    $('btn-dl-icon-512').addEventListener('click', () => downloadDataUrl(state.icons.png512, 'icon-512.png'));
    $('btn-open-install').addEventListener('click', () => openInfoModal('install'));
    $('btn-open-privacy').addEventListener('click', () => openInfoModal('privacy'));

    $('client-prompt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const cli = $('rpt-cliente').value.trim();
      const esp = $('rpt-espacio').value.trim();
      $('client-prompt-modal').classList.add('hidden');
      renderReportPreview(cli, esp);
    });

    $('btn-print-pdf').addEventListener('click', () => window.print());
    $('btn-share-wa').addEventListener('click', () => {
      const url = `https://wa.me/?text=${encodeURIComponent(state.currentWaText)}`;
      window.open(url, '_blank', 'noopener');
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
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
    state.unit = safeRead(STORAGE_KEYS.UNIT, 'metric');
    state.aiKey = safeRead(STORAGE_KEYS.AI_KEY, '');
    state.security = safeRead(STORAGE_KEYS.SECURITY, state.security);
    state.history = safeRead(STORAGE_KEYS.HISTORY, []);
    state.usage = safeRead(STORAGE_KEYS.USAGE, { piso: 0, plafon: 0, muros: 0 });

    initIconsAndManifest();
    applyTheme(state.theme);
    syncProfileUI();
    updateUnitLabelsAndInputs();
    renderCatalogGrid();
    renderMurosLists();
    recalculateMuros(false);
    renderHistory();
    drawCalibCanvas();
    bindEvents();
    registerServiceWorker();
    syncConnectivityUI();

    const finishSplash = () => {
      const splashEl = $('splash-screen');
      if (splashEl) splashEl.classList.add('hidden');
      const onboarded = safeRead(STORAGE_KEYS.ONBOARDED, false);
      if (state.security.lockEnabled && state.security.pinHash) {
        showLockScreen();
      } else if (!onboarded) {
        const obEl = $('onboarding-screen');
        if (obEl) obEl.classList.remove('hidden');
        else enterMainApp();
      } else {
        enterMainApp();
      }
    };

    setTimeout(finishSplash, 1000);
    setTimeout(() => {
      const splashEl = $('splash-screen');
      if (splashEl && !splashEl.classList.contains('hidden')) {
        splashEl.classList.add('hidden');
        enterMainApp();
      }
    }, 2600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
```
