/* ============================================================================
   90 Grados — Precisión en Obra (PWA Híbrida Online + Offline-First, es-MX)
   ============================================================================ */
(() => {
  'use strict';

  const KEYS = {
    PROFILE: '90g_profile_v3',
    ONBOARDED: '90g_onboarded_v3',
    THEME: '90g_theme_v3',
    UNITS: '90g_units_v3',
    SECURITY: '90g_security_v3',
    HISTORY: '90g_history_v3',
    AI: '90g_ai_cfg_v3',
    CHAT: '90g_ai_chat_v3'
  };

  const FT_PER_M = 3.28084;
  const FT2_PER_M2 = 10.7639;
  const IN_PER_CM = 0.3937;
  const YD3_PER_M3 = 1.30795;

  // Modelos Gemini del plan GRATIS, en orden de preferencia. Si uno falla (404/429) se prueba el siguiente.
  // Si Google cambia nombres, edita solo esta lista.
  const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];

  const AI_REFUSAL = 'Soy el asistente técnico de 90 Grados. Solo puedo ayudarte con dudas sobre colocación de pisos, plafones, tablaroca, muros, albañilería y el uso de esta aplicación.';

  const AI_SYSTEM_PROMPT = `Eres el asistente técnico oficial de "90 Grados — Precisión en Obra" (México).
REGLA ESTRICTA DE DOMINIO: Responde ÚNICAMENTE sobre colocación de pisos (vitropiso, porcelanato, duela, adhesivos, llanas, boquillas, zoclo, descuadres), falsos plafones y tablaroca (canal listón, postes, retícula 61x61, anti-cuchillas, redimix), muros/albañilería (aplanados, pintura, vanos, columnas, plomada), guías paso a paso para aprendices o cómo usar la app 90 Grados.
Si el usuario pregunta CUALQUIER tema ajeno a la construcción o a esta app (política, deportes, recetas, chistes, programación general, etc.), niégate amablemente respondiendo EXACTAMENTE:
"${AI_REFUSAL}"`;

  const CATALOG = [
    { id: 'cajillo', name: 'Cajillo Perimetral LED', desc: 'Foseado perimetral con luz indirecta' },
    { id: 'isla', name: 'Isla Flotante Central', desc: 'Plafón central con luz perimetral' },
    { id: 'reticula', name: 'Retícula Casetonada', desc: 'Cuadrícula geométrica moderna' },
    { id: 'boveda', name: 'Bóveda / Cañón Curvo', desc: 'Arco decorativo central en techo' },
    { id: 'listones', name: 'Listones / Vigas', desc: 'Vigas lineales contemporáneas' }
  ];

  const state = {
    currentView: 'view-home',
    currentSubtab: 'piso-calc',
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
  // El HTML usa el prefijo 'plaf-' para el plafón; el estado interno usa 'plafon'
  const P = (key) => (key === 'plafon' ? 'plaf' : key);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (n, d = 2) => Number(n || 0).toFixed(d);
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
     'muro-largo', 'muro-alto', 'vano-ancho', 'vano-alto', 'col-alto', 'col-lado-a', 'col-lado-b', 'col-diametro', 'ref-meters'
    ].forEach((id) => convertInputValue(id, lenF));
    ['piso-custom-w', 'piso-custom-l', 'piso-desnivel'].forEach((id) => convertInputValue(id, smF));
    convertInputValue('piso-caja-m2', arF);

    state.units = newUnit;
    writeLS(KEYS.UNITS, newUnit);
    syncUnitLabels();
    if (state.lastPiso) calculatePiso(false);
    if (state.lastPlafon) calculatePlafon(false);
    recalcMuros();
    updateCalibStatus();
    toast(toImp ? 'Unidades: Imperial (ft / in)' : 'Unidades: Métrico (m / cm)');
  }

  /* ==========================================================================
     2. LOGOTIPO OFICIAL, ÍCONOS PNG Y FONDOS SVG DETALLADOS POR OFICIO
     ========================================================================== */
  function getLogoSVG(size = 120) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">
      <rect width="120" height="120" rx="22" fill="#0F172A"/>
      <g stroke="#1E293B" stroke-width="1"><path d="M20 0v120M40 0v120M60 0v120M80 0v120M100 0v120M0 20h120M0 40h120M0 60h120M0 80h120M0 100h120"/></g>
      <path d="M24 20 H40 V80 H100 V96 H24 Z" fill="#F59E0B"/>
      <g stroke="#0F172A" stroke-width="1.8"><line x1="24" y1="36" x2="31" y2="36"/><line x1="24" y1="52" x2="31" y2="52"/><line x1="24" y1="68" x2="31" y2="68"/><line x1="56" y1="96" x2="56" y2="89"/><line x1="72" y1="96" x2="72" y2="89"/><line x1="88" y1="96" x2="88" y2="89"/></g>
      <path d="M40 54 A26 26 0 0 1 66 80" fill="none" stroke="#06B6D4" stroke-width="3.5" stroke-dasharray="4 3"/>
      <text x="53" y="64" fill="#06B6D4" font-family="system-ui, Arial, sans-serif" font-weight="900" font-size="25">90°</text>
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
    ctx.fillStyle = '#0F172A'; roundRect(ctx, 0, 0, 120, 120, 22); ctx.fill();
    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 1;
    for (let g = 20; g < 120; g += 20) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 120); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(120, g); ctx.stroke();
    }
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath(); ctx.moveTo(24, 20); ctx.lineTo(40, 20); ctx.lineTo(40, 80); ctx.lineTo(100, 80); ctx.lineTo(100, 96); ctx.lineTo(24, 96); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.8;
    [36, 52, 68].forEach((yy) => { ctx.beginPath(); ctx.moveTo(24, yy); ctx.lineTo(31, yy); ctx.stroke(); });
    [56, 72, 88].forEach((xx) => { ctx.beginPath(); ctx.moveTo(xx, 96); ctx.lineTo(xx, 89); ctx.stroke(); });
    ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 3.5; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(40, 80, 26, -Math.PI / 2, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#06B6D4'; ctx.font = '900 25px system-ui, Arial, sans-serif'; ctx.fillText('90°', 52, 64);
    ctx.restore();
  }

  function initIcons() {
    $('splash-logo').innerHTML = getLogoSVG(116);
    $('onboarding-logo').innerHTML = getLogoSVG(56);
    $('lock-logo').innerHTML = getLogoSVG(56);
    $('header-logo').innerHTML = getLogoSVG(38);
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
          id: './index.html', name: '90 Grados — Precisión en Obra', short_name: '90 Grados',
          start_url: location.href, display: 'standalone', background_color: '#0F172A', theme_color: '#0F172A', lang: 'es-MX',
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

  function getThemeToolSVG(theme) {
    if (theme === 'albanileria') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><g stroke="#F97316" fill="none" stroke-width="2">
        <rect x="40" y="390" width="130" height="60" rx="3"/><rect x="175" y="390" width="130" height="60" rx="3"/>
        <rect x="105" y="325" width="130" height="60" rx="3"/><rect x="240" y="325" width="130" height="60" rx="3"/>
        <path d="M460 190 L555 125 L595 165 L500 230 Z" stroke="#FACC15" stroke-width="2.6"/>
        <path d="M575 145 L625 95" stroke="#FACC15" stroke-width="4"/><rect x="615" y="75" width="38" height="18" rx="6" transform="rotate(-45 625 90)" stroke="#F97316"/>
        <line x1="690" y1="60" x2="690" y2="330" stroke="#FACC15" stroke-dasharray="6 4"/>
        <polygon points="690,375 674,330 706,330" stroke="#FACC15" fill="rgba(250,204,21,0.2)"/>
        <line x1="30" y1="320" x2="760" y2="320" stroke-dasharray="10 6"/>
      </g></svg>`;
    }
    if (theme === 'tablaroca') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><g stroke="#38BDF8" fill="none" stroke-width="1.8">
        <path d="M0 90h800M0 180h800M0 270h800M0 360h800M0 450h800"/><path d="M120 0v600M240 0v600M360 0v600M480 0v600M600 0v600M720 0v600"/>
        <path d="M120 120 h380 v28 h-380 z" stroke="#F59E0B" stroke-width="2.4"/>
        <path d="M540 170 L660 170 L690 195 L540 195 Z" stroke="#F59E0B" stroke-width="2.4"/>
        <polygon points="690,195 725,180 690,170" fill="rgba(245,158,11,0.25)"/>
        <line x1="360" y1="0" x2="360" y2="600" stroke="#F59E0B" stroke-dasharray="12 6"/>
      </g></svg>`;
    }
    if (theme === 'piso') {
      return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><g stroke="#10B981" fill="none" stroke-width="2">
        <path d="M60 390 L400 220 L740 390 L400 560 Z"/>
        <path d="M145 348 L485 518M230 305 L570 475M315 262 L655 432"/><path d="M145 432 L485 262M230 475 L570 305M315 518 L655 348"/>
        <rect x="520" y="95" width="130" height="75" rx="4" stroke="#F59E0B" stroke-width="2.5"/>
        <path d="M520 170 l13 14 13-14 13 14 13-14 13 14 13-14 13 14 13-14 13 14 13-14" stroke="#F59E0B" stroke-width="2.5"/>
        <path d="M135 120 h46 M158 97 v46" stroke="#F59E0B" stroke-width="6"/>
        <rect x="260" y="95" width="66" height="66" rx="14" stroke="#06B6D4"/><path d="M326 140 h65" stroke="#06B6D4" stroke-width="3"/>
      </g></svg>`;
    }
    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><g stroke="#06B6D4" fill="none" stroke-width="1.8">
      <rect x="85" y="95" width="630" height="410"/>
      <rect x="530" y="130" width="150" height="42" rx="6" stroke="#F59E0B" stroke-width="2.4"/>
      <circle cx="575" cy="151" r="10" stroke="#F59E0B"/><circle cx="635" cy="151" r="10" stroke="#F59E0B"/>
      <line x1="85" y1="65" x2="715" y2="65" stroke="#F59E0B"/><line x1="85" y1="53" x2="85" y2="77" stroke="#F59E0B"/><line x1="715" y1="53" x2="715" y2="77" stroke="#F59E0B"/>
      <line x1="85" y1="300" x2="715" y2="300" stroke="#EF4444" stroke-dasharray="12 6"/>
      <line x1="400" y1="95" x2="400" y2="505" stroke="#EF4444" stroke-dasharray="12 6"/>
      <circle cx="400" cy="300" r="85" stroke-dasharray="6 5"/>
    </g></svg>`;
  }

  function applyTheme(t) {
    state.theme = ['ingenieria', 'albanileria', 'tablaroca', 'piso'].includes(t) ? t : 'ingenieria';
    document.body.className = `theme-${state.theme}`;
    $('theme-bg-layer').innerHTML = getThemeToolSVG(state.theme);
    document.querySelectorAll('#theme-selector .theme-card').forEach((b) => b.classList.toggle('active', b.dataset.theme === state.theme));
    writeLS(KEYS.THEME, state.theme);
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
      log.innerHTML = `<div class="chat-msg ai">Hola, soy el Asistente Técnico de 90 Grados. Pregúntame sobre pisos, adhesivos, llanas, plafones, tablaroca, muros, columnas, boquillas o cómo usar cualquier herramienta de la app.</div>`;
      return;
    }
    log.innerHTML = state.chat.map((m) => `<div class="chat-msg ${m.role}">${esc(m.text)}</div>`).join('');
    log.scrollTop = log.scrollHeight;
  }

  function buildHistory(history) {
    // Solo turnos válidos, empezando por 'user' y alternando roles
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
        const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 45000);
        try {
          res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
        } catch (e) {
          clearTimeout(timer);
          throw new Error(e && e.name === 'AbortError' ? 'Gemini tardó demasiado en responder. Intenta de nuevo.' : 'No se pudo conectar con Gemini. Revisa tu internet.');
        }
        clearTimeout(timer);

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
     5. MOTOR GEOMÉTRICO (HERÓN + SVG + PISO + PLAFÓN ANTI-CUCHILLAS)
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
    const grid = light ? '#CBD5E1' : '#1E293B', master = light ? '#0284C7' : '#06B6D4';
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
      <polygon points="${poly}" fill="none" stroke="#F59E0B" stroke-width="${sw * 1.5}"/>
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

    const r = { type: 'piso', timestamp: Date.now(), geom, tile, mermaPct: Math.round(geom.status.merma * 100), areaMerma, piezas, m2Caja, cajas, puertasM, zocloMl, desnivelCm, sacos };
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
    `;
    $('piso-extra-notes').innerHTML = `<p><strong>Llana dentada:</strong> ${esc(tile.llana)}.</p><p><strong>Formato:</strong> ${esc(tile.name)}</p>`;
    $('piso-svg-container').innerHTML = renderRoomSVG(geom, { tileW: tile.w / 100, tileL: tile.l / 100, mode: 'piso' });

    if (save) {
      pushHistory({
        id: `H-${Date.now()}`, module: 'piso',
        title: `Piso ${dispArea(geom.area)} (${tile.name})`,
        summary: `Descuadre ${dispSmall(geom.descuadreMaxCm, 1)} | ${piezas} pzas (${cajas} cajas)`,
        descuadreMaxCm: geom.descuadreMaxCm,
        inputs: {
          f, c, i, d, d1, d2,
          fmtVal: $('piso-formato').value,
          cw: tile.w, cl: tile.l,
          cajaM2: cajaIn > 0 ? m2Caja : '',
          puertasM: puertasM || '',
          desnivelCm: desnivelCm || ''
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
    const S = 512; // mayor resolución para que la textura no se vea borrosa
    if (canvas.width !== S) { canvas.width = S; canvas.height = S; }
    const ctx = canvas.getContext('2d');
    const zoom = parseInt($(`${P(key)}-crop-zoom`).value, 10) / 100;
    const ox = parseInt($(`${P(key)}-crop-x`).value, 10) / 100;
    const oy = parseInt($(`${P(key)}-crop-y`).value, 10) / 100;

    const minSide = Math.min(cfg.rawTex.width, cfg.rawTex.height);
    const cropSize = (minSide / zoom) * 0.94; // margen del 3% por lado: evita bordes blancos/sombras de la muestra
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
    ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      const a = map(i / 4, 0), b = map(i / 4, 1), c = map(0, i / 4), d = map(1, i / 4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 3;
    ctx.beginPath(); pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    pts.forEach((p, idx) => {
      ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(idx + 1), p.x, p.y + 5);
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
    ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, H);
    drawLogoCanvas(ctx, 24, 16, 78);
    ctx.fillStyle = '#F59E0B'; ctx.font = 'bold 24px system-ui'; ctx.fillText('90 GRADOS — PRECISIÓN EN OBRA', 118, 44);
    ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 17px system-ui'; ctx.fillText(title, 118, 70);
    ctx.fillStyle = '#94A3B8'; ctx.font = '14px system-ui'; ctx.fillText(sub, 118, 92);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#06B6D4'; ctx.font = 'bold 16px system-ui'; ctx.fillText(state.profile.nombre || state.profile.empresa || 'Profesional de Obra', W - 24, 46);
    ctx.fillStyle = '#CBD5E1'; ctx.font = '14px system-ui'; ctx.fillText(new Date().toLocaleDateString('es-MX'), W - 24, 72);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F59E0B'; ctx.fillRect(0, 108, W, 4);
    ctx.fillStyle = '#0B1220'; ctx.fillRect(0, H - 48, W, 48);
    ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra', W / 2, H - 18);
    ctx.textAlign = 'left';
  }

  /* ==========================================================================  
     6b. MOTOR DE REALISMO: homografía inversa por píxel + iluminación tomada
         de la propia foto (sombras, brillo de lámpara) + volumen y luz LED
     ========================================================================== */
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash2 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = ((h ^ (h >>> 13)) * 1274126177) | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const hexToRgb = (hex) => {
    const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{6})$/i);
    if (!m) return [220, 225, 230];
    const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  function getHomography(p0, p1, p2, p3) {
    const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
    const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
    if (Math.abs(dx3) < 1e-5 && Math.abs(dy3) < 1e-5) {
      return { a: p1.x - p0.x, b: p3.x - p0.x, c: p0.x, d: p1.y - p0.y, e: p3.y - p0.y, f: p0.y, g: 0, h: 0 };
    }
    const det = dx1 * dy2 - dx2 * dy1 || 1e-6;
    const g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
    return { a: p1.x - p0.x + g * p1.x, b: p3.x - p0.x + h * p3.x, c: p0.x, d: p1.y - p0.y + g * p1.y, e: p3.y - p0.y + h * p3.y, f: p0.y, g, h };
  }

  // Devuelve los 9 coeficientes de la homografía inversa (píxel → u,v)
  function inverseCoeffs(p0, p1, p2, p3) {
    const { a, b, c, d, e, f, g, h } = getHomography(p0, p1, p2, p3);
    return [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w; let sum = 0;
      for (let x = -r; x <= r; x++) sum += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum / n;
        sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / n;
        sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }

  // Lee la luz de la foto: mapa suave de iluminación + máscara de objetos muy brillantes (lámparas)
  function analyzeLighting(img, iw, ih) {
    const lw = Math.max(2, iw >> 1), lh = Math.max(2, ih >> 1), d = img.data;
    const Lh = new Float32Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const i = ((y * 2) * iw + (x * 2)) * 4;
      Lh[y * lw + x] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    const soft = boxBlur(boxBlur(Lh, lw, lh, 6), lw, lh, 6);
    const big = boxBlur(Lh, lw, lh, 16);
    const raw = new Float32Array(lw * lh);
    for (let i = 0; i < raw.length; i++) raw[i] = sstep(30, 70, Lh[i] - big[i]) * sstep(165, 210, Lh[i]);
    const mask = boxBlur(raw, lw, lh, 2);
    for (let i = 0; i < mask.length; i++) mask[i] = Math.min(1, mask[i] * 2.2);
    return { lw, lh, soft, mask, at: (x, y) => Math.min(lh - 1, y >> 1) * lw + Math.min(lw - 1, x >> 1) };
  }

  // Luminosidad media de la zona del cuadrilátero (muestreo en rejilla u,v)
  function quadAverageLight(light, map, iw, ih) {
    let sum = 0, n = 0;
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
      const p = map((a + 0.5) / 16, (b + 0.5) / 16);
      const x = Math.round(p.x), y = Math.round(p.y);
      if (x < 0 || y < 0 || x >= iw || y >= ih) continue;
      sum += light.soft[light.at(x, y)]; n++;
    }
    return n ? sum / n : 128;
  }

  function drawCover(ctx, im, ix, iy, iw, ih, r) {
    ctx.save(); roundRect(ctx, ix, iy, iw, ih, r); ctx.clip();
    const ir = im.width / im.height, dr = iw / ih;
    let sx = 0, sy = 0, sw = im.width, sh = im.height;
    if (ir > dr) { sw = im.height * dr; sx = (im.width - sw) / 2; } else { sh = im.width / dr; sy = (im.height - sh) / 2; }
    ctx.drawImage(im, sx, sy, sw, sh, ix, iy, iw, ih);
    ctx.restore();
  }

  function renderPerspectiveSim(key) {
    const cfg = state.sim[key];
    if (!cfg.bgImg || !cfg.cropCanvas) { toast('Sube ambas fotos y ajusta el recorte limpio.'); return false; }
    const k = P(key), isFloor = key === 'piso';
    const out = $(`canvas-${k}-final`), W = 1200, H = 900;
    out.width = W; out.height = H;
    const ctx = out.getContext('2d');
    drawLetterhead(ctx, W, H, isFloor ? 'FOTOMONTAJE DE PISO EN PERSPECTIVA' : 'FOTOMONTAJE DE PLAFÓN EN PERSPECTIVA', 'Proyección realista con la iluminación de tu foto');

    const ix = 28, iy = 126, iw = W - 56, ih = H - 190;
    drawCover(ctx, cfg.bgImg, ix, iy, iw, ih, 12);
    const img = ctx.getImageData(ix, iy, iw, ih);
    const src = new Uint8ClampedArray(img.data), dst = img.data;

    const pts = cfg.quad.map((p) => ({ x: p.x * iw, y: p.y * ih }));
    const map = createHomographyMapper(pts[0], pts[1], pts[2], pts[3]);
    const M = inverseCoeffs(pts[0], pts[1], pts[2], pts[3]);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const avgW = (dist(pts[0], pts[1]) + dist(pts[3], pts[2])) / 2, avgH = (dist(pts[0], pts[3]) + dist(pts[1], pts[2])) / 2;
    const minX = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.x)))), maxX = Math.min(iw - 1, Math.ceil(Math.max(...pts.map((p) => p.x))));
    const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.y)))), maxY = Math.min(ih - 1, Math.ceil(Math.max(...pts.map((p) => p.y))));

    const cols = parseInt($(`${k}-sim-cols`).value, 10) || 4, rows = parseInt($(`${k}-sim-rows`).value, 10) || 4;
    const alpha = (parseInt($(`${k}-sim-alpha`).value, 10) || 88) / 100;
    const groutRgb = hexToRgb(isFloor ? $('piso-sim-grout').value : '#eef2f6');
    const gHalf = isFloor ? 0.012 : 0.009, ring = isFloor ? 0 : 0.03;

    const tc = cfg.cropCanvas, S = tc.width, T = tc.getContext('2d').getImageData(0, 0, S, S).data;
    const light = analyzeLighting(img, iw, ih);
    const ref = Math.max(20, quadAverageLight(light, map, iw, ih));

    for (let y = minY; y <= maxY; y++) {
      let prevFu = 0, prevFv = 0, first = true;
      for (let x = minX; x <= maxX; x++) {
        const w = M[6] * x + M[7] * y + M[8];
        if (Math.abs(w) < 1e-9) { first = true; continue; }
        const u = (M[0] * x + M[1] * y + M[2]) / w, v = (M[3] * x + M[4] * y + M[5]) / w;
        if (u < -0.003 || u > 1.003 || v < -0.003 || v > 1.003) { first = true; continue; }
        const ea = clamp(Math.min(u * avgW, (1 - u) * avgW, v * avgH, (1 - v) * avgH) + 0.5, 0, 1);
        if (ea <= 0) continue;

        const fu = clamp(u, 0, 0.99999) * cols, fv = clamp(v, 0, 0.99999) * rows;
        const ti = Math.floor(fu), tj = Math.floor(fv), tu = fu - ti, tv = fv - tj;
        const aa = first ? 0.01 : Math.max(Math.abs(fu - prevFu), Math.abs(fv - prevFv), 0.002);
        prevFu = fu; prevFv = fv; first = false;

        // textura (bilinear) con ligera variación por pieza
        const fx = tu * (S - 1), fy = tv * (S - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(S - 1, x0 + 1), y1 = Math.min(S - 1, y0 + 1), wx = fx - x0, wy = fy - y0;
        const i00 = (y0 * S + x0) * 4, i10 = (y0 * S + x1) * 4, i01 = (y1 * S + x0) * 4, i11 = (y1 * S + x1) * 4;
        const tvar = 0.965 + 0.07 * hash2(ti, tj);
        let r = ((T[i00] * (1 - wx) + T[i10] * wx) * (1 - wy) + (T[i01] * (1 - wx) + T[i11] * wx) * wy) * tvar;
        let g = ((T[i00 + 1] * (1 - wx) + T[i10 + 1] * wx) * (1 - wy) + (T[i01 + 1] * (1 - wx) + T[i11 + 1] * wx) * wy) * tvar;
        let b = ((T[i00 + 2] * (1 - wx) + T[i10 + 2] * wx) * (1 - wy) + (T[i01 + 2] * (1 - wx) + T[i11 + 2] * wx) * wy) * tvar;

        // junta/perfil + sombra de la junta
        const de = Math.min(tu, 1 - tu, tv, 1 - tv);
        const gm = 1 - sstep(gHalf - aa, gHalf + aa, de);
        if (ring > 0) { const sh = (1 - sstep(gHalf, gHalf + ring, de)) * (1 - gm) * 0.2; r *= 1 - sh; g *= 1 - sh; b *= 1 - sh; }
        r += (groutRgb[0] - r) * gm; g += (groutRgb[1] - g) * gm; b += (groutRgb[2] - b) * gm;

        // iluminación tomada de la foto
        const li = light.at(x, y);
        const shade = 1 + (clamp(light.soft[li] / ref, 0.35, 1.8) - 1) * 0.92;
        const edge = 1 - 0.12 * (1 - clamp(Math.min(u * avgW, (1 - u) * avgW, v * avgH, (1 - v) * avgH) / 16, 0, 1));
        const grain = (hash2(x, y) - 0.5) * 5;
        r = r * shade * edge + grain; g = g * shade * edge + grain; b = b * shade * edge + grain;

        const a = alpha * ea * (1 - light.mask[li]);
        const o = (y * iw + x) * 4;
        dst[o] = src[o] * (1 - a) + r * a; dst[o + 1] = src[o + 1] * (1 - a) + g * a; dst[o + 2] = src[o + 2] * (1 - a) + b * a;
      }
    }
    ctx.putImageData(img, ix, iy);

    const tx = ix + iw - 170, ty = iy + 16;
    ctx.fillStyle = 'rgba(15,23,42,0.88)'; roundRect(ctx, tx - 6, ty - 6, 152, 166, 8); ctx.fill();
    ctx.drawImage(cfg.cropCanvas, tx, ty, 140, 140);
    ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 12px system-ui'; ctx.fillText('MUESTRA AISLADA', tx + 14, ty + 153);

    $(`${k}-sim-output`).classList.remove('hidden');
    toast('Fotomontaje realista listo');
    return true;
  }

  function renderCatDecor() {
    const out = $('canvas-cat-final'), W = 1200, H = 900;
    out.width = W; out.height = H;
    const ctx = out.getContext('2d');
    const des = CATALOG.find((d) => d.id === state.selectedCatalog) || CATALOG[0];
    drawLetterhead(ctx, W, H, `DISEÑO DECORATIVO: ${des.name.toUpperCase()}`, des.desc);

    const ix = 28, iy = 126, iw = W - 56, ih = H - 190;
    if (state.sim.cat.bgImg) drawCover(ctx, state.sim.cat.bgImg, ix, iy, iw, ih, 12);
    else {
      ctx.save(); roundRect(ctx, ix, iy, iw, ih, 12); ctx.clip();
      const gr = ctx.createLinearGradient(0, iy, 0, iy + ih); gr.addColorStop(0, '#4b5563'); gr.addColorStop(1, '#1f2937');
      ctx.fillStyle = gr; ctx.fillRect(ix, iy, iw, ih); ctx.restore();
    }
    const pre = ctx.getImageData(ix, iy, iw, ih);
    const light = analyzeLighting(pre, iw, ih);

    const pts = state.sim.cat.quad.map((p) => ({ x: p.x * iw, y: p.y * ih }));
    const map = createHomographyMapper(pts[0], pts[1], pts[2], pts[3]);
    const ledHex = $('cat-led-color').value || '#ffd9a0', glow = parseInt($('cat-led-glow').value, 10) / 100;
    const mk = () => { const c = document.createElement('canvas'); c.width = iw; c.height = ih; return c; };
    const shadC = mk(), matC = mk(), ledC = mk();
    const sc = shadC.getContext('2d'), mc = matC.getContext('2d'), lc = ledC.getContext('2d');

    const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const tracePoly = (c, arr, dx = 0) => { arr.forEach(([u, v], i) => { const p = map(u, v); i ? c.lineTo(p.x + dx, p.y) : c.moveTo(p.x + dx, p.y); }); c.closePath(); };
    const trace = (c, polys, dx = 0) => { c.beginPath(); polys.forEach((arr) => tracePoly(c, arr, dx)); };
    const fillMat = (polys, color) => { trace(mc, polys); mc.fillStyle = color; mc.fill('evenodd'); };
    const castShadow = (polys, blur, dy, alpha) => {
      sc.save(); sc.shadowColor = `rgba(0,0,0,${alpha})`; sc.shadowBlur = blur; sc.shadowOffsetX = 10000; sc.shadowOffsetY = dy;
      sc.fillStyle = '#000'; trace(sc, polys, -10000); sc.fill('evenodd'); sc.restore();
    };
    const darken = (polys, alpha) => { trace(sc, polys); sc.fillStyle = `rgba(0,0,0,${alpha})`; sc.fill('evenodd'); };
    const ledLine = (polys, width, blur, alpha) => {
      lc.save(); lc.globalCompositeOperation = 'lighter'; lc.globalAlpha = clamp(alpha, 0, 1);
      lc.strokeStyle = ledHex; lc.shadowColor = ledHex; lc.shadowBlur = blur; lc.lineWidth = width; lc.lineJoin = 'round';
      trace(lc, polys); lc.stroke(); lc.restore();
    };
    const ledSeg = (a, b, width, blur, alpha) => {
      const p = map(a[0], a[1]), q = map(b[0], b[1]);
      lc.save(); lc.globalCompositeOperation = 'lighter'; lc.globalAlpha = clamp(alpha, 0, 1);
      lc.strokeStyle = ledHex; lc.shadowColor = ledHex; lc.shadowBlur = blur; lc.lineWidth = width; lc.lineCap = 'round';
      lc.beginPath(); lc.moveTo(p.x, p.y); lc.lineTo(q.x, q.y); lc.stroke(); lc.restore();
    };
    const spill = (polys, clipPolys, inside) => {
      lc.save();
      if (clipPolys) { trace(lc, clipPolys); lc.clip(); }
      [[64, 0.05], [38, 0.08], [20, 0.14]].forEach(([w, a]) => ledLine(polys, w, 0, a * glow * 1.6));
      lc.restore();
    };
    const lip = (polys, color, width) => { trace(mc, polys); mc.strokeStyle = color; mc.lineWidth = width; mc.stroke(); };
    const FULL = rect(0, 0, 1, 1);

    if (des.id === 'cajillo') {
      const fu = 0.075, fv = 0.16, inner = rect(fu, fv, 1 - fu, 1 - fv);
      darken([inner], 0.04);
      castShadow([FULL, inner], 22, 6, 0.38);
      fillMat([FULL, inner], '#f2f0eb'); lip([inner], '#cdc8bd', 2);
      const led = rect(fu + 0.008, fv + 0.014, 1 - fu - 0.008, 1 - fv - 0.014);
      spill([led], [inner]); ledLine([led], 3.5, 8 + 24 * glow, 1);
    } else if (des.id === 'isla') {
      const panel = rect(0.11, 0.15, 0.89, 0.85);
      castShadow([panel], 24, 9, 0.6);
      fillMat([panel], '#f3f1ec'); lip([panel], '#d2cdc3', 2);
      [[100, 0.04], [62, 0.07], [34, 0.12], [14, 0.25]].forEach(([w, a]) => ledLine([panel], w, 0, a * glow * 1.5));
      ledLine([panel], 3, 10 + 24 * glow, 1);
      lc.save(); lc.globalCompositeOperation = 'destination-out'; trace(lc, [rect(0.118, 0.158, 0.882, 0.842)]); lc.fill(); lc.restore();
    } else if (des.id === 'reticula') {
      const cols = 4, rows = 3, hu = 0.011, hv = 0.017, beams = [];
      for (let c = 0; c <= cols; c++) { const u = c / cols; beams.push(rect(Math.max(0, u - hu), 0, Math.min(1, u + hu), 1)); }
      for (let r = 0; r <= rows; r++) { const v = r / rows; beams.push(rect(0, Math.max(0, v - hv), 1, Math.min(1, v + hv))); }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cell = rect(c / cols + hu, r / rows + hv, (c + 1) / cols - hu, (r + 1) / rows - hv);
        darken([cell], 0.14);
        const led = rect(c / cols + hu + 0.014, r / rows + hv + 0.022, (c + 1) / cols - hu - 0.014, (r + 1) / rows - hv - 0.022);
        ledLine([led], 2.2, 8 + 12 * glow, 0.85);
      }
      beams.forEach((b) => castShadow([b], 10, 5, 0.55));
      beams.forEach((b) => fillMat([b], '#f1efea'));
    } else if (des.id === 'boveda') {
      const N = 96;
      castShadow([FULL], 26, 10, 0.55);
      for (let i = 0; i < N; i++) {
        const u0 = i / N, u1 = (i + 1) / N, val = 0.66 + 0.34 * Math.sin(Math.PI * (u0 + u1) / 2), c = Math.round(244 * val);
        fillMat([rect(Math.max(0, u0 - 0.002), 0, Math.min(1, u1 + 0.002), 1)], `rgb(${c},${c},${Math.max(0, c - 3)})`);
      }
      lip([FULL], '#bdb8ad', 2);
      [0.035, 0.965].forEach((v) => {
        [[70, 0.05], [40, 0.08], [20, 0.14]].forEach(([w, a]) => ledSeg([0.03, v], [0.97, v], w, 0, a * glow * 1.5));
        ledSeg([0.03, v], [0.97, v], 3, 8 + 22 * glow, 1);
      });
    } else {
      const n = 5;
      for (let k = 0; k < n; k++) {
        const v0 = k / n + 0.035, v1 = k / n + 0.15, bar = rect(0.03, v0, 0.97, v1);
        castShadow([bar], 12, 9, 0.62);
        const p0 = map(0.5, v0), p1 = map(0.5, v1), grd = mc.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        grd.addColorStop(0, '#d29957'); grd.addColorStop(0.5, '#b07638'); grd.addColorStop(1, '#7d4d25');
        trace(mc, [bar]); mc.fillStyle = grd; mc.fill();
        for (let j = 1; j < 6; j++) { const vv = v0 + (v1 - v0) * j / 6, a = map(0.03, vv), b = map(0.97, vv); mc.beginPath(); mc.moveTo(a.x, a.y); mc.lineTo(b.x, b.y); mc.strokeStyle = 'rgba(60,32,12,0.16)'; mc.lineWidth = 1; mc.stroke(); }
        const ha = map(0.03, v0 + 0.004), hb = map(0.97, v0 + 0.004); mc.beginPath(); mc.moveTo(ha.x, ha.y); mc.lineTo(hb.x, hb.y); mc.strokeStyle = 'rgba(255,230,190,0.35)'; mc.lineWidth = 1.5; mc.stroke();
        ledSeg([0.06, v1 + 0.016], [0.94, v1 + 0.016], 2, 6 + 10 * glow, 0.55);
      }
    }

    // composición final: sombras → material iluminado como tu foto → luz LED
    ctx.drawImage(shadC, ix, iy);
    const base = ctx.getImageData(ix, iy, iw, ih), bd = base.data;
    const md = mc.getImageData(0, 0, iw, ih).data;
    const refHi = Math.max(20, quadAverageLight(light, map, iw, ih) * 1.12);
    for (let y = 0, i = 0; y < ih; y++) for (let x = 0; x < iw; x++, i += 4) {
      const a0 = md[i + 3]; if (!a0) continue;
      const li = light.at(x, y), sh = clamp(light.soft[li] / refHi, 0.3, 1);
      const a = (a0 / 255) * (1 - light.mask[li]);
      bd[i] = bd[i] * (1 - a) + md[i] * sh * a; bd[i + 1] = bd[i + 1] * (1 - a) + md[i + 1] * sh * a; bd[i + 2] = bd[i + 2] * (1 - a) + md[i + 2] * sh * a;
    }
    ctx.putImageData(base, ix, iy);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp(0.4 + 0.6 * glow, 0, 1);
    ctx.drawImage(ledC, ix, iy); ctx.restore();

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
     7. MÓDULO 3: MUROS, BOQUILLAS, COLUMNAS Y FOTO CALIBRADA (SHOELACE)
     ========================================================================== */
  function recalcMuros() {
    const crit = document.querySelector('input[name="muro-criterio"]:checked').value;
    const sumCols = $('col-sumar-acabado').checked;
    const bruta = state.murosItems.reduce((a, m) => a + m.area, 0);
    const vanosA = state.vanosItems.reduce((a, v) => a + v.areaTotal, 0);
    const mlBoq = state.vanosItems.reduce((a, v) => a + v.boquillaTotal, 0);
    const colA = state.colsItems.reduce((a, c) => a + c.areaLateral, 0);
    const colV = state.colsItems.reduce((a, c) => a + c.volumen, 0);
    const colAr = state.colsItems.reduce((a, c) => a + c.aristasMl, 0);
    const desc = crit === 'descontar' ? vanosA : 0;
    const neta = Math.max(0, bruta - desc) + (sumCols ? colA : 0);
    const r = {
      type: 'muros', timestamp: Date.now(), criterio: crit, sumarCols: sumCols,
      areaBrutaMuros: bruta, areaDescontada: desc, areaCols: colA, volCols: colV,
      mlBoquillas: mlBoq, totalEsquinerosMl: mlBoq + colAr,
      piezasEsquinero: Math.ceil((mlBoq + colAr) / 2.44), areaTotalAcabados: neta,
      litrosPintura: Math.ceil((neta * 2) / 9), bultosYeso: Math.ceil(neta / 10),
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
    $('muros-yields').innerHTML = `<ul>
      <li>Pintura (2 manos): <strong>~${r.litrosPintura} L</strong> (${fmt(r.litrosPintura * 0.264, 1)} gal)</li>
      <li>Yeso / Pasta (40 kg): <strong>~${r.bultosYeso} bultos</strong></li>
      <li>Esquineros (2.44 m / 8'): <strong>${dispLen(r.totalEsquinerosMl)}</strong> (~${r.piezasEsquinero} pzas)</li>
    </ul>`;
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
    if (cp.refPts.length === 2) { x.strokeStyle = '#06B6D4'; x.lineWidth = 4; x.beginPath(); x.moveTo(cp.refPts[0].x, cp.refPts[0].y); x.lineTo(cp.refPts[1].x, cp.refPts[1].y); x.stroke(); }
    cp.refPts.forEach((p, idx) => { x.fillStyle = '#06B6D4'; x.beginPath(); x.arc(p.x, p.y, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0F172A'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillText(`R${idx + 1}`, p.x, p.y + 4); });
    if (cp.wallPts.length) {
      x.strokeStyle = '#F59E0B'; x.lineWidth = 4; x.beginPath(); cp.wallPts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y));
      if (cp.wallPts.length === 4) { x.closePath(); x.fillStyle = 'rgba(245,158,11,0.22)'; x.fill(); }
      x.stroke();
      cp.wallPts.forEach((p, idx) => { x.fillStyle = '#F59E0B'; x.beginPath(); x.arc(p.x, p.y, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = '#0F172A'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillText(String(idx + 1), p.x, p.y + 4); });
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
      title = 'Consejos: Descuadre y Colocación de Piso';
      body = `<h4>Reglas de oro en piso</h4><ul><li>Nunca arranques pegando contra un muro chueco; corre tu <strong>Hilo Maestro</strong> a 90° en la zona más visible.</li><li>Para porcelanato 60×60 cm (24"×24") o duela, usa doble encolado (en firme y espalda de pieza) y niveladores.</li><li>Paso a paso aprendiz: 1) Barre y humedece firme. 2) Presenta en seco. 3) Peina adhesivo en un solo sentido con llana dentada.</li></ul>`;
    } else if (v === 'view-plafon' && (sub === 'plafon-sim' || sub === 'plafon-cat')) {
      title = 'Consejos: Simulación y Catálogo de Plafón';
      body = `<h4>Integración visual en techo</h4><ul><li>Arrastra las 4 esquinas siguiendo la línea real de las trabes o muros superiores.</li><li>Usa tonos LED cálidos (3000K) en recámaras o salas y luz neutra (4500K) en cocinas y oficinas.</li></ul>`;
    } else if (v === 'view-plafon') {
      title = 'Consejos: Falso Plafón y Tablaroca';
      body = `<h4>Control Anti-Cuchillas y Niveles</h4><ul><li>Evita recortes perimetrales menores a 15 cm (6") desplazando medio módulo desde el Eje Maestro.</li><li>Traza primero el perímetro con nivel láser o manguera antes de fijar ángulos perimetrales.</li><li>Cuatrapea las juntas de tablaroca para evitar fisuras en el encintado con Redimix.</li></ul>`;
    } else if (v === 'view-muros' && sub === 'muros-foto') {
      title = 'Consejos: Foto Calibrada de Muro';
      body = `<h4>Máxima precisión fotográfica</h4><ul><li>Toma la foto lo más frontal posible al muro (sin inclinación lateral).</li><li>Coloca la referencia (hoja carta o flexómetro) pegada al mismo plano de la pared.</li></ul>`;
    } else if (v === 'view-muros') {
      title = 'Consejos: Muros, Boquillas y Columnas';
      body = `<h4>Acuerdo de obra y precisión</h4><ul><li>Define con tu cliente si el presupuesto es <strong>descontando vanos</strong> o <strong>parejo</strong> antes de empezar.</li><li>Refuerza esquinas de vanos y columnas cuadradas con esquinero metálico o plástico.</li></ul>`;
    } else if (v === 'view-historial') {
      title = 'Consejos: Historial y Reportes';
      body = `<h4>Ahorra tiempo en cuartos repetitivos</h4><ul><li>Usa el botón <strong>Duplicar</strong> en cuartos tipo o departamentos iguales para no capturar todo desde cero.</li></ul>`;
    } else {
      title = 'Consejos Rápidos — 90 Grados';
      body = `<h4>Guía rápida de uso</h4><ul><li>Mide los 4 lados y las 2 diagonales en cruz para conocer el descuadre real antes de comprar material.</li><li>Usa el botón <strong>m/cm ↔ ft/in</strong> si trabajas con pulgadas o formatos estadounidenses.</li><li>Con internet, toca <strong>IA de Obra</strong> arriba a la derecha para consultar dudas técnicas.</li></ul>`;
    }

    $('tips-title').textContent = title;
    $('tips-content').innerHTML = `${crit ? `<div class="status-banner status-crit">Alerta reciente: Se registró un descuadre de ${dispSmall(crit.descuadreMaxCm, 1)} en "${esc(crit.title)}". Prevé 15% de merma.</div>` : ''}${body}`;
    $('tips-modal').classList.remove('hidden');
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
    el.querySelectorAll('[data-rpt]').forEach((b) => { b.onclick = () => { state.activeReport = state.history[+b.dataset.rpt].result; $('client-prompt-modal').classList.remove('hidden'); }; });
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
    let rows = '', diag = '', dict = '', wa = `*INFORME TÉCNICO 90 GRADOS*\nFolio: ${folio}\nFecha: ${fecha}\n`;
    if (cli) wa += `Cliente: ${cli}\n`;
    if (esp) wa += `Espacio: ${esp}\n`;

    if (r.type === 'piso') {
      diag = renderRoomSVG(r.geom, { light: true, tileW: r.tile.w / 100, tileL: r.tile.l / 100, mode: 'piso' });
      rows = `<tr><th>Concepto</th><th>Resultado</th></tr>
        <tr><td>Superficie real</td><td><strong>${dispArea(r.geom.area)}</strong></td></tr>
        <tr><td>Descuadre máximo</td><td><strong>${dispSmall(r.geom.descuadreMaxCm, 1)}</strong> — ${esc(r.geom.status.label)}</td></tr>
        <tr><td>Formato y merma (${r.mermaPct}%)</td><td>${esc(r.tile.name)} | ${r.piezas} pzas (${r.cajas} cajas)</td></tr>
        <tr><td>Zoclo y adhesivo</td><td>Zoclo: ${dispLen(r.zocloMl)} | Adhesivo: ${r.sacos} sacos (20 kg) | Llana: ${esc(r.tile.llana)}</td></tr>`;
      dict = `Superficie evaluada de ${dispArea(r.geom.area)} con descuadre máximo de ${dispSmall(r.geom.descuadreMaxCm, 1)}. Trazar Hilo Maestro y aplicar ${r.mermaPct}% de merma.`;
      wa += `\n• Área: ${dispArea(r.geom.area)}\n• Descuadre: ${dispSmall(r.geom.descuadreMaxCm, 1)}\n• Material: ${r.piezas} pzas (${r.cajas} cajas)\n• Zoclo: ${dispLen(r.zocloMl)} | Adhesivo: ${r.sacos} sacos`;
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
        <tr><td>Boquillas y esquineros</td><td>Boquillas: ${dispLen(r.mlBoquillas)} | Total esquineros: ${dispLen(r.totalEsquinerosMl)} (~${r.piezasEsquinero} pzas)</td></tr>
        <tr><td>Columnas</td><td>Área lateral: ${dispArea(r.areaCols)} | Concreto: ${dispVol(r.volCols)}</td></tr>`;
      dict = `Cuantificación de ${dispArea(r.areaTotalAcabados)} netos, ${dispLen(r.mlBoquillas)} de boquillas y ${dispVol(r.volCols)} de concreto en columnas.`;
      wa += `\n• Muros netos: ${dispArea(r.areaTotalAcabados)}\n• Boquillas: ${dispLen(r.mlBoquillas)}\n• Concreto cols.: ${dispVol(r.volCols)}`;
    }
    state.waText = wa;
    $('report-sheet').innerHTML = `
      <header class="rpt-header">
        <div class="rpt-brand"><div style="width:52px;height:52px;">${getLogoSVG(52)}</div><div><h1>${esc(emp)}</h1><p><strong>Profesional:</strong> ${esc(prof)}</p><p><strong>Tel:</strong> ${esc(tel)}</p></div></div>
        <div class="rpt-meta"><p><strong>FOLIO:</strong> ${folio}</p><p><strong>FECHA:</strong> ${fecha}</p></div>
      </header>
      <section class="rpt-client-box"><div><strong>Cliente:</strong> ${esc(cli || 'General')}</div><div><strong>Espacio:</strong> ${esc(esp || 'Área de obra')}</div></section>
      <section class="rpt-diagram">${diag}</section>
      <table class="rpt-table">${rows}</table>
      <section class="rpt-dictamen"><strong>Dictamen Técnico:</strong> ${esc(dict)}</section>
      <footer class="rpt-footer">Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra</footer>`;
    $('report-modal').classList.remove('hidden');
  }

  /* ==========================================================================
     9. NAVEGACIÓN, EVENTOS Y ARRANQUE
     ========================================================================== */
  function navTo(viewId) {
    state.currentView = viewId;
    document.querySelectorAll('.module-view').forEach((v) => v.classList.toggle('active', v.id === viewId));
    const activeBtn = document.querySelector(`#${viewId} .subtab-btn.active`);
    state.currentSubtab = activeBtn ? activeBtn.dataset.subtab : '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchSubtab(group, panelId) {
    state.currentSubtab = panelId;
    const bar = document.querySelector(`.subtab-bar[data-group="${group}"]`);
    if (!bar) return;
    bar.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.subtab === panelId));
    bar.parentElement.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === panelId));
  }

  function enterApp() {
    $('splash-screen').classList.add('hidden');
    $('onboarding-screen').classList.add('hidden');
    $('lock-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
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
    $('btn-open-ai').onclick = () => { renderChatLog(); $('ai-modal').classList.remove('hidden'); };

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
    $('btn-piso-report').onclick = () => { state.activeReport = state.lastPiso; $('client-prompt-modal').classList.remove('hidden'); };
    $('btn-calc-plafon').onclick = () => calculatePlafon(true);
    $('btn-plafon-report').onclick = () => { state.activeReport = state.lastPlafon; $('client-prompt-modal').classList.remove('hidden'); };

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
      state.activeReport = state.lastMuros; $('client-prompt-modal').classList.remove('hidden');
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
      state.activeReport = rptCopy; $('client-prompt-modal').classList.remove('hidden');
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
      $('info-modal-body').innerHTML = `<p>Todos tus membretes, medidas, presupuestos y fotos permanecen <strong>únicamente en tu teléfono</strong>.</p><ul><li><strong>Sin internet:</strong> Ningún dato sale del dispositivo.</li><li><strong>Con internet:</strong> Solo si tú pulsas \"IA de Obra\" o \"Revisar con IA\", se envía esa consulta/imagen a Google Gemini (o al proveedor que configures).</li><li><strong>Plan gratis de Gemini:</strong> Google puede usar lo que envías para mejorar sus productos. No envíes datos ni fotos privadas de clientes.</li></ul>`;
      $('info-modal').classList.remove('hidden');
    };
    $('btn-open-install').onclick = () => {
      $('info-modal-title').textContent = 'Instalación y Empaquetado';
      $('info-modal-body').innerHTML = `<ul><li><strong>Android Chrome:</strong> Menú ⋮ → Instalar aplicación.</li><li><strong>iOS Safari:</strong> Compartir → Agregar a inicio.</li><li><strong>Huawei:</strong> Menú → Agregar a pantalla de inicio.</li><li><strong>APK / IPA:</strong> Descarga <code>icon-192.png</code> e <code>icon-512.png</code> y empaqueta con PWABuilder o Capacitor.</li></ul>`;
      $('info-modal').classList.remove('hidden');
    };

    $('btn-clear-history').onclick = () => { state.history = []; writeLS(KEYS.HISTORY, []); renderHistory(); };
    $('client-prompt-form').onsubmit = (e) => { e.preventDefault(); $('client-prompt-modal').classList.add('hidden'); renderReport($('rpt-cliente').value.trim(), $('rpt-espacio').value.trim()); };
    $('btn-print-pdf').onclick = () => window.print();
    $('btn-share-wa').onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent(state.waText)}`, '_blank', 'noopener');
    document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => $(b.dataset.close).classList.add('hidden'); });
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
      else if (!ob) { $('splash-screen').classList.add('hidden'); $('onboarding-screen').classList.remove('hidden'); }
      else enterApp();
    }, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
