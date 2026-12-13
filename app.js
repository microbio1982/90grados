/* ============================================================================
   90 Grados — Precisión en Obra (Híbrida Beta · Online + Offline-First, es-MX)
   ============================================================================ */
(() => {
  'use strict';

  const KEYS = {
    PROFILE: '90g_profile_beta_v1',
    ONBOARDED: '90g_onboarded_beta_v1',
    THEME: '90g_theme_beta_v1',
    UNITS: '90g_units_beta_v1',
    SECURITY: '90g_security_beta_v1',
    HISTORY: '90g_history_beta_v1',
    AI: '90g_ai_cfg_beta_v1',
    CHAT: '90g_ai_chat_beta_v1'
  };

  const FT_PER_M = 3.28084;
  const FT2_PER_M2 = 10.7639;
  const IN_PER_CM = 0.3937;
  const YD3_PER_M3 = 1.30795;

  const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];

  const AI_REFUSAL = 'Soy el asistente técnico de 90 Grados. Solo puedo ayudarte con dudas sobre colocación de pisos, plafones, tablaroca, muros, albañilería y el uso de esta aplicación.';

  const AI_SYSTEM_PROMPT = `Eres el asistente técnico oficial de "90 Grados — Precisión en Obra" (México).
REGLA ESTRICTA DE DOMINIO: Responde ÚNICAMENTE sobre colocación de pisos (vitropiso, porcelanato, duela, entortado, adhesivos, llanas, boquillas, zoclo, descuadres), falsos plafones y muros de tablaroca (canal listón, postes, retícula 61x61, anti-cuchillas, redimix), muros/albañilería (yeso, mortero, estuco, pintura, impermeabilizante, vanos, columnas, plomada), guías paso a paso para aprendices o cómo usar la app 90 Grados.
Si el usuario pregunta CUALQUIER tema ajeno a la construcción o a esta app (política, deportes, recetas, chistes, programación general, etc.), niégate amablemente respondiendo EXACTAMENTE:
"${AI_REFUSAL}"`;

  const CATALOG = [
    { id: 'cajillo', name: 'Cajillo Perimetral LED', desc: 'Foseado perimetral con luz indirecta' },
    { id: 'isla', name: 'Isla Flotante Central', desc: 'Plafón central con luz perimetral' },
    { id: 'reticula', name: 'Retícula Casetonada', desc: 'Cuadrícula geométrica moderna' },
    { id: 'boveda', name: 'Bóveda / Cañón Curvo', desc: 'Arco decorativo central en techo' },
    { id: 'listones', name: 'Listones / Vigas', desc: 'Vigas lineales contemporáneas' }
  ];

  // 8 slots de imagen por tema:
  // 0: Inicio / Principal | 1: Piso | 2: Plafón y Tablaroca | 3: Muros | 4: Historial | 5: Configuración | 6: Consejos | 7: Chat IA
  const SCENE_SLOTS = [
    'inicio',
    'piso',
    'plafon',
    'muros',
    'historial',
    'ajustes',
    'consejos',
    'ia'
  ];

  const state = {
    currentView: 'view-home',
    currentSubtab: 'piso-calc',
    activeModal: '',
    units: 'metric',
    theme: 'ingenieria',
    profile: { nombre: '', tel: '', empresa: '', telEmpresa: '' },
    security: { lockEnabled: false, bioEnabled: false, pinHash: '', credId: '' },
    aiCfg: { provider: 'gemini', apiKey: '', customUrl: '' },
    chat: [],
    history: [],
    pinBuffer: '',
    bioAttempts: 0,
    lastPiso: null,
    lastPlafon: null,
    lastTablarocaMuro: null,
    lastMuros: null,
    activeReport: null,
    waText: '',
    selectedCatalog: 'cajillo',
    murosItems: [],
    vanosItems: [],
    colsItems: [],
    calibPhoto: { img: null, refPts: [], wallPts: [], lastResult: null },
    sim: {
      piso: {
        bgImg: null, rawTex: null, cropCanvas: null,
        quad: [{ x: 0.14, y: 0.56 }, { x: 0.86, y: 0.56 }, { x: 0.98, y: 0.96 }, { x: 0.02, y: 0.96 }]
      },
      plafon: {
        bgImg: null, rawTex: null, cropCanvas: null,
        quad: [{ x: 0.05, y: 0.04 }, { x: 0.95, y: 0.04 }, { x: 0.84, y: 0.42 }, { x: 0.16, y: 0.42 }]
      },
      cat: {
        bgImg: null,
        quad: [{ x: 0.18, y: 0.10 }, { x: 0.82, y: 0.10 }, { x: 0.90, y: 0.38 }, { x: 0.10, y: 0.38 }]
      }
    },
    icons: { png192: '', png512: '' }
  };

  const $ = (id) => document.getElementById(id);
  const P = (key) => (key === 'plafon' ? 'plaf' : key);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (n, d = 2) => Number(n || 0).toFixed(d);
  const fmtMoney = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function readLS(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Memoria local llena'); } }

  /* ==========================================================================
     1. CONVERSIÓN DE UNIDADES (MÉTRICO m/cm ↔ IMPERIAL ft/in)
     ========================================================================== */
  const isImp = () => state.units === 'imperial';
  const inToM = (val) => isImp() ? val / FT_PER_M : val;
  const inToCm = (val) => isImp() ? val / IN_PER_CM : val;
  const inAreaToM2 = (val) => isImp() ? val / FT2_PER_M2 : val;
  const dispLen = (m, d = 2) => isImp() ? `${fmt(m * FT_PER_M, d)} ft` : `${fmt(m, d)} m`;
  const dispSmall = (cm, d = 1) => isImp() ? `${fmt(cm * IN_PER_CM, d)} in` : `${fmt(cm, d)} cm`;
  const dispArea = (m2, d = 2) => isImp() ? `${fmt(m2 * FT2_PER_M2, d)} ft²` : `${fmt(m2, d)} m²`;
  const dispVol = (m3, d = 3) => isImp() ? `${fmt(m3 * YD3_PER_M3, d)} yd³` : `${fmt(m3, d)} m³`;

  function convertInputValue(id, factor) {
    const el = $(id);
    if (!el || el.value === '') return;
    const v = parseFloat(el.value);
    if (isFinite(v)) el.value = (v * factor).toFixed(2);
  }

  function syncUnitLabels() {
    const imp = isImp();
    document.querySelectorAll('.unit-btn').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.units));
    document.querySelectorAll('.u-len').forEach((el) => { el.textContent = imp ? 'ft' : 'm'; });
    document.querySelectorAll('.u-sm').forEach((el) => { el.textContent = imp ? 'in' : 'cm'; });
    document.querySelectorAll('.u-area').forEach((el) => { el.textContent = imp ? 'ft²' : 'm²'; });
  }

  function setUnitSystem(newUnit) {
    if (newUnit === state.units) return;
    const toImp = newUnit === 'imperial';
    const lenF = toImp ? FT_PER_M : 1 / FT_PER_M;
    const smF = toImp ? IN_PER_CM : 1 / IN_PER_CM;
    const arF = toImp ? FT2_PER_M2 : 1 / FT2_PER_M2;

    ['piso-frente', 'piso-fondo', 'piso-izq', 'piso-der', 'piso-d1', 'piso-d2', 'piso-puertas',
     'plaf-frente', 'plaf-fondo', 'plaf-izq', 'plaf-der', 'plaf-d1', 'plaf-d2',
     'tr-muro-largo', 'tr-muro-alto',
     'muro-largo', 'muro-alto', 'vano-ancho', 'vano-alto', 'col-alto', 'col-lado-a', 'col-lado-b', 'col-diametro', 'ref-meters'
    ].forEach((id) => convertInputValue(id, lenF));
    ['piso-custom-w', 'piso-custom-l', 'piso-desnivel', 'tr-muro-descuadre'].forEach((id) => convertInputValue(id, smF));
    convertInputValue('piso-caja-m2', arF);

    state.units = newUnit;
    writeLS(KEYS.UNITS, newUnit);
    syncUnitLabels();
    if (state.lastPiso) calculatePiso(false);
    if (state.lastPlafon) calculatePlafon(false);
    if (state.lastTablarocaMuro) calculateTablarocaMuro();
    recalcMuros();
    updateCalibStatus();
    toast(toImp ? 'Unidades: Imperial (ft / in)' : 'Unidades: Métrico (m / cm)');
  }

  /* ==========================================================================
     2. ESCUADRA 90° + CEREBRO TECNOLÓGICO + 8 IMÁGENES POR TEMA
     ========================================================================== */
  function getLogoSVG(size = 120) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">
      <rect width="120" height="120" rx="22" fill="#0B1220"/>
      <g stroke="#1E293B" stroke-width="1"><path d="M20 0v120M40 0v120M60 0v120M80 0v120M100 0v120M0 20h120M0 40h120M0 60h120M0 80h120M0 100h120"/></g>
      <path d="M58 22 C40 22 28 36 28 56 C28 74 36 88 46 95 L58 95 Z" fill="rgba(212,175,55,0.12)" stroke="#D4AF37" stroke-width="1.8"/>
      <path d="M62 22 C80 22 92 36 92 56 C92 74 84 88 74 95 L62 95 Z" fill="rgba(56,189,248,0.12)" stroke="#38BDF8" stroke-width="1.8"/>
      <g stroke="#38BDF8" stroke-width="1.4" fill="none">
        <circle cx="74" cy="40" r="3"/><circle cx="81" cy="52" r="3"/><circle cx="75" cy="68" r="3"/>
        <path d="M65 34h6l3 6M65 52h13M65 74h7l3-6"/>
      </g>
      <path d="M22 22 H40 V78 H98 V96 H22 Z" fill="#D4AF37" stroke="#0B1220" stroke-width="1.5"/>
      <g stroke="#0B1220" stroke-width="1.6"><line x1="22" y1="36" x2="29" y2="36"/><line x1="22" y1="50" x2="29" y2="50"/><line x1="22" y1="64" x2="29" y2="64"/><line x1="54" y1="96" x2="54" y2="89"/><line x1="68" y1="96" x2="68" y2="89"/><line x1="82" y1="96" x2="82" y2="89"/></g>
      <text x="48" y="64" fill="#FDE68A" stroke="#0B1220" stroke-width="1.2" font-family="system-ui, Arial, sans-serif" font-weight="900" font-size="24">90°</text>
    </svg>`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawLogoCanvas(ctx, x, y, size) {
    const s = size / 120;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#0B1220'; roundRect(ctx, 0, 0, 120, 120, 22); ctx.fill();
    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 1;
    for (let g = 20; g < 120; g += 20) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 120); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(120, g); ctx.stroke();
    }
    // Hemisferio izquierdo (obra / precisión)
    ctx.fillStyle = 'rgba(212,175,55,0.14)'; ctx.strokeStyle = '#D4AF37'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(58, 22); ctx.bezierCurveTo(36, 22, 26, 40, 28, 62); ctx.bezierCurveTo(29, 78, 37, 89, 46, 95); ctx.lineTo(58, 95); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Hemisferio derecho (IA / red neuronal)
    ctx.fillStyle = 'rgba(56,189,248,0.14)'; ctx.strokeStyle = '#38BDF8';
    ctx.beginPath(); ctx.moveTo(62, 22); ctx.bezierCurveTo(84, 22, 94, 40, 92, 62); ctx.bezierCurveTo(91, 78, 83, 89, 74, 95); ctx.lineTo(62, 95); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Nodos de red neuronal
    ctx.strokeStyle = '#38BDF8'; ctx.fillStyle = '#38BDF8'; ctx.lineWidth = 1.5;
    [[74, 38], [82, 52], [75, 68]].forEach(([nx, ny]) => {
      ctx.beginPath(); ctx.arc(nx, ny, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(65, ny); ctx.lineTo(nx, ny); ctx.stroke();
    });
    // Escuadra dorada 90°
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(40, 22); ctx.lineTo(40, 78); ctx.lineTo(98, 78); ctx.lineTo(98, 96); ctx.lineTo(22, 96); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0B1220'; ctx.lineWidth = 1.6;
    [36, 50, 64].forEach((yy) => { ctx.beginPath(); ctx.moveTo(22, yy); ctx.lineTo(29, yy); ctx.stroke(); });
    [54, 68, 82].forEach((xx) => { ctx.beginPath(); ctx.moveTo(xx, 96); ctx.lineTo(xx, 89); ctx.stroke(); });
    ctx.fillStyle = '#FDE68A'; ctx.font = '900 24px system-ui, Arial, sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = '#0B1220'; ctx.strokeText('90°', 48, 64);
    ctx.fillText('90°', 48, 64);
    ctx.restore();
  }

  function initIcons() {
    $('splash-logo').innerHTML = getLogoSVG(124);
    $('onboarding-logo').innerHTML = getLogoSVG(58);
    $('lock-logo').innerHTML = getLogoSVG(58);
    $('header-logo').innerHTML = getLogoSVG(40);
    const makePng = (sz) => {
      const c = document.createElement('canvas'); c.width = sz; c.height = sz;
      drawLogoCanvas(c.getContext('2d'), 0, 0, sz); return c.toDataURL('image/png');
    };
    state.icons.png192 = makePng(192);
    state.icons.png512 = makePng(512);
    if ($('app-favicon')) $('app-favicon').href = state.icons.png192;
    if ($('app-apple-icon')) $('app-apple-icon').href = state.icons.png192;
    if (location.protocol.startsWith('http')) {
      try {
        const man = {
          id: './index.html', name: '90 Grados — Precisión en Obra (Híbrida Beta)', short_name: '90 Grados',
          start_url: location.href, display: 'standalone', background_color: '#0D131F', theme_color: '#0D131F', lang: 'es-MX',
          icons: [
            { src: state.icons.png192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
            { src: state.icons.png512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
          ]
        };
        $('app-manifest').href = URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/json' }));
      } catch {}
    }
  }

  function downloadDataUrl(url, name) {
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); toast(`Descargado: ${name}`);
  }

  // Genera 8 escenas SVG distintas por tema (32 escenas en total)
  function getThemeSceneSVG(theme, slotIdx) {
    const idx = clamp(slotIdx, 0, 7);
    const palettes = {
      ingenieria: { primary: '#D4AF37', secondary: '#64A6BD', grid: '#1E293B', tag: 'ING · 0' + (idx + 1) },
      albanileria: { primary: '#F97316', secondary: '#FACC15', grid: '#2B1F19', tag: 'OBRA · 0' + (idx + 1) },
      tablaroca: { primary: '#38BDF8', secondary: '#F59E0B', grid: '#162438', tag: 'TAB · 0' + (idx + 1) },
      piso: { primary: '#10B981', secondary: '#F59E0B', grid: '#182433', tag: 'PISO · 0' + (idx + 1) }
    };
    const p = palettes[theme] || palettes.ingenieria;

    // 8 composiciones distintas según el botón/sección
    const compositions = [
      // 0: Interfaz principal (escuadra 90° + ejes ortogonales)
      `<rect x="90" y="95" width="620" height="410" rx="12" stroke="${p.grid}" stroke-width="2"/>
       <path d="M150 430 V160 H420" stroke="${p.primary}" stroke-width="5"/>
       <path d="M150 370 A60 60 0 0 1 210 430" stroke="${p.secondary}" stroke-width="3" stroke-dasharray="6 4"/>
       <circle cx="540" cy="270" r="95" stroke="${p.secondary}" stroke-width="1.8" stroke-dasharray="5 5"/>
       <line x1="90" y1="300" x2="710" y2="300" stroke="${p.primary}" stroke-width="1" stroke-dasharray="10 8"/>`,

      // 1: Descuadre y Colocación de Piso (retícula isométrica + hilo maestro + entortado)
      `<polygon points="400,150 700,300 400,450 100,300" stroke="${p.primary}" stroke-width="2.5"/>
       <line x1="250" y1="225" x2="550" y2="375" stroke="${p.secondary}" stroke-width="2"/>
       <line x1="550" y1="225" x2="250" y2="375" stroke="${p.secondary}" stroke-width="2"/>
       <line x1="120" y1="490" x2="680" y2="490" stroke="${p.primary}" stroke-width="3.5" stroke-dasharray="12 6"/>
       <rect x="130" y="110" width="90" height="50" rx="6" stroke="${p.secondary}" stroke-width="2"/>`,

      // 2: Falso Plafón y Muros de Tablaroca (bastidor, modulación y postes)
      `<g stroke="${p.secondary}" stroke-width="1.6">
         <path d="M120 130H680M120 210H680M120 290H680M120 370H680"/>
         <path d="M210 130V450M330 130V450M450 130V450M570 130V450"/>
       </g>
       <rect x="120" y="405" width="560" height="48" stroke="${p.primary}" stroke-width="3"/>
       <line x1="400" y1="80" x2="400" y2="520" stroke="${p.primary}" stroke-width="2.5" stroke-dasharray="8 6"/>`,

      // 3: m² de Muros, Boquillas y Columnas (alzado de muro, vano con boquilla y columna)
      `<rect x="110" y="130" width="360" height="330" stroke="${p.primary}" stroke-width="2.5"/>
       <rect x="195" y="205" width="110" height="125" stroke="${p.secondary}" stroke-width="2.5" stroke-dasharray="6 4"/>
       <rect x="530" y="130" width="75" height="330" stroke="${p.primary}" stroke-width="2.5"/>
       <circle cx="665" cy="295" r="42" stroke="${p.secondary}" stroke-width="2.5"/>`,

      // 4: Historial y Reportes (hojas de reporte, cotas y sello técnico)
      `<rect x="170" y="100" width="240" height="340" rx="10" stroke="${p.primary}" stroke-width="2.4"/>
       <rect x="230" y="145" width="240" height="340" rx="10" fill="${p.grid}" stroke="${p.secondary}" stroke-width="2.4"/>
       <line x1="265" y1="210" x2="435" y2="210" stroke="${p.primary}" stroke-width="3"/>
       <line x1="265" y1="255" x2="420" y2="255" stroke="${p.secondary}" stroke-width="2"/>
       <line x1="265" y1="295" x2="395" y2="295" stroke="${p.secondary}" stroke-width="2"/>`,

      // 5: Configuración (engranes de precisión, calibración y ajustes)
      `<circle cx="310" cy="290" r="95" stroke="${p.primary}" stroke-width="3" stroke-dasharray="18 10"/>
       <circle cx="310" cy="290" r="52" stroke="${p.secondary}" stroke-width="2.2"/>
       <circle cx="495" cy="210" r="62" stroke="${p.secondary}" stroke-width="2.6" stroke-dasharray="14 8"/>
       <path d="M460 390 H660" stroke="${p.primary}" stroke-width="3"/>`,

      // 6: Consejos Técnicos (foco técnico, regla de medición y notas de obra)
      `<circle cx="400" cy="235" r="82" stroke="${p.primary}" stroke-width="3"/>
       <path d="M365 305 H435 L422 350 H378 Z" stroke="${p.secondary}" stroke-width="2.5"/>
       <line x1="400" y1="90" x2="400" y2="125" stroke="${p.primary}" stroke-width="3"/>
       <line x1="260" y1="235" x2="295" y2="235" stroke="${p.secondary}" stroke-width="3"/>
       <line x1="505" y1="235" x2="540" y2="235" stroke="${p.secondary}" stroke-width="3"/>`,

      // 7: Chat de IA (nodos inteligentes, conexiones y escuadra analítica)
      `<circle cx="240" cy="210" r="24" stroke="${p.secondary}" stroke-width="2.5"/>
       <circle cx="400" cy="155" r="30" stroke="${p.primary}" stroke-width="3"/>
       <circle cx="560" cy="210" r="24" stroke="${p.secondary}" stroke-width="2.5"/>
       <circle cx="320" cy="375" r="26" stroke="${p.primary}" stroke-width="2.5"/>
       <circle cx="480" cy="375" r="26" stroke="${p.secondary}" stroke-width="2.5"/>
       <line x1="264" y1="210" x2="370" y2="162" stroke="${p.secondary}" stroke-width="1.8"/>
       <line x1="430" y1="162" x2="536" y2="210" stroke="${p.primary}" stroke-width="1.8"/>
       <line x1="255" y1="232" x2="305" y2="352" stroke="${p.primary}" stroke-width="1.8"/>
       <line x1="545" y1="232" x2="495" y2="352" stroke="${p.secondary}" stroke-width="1.8"/>`
    ];

    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" fill="none">
      <g stroke="${p.grid}" stroke-width="1">
        <path d="M0 100H800M0 200H800M0 300H800M0 400H800M0 500H800"/>
        <path d="M160 0V600M320 0V600M480 0V600M640 0V600"/>
      </g>
      ${compositions[idx]}
      <text x="760" y="568" fill="${p.secondary}" font-family="ui-monospace, monospace" font-size="14" font-weight="700" text-anchor="end" opacity="0.65">${p.tag}</text>
    </svg>`;
  }

  function resolveSceneSlot() {
    if (state.activeModal === 'ai-modal') return 7;
    if (state.activeModal === 'tips-modal') return 6;
    if (state.currentView === 'view-piso') return 1;
    if (state.currentView === 'view-plafon') return 2;
    if (state.currentView === 'view-muros') return 3;
    if (state.currentView === 'view-historial') return 4;
    if (state.currentView === 'view-ajustes') return 5;
    return 0;
  }

  function refreshSceneBackground() {
    const slot = resolveSceneSlot();
    $('theme-bg-layer').innerHTML = getThemeSceneSVG(state.theme, slot);
  }

  function applyTheme(t) {
    state.theme = ['ingenieria', 'albanileria', 'tablaroca', 'piso'].includes(t) ? t : 'ingenieria';
    document.body.className = `theme-${state.theme}`;
    document.querySelectorAll('#theme-selector .theme-card').forEach((b) => b.classList.toggle('active', b.dataset.theme === state.theme));
    writeLS(KEYS.THEME, state.theme);
    refreshSceneBackground();
  }

  /* ==========================================================================
     3. DETECCIÓN ONLINE/OFFLINE + IA EXPERTA CON GUARDRAIL DE DOMINIO
     ========================================================================== */
  function updateNetworkUI() {
    const online = navigator.onLine;
    document.querySelectorAll('.ai-only').forEach((el) => el.classList.toggle('hidden', !online));
    $('offline-pill').classList.toggle('hidden', online);
  }

  function isConstructionDomain(q) {
    const lower = q.toLowerCase();
    const blocked = ['presidente', 'elecciones', 'política', 'fútbol', 'partido de', 'champions', 'receta', 'cocina', 'chiste', 'novela', 'horóscopo', 'cripto', 'bitcoin', 'javascript', 'python', 'película', 'canción'];
    return !blocked.some((w) => lower.includes(w));
  }

  function renderChatLog() {
    const log = $('ai-chat-log');
    if (!state.chat.length) {
      log.innerHTML = `<div class="chat-msg ai">Hola, soy el Asistente Técnico de 90 Grados (Híbrida Beta). Pregúntame sobre pisos, entortado, adhesivos, llanas, plafones, muros de tablaroca, yeso, mortero, estuco, pintura, impermeabilizante o cómo usar cualquier herramienta de la app.</div>`;
      return;
    }
    log.innerHTML = state.chat.map((m) => `<div class="chat-msg ${m.role}">${esc(m.text)}</div>`).join('');
    log.scrollTop = log.scrollHeight;
  }

  function buildHistory(history) {
    const out = [];
    (history || []).forEach((h) => {
      if (!h || !h.text || /^Aviso:/.test(h.text) || h.text === AI_REFUSAL) return;
      const role = h.role === 'ai' ? 'model' : 'user';
      if (!out.length && role !== 'user') return;
      if (out.length && out[out.length - 1].role === role) { out[out.length - 1].text += `\n${h.text}`; return; }
      out.push({ role, text: h.text });
    });
    if (out.length && out[out.length - 1].role === 'user') out.pop();
    return out;
  }

  async function callConstructionAI({ prompt, imageBase64 = null, history = [] }) {
    if (!navigator.onLine) throw new Error('Sin conexión a internet.');
    const { provider, apiKey, customUrl } = state.aiCfg;
    if (!apiKey && provider !== 'custom') throw new Error('Configura tu API Key en Ajustes → Motor de IA Online.');
    const past = buildHistory(history);

    if (provider === 'gemini') {
      const parts = [{ text: prompt }];
      if (imageBase64) {
        const m = String(imageBase64).match(/^data:([^;]+);base64,(.+)$/);
        if (m) parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
      }
      const body = {
        systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
        contents: [...past.map((h) => ({ role: h.role, parts: [{ text: h.text }] })), { role: 'user', parts }],
        generationConfig: { temperature: 0.3 }
      };
      let lastMsg = 'No se pudo obtener respuesta de Gemini.';
      for (const model of GEMINI_MODELS) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        let res;
        try {
          res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        } catch { throw new Error('No se pudo conectar con Gemini. Revisa tu internet.'); }

        if (res.ok) {
          const data = await res.json();
          const cp = data?.candidates?.[0]?.content?.parts || [];
          const text = cp.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n').trim();
          if (text) return { text, image: null };
          lastMsg = data?.promptFeedback?.blockReason ? 'Gemini bloqueó la consulta. Reformúlala.' : 'Gemini no devolvió texto. Intenta de nuevo.';
          continue;
        }
        let detail = '';
        try { detail = (await res.json())?.error?.message || ''; } catch {}
        if (/API key/i.test(detail) || res.status === 401) throw new Error('API Key inválida. Revísala en Ajustes → Motor de IA Online.');
        if (res.status === 403) throw new Error('Gemini rechazó la clave (403). Verifica que sea de aistudio.google.com/apikey y que tu país/proyecto tenga acceso.');
        if (res.status === 429) { lastMsg = 'Límite gratis de Gemini alcanzado. Espera un minuto e intenta de nuevo (el límite diario se reinicia a medianoche, hora del Pacífico).'; continue; }
        if (res.status === 404 || (res.status === 400 && /model/i.test(detail))) { lastMsg = 'Modelo de Gemini no disponible. Actualiza la lista GEMINI_MODELS en app.js.'; continue; }
        throw new Error(`Error Gemini (${res.status}). ${detail ? detail.slice(0, 140) : 'Intenta de nuevo.'}`);
      }
      throw new Error(lastMsg);
    }

    const endpoint = provider === 'custom' && customUrl ? customUrl : 'https://api.openai.com/v1/chat/completions';
    const messages = [
      { role: 'system', content: AI_SYSTEM_PROMPT },
      ...past.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
      { role: 'user', content: imageBase64 ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: imageBase64 } }] : prompt }
    ];
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ model: 'gpt-4o-mini', messages, temperature: 0.3 }) });
    if (!res.ok) throw new Error(`Error IA (${res.status}). Verifica tu clave o endpoint.`);
    const data = await res.json();
    return { text: data?.choices?.[0]?.message?.content || 'Sin respuesta.', image: null };
  }

  /* ==========================================================================
     4. SEGURIDAD LOCAL SHA-256 + WEBAUTHN
     ========================================================================== */
  function sha256JS(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const words = [];
    for (let i = 0; i < utf8.length; i++) words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
    const bl = utf8.length * 8;
    words[bl >> 5] |= 0x80 << (24 - (bl % 32));
    words[((bl + 64 >> 9) << 4) + 15] = bl;
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const r = (n, x) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < words.length; i += 16) {
      const W = new Array(64);
      for (let t = 0; t < 16; t++) W[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) W[t] = (W[t - 16] + (r(7, W[t - 15]) ^ r(18, W[t - 15]) ^ (W[t - 15] >>> 3)) + W[t - 7] + (r(17, W[t - 2]) ^ r(19, W[t - 2]) ^ (W[t - 2] >>> 10))) | 0;
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const t1 = (h + (r(6, e) ^ r(11, e) ^ r(25, e)) + ((e & f) ^ ((~e) & g)) + K[t] + W[t]) | 0;
        const t2 = ((r(2, a) ^ r(13, a) ^ r(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0]+a)|0,(H[1]+b)|0,(H[2]+c)|0,(H[3]+d)|0,(H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  async function hashPin(pin) {
    const s = `90g_${pin}_mx`;
    if (window.crypto?.subtle) {
      try {
        const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
        return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch { return sha256JS(s); }
    }
    return sha256JS(s);
  }

  async function registerWebAuthn() {
    if (!window.PublicKeyCredential || !navigator.credentials) return { ok: false, msg: 'WebAuthn requiere navegador compatible y HTTPS.' };
    try {
      const ch = new Uint8Array(32), uid = new Uint8Array(16);
      crypto.getRandomValues(ch); crypto.getRandomValues(uid);
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge: ch, rp: { name: '90 Grados' },
          user: { id: uid, name: 'local', displayName: state.profile.nombre || 'Maestro' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'preferred' }, timeout: 45000
        }
      });
      return cred?.rawId ? { ok: true, credId: btoa(String.fromCharCode(...new Uint8Array(cred.rawId))) } : { ok: false, msg: 'Error al registrar.' };
    } catch { return { ok: false, msg: 'Biometría cancelada o no disponible.' }; }
  }

  async function verifyWebAuthn() {
    if (!window.PublicKeyCredential || !state.security.credId) return false;
    try {
      const ch = new Uint8Array(32); crypto.getRandomValues(ch);
      const bin = atob(state.security.credId), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return !!(await navigator.credentials.get({ publicKey: { challenge: ch, allowCredentials: [{ type: 'public-key', id: bytes.buffer }], userVerification: 'preferred', timeout: 45000 } }));
    } catch { return false; }
  }

  /* ==========================================================================
     5. MOTOR GEOMÉTRICO + ENTORADO + MUROS DE TABLAROCA + PLAFÓN
     ========================================================================== */
  const validTri = (a, b, c) => a > 0 && b > 0 && c > 0 && a + b > c && a + c > b && b + c > a;
  const heron = (a, b, c) => { const s = (a + b + c) / 2; return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))); };
  const vecAng = (v1, v2) => {
    const m1 = Math.hypot(v1.x, v1.y), m2 = Math.hypot(v2.x, v2.y);
    return (!m1 || !m2) ? 90 : (Math.acos(clamp((v1.x * v2.x + v1.y * v2.y) / (m1 * m2), -1, 1)) * 180) / Math.PI;
  };

  function solveQuad(frente, fondo, izq, der, d1, d2) {
    if ([frente, fondo, izq, der, d1, d2].some((v) => !isFinite(v) || v <= 0)) return { valid: false, error: 'Todas las medidas deben ser mayores a 0.' };
    if (!validTri(frente, der, d1) || !validTri(fondo, izq, d1) || !validTri(frente, izq, d2) || !validTri(fondo, der, d2)) {
      return { valid: false, error: 'Las diagonales no cierran geométricamente con los 4 lados.' };
    }
    const area = (heron(frente, der, d1) + heron(fondo, izq, d1) + heron(frente, izq, d2) + heron(fondo, der, d2)) / 2;
    const P0 = { x: 0, y: 0, name: 'Frente-Izq' }, P1 = { x: frente, y: 0, name: 'Frente-Der' };
    const alpha = Math.acos(clamp((frente * frente + d1 * d1 - der * der) / (2 * frente * d1), -1, 1));
    const P2 = { x: d1 * Math.cos(alpha), y: d1 * Math.sin(alpha), name: 'Fondo-Der' };
    const beta = Math.acos(clamp((d1 * d1 + izq * izq - fondo * fondo) / (2 * d1 * izq), -1, 1));
    const P3 = { x: izq * Math.cos(alpha + beta), y: izq * Math.sin(alpha + beta), name: 'Fondo-Izq' };
    const pts = [P0, P1, P2, P3];
    const pairs = [[frente, izq], [frente, der], [der, fondo], [fondo, izq]];
    const corners = pts.map((p, i) => {
      const ang = vecAng({ x: pts[(i + 3) % 4].x - p.x, y: pts[(i + 3) % 4].y - p.y }, { x: pts[(i + 1) % 4].x - p.x, y: pts[(i + 1) % 4].y - p.y });
      return { ...p, angleDeg: ang, devCm: Math.max(...pairs[i]) * Math.abs(Math.sin((ang - 90) * Math.PI / 180)) * 100 };
    });
    const diagDiffCm = Math.abs(d1 - d2) * 100;
    const crit = corners.reduce((a, b) => (b.devCm > a.devCm ? b : a), corners[0]);
    const descuadreMaxCm = Math.max(crit.devCm, diagDiffCm);
    let status = { level: 'ok', label: 'Dentro de tolerancia', merma: 0.10 };
    if (descuadreMaxCm > 3.0) status = { level: 'crit', label: 'Descuadre Crítico', merma: 0.15 };
    else if (descuadreMaxCm > 1.5) status = { level: 'warn', label: 'Descuadre Moderado', merma: 0.10 };
    return { valid: true, sides: { frente, fondo, izq, der, d1, d2 }, area, perimetro: frente + fondo + izq + der, pts, corners, criticalCorner: crit, diagDiffCm, descuadreMaxCm, status };
  }

  function renderRoomSVG(geom, { light = false, tileW = 0.6, tileL = 0.6, mode = 'piso', antiCut = null } = {}) {
    const pts = geom.pts, xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const minX = Math.min(...xs, 0), maxX = Math.max(...xs, geom.sides.frente);
    const minY = Math.min(...ys, 0), maxY = Math.max(...ys, geom.sides.izq);
    const spanX = Math.max(maxX - minX, 0.5), spanY = Math.max(maxY - minY, 0.5);
    const pad = Math.max(spanX, spanY) * 0.22;
    const vb = `${(minX - pad).toFixed(2)} ${(-maxY - pad).toFixed(2)} ${(spanX + pad * 2).toFixed(2)} ${(spanY + pad * 2).toFixed(2)}`;
    const bg = light ? '#FFFFFF' : '#070D19', txt = light ? '#0F172A' : '#E2E8F0';
    const grid = light ? '#CBD5E1' : '#1E293B', master = light ? '#0284C7' : '#38BDF8';
    const poly = pts.map((p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`).join(' ');
    const idealW = (geom.sides.frente + geom.sides.fondo) / 2, idealH = (geom.sides.izq + geom.sides.der) / 2;
    const sw = Math.max(spanX, spanY) * 0.008, fs = Math.max(spanX, spanY) * 0.042;
    const cid = `cp_${mode}_${Math.floor(Math.random() * 99999)}`;
    let gLines = '';
    const mx = mode === 'piso' ? tileW : antiCut.x.mod;
    const my = mode === 'piso' ? tileL : antiCut.y.mod;
    const sx0 = mode === 'piso' ? 0 : idealW / 2 + (antiCut.x.shiftHalf ? mx / 2 : 0);
    const sy0 = mode === 'piso' ? 0 : idealH / 2 + (antiCut.y.shiftHalf ? my / 2 : 0);
    for (let x = sx0; x <= maxX + 1; x += mx) gLines += `<line x1="${x.toFixed(2)}" y1="${(-maxY - 1).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(-minY + 1).toFixed(2)}" stroke="${grid}" stroke-width="${sw * 0.65}"/>`;
    for (let x = sx0 - mx; x >= minX - 1; x -= mx) gLines += `<line x1="${x.toFixed(2)}" y1="${(-maxY - 1).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(-minY + 1).toFixed(2)}" stroke="${grid}" stroke-width="${sw * 0.65}"/>`;
    for (let y = sy0; y <= maxY + 1; y += my) gLines += `<line x1="${(minX - 1).toFixed(2)}" y1="${(-y).toFixed(2)}" x2="${(maxX + 1).toFixed(2)}" y2="${(-y).toFixed(2)}" stroke="${grid}" stroke-width="${sw * 0.65}"/>`;
    for (let y = sy0 - my; y >= minY - 1; y -= my) gLines += `<line x1="${(minX - 1).toFixed(2)}" y1="${(-y).toFixed(2)}" x2="${(maxX + 1).toFixed(2)}" y2="${(-y).toFixed(2)}" stroke="${grid}" stroke-width="${sw * 0.65}"/>`;
    const crit = geom.criticalCorner;
    const maestro = mode === 'piso'
      ? `<line x1="-0.1" y1="-0.35" x2="${(idealW + 0.1).toFixed(2)}" y2="-0.35" stroke="${master}" stroke-width="${sw * 1.1}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <text x="${(idealW / 2).toFixed(2)}" y="-0.42" fill="${master}" font-size="${fs * 0.8}" text-anchor="middle" font-weight="bold">HILO MAESTRO</text>`
      : `<line x1="${(idealW / 2).toFixed(2)}" y1="${(-idealH - 0.1).toFixed(2)}" x2="${(idealW / 2).toFixed(2)}" y2="0.1" stroke="${master}" stroke-width="${sw}" stroke-dasharray="${sw * 3} ${sw * 2}"/>
         <line x1="-0.1" y1="${(-idealH / 2).toFixed(2)}" x2="${(idealW + 0.1).toFixed(2)}" y2="${(-idealH / 2).toFixed(2)}" stroke="${master}" stroke-width="${sw}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">
      <defs><clipPath id="${cid}"><polygon points="${poly}"/></clipPath></defs>
      <rect x="${minX - pad}" y="${-maxY - pad}" width="${spanX + pad * 2}" height="${spanY + pad * 2}" fill="${bg}"/>
      <g clip-path="url(#${cid})">${gLines}</g>
      <rect x="0" y="${(-idealH).toFixed(2)}" width="${idealW.toFixed(2)}" height="${idealH.toFixed(2)}" fill="none" stroke="#10B981" stroke-width="${sw}" stroke-dasharray="${sw * 2.5} ${sw * 2}"/>
      <polygon points="${poly}" fill="none" stroke="#D4AF37" stroke-width="${sw * 1.5}"/>
      ${maestro}
      <circle cx="${crit.x.toFixed(2)}" cy="${(-crit.y).toFixed(2)}" r="${(sw * 4.5).toFixed(2)}" fill="#EF4444" fill-opacity="0.28" stroke="#EF4444" stroke-width="${sw * 1.2}"/>
      <text x="${crit.x.toFixed(2)}" y="${(-crit.y - sw * 6).toFixed(2)}" fill="#EF4444" font-size="${fs * 0.85}" font-weight="bold" text-anchor="middle">${fmt(crit.angleDeg, 1)}° (${dispSmall(crit.devCm, 1)})</text>
      <text x="${(geom.sides.frente / 2).toFixed(2)}" y="${(fs * 1.3).toFixed(2)}" fill="${txt}" font-size="${fs}" text-anchor="middle" font-weight="bold">${dispLen(geom.sides.frente)}</text>
      <text x="${((pts[2].x + pts[3].x) / 2).toFixed(2)}" y="${(-Math.max(pts[2].y, pts[3].y) - fs * 0.5).toFixed(2)}" fill="${txt}" font-size="${fs}" text-anchor="middle" font-weight="bold">${dispLen(geom.sides.fondo)}</text>
    </svg>`;
  }

  function getTileSpec() {
    const v = $('piso-formato').value;
    const map = {
      '60x60': { w: 60, l: 60, name: '60×60 cm (24"×24")', caja: 1.44, llana: '10×10 o 12×12 mm (3/8"-1/2") doble encolado' },
      '45x45': { w: 45, l: 45, name: '45×45 cm (18"×18")', caja: 1.62, llana: '8×8 o 10×10 mm (5/16"-3/8")' },
      '33x33': { w: 33, l: 33, name: '33×33 cm (12"×12")', caja: 1.52, llana: '6×6 mm (1/4")' },
      '20x120': { w: 20, l: 120, name: '20×120 cm Duela (8"×48")', caja: 1.44, llana: '12×12 mm (1/2") + niveladores' }
    };
    if (map[v]) return map[v];
    const cw = Math.max(5, inToCm(parseFloat($('piso-custom-w').value) || 60));
    const cl = Math.max(5, inToCm(parseFloat($('piso-custom-l').value) || 60));
    return { w: cw, l: cl, name: `${dispSmall(cw, 0)} × ${dispSmall(cl, 0)}`, caja: 1.44, llana: Math.max(cw, cl) >= 50 ? '10×10 mm (3/8")' : '8×8 mm (5/16")' };
  }

  function calculatePiso(save = true) {
    const f = inToM(parseFloat($('piso-frente').value)), c = inToM(parseFloat($('piso-fondo').value));
    const i = inToM(parseFloat($('piso-izq').value)), d = inToM(parseFloat($('piso-der').value));
    const d1 = inToM(parseFloat($('piso-d1').value)), d2 = inToM(parseFloat($('piso-d2').value));
    const geom = solveQuad(f, c, i, d, d1, d2);
    if (!geom.valid) { toast(geom.error); return; }

    const tile = getTileSpec();
    const areaMerma = geom.area * (1 + geom.status.merma);
    const piezas = Math.ceil(areaMerma / ((tile.w / 100) * (tile.l / 100)));
    const cajaIn = parseFloat($('piso-caja-m2').value);
    const m2Caja = cajaIn > 0 ? inAreaToM2(cajaIn) : tile.caja;
    const cajas = Math.ceil(areaMerma / m2Caja);
    const puertasM = Math.max(0, inToM(parseFloat($('piso-puertas').value) || 0));
    const zocloMl = Math.max(0, geom.perimetro - puertasM);
    const desnivelCm = Math.max(0, inToCm(parseFloat($('piso-desnivel').value) || 0));
    const sacos = Math.ceil((geom.area * (4.8 + desnivelCm * 1.4)) / 20);

    // Presupuesto estimado de entortado cuando existe desnivel en el piso
    const precioM2 = Math.max(0, parseFloat($('piso-entortado-precio-m2').value) || 0);
    const recargoCm = Math.max(0, parseFloat($('piso-entortado-recargo-cm').value) || 0);
    const espesorPromedioM = desnivelCm > 0 ? Math.max(0.025, (desnivelCm / 2 + 1.5) / 100) : 0;
    const volEntortadoM3 = geom.area * espesorPromedioM;
    const presupuestoEntortado = desnivelCm > 0
      ? geom.area * (precioM2 + desnivelCm * recargoCm)
      : 0;

    const r = {
      type: 'piso', timestamp: Date.now(), geom, tile,
      mermaPct: Math.round(geom.status.merma * 100), areaMerma, piezas, m2Caja, cajas,
      puertasM, zocloMl, desnivelCm, sacos,
      precioM2, recargoCm, espesorPromedioM, volEntortadoM3, presupuestoEntortado
    };
    state.lastPiso = r;
    $('piso-results-wrap').classList.remove('hidden');
    $('piso-alert-box').className = `status-banner status-${geom.status.level}`;
    $('piso-alert-box').textContent = `${geom.status.label} (${dispSmall(geom.descuadreMaxCm, 1)}) — Merma ${r.mermaPct}% | Crítica: ${geom.criticalCorner.name} (${fmt(geom.criticalCorner.angleDeg, 1)}°)`;
    $('piso-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real</span><span class="m-val">${dispArea(geom.area)}</span></div>
      <div class="metric-item ${geom.descuadreMaxCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre Máx.</span><span class="m-val">${dispSmall(geom.descuadreMaxCm, 1)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Piezas (${r.mermaPct}%)</span><span class="m-val">${piezas} pzas</span></div>
      <div class="metric-item"><span class="m-label">Cajas (${dispArea(m2Caja)})</span><span class="m-val">${cajas} cajas</span></div>
      <div class="metric-item"><span class="m-label">Zoclo</span><span class="m-val">${dispLen(zocloMl)}</span></div>
      <div class="metric-item"><span class="m-label">Adhesivo 20kg</span><span class="m-val">${sacos} sacos</span></div>
      <div class="metric-item ${desnivelCm > 0 ? 'highlight' : ''}"><span class="m-label">Entortado (${dispSmall(desnivelCm, 1)})</span><span class="m-val">${desnivelCm > 0 ? fmtMoney(presupuestoEntortado) : 'No requiere'}</span></div>
      <div class="metric-item"><span class="m-label">Vol. Entortado</span><span class="m-val">${desnivelCm > 0 ? dispVol(volEntortadoM3) : dispVol(0)}</span></div>
    `;
    $('piso-extra-notes').innerHTML = `
      <p><strong>Llana dentada:</strong> ${esc(tile.llana)} · <strong>Formato:</strong> ${esc(tile.name)}</p>
      <p><strong>Presupuesto de entortado:</strong> ${desnivelCm > 0
        ? `Estimado de <strong>${fmtMoney(presupuestoEntortado)}</strong> para ${dispArea(geom.area)} con desnivel de ${dispSmall(desnivelCm, 1)} (espesor prom. ${dispSmall(espesorPromedioM * 100, 1)}, volumen ${dispVol(volEntortadoM3)}). Ajusta tarifas según tu zona.`
        : 'Sin desnivel capturado en el piso; no se requiere presupuesto de entortado.'}</p>
    `;
    $('piso-svg-container').innerHTML = renderRoomSVG(geom, { tileW: tile.w / 100, tileL: tile.l / 100, mode: 'piso' });

    if (save) {
      pushHistory({
        id: `H-${Date.now()}`, module: 'piso',
        title: `Piso ${dispArea(geom.area)} (${tile.name})`,
        summary: `Descuadre ${dispSmall(geom.descuadreMaxCm, 1)} | ${piezas} pzas${desnivelCm > 0 ? ` | Entortado ${fmtMoney(presupuestoEntortado)}` : ''}`,
        descuadreMaxCm: geom.descuadreMaxCm,
        inputs: {
          f, c, i, d, d1, d2,
          fmtVal: $('piso-formato').value,
          cw: tile.w, cl: tile.l,
          cajaM2: cajaIn > 0 ? m2Caja : '',
          puertasM: puertasM || '',
          desnivelCm: desnivelCm || '',
          precioM2, recargoCm
        },
        result: r
      });
    }
  }

  function antiCuchillas(span, mod) {
    if (span <= mod) return { mod, shiftHalf: false, edgeCm: (span * 100) / 2, txt: '1 pieza central' };
    const kJ = 2 * Math.floor((span / 2) / mod), cutJ = (span - kJ * mod) / 2;
    const kC = 2 * Math.floor(((span - mod) / 2) / mod), cutC = (span - (kC + 1) * mod) / 2;
    if (cutJ >= 0.15 && (cutJ >= cutC || cutC < 0.15)) return { mod, shiftHalf: false, edgeCm: cutJ * 100, txt: 'Junta en Eje Maestro' };
    return { mod, shiftHalf: true, edgeCm: Math.max(0, cutC * 100), txt: 'Centro módulo (+1/2)' };
  }

  function calculatePlafon(save = true) {
    const f = inToM(parseFloat($('plaf-frente').value)), c = inToM(parseFloat($('plaf-fondo').value));
    const i = inToM(parseFloat($('plaf-izq').value)), d = inToM(parseFloat($('plaf-der').value));
    const d1 = inToM(parseFloat($('plaf-d1').value)), d2 = inToM(parseFloat($('plaf-d2').value));
    const geom = solveQuad(f, c, i, d, d1, d2);
    if (!geom.valid) { toast(geom.error); return; }

    const sis = $('plaf-sistema').value, bast = parseFloat($('plaf-bastidor').value) || 0.61;
    const aw = (f + c) / 2, al = (i + d) / 2, areaM = geom.area * (1 + geom.status.merma);
    let ac, mats, qtyLbl, qtyVal;
    if (sis === 'reticular') {
      ac = { x: antiCuchillas(aw, 0.61), y: antiCuchillas(al, 0.61) };
      const pan = Math.ceil(areaM / 0.3721);
      qtyLbl = 'Paneles 61×61 (24"×24")'; qtyVal = `${pan} pzas`;
      mats = [
        `Paneles reticulares: <strong>${pan} pzas</strong>`,
        `Tee Principal 3.66 m (12'): <strong>${Math.ceil((al * Math.ceil(aw / 1.22)) / 3.66)} pzas</strong>`,
        `Tee Secundaria 1.22 m (4'): <strong>${Math.ceil(geom.area / 0.744)} pzas</strong>`,
        `Tee Secundaria 0.61 m (2'): <strong>${Math.ceil(geom.area / 0.744)} pzas</strong>`,
        `Ángulo perimetral 3.05 m (10'): <strong>${Math.ceil(geom.perimetro / 3.05)} pzas</strong>`,
        `Colgantes alambre + taquete: <strong>${Math.ceil(aw / 1.22) * Math.ceil(al / 1.22)} pts</strong>`
      ];
    } else {
      ac = { x: antiCuchillas(aw, 1.22), y: antiCuchillas(al, 2.44) };
      const hojas = Math.ceil(areaM / 2.9768);
      qtyLbl = 'Hojas 1.22×2.44 (4\'×8\')'; qtyVal = `${hojas} hojas`;
      mats = [
        `Hojas Tablaroca: <strong>${hojas} hojas</strong>`,
        `Canal Listón 3.05 m (@ ${dispSmall(bast * 100, 0)}): <strong>${Math.ceil((aw * (Math.floor(al / bast) + 1)) / 3.05)} pzas</strong>`,
        `Canaleta carga 3.05 m: <strong>${Math.ceil((al * Math.ceil(aw / 1.22)) / 3.05)} pzas</strong>`,
        `Postes / colgantes: <strong>${Math.ceil(geom.perimetro / 2.44) + Math.ceil((aw / 1.22) * (al / 1.22))} pzas</strong>`,
        `Ángulo perimetral 3.05 m: <strong>${Math.ceil(geom.perimetro / 3.05)} pzas</strong>`,
        `Cinta (rollo 75 m): <strong>${Math.max(1, Math.ceil((geom.area * 1.4) / 75))}</strong> | Pasta Redimix: <strong>${Math.max(1, Math.ceil(geom.area / 24))} cub.</strong>`,
        `Tornillo placa: <strong>${hojas * 34} pzas</strong> | Estructura: <strong>${Math.ceil(geom.area * 16)} pzas</strong>`
      ];
    }

    const r = { type: 'plafon', timestamp: Date.now(), geom, sis, sistemaNombre: sis === 'reticular' ? 'Plafón Reticular' : 'Tablaroca Placa Corrida', bast, antiCut: ac, mermaPct: Math.round(geom.status.merma * 100), mainQtyLabel: qtyLbl, mainQtyVal: qtyVal, materials: mats };
    state.lastPlafon = r;
    $('plafon-results-wrap').classList.remove('hidden');
    $('plafon-alert-box').className = `status-banner status-${geom.status.level}`;
    $('plafon-alert-box').textContent = `${geom.status.label} — Anti-Cuchillas: corte ancho ${dispSmall(ac.x.edgeCm, 1)} | largo ${dispSmall(ac.y.edgeCm, 1)}.`;
    $('plafon-metrics-grid').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área Real</span><span class="m-val">${dispArea(geom.area)}</span></div>
      <div class="metric-item highlight"><span class="m-label">${esc(qtyLbl)}</span><span class="m-val">${esc(qtyVal)}</span></div>
      <div class="metric-item"><span class="m-label">Corte Ancho</span><span class="m-val">${dispSmall(ac.x.edgeCm, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Corte Largo</span><span class="m-val">${dispSmall(ac.y.edgeCm, 1)}</span></div>
      <div class="metric-item ${geom.descuadreMaxCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre</span><span class="m-val">${dispSmall(geom.descuadreMaxCm, 1)}</span></div>
      <div class="metric-item"><span class="m-label">Perímetro</span><span class="m-val">${dispLen(geom.perimetro)}</span></div>
    `;
    $('plafon-materials-list').innerHTML = `<ul>${mats.map((m) => `<li>${m}</li>`).join('')}</ul>`;
    $('plafon-svg-container').innerHTML = renderRoomSVG(geom, { mode: 'plafon', antiCut: ac });

    if (save) {
      pushHistory({
        id: `H-${Date.now()}`, module: 'plafon',
        title: `${r.sistemaNombre} ${dispArea(geom.area)}`,
        summary: `${qtyVal} | Anti-cuchillas: ${dispSmall(ac.x.edgeCm, 1)} × ${dispSmall(ac.y.edgeCm, 1)}`,
        descuadreMaxCm: geom.descuadreMaxCm,
        inputs: { f, c, i, d, d1, d2, sis, bast: $('plaf-bastidor').value },
        result: r
      });
    }
  }

  // Cálculo de Muros de Tablaroca: descuadre del muro, por dónde empezar y material
  function calculateTablarocaMuro() {
    const largo = inToM(parseFloat($('tr-muro-largo').value));
    const alto = inToM(parseFloat($('tr-muro-alto').value));
    const angulo = parseFloat($('tr-muro-angulo').value) || 90;
    const pandeoCm = Math.max(0, inToCm(parseFloat($('tr-muro-descuadre').value) || 0));
    const calibre = $('tr-muro-calibre').value;
    const sepPoste = parseFloat($('tr-muro-poste-sep').value) || 0.61;
    const caras = parseInt($('tr-muro-caras').value, 10) || 2;

    if (!(largo > 0 && alto > 0)) {
      toast('Ingresa largo y alto válidos del muro de tablaroca.');
      return;
    }

    const desvAngCm = Math.abs(largo * Math.sin(((angulo - 90) * Math.PI) / 180)) * 100;
    const descuadreTotalCm = Math.max(pandeoCm, desvAngCm);
    const areaCara = largo * alto;
    const areaPlacaTotal = areaCara * caras * 1.10; // 10% merma en cortes
    const hojas = Math.ceil(areaPlacaTotal / 2.9768);
    const canales = Math.ceil((largo * 2) / 3.05) + 1;
    const postes = Math.ceil(largo / sepPoste) + 2;
    const cintaRollos = Math.max(1, Math.ceil((areaCara * caras * 1.25) / 75));
    const pastaCubetas = Math.max(1, Math.ceil((areaCara * caras) / 22));
    const tornillosPzas = hojas * 34 + postes * 12;

    const empiezaEnEsquinaAbierta = angulo < 90;
    const dondeEmpezar = descuadreTotalCm > 1.0
      ? (empiezaEnEsquinaAbierta
        ? `Empieza a trazar y replantear desde la esquina de ${fmt(angulo, 1)}° (donde abre el ángulo) tirando línea recta a escuadra hacia el otro extremo, dejando el remate de ajuste al final.`
        : `Empieza el trazado desde la esquina más cerrada (${fmt(angulo, 1)}°) hacia el remate libre, compensando el descuadre de ${dispSmall(descuadreTotalCm, 1)} antes de fijar el canal superior/inferior.`)
      : `El muro está prácticamente a escuadra (${fmt(angulo, 1)}°). Empieza el replanteo desde cualquier extremo tirando reventón a plomo y colocando el primer poste a ${dispSmall(sepPoste * 100, 0)} del arranque.`;

    const levelClass = descuadreTotalCm > 2.5 ? 'status-warn' : 'status-ok';
    const r = { largo, alto, angulo, descuadreTotalCm, calibre, sepPoste, caras, areaCara, hojas, canales, postes, cintaRollos, pastaCubetas, tornillosPzas, dondeEmpezar };
    state.lastTablarocaMuro = r;

    $('tr-muro-results').classList.remove('hidden');
    $('tr-muro-banner').className = `status-banner ${levelClass}`;
    $('tr-muro-banner').textContent = `Descuadre estimado del muro: ${dispSmall(descuadreTotalCm, 1)} (Ángulo ${fmt(angulo, 1)}°) · Calibre ${calibre} · ${caras} cara(s)`;

    $('tr-muro-metrics').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área de Muro</span><span class="m-val">${dispArea(areaCara)}</span></div>
      <div class="metric-item ${descuadreTotalCm > 2.5 ? 'danger' : 'highlight'}"><span class="m-label">Descuadre Muro</span><span class="m-val">${dispSmall(descuadreTotalCm, 1)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Hojas Tablaroca</span><span class="m-val">${hojas} hojas</span></div>
      <div class="metric-item"><span class="m-label">Canales (3.05 m)</span><span class="m-val">${canales} pzas</span></div>
      <div class="metric-item"><span class="m-label">Postes (@ ${dispSmall(sepPoste * 100, 0)})</span><span class="m-val">${postes} pzas</span></div>
      <div class="metric-item"><span class="m-label">Pasta Redimix</span><span class="m-val">${pastaCubetas} cub.</span></div>
    `;

    $('tr-muro-guide').innerHTML = `
      <p><strong>Por dónde empezar:</strong> ${esc(dondeEmpezar)}</p>
      <p class="small-note">Cuatrapea las juntas horizontales/verticales entre caras y coloca cinta de papel o malla en todas las uniones.</p>
    `;

    $('tr-muro-materials').innerHTML = `
      <strong>Material estimado para muro de tablaroca (${caras} cara${caras > 1 ? 's' : ''}, cal. ${calibre}):</strong>
      <ul>
        <li>Hojas de tablaroca 1.22 × 2.44 m (incluye 10% merma): <strong>${hojas} hojas</strong></li>
        <li>Canal de amarre 3.05 m (inferior + superior): <strong>${canales} piezas</strong></li>
        <li>Poste metálico 3.05 m cada ${dispSmall(sepPoste * 100, 0)}: <strong>${postes} piezas</strong></li>
        <li>Cinta para juntas (rollo 75 m): <strong>${cintaRollos} rollo(s)</strong></li>
        <li>Pasta Redimix para encintado y resane: <strong>${pastaCubetas} cubeta(s)</strong></li>
        <li>Tornillería estimada (estructura y placa): <strong>~${tornillosPzas} piezas</strong></li>
      </ul>
    `;
  }

  /* ==========================================================================
     6. FOTOMONTAJES: RECORTE LIMPIO + MALLA 4 ESQUINAS + HOMOGRAFÍA + IA
     ========================================================================== */
  function loadFileImg(file, cb) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = (e) => { const im = new Image(); im.onload = () => cb(im); im.src = e.target.result; };
    rd.readAsDataURL(file);
  }

  function updateSampleCrop(key) {
    const cfg = state.sim[key];
    if (!cfg.rawTex) return;
    const canvas = $(`canvas-${P(key)}-crop`);
    const S = 220;
    const ctx = canvas.getContext('2d');
    const zoom = parseInt($(`${P(key)}-crop-zoom`).value, 10) / 100;
    const ox = parseInt($(`${P(key)}-crop-x`).value, 10) / 100;
    const oy = parseInt($(`${P(key)}-crop-y`).value, 10) / 100;

    const minSide = Math.min(cfg.rawTex.width, cfg.rawTex.height);
    const cropSize = minSide / zoom;
    const cx = clamp(cfg.rawTex.width / 2 + ox * (cfg.rawTex.width - cropSize) * 0.5, cropSize / 2, cfg.rawTex.width - cropSize / 2);
    const cy = clamp(cfg.rawTex.height / 2 + oy * (cfg.rawTex.height - cropSize) * 0.5, cropSize / 2, cfg.rawTex.height - cropSize / 2);

    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(cfg.rawTex, cx - cropSize / 2, cy - cropSize / 2, cropSize, cropSize, 0, 0, S, S);
    cfg.cropCanvas = canvas;
  }

  function createHomographyMapper(p0, p1, p2, p3) {
    const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
    const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
    if (Math.abs(dx3) < 1e-5 && Math.abs(dy3) < 1e-5) {
      return (u, v) => ({ x: p0.x + u * (p1.x - p0.x) + v * (p3.x - p0.x), y: p0.y + u * (p1.y - p0.y) + v * (p3.y - p0.y) });
    }
    const det = dx1 * dy2 - dx2 * dy1 || 1e-6;
    const g = (dx3 * dy2 - dx2 * dy3) / det;
    const h = (dx1 * dy3 - dx3 * dy1) / det;
    const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + h * p3.x, c = p0.x;
    const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + h * p3.y, f = p0.y;
    return (u, v) => {
      const w = g * u + h * v + 1 || 1e-6;
      return { x: (a * u + b * v + c) / w, y: (d * u + e * v + f) / w };
    };
  }

  function drawTriTex(ctx, img, sx0, sy0, sx1, sy1, sx2, sy2, x0, y0, x1, y1, x2, y2) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.clip();
    const u1 = sx1 - sx0, v1 = sy1 - sy0, u2 = sx2 - sx0, v2 = sy2 - sy0;
    const det = u1 * v2 - u2 * v1;
    if (Math.abs(det) > 1e-5) {
      const dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x0, dy2 = y2 - y0;
      const a = (dx1 * v2 - dx2 * v1) / det, c = (u1 * dx2 - u2 * dx1) / det, e = x0 - a * sx0 - c * sy0;
      const b = (dy1 * v2 - dy2 * v1) / det, d = (u1 * dy2 - u2 * dy1) / det, f = y0 - b * sx0 - d * sy0;
      ctx.transform(a, b, c, d, e, f);
      ctx.drawImage(img, 0, 0);
    }
    ctx.restore();
  }

  function drawMeshEditor(key) {
    const canvas = $(`canvas-${P(key)}-mesh`);
    const cfg = state.sim[key];
    const W = 800, H = 520;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, W, H);

    if (cfg.bgImg) {
      const ir = cfg.bgImg.width / cfg.bgImg.height, dr = W / H;
      let sx = 0, sy = 0, sw = cfg.bgImg.width, sh = cfg.bgImg.height;
      if (ir > dr) { sw = cfg.bgImg.height * dr; sx = (cfg.bgImg.width - sw) / 2; }
      else { sh = cfg.bgImg.width / dr; sy = (cfg.bgImg.height - sh) / 2; }
      ctx.drawImage(cfg.bgImg, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(key === 'cat' ? 'Escena base (puedes subir tu foto del techo)' : 'Sube la foto del espacio y ajusta las 4 esquinas', W / 2, H / 2);
    }

    const pts = cfg.quad.map((p) => ({ x: p.x * W, y: p.y * H }));
    const map = createHomographyMapper(pts[0], pts[1], pts[2], pts[3]);
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      const a = map(i / 4, 0), b = map(i / 4, 1), c = map(0, i / 4), d = map(1, i / 4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.strokeStyle = '#D4AF37'; ctx.lineWidth = 3;
    ctx.beginPath(); pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    pts.forEach((p, idx) => {
      ctx.fillStyle = '#D4AF37'; ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0B1220'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(idx + 1), p.x, p.y + 5);
    });
  }

  function attachQuadEditor(key) {
    const canvas = $(`canvas-${P(key)}-mesh`);
    let dragIdx = -1;
    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: clamp((e.clientX - r.left) / r.width, 0.01, 0.99), y: clamp((e.clientY - r.top) / r.height, 0.01, 0.99) };
    };
    canvas.addEventListener('pointerdown', (e) => {
      const p = getPos(e);
      let best = -1, bestD = 0.09;
      state.sim[key].quad.forEach((q, idx) => {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bestD) { bestD = d; best = idx; }
      });
      if (best >= 0) { dragIdx = best; canvas.setPointerCapture(e.pointerId); }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (dragIdx < 0) return;
      state.sim[key].quad[dragIdx] = getPos(e);
      drawMeshEditor(key);
    });
    canvas.addEventListener('pointerup', () => { dragIdx = -1; });
  }

  function drawLetterhead(ctx, W, H, title, sub) {
    ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, W, H);
    drawLogoCanvas(ctx, 24, 16, 78);
    ctx.fillStyle = '#D4AF37'; ctx.font = 'bold 24px system-ui'; ctx.fillText('90 GRADOS — PRECISIÓN EN OBRA', 118, 44);
    ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 17px system-ui'; ctx.fillText(title, 118, 70);
    ctx.fillStyle = '#94A3B8'; ctx.font = '14px system-ui'; ctx.fillText(sub, 118, 92);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 16px system-ui'; ctx.fillText(state.profile.nombre || state.profile.empresa || 'Profesional de Obra', W - 24, 46);
    ctx.fillStyle = '#CBD5E1'; ctx.font = '14px system-ui'; ctx.fillText(new Date().toLocaleDateString('es-MX'), W - 24, 72);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4AF37'; ctx.fillRect(0, 108, W, 4);
    ctx.fillStyle = '#070D19'; ctx.fillRect(0, H - 48, W, 48);
    ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Documento técnico generado con 90 Grados (Híbrida Beta) — Precisión en Obra', W / 2, H - 18);
    ctx.textAlign = 'left';
  }

  function renderPerspectiveSim(key) {
    const cfg = state.sim[key];
    if (!cfg.bgImg || !cfg.cropCanvas) { toast('Sube ambas fotos y ajusta el recorte limpio.'); return false; }
    const out = $(`canvas-${P(key)}-final`), W = 1200, H = 900;
    out.width = W; out.height = H;
    const ctx = out.getContext('2d');
    drawLetterhead(ctx, W, H, key === 'piso' ? 'FOTOMONTAJE DE PISO EN PERSPECTIVA' : 'FOTOMONTAJE DE PLAFÓN EN PERSPECTIVA', 'Proyección de muestra limpia sobre malla de 4 esquinas');

    const ix = 28, iy = 126, iw = W - 56, ih = H - 190;
    ctx.save(); roundRect(ctx, ix, iy, iw, ih, 12); ctx.clip();
    const ir = cfg.bgImg.width / cfg.bgImg.height, dr = iw / ih;
    let sx = 0, sy = 0, sw = cfg.bgImg.width, sh = cfg.bgImg.height;
    if (ir > dr) { sw = cfg.bgImg.height * dr; sx = (cfg.bgImg.width - sw) / 2; } else { sh = cfg.bgImg.width / dr; sy = (cfg.bgImg.height - sh) / 2; }
    ctx.drawImage(cfg.bgImg, sx, sy, sw, sh, ix, iy, iw, ih);

    const pts = cfg.quad.map((p) => ({ x: ix + p.x * iw, y: iy + p.y * ih }));
    const map = createHomographyMapper(pts[0], pts[1], pts[2], pts[3]);
    const cols = parseInt($(`${P(key)}-sim-cols`).value, 10);
    const rows = parseInt($(`${P(key)}-sim-rows`).value, 10);
    const alpha = parseInt($(`${P(key)}-sim-alpha`).value, 10) / 100;
    const grout = key === 'piso' ? $('piso-sim-grout').value : 'rgba(226,232,240,0.8)';
    const S = cfg.cropCanvas.width;

    ctx.save();
    ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.clip();
    ctx.globalAlpha = alpha;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = map(c / cols, r / rows), p10 = map((c + 1) / cols, r / rows);
        const p11 = map((c + 1) / cols, (r + 1) / rows), p01 = map(c / cols, (r + 1) / rows);
        drawTriTex(ctx, cfg.cropCanvas, 0, 0, S, 0, S, S, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
        drawTriTex(ctx, cfg.cropCanvas, 0, 0, S, S, 0, S, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
      }
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.36;
    ctx.drawImage(cfg.bgImg, sx, sy, sw, sh, ix, iy, iw, ih);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = grout; ctx.lineWidth = 2;
    for (let c = 0; c <= cols; c++) {
      const a = map(c / cols, 0), b = map(c / cols, 1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const a = map(0, r / rows), b = map(1, r / rows);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();

    const tx = ix + iw - 170, ty = iy + 16;
    ctx.fillStyle = 'rgba(11,18,32,0.88)'; roundRect(ctx, tx - 6, ty - 6, 152, 166, 8); ctx.fill();
    ctx.drawImage(cfg.cropCanvas, tx, ty, 140, 140);
    ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 12px system-ui'; ctx.fillText('MUESTRA AISLADA', tx + 14, ty + 153);
    ctx.restore();

    $(`${P(key)}-sim-output`).classList.remove('hidden');
    toast('Fotomontaje membretado listo');
    return true;
  }

  function renderCatDecor() {
    const out = $('canvas-cat-final'), W = 1200, H = 900;
    out.width = W; out.height = H;
    const ctx = out.getContext('2d');
    const des = CATALOG.find((d) => d.id === state.selectedCatalog) || CATALOG[0];
    drawLetterhead(ctx, W, H, `DISEÑO DECORATIVO: ${des.name.toUpperCase()}`, des.desc);

    const ix = 28, iy = 126, iw = W - 56, ih = H - 190;
    ctx.save(); roundRect(ctx, ix, iy, iw, ih, 12); ctx.clip();
    if (state.sim.cat.bgImg) {
      const im = state.sim.cat.bgImg, ir = im.width / im.height, dr = iw / ih;
      let sx = 0, sy = 0, sw = im.width, sh = im.height;
      if (ir > dr) { sw = im.height * dr; sx = (im.width - sw) / 2; } else { sh = im.width / dr; sy = (im.height - sh) / 2; }
      ctx.drawImage(im, sx, sy, sw, sh, ix, iy, iw, ih);
    } else {
      const g = ctx.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, '#334155'); g.addColorStop(1, '#0F172A');
      ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
    }

    const pts = state.sim.cat.quad.map((p) => ({ x: ix + p.x * iw, y: iy + p.y * ih }));
    const map = createHomographyMapper(pts[0], pts[1], pts[2], pts[3]);
    const led = $('cat-led-color').value, glow = parseInt($('cat-led-glow').value, 10) / 100;

    const polyUV = (arr, fill, stroke, lw = 4) => {
      ctx.beginPath();
      arr.forEach(([u, v], idx) => { const p = map(u, v); idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };

    ctx.save();
    ctx.shadowColor = led; ctx.shadowBlur = 32 * glow;
    if (des.id === 'cajillo') {
      polyUV([[0, 0], [1, 0], [1, 1], [0, 1]], 'rgba(241,245,249,0.88)', null);
      ctx.globalCompositeOperation = 'screen';
      polyUV([[0.18, 0.2], [0.82, 0.2], [0.82, 0.8], [0.18, 0.8]], `rgba(255,255,255,${0.25 * glow})`, led, 6);
    } else if (des.id === 'isla') {
      polyUV([[0.12, 0.14], [0.88, 0.14], [0.88, 0.86], [0.12, 0.86]], 'rgba(248,250,252,0.92)', led, 7);
    } else if (des.id === 'reticula') {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        polyUV([[c / 4 + 0.02, r / 3 + 0.03], [(c + 1) / 4 - 0.02, r / 3 + 0.03], [(c + 1) / 4 - 0.02, (r + 1) / 3 - 0.03], [c / 4 + 0.02, (r + 1) / 3 - 0.03]], 'rgba(241,245,249,0.84)', '#334155', 3);
      }
    } else if (des.id === 'boveda') {
      polyUV([[0.05, 0.08], [0.95, 0.08], [0.95, 0.92], [0.05, 0.92]], 'rgba(226,232,240,0.78)', led, 6);
    } else {
      for (let k = 0; k < 5; k++) {
        const y0 = k / 5 + 0.03, y1 = y0 + 0.11;
        polyUV([[0.04, y0], [0.96, y0], [0.96, y1], [0.04, y1]], 'rgba(180,83,9,0.92)', '#D4AF37', 2);
      }
    }
    ctx.restore(); ctx.restore();
    $('cat-output').classList.remove('hidden');
    toast('Propuesta decorativa lista');
    return true;
  }

  const formatAiText = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

  async function reviewSimWithAI(key, canvasId, outputWrapId, contextPrompt) {
    const ready = key === 'cat' ? renderCatDecor() : renderPerspectiveSim(key);
    if (!ready) return;
    const wrap = $(outputWrapId);
    let box = $(`ai-review-${key}`);
    if (!box) {
      box = document.createElement('div');
      box.id = `ai-review-${key}`;
      box.className = 'status-banner status-info mt-sm';
      box.style.textAlign = 'left';
      wrap.appendChild(box);
    }
    box.innerHTML = '<strong>Revisión técnica con IA:</strong> analizando tu fotomontaje...';
    try {
      const dataUrl = $(canvasId).toDataURL('image/jpeg', 0.85);
      const res = await callConstructionAI({ prompt: contextPrompt, imageBase64: dataUrl });
      box.innerHTML = `<strong>Revisión técnica con IA</strong><br>${formatAiText(res.text || 'La IA no devolvió comentarios.')}`;
      toast('Revisión con IA lista');
    } catch (err) {
      box.textContent = err.message;
      toast(err.message);
    }
  }

  /* ==========================================================================
     7. MÓDULO 3: MUROS, BOQUILLAS, COLUMNAS (YESO, MORTERO, ESTUCO, PINTURA, IMPERMEABILIZANTE)
     ========================================================================== */
  function recalcMuros() {
    const crit = document.querySelector('input[name="muro-criterio"]:checked').value;
    const acabadoTipo = $('muro-acabado-tipo') ? $('muro-acabado-tipo').value : 'todos';
    const sumCols = $('col-sumar-acabado').checked;
    const bruta = state.murosItems.reduce((a, m) => a + m.area, 0);
    const vanosA = state.vanosItems.reduce((a, v) => a + v.areaTotal, 0);
    const mlBoq = state.vanosItems.reduce((a, v) => a + v.boquillaTotal, 0);
    const colA = state.colsItems.reduce((a, c) => a + c.areaLateral, 0);
    const colV = state.colsItems.reduce((a, c) => a + c.volumen, 0);
    const colAr = state.colsItems.reduce((a, c) => a + c.aristasMl, 0);
    const desc = crit === 'descontar' ? vanosA : 0;
    const neta = Math.max(0, bruta - desc) + (sumCols ? colA : 0);

    const bultosYeso = Math.ceil(neta / 10);
    const bultosMortero = Math.ceil(neta / 6.5);
    const sacosEstuco = Math.ceil(neta / 8);
    const litrosPintura = Math.ceil((neta * 2) / 9);
    const litrosImpermeabilizante = Math.ceil((neta * 2) / 6);

    const r = {
      type: 'muros', timestamp: Date.now(), criterio: crit, acabadoTipo, sumarCols: sumCols,
      areaBrutaMuros: bruta, areaDescontada: desc, areaCols: colA, volCols: colV,
      mlBoquillas: mlBoq, totalEsquinerosMl: mlBoq + colAr,
      piezasEsquinero: Math.ceil((mlBoq + colAr) / 2.44), areaTotalAcabados: neta,
      bultosYeso, bultosMortero, sacosEstuco, litrosPintura, litrosImpermeabilizante,
      muros: [...state.murosItems], vanos: [...state.vanosItems], cols: [...state.colsItems]
    };
    state.lastMuros = r;

    $('muros-metrics-grid').innerHTML = `
      <div class="metric-item"><span class="m-label">Muros Brutos</span><span class="m-val">${dispArea(bruta)}</span></div>
      <div class="metric-item"><span class="m-label">Descuento Vanos</span><span class="m-val">${dispArea(desc)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Total Netos</span><span class="m-val">${dispArea(neta)}</span></div>
      <div class="metric-item highlight"><span class="m-label">Boquillas</span><span class="m-val">${dispLen(mlBoq)}</span></div>
      <div class="metric-item"><span class="m-label">Área Columnas</span><span class="m-val">${dispArea(colA)}</span></div>
      <div class="metric-item"><span class="m-label">Concreto Cols.</span><span class="m-val">${dispVol(colV)}</span></div>
    `;

    const allLines = [
      { key: 'yeso', html: `<li><strong>Yeso (40 kg):</strong> ~${bultosYeso} bultos</li>` },
      { key: 'mortero', html: `<li><strong>Mortero / Repello (50 kg):</strong> ~${bultosMortero} bultos</li>` },
      { key: 'estuco', html: `<li><strong>Estuco / Pasta fina (25 kg):</strong> ~${sacosEstuco} sacos</li>` },
      { key: 'pintura', html: `<li><strong>Pintura vinílica (2 manos):</strong> ~${litrosPintura} L (${fmt(litrosPintura * 0.264, 1)} gal)</li>` },
      { key: 'impermeabilizante', html: `<li><strong>Impermeabilizante acrílico (2 manos):</strong> ~${litrosImpermeabilizante} L (~${Math.max(1, Math.ceil(litrosImpermeabilizante / 19))} cub. de 19 L)</li>` }
    ];
    const shownLines = acabadoTipo === 'todos' ? allLines : allLines.filter((x) => x.key === acabadoTipo);

    $('muros-yields').innerHTML = `
      <strong>Materiales estimados sobre ${dispArea(neta)}:</strong>
      <ul>
        ${shownLines.map((x) => x.html).join('')}
        <li><strong>Esquineros (2.44 m / 8'):</strong> ${dispLen(r.totalEsquinerosMl)} (~${r.piezasEsquinero} pzas)</li>
      </ul>
    `;
  }

  function renderMurosLists() {
    $('lista-muros').innerHTML = state.murosItems.map((m, i) => `<div class="item-chip"><span><strong>${esc(m.nombre)}</strong> = ${dispArea(m.area)}</span><button type="button" data-dm="${i}">Quitar</button></div>`).join('') || '<p class="small-note">Sin muros agregados.</p>';
    $('lista-vanos').innerHTML = state.vanosItems.map((v, i) => `<div class="item-chip"><span><strong>${esc(v.nombre)}</strong> x${v.cant} | Boq: ${dispLen(v.boquillaTotal)}</span><button type="button" data-dv="${i}">Quitar</button></div>`).join('') || '<p class="small-note">Sin vanos.</p>';
    $('lista-cols').innerHTML = state.colsItems.map((c, i) => `<div class="item-chip"><span><strong>Col. ${c.tipo}</strong> x${c.cant} | ${dispArea(c.areaLateral)} | ${dispVol(c.volumen)}</span><button type="button" data-dc="${i}">Quitar</button></div>`).join('') || '<p class="small-note">Sin columnas.</p>';
    $('lista-muros').querySelectorAll('[data-dm]').forEach((b) => { b.onclick = () => { state.murosItems.splice(+b.dataset.dm, 1); renderMurosLists(); recalcMuros(); }; });
    $('lista-vanos').querySelectorAll('[data-dv]').forEach((b) => { b.onclick = () => { state.vanosItems.splice(+b.dataset.dv, 1); renderMurosLists(); recalcMuros(); }; });
    $('lista-cols').querySelectorAll('[data-dc]').forEach((b) => { b.onclick = () => { state.colsItems.splice(+b.dataset.dc, 1); renderMurosLists(); recalcMuros(); }; });
  }

  function drawCalibCanvas() {
    const c = $('canvas-muro-foto'), cp = state.calibPhoto;
    if (!cp.img) { c.width = 640; c.height = 340; const x = c.getContext('2d'); x.fillStyle = '#0B1220'; x.fillRect(0, 0, 640, 340); x.fillStyle = '#94A3B8'; x.font = 'bold 17px system-ui'; x.textAlign = 'center'; x.fillText('Sube una foto frontal del muro', 320, 175); return; }
    const s = Math.min(1, 900 / cp.img.width);
    c.width = Math.round(cp.img.width * s); c.height = Math.round(cp.img.height * s);
    const x = c.getContext('2d'); x.drawImage(cp.img, 0, 0, c.width, c.height);
    if (cp.refPts.length === 2) { x.strokeStyle = '#38BDF8'; x.lineWidth = 4; x.beginPath(); x.moveTo(cp.refPts[0].x, cp.refPts[0].y); x.lineTo(cp.refPts[1].x, cp.refPts[1].y); x.stroke(); }
    cp.refPts.forEach((p, idx) => { x.fillStyle = '#38BDF8'; x.beginPath(); x.arc(p.x, p.y, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0B1220'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillText(`R${idx + 1}`, p.x, p.y + 4); });
    if (cp.wallPts.length) {
      x.strokeStyle = '#D4AF37'; x.lineWidth = 4; x.beginPath(); cp.wallPts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y));
      if (cp.wallPts.length === 4) { x.closePath(); x.fillStyle = 'rgba(212,175,55,0.22)'; x.fill(); }
      x.stroke();
      cp.wallPts.forEach((p, idx) => { x.fillStyle = '#D4AF37'; x.beginPath(); x.arc(p.x, p.y, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0B1220'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillText(String(idx + 1), p.x, p.y + 4); });
    }
    updateCalibStatus();
  }

  function updateCalibStatus() {
    const cp = state.calibPhoto, st = $('calib-status'), box = $('foto-muro-result');
    if (!cp.img) { st.className = 'status-banner status-info mt-sm'; st.textContent = 'Sube una foto para calibrar.'; box.classList.add('hidden'); return; }
    if (cp.refPts.length < 2) { st.className = 'status-banner status-info mt-sm'; st.textContent = `Paso 1: Toca 2 puntos de referencia (${cp.refPts.length}/2).`; box.classList.add('hidden'); return; }
    if (cp.wallPts.length < 4) { st.className = 'status-banner status-warn mt-sm'; st.textContent = `Paso 2: Toca 4 esquinas del muro (${cp.wallPts.length}/4).`; box.classList.add('hidden'); return; }
    const refM = Math.max(0.05, inToM(parseFloat($('ref-meters').value) || 0.28));
    const px = Math.hypot(cp.refPts[1].x - cp.refPts[0].x, cp.refPts[1].y - cp.refPts[0].y);
    if (px < 5) return;
    const mPx = refM / px, pts = cp.wallPts.map((p) => ({ x: p.x * mPx, y: p.y * mPx }));
    let sum = 0; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y; }
    const areaM2 = Math.abs(sum) / 2;
    const estW = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
    const estH = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
    cp.lastResult = { areaM2, estW, estH };
    st.className = 'status-banner status-ok mt-sm'; st.textContent = `Área calibrada: ${dispArea(areaM2)}`;
    $('foto-muro-metrics').innerHTML = `
      <div class="metric-item highlight"><span class="m-label">Área (Shoelace)</span><span class="m-val">${dispArea(areaM2)}</span></div>
      <div class="metric-item"><span class="m-label">Ancho aprox.</span><span class="m-val">${dispLen(estW)}</span></div>
      <div class="metric-item"><span class="m-label">Alto aprox.</span><span class="m-val">${dispLen(estH)}</span></div>
    `;
    box.classList.remove('hidden');
  }

  /* ==========================================================================
     8. CONSEJOS CONTEXTUALES, HISTORIAL E INFORME MEMBRETADO
     ========================================================================== */
  function openContextualTips() {
    const crit = state.history.find((h) => h.descuadreMaxCm > 3);
    const v = state.currentView, sub = state.currentSubtab;
    let title = 'Consejos Técnicos', body = '';

    if (v === 'view-piso' && sub === 'piso-sim') {
      title = 'Consejos: Fotomontaje de Piso';
      body = `<h4>Cómo lograr un montaje realista</h4><ul><li>En el recortador, haz zoom sobre el centro de la loseta para quitar dedos o bordes.</li><li>Coloca los nodos 1 y 2 en los extremos del fondo del piso y los nodos 3 y 4 abajo frente a la cámara.</li><li>Ajusta opacidad al 80-90% para conservar las sombras reales del cuarto.</li></ul>`;
    } else if (v === 'view-piso') {
      title = 'Consejos: Descuadre, Entortado y Piso';
      body = `<h4>Reglas de oro en piso y entortado</h4><ul><li>Si el piso tiene desnivel, calcula primero el entortado para nivelar el firme antes de tender el adhesivo.</li><li>Nunca arranques pegando contra un muro chueco; corre tu <strong>Hilo Maestro</strong> a 90°.</li><li>Para porcelanato 60×60 cm (24"×24") o duela, usa doble encolado y niveladores.</li></ul>`;
    } else if (v === 'view-plafon' && sub === 'plafon-muro-tr') {
      title = 'Consejos: Muros de Tablaroca';
      body = `<h4>Replanteo, descuadre y arranque</h4><ul><li>Revisa el descuadre de la esquina y el pandeo del piso o techo antes de fijar los canales.</li><li>Empieza el replanteo desde la zona de referencia o esquina con mejor control para evitar cortes angostos al final.</li></ul>`;
    } else if (v === 'view-plafon' && (sub === 'plafon-sim' || sub === 'plafon-cat')) {
      title = 'Consejos: Simulación y Catálogo de Plafón';
      body = `<h4>Integración visual en techo</h4><ul><li>Arrastra las 4 esquinas siguiendo la línea real de las trabes o muros superiores.</li><li>Usa tonos LED cálidos (3000K) en recámaras o salas y luz neutra (4500K) en cocinas y oficinas.</li></ul>`;
    } else if (v === 'view-plafon') {
      title = 'Consejos: Falso Plafón y Tablaroca';
      body = `<h4>Control Anti-Cuchillas y Niveles</h4><ul><li>Evita recortes perimetrales menores a 15 cm (6") desplazando medio módulo desde el Eje Maestro.</li><li>Traza primero el perímetro con nivel láser o manguera antes de fijar ángulos perimetrales.</li></ul>`;
    } else if (v === 'view-muros' && sub === 'muros-foto') {
      title = 'Consejos: Foto Calibrada de Muro';
      body = `<h4>Máxima precisión fotográfica</h4><ul><li>Toma la foto lo más frontal posible al muro (sin inclinación lateral).</li><li>Coloca la referencia (hoja carta o flexómetro) pegada al mismo plano de la pared.</li></ul>`;
    } else if (v === 'view-muros') {
      title = 'Consejos: Acabados en Muros, Boquillas y Columnas';
      body = `<h4>Yeso, mortero, estuco, pintura e impermeabilizante</h4><ul><li>Verifica que la superficie esté limpia, firme y libre de polvo antes de aplicar yeso, mortero o estuco.</li><li>Para impermeabilizante y pintura, respeta tiempos de secado entre manos y considera absorción del sustrato.</li></ul>`;
    } else if (v === 'view-historial') {
      title = 'Consejos: Historial y Reportes';
      body = `<h4>Ahorra tiempo en cuartos repetitivos</h4><ul><li>Usa el botón <strong>Duplicar</strong> en cuartos tipo o departamentos iguales para no capturar todo desde cero.</li></ul>`;
    } else {
      title = 'Consejos Rápidos — 90 Grados (Híbrida Beta)';
      body = `<h4>Guía rápida de uso</h4><ul><li>Mide los 4 lados y las 2 diagonales en cruz para conocer el descuadre real antes de comprar material.</li><li>Cada tema incluye 8 escenas de fondo distintas según la vista o botón en el que estés.</li><li>Con internet, toca <strong>IA de Obra</strong> arriba a la derecha para consultar dudas técnicas.</li></ul>`;
    }

    $('tips-title').textContent = title;
    $('tips-content').innerHTML = `${crit ? `<div class="status-banner status-crit">Alerta reciente: Se registró un descuadre de ${dispSmall(crit.descuadreMaxCm, 1)} en "${esc(crit.title)}". Prevé 15% de merma.</div>` : ''}${body}`;
    openModal('tips-modal');
  }

  function pushHistory(entry) {
    state.history.unshift(entry);
    if (state.history.length > 40) state.history = state.history.slice(0, 40);
    writeLS(KEYS.HISTORY, state.history);
    renderHistory();
  }

  function renderHistory() {
    const el = $('history-list');
    if (!state.history.length) { el.innerHTML = '<div class="card"><p class="muted-text">Aún no hay mediciones guardadas.</p></div>'; return; }
    el.innerHTML = state.history.map((h, idx) => `
      <div class="history-card">
        <div class="history-top"><span class="hist-tag">${h.module.toUpperCase()}</span><small class="muted-text">${new Date(h.result.timestamp).toLocaleString('es-MX')}</small></div>
        <strong>${esc(h.title)}</strong><p class="muted-text">${esc(h.summary)}</p>
        <div class="hist-actions">
          <button type="button" class="btn btn-primary small-btn" data-dup="${idx}">Duplicar</button>
          <button type="button" class="btn btn-cyan small-btn" data-rpt="${idx}">Ver Informe</button>
          <button type="button" class="btn btn-ghost small-btn" data-del="${idx}">Eliminar</button>
        </div>
      </div>`).join('');
    el.querySelectorAll('[data-dup]').forEach((b) => { b.onclick = () => dupHistory(+b.dataset.dup); });
    el.querySelectorAll('[data-rpt]').forEach((b) => { b.onclick = () => { state.activeReport = state.history[+b.dataset.rpt].result; openModal('client-prompt-modal'); }; });
    el.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => { state.history.splice(+b.dataset.del, 1); writeLS(KEYS.HISTORY, state.history); renderHistory(); }; });
  }

  function dupHistory(idx) {
    const h = state.history[idx]; if (!h) return;
    const f = isImp() ? FT_PER_M : 1, smF = isImp() ? IN_PER_CM : 1, arF = isImp() ? FT2_PER_M2 : 1;
    if (h.module === 'piso') {
      $('piso-frente').value = (h.inputs.f * f).toFixed(2); $('piso-fondo').value = (h.inputs.c * f).toFixed(2);
      $('piso-izq').value = (h.inputs.i * f).toFixed(2); $('piso-der').value = (h.inputs.d * f).toFixed(2);
      $('piso-d1').value = (h.inputs.d1 * f).toFixed(2); $('piso-d2').value = (h.inputs.d2 * f).toFixed(2);
      $('piso-formato').value = h.inputs.fmtVal;
      $('piso-custom-dims').classList.toggle('hidden', h.inputs.fmtVal !== 'custom');
      if (h.inputs.cw) $('piso-custom-w').value = (h.inputs.cw * smF).toFixed(1);
      if (h.inputs.cl) $('piso-custom-l').value = (h.inputs.cl * smF).toFixed(1);
      $('piso-caja-m2').value = h.inputs.cajaM2 ? (h.inputs.cajaM2 * arF).toFixed(2) : '';
      $('piso-puertas').value = h.inputs.puertasM ? (h.inputs.puertasM * f).toFixed(2) : '';
      $('piso-desnivel').value = h.inputs.desnivelCm ? (h.inputs.desnivelCm * smF).toFixed(1) : '';
      if (typeof h.inputs.precioM2 === 'number') $('piso-entortado-precio-m2').value = h.inputs.precioM2;
      if (typeof h.inputs.recargoCm === 'number') $('piso-entortado-recargo-cm').value = h.inputs.recargoCm;
      navTo('view-piso'); switchSubtab('piso', 'piso-calc'); calculatePiso(false);
    } else if (h.module === 'plafon') {
      $('plaf-frente').value = (h.inputs.f * f).toFixed(2); $('plaf-fondo').value = (h.inputs.c * f).toFixed(2);
      $('plaf-izq').value = (h.inputs.i * f).toFixed(2); $('plaf-der').value = (h.inputs.d * f).toFixed(2);
      $('plaf-d1').value = (h.inputs.d1 * f).toFixed(2); $('plaf-d2').value = (h.inputs.d2 * f).toFixed(2);
      $('plaf-sistema').value = h.inputs.sis; $('plaf-bastidor').value = h.inputs.bast;
      navTo('view-plafon'); switchSubtab('plafon', 'plafon-calc'); calculatePlafon(false);
    } else if (h.module === 'muros') {
      state.murosItems = JSON.parse(JSON.stringify(h.inputs.muros || []));
      state.vanosItems = JSON.parse(JSON.stringify(h.inputs.vanos || []));
      state.colsItems = JSON.parse(JSON.stringify(h.inputs.cols || []));
      if (h.inputs.criterio) {
        const rad = document.querySelector(`input[name="muro-criterio"][value="${h.inputs.criterio}"]`);
        if (rad) rad.checked = true;
      }
      if (typeof h.inputs.sumarCols === 'boolean') $('col-sumar-acabado').checked = h.inputs.sumarCols;
      renderMurosLists(); recalcMuros(); navTo('view-muros'); switchSubtab('muros', 'muros-rapidas');
    }
    toast('Medición duplicada');
  }

  function renderReport(cli, esp) {
    const r = state.activeReport; if (!r) return;
    const now = new Date(), folio = `90G-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getTime()).slice(-4)}`;
    const fecha = now.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
    const prof = state.profile.nombre || 'Profesional de Obra', emp = state.profile.empresa || '90 Grados — Precisión en Obra';
    const tel = [state.profile.tel, state.profile.telEmpresa].filter(Boolean).join(' / ') || 'Local';
    let rows = '', diag = '', dict = '', wa = `*INFORME TÉCNICO 90 GRADOS (HÍBRIDA BETA)*\nFolio: ${folio}\nFecha: ${fecha}\n`;
    if (cli) wa += `Cliente: ${cli}\n`;
    if (esp) wa += `Espacio: ${esp}\n`;

    if (r.type === 'piso') {
      diag = renderRoomSVG(r.geom, { light: true, tileW: r.tile.w / 100, tileL: r.tile.l / 100, mode: 'piso' });
      const entTxt = r.desnivelCm > 0 ? `${fmtMoney(r.presupuestoEntortado)} (${dispSmall(r.desnivelCm, 1)} / ${dispVol(r.volEntortadoM3)})` : 'No requiere';
      rows = `<tr><th>Concepto</th><th>Resultado</th></tr>
        <tr><td>Superficie real</td><td><strong>${dispArea(r.geom.area)}</strong></td></tr>
        <tr><td>Descuadre máximo</td><td><strong>${dispSmall(r.geom.descuadreMaxCm, 1)}</strong> — ${esc(r.geom.status.label)}</td></tr>
        <tr><td>Formato y merma (${r.mermaPct}%)</td><td>${esc(r.tile.name)} | ${r.piezas} pzas (${r.cajas} cajas)</td></tr>
        <tr><td>Entortado por desnivel</td><td><strong>${entTxt}</strong></td></tr>
        <tr><td>Zoclo y adhesivo</td><td>Zoclo: ${dispLen(r.zocloMl)} | Adhesivo: ${r.sacos} sacos (20 kg) | Llana: ${esc(r.tile.llana)}</td></tr>`;
      dict = `Superficie evaluada de ${dispArea(r.geom.area)} con descuadre máximo de ${dispSmall(r.geom.descuadreMaxCm, 1)}. Trazar Hilo Maestro y aplicar ${r.mermaPct}% de merma.${r.desnivelCm > 0 ? ` Entortado estimado en ${fmtMoney(r.presupuestoEntortado)}.` : ''}`;
      wa += `\n• Área: ${dispArea(r.geom.area)}\n• Descuadre: ${dispSmall(r.geom.descuadreMaxCm, 1)}\n• Material: ${r.piezas} pzas (${r.cajas} cajas)\n• Entortado: ${entTxt}\n• Zoclo: ${dispLen(r.zocloMl)} | Adhesivo: ${r.sacos} sacos`;
    } else if (r.type === 'plafon') {
      diag = renderRoomSVG(r.geom, { light: true, mode: 'plafon', antiCut: r.antiCut });
      rows = `<tr><th>Concepto</th><th>Resultado</th></tr>
        <tr><td>Sistema</td><td><strong>${esc(r.sistemaNombre)}</strong></td></tr>
        <tr><td>Superficie real</td><td><strong>${dispArea(r.geom.area)}</strong> | Descuadre: ${dispSmall(r.geom.descuadreMaxCm, 1)}</td></tr>
        <tr><td>Anti-Cuchillas</td><td>Ancho: ${dispSmall(r.antiCut.x.edgeCm, 1)} | Largo: ${dispSmall(r.antiCut.y.edgeCm, 1)}</td></tr>
        <tr><td>Materiales</td><td><ul>${r.materials.map((m) => `<li>${m}</li>`).join('')}</ul></td></tr>`;
      dict = `Modulación simétrica Anti-Cuchillas con remates de ${dispSmall(r.antiCut.x.edgeCm, 1)} × ${dispSmall(r.antiCut.y.edgeCm, 1)}.`;
      wa += `\n• ${r.sistemaNombre}: ${dispArea(r.geom.area)}\n• ${r.mainQtyLabel}: ${r.mainQtyVal}\n• Remates: ${dispSmall(r.antiCut.x.edgeCm, 1)} × ${dispSmall(r.antiCut.y.edgeCm, 1)}`;
    } else {
      diag = `<svg viewBox="0 0 500 130"><rect width="500" height="130" fill="#FFF"/><rect x="20" y="15" width="180" height="95" fill="#F8FAFC" stroke="#0F172A" stroke-width="2"/><rect x="65" y="38" width="50" height="45" fill="#FFF" stroke="#0284C7" stroke-dasharray="4 2"/><rect x="270" y="22" width="55" height="88" fill="#E2E8F0" stroke="#0F172A"/><circle cx="400" cy="66" r="38" fill="#E2E8F0" stroke="#0F172A"/></svg>`;
      rows = `<tr><th>Concepto</th><th>Resultado</th></tr>
        <tr><td>Criterio</td><td>${r.criterio === 'descontar' ? 'Descontando vanos' : 'Medir parejo'}</td></tr>
        <tr><td>Área neta total</td><td><strong>${dispArea(r.areaTotalAcabados)}</strong> (Bruta ${dispArea(r.areaBrutaMuros)})</td></tr>
        <tr><td>Acabados estimados</td><td>Yeso: ~${r.bultosYeso} bultos | Mortero: ~${r.bultosMortero} bultos | Estuco: ~${r.sacosEstuco} sacos | Pintura: ~${r.litrosPintura} L | Impermeabilizante: ~${r.litrosImpermeabilizante} L</td></tr>
        <tr><td>Boquillas y columnas</td><td>Boquillas: ${dispLen(r.mlBoquillas)} | Esquineros: ${dispLen(r.totalEsquinerosMl)} (~${r.piezasEsquinero} pzas) | Concreto cols.: ${dispVol(r.volCols)}</td></tr>`;
      dict = `Cuantificación de ${dispArea(r.areaTotalAcabados)} netos, ${dispLen(r.mlBoquillas)} de boquillas y ${dispVol(r.volCols)} de concreto en columnas.`;
      wa += `\n• Muros netos: ${dispArea(r.areaTotalAcabados)}\n• Yeso: ~${r.bultosYeso} bultos | Mortero: ~${r.bultosMortero} bultos | Estuco: ~${r.sacosEstuco} sacos\n• Pintura: ~${r.litrosPintura} L | Impermeabilizante: ~${r.litrosImpermeabilizante} L\n• Boquillas: ${dispLen(r.mlBoquillas)}`;
    }
    state.waText = wa;
    $('report-sheet').innerHTML = `
      <header class="rpt-header">
        <div class="rpt-brand"><div style="width:54px;height:54px;">${getLogoSVG(54)}</div><div><h1>${esc(emp)}</h1><p><strong>Profesional:</strong> ${esc(prof)}</p><p><strong>Tel:</strong> ${esc(tel)}</p></div></div>
        <div class="rpt-meta"><p><strong>FOLIO:</strong> ${folio}</p><p><strong>FECHA:</strong> ${fecha}</p></div>
      </header>
      <section class="rpt-client-box"><div><strong>Cliente:</strong> ${esc(cli || 'General')}</div><div><strong>Espacio:</strong> ${esc(esp || 'Área de obra')}</div></section>
      <section class="rpt-diagram">${diag}</section>
      <table class="rpt-table">${rows}</table>
      <section class="rpt-dictamen"><strong>Dictamen Técnico:</strong> ${esc(dict)}</section>
      <footer class="rpt-footer">Documento técnico generado con 90 Grados (Híbrida Beta) — Herramienta de Precisión en Obra</footer>`;
    openModal('report-modal');
  }

  /* ==========================================================================
     9. NAVEGACIÓN, MODALES, EVENTOS Y ARRANQUE
     ========================================================================== */
  function openModal(modalId) {
    state.activeModal = modalId;
    $(modalId).classList.remove('hidden');
    refreshSceneBackground();
  }

  function closeModal(modalId) {
    $(modalId).classList.add('hidden');
    if (state.activeModal === modalId) state.activeModal = '';
    refreshSceneBackground();
  }

  function navTo(viewId) {
    state.currentView = viewId;
    document.querySelectorAll('.module-view').forEach((v) => v.classList.toggle('active', v.id === viewId));
    const activeBtn = document.querySelector(`#${viewId} .subtab-btn.active`);
    state.currentSubtab = activeBtn ? activeBtn.dataset.subtab : '';
    refreshSceneBackground();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchSubtab(group, panelId) {
    state.currentSubtab = panelId;
    const bar = document.querySelector(`.subtab-bar[data-group="${group}"]`);
    if (!bar) return;
    bar.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.subtab === panelId));
    bar.parentElement.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === panelId));
    refreshSceneBackground();
  }

  function enterApp() {
    $('splash-screen').classList.add('hidden');
    $('onboarding-screen').classList.add('hidden');
    $('lock-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    refreshSceneBackground();
  }

  function showLock() {
    $('splash-screen').classList.add('hidden');
    $('lock-screen').classList.remove('hidden');
    state.pinBuffer = ''; state.bioAttempts = 0;
    $('pin-dots').innerHTML = '<span class="pin-dot"></span>'.repeat(6);
    const hasBio = state.security.bioEnabled && state.security.credId;
    $('biometric-box').classList.toggle('hidden', !hasBio);
    $('pin-pad-box').classList.toggle('hidden', hasBio);
  }

  function bindEvents() {
    window.addEventListener('online', updateNetworkUI);
    window.addEventListener('offline', updateNetworkUI);

    $('btn-brand-home').onclick = () => navTo('view-home');
    document.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => navTo(b.dataset.nav); });
    $('btn-go-settings').onclick = () => navTo('view-ajustes');
    $('btn-open-tips').onclick = openContextualTips;
    $('btn-open-ai').onclick = () => { renderChatLog(); openModal('ai-modal'); };

    document.querySelectorAll('.unit-btn').forEach((b) => { b.onclick = () => setUnitSystem(b.dataset.unit); });
    document.querySelectorAll('.subtab-bar .subtab-btn').forEach((b) => {
      b.onclick = () => switchSubtab(b.closest('.subtab-bar').dataset.group, b.dataset.subtab);
    });

    $('onboarding-form').onsubmit = (e) => {
      e.preventDefault();
      state.profile = { nombre: $('ob-nombre').value.trim(), tel: $('ob-tel').value.trim(), empresa: $('ob-empresa').value.trim(), telEmpresa: $('ob-tel-empresa').value.trim() };
      writeLS(KEYS.PROFILE, state.profile); writeLS(KEYS.ONBOARDED, true); syncCfgUI(); enterApp();
    };
    $('btn-ob-skip').onclick = () => { writeLS(KEYS.ONBOARDED, true); enterApp(); };

    document.querySelectorAll('.keypad .key-btn').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.key;
        if (k === 'clear') state.pinBuffer = ''; else if (k === 'back') state.pinBuffer = state.pinBuffer.slice(0, -1); else if (state.pinBuffer.length < 6) state.pinBuffer += k;
        $('pin-dots').innerHTML = Array.from({ length: 6 }, (_, i) => `<span class="pin-dot ${i < state.pinBuffer.length ? 'filled' : ''}"></span>`).join('');
      };
    });
    $('btn-switch-pin').onclick = () => { $('biometric-box').classList.add('hidden'); $('pin-pad-box').classList.remove('hidden'); };
    $('btn-try-biometric').onclick = async () => {
      if (await verifyWebAuthn()) enterApp();
      else if (++state.bioAttempts >= 3) { $('biometric-box').classList.add('hidden'); $('pin-pad-box').classList.remove('hidden'); $('lock-status').textContent = 'Usa tu PIN.'; }
      else $('bio-attempts-text').textContent = `Intento fallido (${3 - state.bioAttempts} restantes)`;
    };
    $('btn-pin-enter').onclick = async () => {
      if (await hashPin(state.pinBuffer) === state.security.pinHash) enterApp();
      else { state.pinBuffer = ''; $('lock-status').textContent = 'PIN incorrecto'; }
    };

    $('piso-formato').onchange = (e) => $('piso-custom-dims').classList.toggle('hidden', e.target.value !== 'custom');
    $('btn-calc-piso').onclick = () => calculatePiso(true);
    $('btn-piso-report').onclick = () => { state.activeReport = state.lastPiso; openModal('client-prompt-modal'); };
    $('btn-calc-plafon').onclick = () => calculatePlafon(true);
    $('btn-plafon-report').onclick = () => { state.activeReport = state.lastPlafon; openModal('client-prompt-modal'); };
    $('btn-calc-tablaroca-muro').onclick = calculateTablarocaMuro;

    attachQuadEditor('piso'); attachQuadEditor('plafon'); attachQuadEditor('cat');
    $('piso-foto-area').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('piso-foto-area-name').textContent = f.name; loadFileImg(f, (im) => { state.sim.piso.bgImg = im; drawMeshEditor('piso'); }); };
    $('piso-foto-pieza').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('piso-foto-pieza-name').textContent = f.name; loadFileImg(f, (im) => { state.sim.piso.rawTex = im; $('piso-crop-wrap').classList.remove('hidden'); updateSampleCrop('piso'); }); };
    ['piso-crop-zoom', 'piso-crop-x', 'piso-crop-y'].forEach((id) => { $(id).oninput = () => updateSampleCrop('piso'); });
    $('btn-render-piso-sim').onclick = () => renderPerspectiveSim('piso');
    $('btn-dl-piso-sim').onclick = () => downloadDataUrl($('canvas-piso-final').toDataURL('image/png'), 'fotomontaje-piso-90g.png');
    $('btn-ai-piso-sim').onclick = () => reviewSimWithAI('piso', 'canvas-piso-final', 'piso-sim-output', 'Revisa este fotomontaje de piso. Dime en máximo 120 palabras: (1) si la malla de 4 esquinas sigue bien la perspectiva real del cuarto, (2) si el tamaño de loseta y la opacidad se ven creíbles, (3) tres recomendaciones prácticas de colocación (dirección, junta, llana).');

    $('plaf-foto-techo').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('plaf-foto-techo-name').textContent = f.name; loadFileImg(f, (im) => { state.sim.plafon.bgImg = im; drawMeshEditor('plafon'); }); };
    $('plaf-foto-panel').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('plaf-foto-panel-name').textContent = f.name; loadFileImg(f, (im) => { state.sim.plafon.rawTex = im; $('plaf-crop-wrap').classList.remove('hidden'); updateSampleCrop('plafon'); }); };
    ['plaf-crop-zoom', 'plaf-crop-x', 'plaf-crop-y'].forEach((id) => { $(id).oninput = () => updateSampleCrop('plafon'); });
    $('btn-render-plaf-sim').onclick = () => renderPerspectiveSim('plafon');
    $('btn-dl-plaf-sim').onclick = () => downloadDataUrl($('canvas-plaf-final').toDataURL('image/png'), 'fotomontaje-plafon-90g.png');
    $('btn-ai-plaf-sim').onclick = () => reviewSimWithAI('plafon', 'canvas-plaf-final', 'plaf-sim-output', 'Revisa este fotomontaje de falso plafón. Dime en máximo 120 palabras: (1) si las 4 esquinas siguen la perspectiva del techo, (2) si la modulación se ve creíble, (3) tres recomendaciones prácticas de instalación (nivel, perimetral, anti-cuchillas).');

    $('cat-foto-techo').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('cat-foto-techo-name').textContent = f.name; loadFileImg(f, (im) => { state.sim.cat.bgImg = im; drawMeshEditor('cat'); }); };
    $('btn-render-cat').onclick = renderCatDecor;
    $('btn-dl-cat-sim').onclick = () => downloadDataUrl($('canvas-cat-final').toDataURL('image/png'), `plafon-${state.selectedCatalog}-90g.png`);
    $('btn-ai-cat-sim').onclick = () => reviewSimWithAI('cat', 'canvas-cat-final', 'cat-output', 'Revisa esta propuesta decorativa de plafón con luz LED. Dime en máximo 120 palabras: (1) si el diseño encaja con el techo de la foto, (2) qué temperatura de luz LED conviene, (3) tres recomendaciones de ejecución en tablaroca.');

    document.querySelectorAll('input[name="muro-criterio"]').forEach((r) => { r.onchange = recalcMuros; });
    if ($('muro-acabado-tipo')) $('muro-acabado-tipo').onchange = recalcMuros;
    $('col-sumar-acabado').onchange = recalcMuros;
    $('col-tipo').onchange = (e) => { const r = e.target.value === 'redonda'; $('col-dims-cuad').classList.toggle('hidden', r); $('col-dims-red').classList.toggle('hidden', !r); };
    $('btn-add-muro').onclick = () => {
      const l = inToM(parseFloat($('muro-largo').value)), a = inToM(parseFloat($('muro-alto').value));
      if (!(l > 0 && a > 0)) return toast('Medidas inválidas');
      state.murosItems.push({ nombre: $('muro-nombre').value.trim() || `Muro ${state.murosItems.length + 1}`, largo: l, alto: a, area: l * a });
      $('muro-nombre').value = ''; $('muro-largo').value = ''; $('muro-alto').value = '';
      renderMurosLists(); recalcMuros();
    };
    $('btn-add-vano').onclick = () => {
      const w = inToM(parseFloat($('vano-ancho').value)), h = inToM(parseFloat($('vano-alto').value)), k = Math.max(1, parseInt($('vano-cant').value, 10) || 1), t = $('vano-tipo').value;
      if (!(w > 0 && h > 0)) return toast('Medidas inválidas');
      state.vanosItems.push({ nombre: $('vano-nombre').value.trim() || t, tipo: t, cant: k, areaTotal: w * h * k, boquillaTotal: (t === 'puerta' ? 2 * h + w : 2 * h + 2 * w) * k });
      renderMurosLists(); recalcMuros();
    };
    $('btn-add-col').onclick = () => {
      const t = $('col-tipo').value, h = inToM(parseFloat($('col-alto').value)), k = Math.max(1, parseInt($('col-cant').value, 10) || 1);
      if (!(h > 0)) return toast('Altura inválida');
      let per = 0, sec = 0, ar = 0;
      if (t === 'cuadrada') {
        const a = inToM(parseFloat($('col-lado-a').value)), b = inToM(parseFloat($('col-lado-b').value));
        if (!(a > 0 && b > 0)) return toast('Lados inválidos');
        per = 2 * (a + b); sec = a * b; ar = 4 * h;
      } else {
        const d = inToM(parseFloat($('col-diametro').value));
        if (!(d > 0)) return toast('Diámetro inválido');
        per = Math.PI * d; sec = Math.PI * (d / 2) ** 2;
      }
      state.colsItems.push({ tipo: t, alto: h, cant: k, areaLateral: per * h * k, volumen: sec * h * k, aristasMl: ar * k });
      renderMurosLists(); recalcMuros();
    };
    $('btn-muros-report').onclick = () => {
      recalcMuros();
      if (state.murosItems.length || state.colsItems.length) {
        pushHistory({
          id: `H-${Date.now()}`, module: 'muros',
          title: `Muros ${dispArea(state.lastMuros.areaTotalAcabados)}`,
          summary: `Boquillas: ${dispLen(state.lastMuros.mlBoquillas)}`,
          descuadreMaxCm: 0,
          inputs: {
            criterio: state.lastMuros.criterio,
            sumarCols: state.lastMuros.sumarCols,
            muros: JSON.parse(JSON.stringify(state.murosItems)),
            vanos: JSON.parse(JSON.stringify(state.vanosItems)),
            cols: JSON.parse(JSON.stringify(state.colsItems))
          },
          result: state.lastMuros
        });
      }
      state.activeReport = state.lastMuros; openModal('client-prompt-modal');
    };

    $('foto-muro-input').onchange = (e) => { const f = e.target.files[0]; if (!f) return; $('foto-muro-name').textContent = f.name; loadFileImg(f, (im) => { state.calibPhoto = { img: im, refPts: [], wallPts: [], lastResult: null }; drawCalibCanvas(); }); };
    $('ref-preset').onchange = (e) => { if (e.target.value !== 'custom') $('ref-meters').value = isImp() ? (parseFloat(e.target.value) * FT_PER_M).toFixed(2) : e.target.value; updateCalibStatus(); };
    $('ref-meters').oninput = updateCalibStatus;
    $('canvas-muro-foto').addEventListener('pointerdown', (e) => {
      const cp = state.calibPhoto; if (!cp.img) return;
      const c = $('canvas-muro-foto'), r = c.getBoundingClientRect();
      const pt = { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
      if (cp.refPts.length < 2) cp.refPts.push(pt); else if (cp.wallPts.length < 4) cp.wallPts.push(pt);
      drawCalibCanvas();
    });
    $('btn-foto-undo').onclick = () => { const cp = state.calibPhoto; if (cp.wallPts.length) cp.wallPts.pop(); else cp.refPts.pop(); drawCalibCanvas(); };
    $('btn-foto-reset').onclick = () => { state.calibPhoto.refPts = []; state.calibPhoto.wallPts = []; drawCalibCanvas(); };
    $('btn-foto-to-list').onclick = () => {
      const r = state.calibPhoto.lastResult; if (!r) return;
      state.murosItems.push({ nombre: `Muro Foto ${state.murosItems.length + 1}`, largo: r.estW, alto: r.estH, area: r.areaM2 });
      renderMurosLists(); recalcMuros(); switchSubtab('muros', 'muros-rapidas'); toast('Agregado');
    };
    $('btn-foto-report').onclick = () => {
      const r = state.calibPhoto.lastResult; if (!r) return;
      const sM = state.murosItems, sV = state.vanosItems, sC = state.colsItems, sL = state.lastMuros;
      state.murosItems = [{ nombre: 'Muro Foto Calibrada', largo: r.estW, alto: r.estH, area: r.areaM2 }];
      state.vanosItems = []; state.colsItems = [];
      recalcMuros();
      const rptCopy = state.lastMuros;
      state.murosItems = sM; state.vanosItems = sV; state.colsItems = sC; state.lastMuros = sL;
      renderMurosLists(); recalcMuros();
      state.activeReport = rptCopy; openModal('client-prompt-modal');
    };

    $('ai-chat-form').onsubmit = async (e) => {
      e.preventDefault();
      const q = $('ai-input').value.trim(); if (!q) return;
      $('ai-input').value = '';
      state.chat.push({ role: 'user', text: q }); renderChatLog();
      if (!isConstructionDomain(q)) {
        state.chat.push({ role: 'ai', text: AI_REFUSAL }); writeLS(KEYS.CHAT, state.chat); renderChatLog(); return;
      }
      try {
        const res = await callConstructionAI({ prompt: q, history: state.chat.slice(-9, -1) });
        state.chat.push({ role: 'ai', text: res.text });
      } catch (err) {
        state.chat.push({ role: 'ai', text: `Aviso: ${err.message}` });
      }
      writeLS(KEYS.CHAT, state.chat.slice(-30)); renderChatLog();
    };
    $('btn-clear-chat').onclick = () => { state.chat = []; writeLS(KEYS.CHAT, []); renderChatLog(); };

    document.querySelectorAll('#theme-selector .theme-card').forEach((b) => { b.onclick = () => applyTheme(b.dataset.theme); });
    $('cfg-ai-provider').onchange = (e) => $('cfg-ai-url-wrap').classList.toggle('hidden', e.target.value !== 'custom');
    $('btn-save-ai').onclick = () => {
      state.aiCfg = { provider: $('cfg-ai-provider').value, apiKey: $('cfg-ai-key').value.trim(), customUrl: $('cfg-ai-url').value.trim() };
      writeLS(KEYS.AI, state.aiCfg); toast('Configuración IA guardada localmente');
    };
    $('profile-form').onsubmit = (e) => {
      e.preventDefault();
      state.profile = { nombre: $('cfg-nombre').value.trim(), tel: $('cfg-tel').value.trim(), empresa: $('cfg-empresa').value.trim(), telEmpresa: $('cfg-tel-empresa').value.trim() };
      writeLS(KEYS.PROFILE, state.profile); toast('Membrete actualizado');
    };
    $('cfg-lock-enabled').onchange = (e) => {
      if (e.target.checked && !state.security.pinHash) { e.target.checked = false; return toast('Crea primero un PIN'); }
      state.security.lockEnabled = e.target.checked; writeLS(KEYS.SECURITY, state.security);
    };
    $('cfg-bio-enabled').onchange = async (e) => {
      if (e.target.checked) {
        if (!state.security.pinHash) { e.target.checked = false; return toast('Guarda un PIN primero'); }
        const res = await registerWebAuthn();
        if (res.ok) { state.security.bioEnabled = true; state.security.credId = res.credId; writeLS(KEYS.SECURITY, state.security); toast('Biometría activada'); }
        else { e.target.checked = false; $('sec-msg').textContent = res.msg; }
      } else { state.security.bioEnabled = false; writeLS(KEYS.SECURITY, state.security); }
    };
    $('btn-save-pin').onclick = async () => {
      const p1 = $('cfg-pin-new').value.trim(), p2 = $('cfg-pin-confirm').value.trim();
      if (!/^\d{4,6}$/.test(p1) || p1 !== p2) { $('sec-msg').textContent = 'PIN de 4-6 dígitos que coincida.'; return; }
      state.security.pinHash = await hashPin(p1); state.security.lockEnabled = true; writeLS(KEYS.SECURITY, state.security);
      $('cfg-lock-enabled').checked = true; $('cfg-pin-new').value = ''; $('cfg-pin-confirm').value = ''; $('sec-msg').textContent = 'PIN SHA-256 guardado.';
    };

    $('btn-dl-icon-192').onclick = () => downloadDataUrl(state.icons.png192, 'icon-192.png');
    $('btn-dl-icon-512').onclick = () => downloadDataUrl(state.icons.png512, 'icon-512.png');
    $('btn-open-privacy').onclick = () => {
      $('info-modal-title').textContent = 'Privacidad Online y Offline';
      $('info-modal-body').innerHTML = `<p>Todos tus membretes, medidas, presupuestos y fotos permanecen <strong>únicamente en tu teléfono</strong>.</p><ul><li><strong>Sin internet:</strong> Ningún dato sale del dispositivo.</li><li><strong>Con internet:</strong> Solo si tú pulsas "IA de Obra" o "Revisar con IA", se envía esa consulta/imagen a Google Gemini (o al proveedor que configures).</li><li><strong>Plan gratis de Gemini:</strong> Google puede usar lo que envías para mejorar sus productos. No envíes datos ni fotos privadas de clientes.</li></ul>`;
      openModal('info-modal');
    };
    $('btn-open-install').onclick = () => {
      $('info-modal-title').textContent = 'Instalación y Empaquetado';
      $('info-modal-body').innerHTML = `<ul><li><strong>Android Chrome:</strong> Menú ⋮ → Instalar aplicación.</li><li><strong>iOS Safari:</strong> Compartir → Agregar a inicio.</li><li><strong>Huawei:</strong> Menú → Agregar a pantalla de inicio.</li><li><strong>APK / IPA:</strong> Descarga <code>icon-192.png</code> e <code>icon-512.png</code> y empaqueta con PWABuilder o Capacitor.</li></ul>`;
      openModal('info-modal');
    };

    $('btn-clear-history').onclick = () => { state.history = []; writeLS(KEYS.HISTORY, []); renderHistory(); };
    $('client-prompt-form').onsubmit = (e) => {
      e.preventDefault();
      closeModal('client-prompt-modal');
      renderReport($('rpt-cliente').value.trim(), $('rpt-espacio').value.trim());
    };
    $('btn-print-pdf').onclick = () => window.print();
    $('btn-share-wa').onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent(state.waText)}`, '_blank', 'noopener');
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.onclick = () => closeModal(b.dataset.close);
    });
  }

  function syncCfgUI() {
    $('cfg-nombre').value = state.profile.nombre || '';
    $('cfg-tel').value = state.profile.tel || '';
    $('cfg-empresa').value = state.profile.empresa || '';
    $('cfg-tel-empresa').value = state.profile.telEmpresa || '';
    $('cfg-lock-enabled').checked = !!state.security.lockEnabled;
    $('cfg-bio-enabled').checked = !!state.security.bioEnabled;
    $('cfg-ai-provider').value = state.aiCfg.provider || 'gemini';
    $('cfg-ai-key').value = state.aiCfg.apiKey || '';
    $('cfg-ai-url').value = state.aiCfg.customUrl || '';
    $('cfg-ai-url-wrap').classList.toggle('hidden', state.aiCfg.provider !== 'custom');
  }

  function renderCatalogCards() {
    const thumbs = {
      cajillo: '<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="#1E293B"/><rect x="10" y="10" width="100" height="50" fill="#E2E8F0"/><rect x="24" y="20" width="72" height="30" fill="#64748B" stroke="#FDE68A" stroke-width="2.5"/></svg>',
      isla: '<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="#334155"/><rect x="26" y="16" width="68" height="38" fill="#F8FAFC" stroke="#FDE68A" stroke-width="3"/></svg>',
      reticula: '<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="#475569"/><g fill="#F1F5F9" stroke="#1E293B" stroke-width="2"><rect x="12" y="10" width="28" height="22"/><rect x="46" y="10" width="28" height="22"/><rect x="80" y="10" width="28" height="22"/><rect x="12" y="38" width="28" height="22"/><rect x="46" y="38" width="28" height="22"/><rect x="80" y="38" width="28" height="22"/></g></svg>',
      boveda: '<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="#334155"/><path d="M16 56 Q60 10 104 56 Z" fill="#F8FAFC" stroke="#FDE68A" stroke-width="2.5"/></svg>',
      listones: '<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="#1E293B"/><g fill="#D97706"><rect x="14" y="10" width="92" height="8"/><rect x="14" y="24" width="92" height="8"/><rect x="14" y="38" width="92" height="8"/><rect x="14" y="52" width="92" height="8"/></g></svg>'
    };
    $('catalog-grid').innerHTML = CATALOG.map((d) => `<button type="button" class="cat-card ${d.id === state.selectedCatalog ? 'active' : ''}" data-cat="${d.id}">${thumbs[d.id]}<strong>${esc(d.name)}</strong><small>${esc(d.desc)}</small></button>`).join('');
    $('catalog-grid').querySelectorAll('.cat-card').forEach((b) => { b.onclick = () => { state.selectedCatalog = b.dataset.cat; renderCatalogCards(); }; });
  }

  function init() {
    state.profile = readLS(KEYS.PROFILE, state.profile);
    state.theme = readLS(KEYS.THEME, 'ingenieria');
    state.units = readLS(KEYS.UNITS, 'metric');
    state.security = readLS(KEYS.SECURITY, state.security);
    state.history = readLS(KEYS.HISTORY, []);
    state.aiCfg = readLS(KEYS.AI, state.aiCfg);
    state.chat = readLS(KEYS.CHAT, []);

    initIcons();
    applyTheme(state.theme);
    syncUnitLabels();
    syncCfgUI();
    renderCatalogCards();
    renderMurosLists();
    recalcMuros();
    renderHistory();
    drawCalibCanvas();
    drawMeshEditor('piso');
    drawMeshEditor('plafon');
    drawMeshEditor('cat');
    updateNetworkUI();
    bindEvents();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    setTimeout(() => {
      const ob = readLS(KEYS.ONBOARDED, false);
      if (state.security.lockEnabled && state.security.pinHash) showLock();
      else if (!ob) { $('splash-screen').classList.add('hidden'); $('onboarding-screen').classList.remove('hidden'); refreshSceneBackground(); }
      else enterApp();
    }, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
