/* ============================================================================
 90 Grados — Precisión en obra (Online + Offline-First, es-MX)
 Modificado:
 - Rendimiento real de Pasta Redimix en Plafón (/55 m²) y Muro Tablaroca (/60 m²)
 - Botón "Precios" superior que abre Modal igual que Trabajos Especiales
 - Botones de guardado rápido (disquete) y borrado rápido (×) en cada precio
 - Fix: sincronización del selector de temas (.theme-card active) con el tema activo
 ============================================================================ */
(() => {
 'use strict';

 const KEYS = {
  PROFILE: '90g_profile_beta_v1',
  ONBOARDED: '90g_onboarded_beta_v1',
  THEME: '90g_theme_beta_v1',
  THEME_GLOBAL: '90g_theme',
  UNITS: '90g_units_beta_v1',
  SECURITY: '90g_security_beta_v1',
  HISTORY: '90g_history_beta_v1',
  AI: '90g_ai_cfg_beta_v1',
  CHAT: '90g_ai_chat_beta_v1',
  ENTORTADO: '90g_entortado_custom_v1',
  MODULE_PRICES: '90g_module_prices_v1'
 };

 const SUPPORT_WHATSAPP = '5216691557770';
 const SUPPORT_EMAIL = 'diegormd1982@gmail.com';

 const FT_PER_M = 3.28084;
 const FT2_PER_M2 = 10.7639;
 const IN_PER_CM = 0.3937;
 const YD3_PER_M3 = 1.30795;

 const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];
 const AI_REFUSAL = 'Soy el asistente técnico de 90 Grados. Solo puedo ayudarte con dudas sobre colocación de pisos, plafones, tablaroca, muros, albañilería y el uso de esta aplicación.';

 const AI_SYSTEM_PROMPT = `Eres el asistente técnico oficial de "90 Grados — Precisión en obra" (México).
REGLA ESTRICTA DE DOMINIO: Responde ÚNICAMENTE sobre colocación de pisos (vitropiso, porcelanato, duela, entortado, adhesivos, llanas, boquillas, zoclo, descuadres), falsos plafones y muros de tablaroca (canal listón, postes, retícula 61x61, anti-cuchillas, redimix, spots y luminarias), muros/albañilería (yeso, mortero, estuco, pintura, impermeabilizante, vanos, columnas, plomada), trabajos especiales de acabados, guías paso a paso para aprendices o cómo usar la app 90 Grados.
Si el usuario pregunta CUALQUIER tema ajeno a la construcción o a esta app, niégate amablemente respondiendo EXACTAMENTE:
"${AI_REFUSAL}"`;

 const LUM_CATALOG = {
  spot_empotrable: { name: 'Spot sencillo empotrable', short: 'Spot emp.' },
  lampara_colgante: { name: 'Lámpara decorativa / colgante', short: 'Colgante' },
  lampara_sobreponer: { name: 'Lámpara sencilla de sobreponer', short: 'Sobreponer' },
  cubo_lineal: { name: 'Cubos / lámparas lineales o candelabros', short: 'Cubo/Lineal' },
  cubo_decorativo: { name: 'Cubos decorativos', short: 'Cubo deco.' },
  lineal_salon: { name: 'Lámpara lineal para salón', short: 'Lineal salón' },
  candelabro_salon: { name: 'Candelabro decorativo', short: 'Candelabro' }
 };

 const state = {
  currentView: 'view-home',
  currentSubtab: '',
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
  plafLumType: 'spot_empotrable',
  espLumType: 'cubo_decorativo',
  lastPiso: null,
  lastPlafon: null,
  lastTablarocaMuro: null,
  lastMuros: null,
  lastEspeciales: null,
  activeReport: null,
  activeCostSummary: null,
  waText: '',
  murosItems: [],
  vanosItems: [],
  colsItems: [],
  modulePrices: {},
  calibPhoto: { img: null, refPts: [], wallPts: [], lastResult: null },
  icons: { png192: '', png512: '' }
 };

 const $ = (id) => document.getElementById(id);
 const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
 const fmt = (n, d = 2) => Number(n || 0).toFixed(d);
 const fmtMoney = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
 const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

 function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2600);
 }

 function readLS(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
 function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Memoria local llena'); } }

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
   'muro-largo', 'muro-alto', 'muro-alto-gen',
   'muro-l-frente', 'muro-a-frente', 'muro-l-fondo', 'muro-a-fondo',
   'muro-l-izq', 'muro-a-izq', 'muro-l-der', 'muro-a-der',
   'vano-ancho', 'vano-alto', 'col-alto', 'col-lado-a', 'col-lado-b', 'col-diametro', 'ref-meters',
   'esp-muro-largo', 'esp-muro-alto', 'esp-medio-largo', 'esp-medio-alto',
   'esp-techo-largo', 'esp-techo-ancho', 'esp-col-alto', 'esp-col-a', 'esp-col-b', 'esp-col-d',
   'esp-piso-largo', 'esp-piso-ancho', 'esp-tapete-largo', 'esp-tapete-ancho'
  ].forEach((id) => convertInputValue(id, lenF));
  ['piso-custom-w', 'piso-custom-l', 'piso-desnivel', 'tr-muro-descuadre', 'esp-cenefa-cm'].forEach((id) => convertInputValue(id, smF));
  convertInputValue('piso-caja-m2', arF);

  state.units = newUnit;
  writeLS(KEYS.UNITS, newUnit);
  syncUnitLabels();
  if (state.lastPiso) calculatePiso(false);
  if (state.lastPlafon) calculatePlafon(false);
  if (state.lastTablarocaMuro) calculateTablarocaMuro(false);
  if (state.lastEspeciales) calculateEspeciales(false);
  updateMuroCuartoPreview();
  recalcMuros();
  updateCalibStatus();
  toast(toImp ? 'Unidades: Imperial (ft / in)' : 'Unidades: Métrico (m / cm)');
 }

 function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
 }

 function initIcons() {
  const makePng = (sz) => {
   const c = document.createElement('canvas'); c.width = sz; c.height = sz;
   const ctx = c.getContext('2d');
   ctx.fillStyle = '#0B1220'; roundRect(ctx, 0, 0, sz, sz, sz * 0.18); ctx.fill();
   ctx.strokeStyle = '#D4AF37'; ctx.lineWidth = sz * 0.08;
   ctx.beginPath(); ctx.moveTo(sz * 0.2, sz * 0.2); ctx.lineTo(sz * 0.2, sz * 0.8); ctx.lineTo(sz * 0.8, sz * 0.8); ctx.stroke();
   ctx.fillStyle = '#FDE68A'; ctx.font = `900 ${Math.round(sz * 0.22)}px system-ui, Arial, sans-serif`;
   ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
   ctx.fillText('90°', sz * 0.56, sz * 0.52);
   return c.toDataURL('image/png');
  };
  state.icons.png192 = makePng(192);
  state.icons.png512 = makePng(512);
 }

 function downloadDataUrl(url, name) {
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); toast(`Descargado: ${name}`);
 }

 function getThemeSceneSVG(theme, slotIdx) {
  const idx = clamp(slotIdx, 0, 7);
  const palettes = {
   ingenieria: { primary: '#D4AF37', secondary: '#64A6BD', grid: '#1E293B', tag: 'ING · 0' + (idx + 1) },
   albanileria: { primary: '#F97316', secondary: '#FACC15', grid: '#2B1F19', tag: 'OBRA · 0' + (idx + 1) },
   tablaroca: { primary: '#38BDF8', secondary: '#F59E0B', grid: '#162438', tag: 'TAB · 0' + (idx + 1) },
   piso: { primary: '#10B981', secondary: '#F59E0B', grid: '#182433', tag: 'PISO · 0' + (idx + 1) }
  };
  const p = palettes[theme] || palettes.ingenieria;
  const compositions = [
   `<rect x="90" y="95" width="620" height="410" rx="12" stroke="${p.grid}" stroke-width="2"/><path d="M150 430 V160 H420" stroke="${p.primary}" stroke-width="5"/><path d="M150 370 A60 60 0 0 1 210 430" stroke="${p.secondary}" stroke-width="3" stroke-dasharray="6 4"/><circle cx="540" cy="270" r="95" stroke="${p.secondary}" stroke-width="1.8" stroke-dasharray="5 5"/>`,
   `<polygon points="400,150 700,300 400,450 100,300" stroke="${p.primary}" stroke-width="2.5"/><line x1="250" y1="225" x2="550" y2="375" stroke="${p.secondary}" stroke-width="2"/><line x1="550" y1="225" x2="250" y2="375" stroke="${p.secondary}" stroke-width="2"/><line x1="120" y1="490" x2="680" y2="490" stroke="${p.primary}" stroke-width="3.5" stroke-dasharray="12 6"/>`,
   `<g stroke="${p.secondary}" stroke-width="1.6"><path d="M120 130H680M120 210H680M120 290H680M120 370H680"/><path d="M210 130V450M330 130V450M450 130V450M570 130V450"/></g><rect x="120" y="405" width="560" height="48" stroke="${p.primary}" stroke-width="3"/>`,
   `<rect x="110" y="130" width="360" height="330" stroke="${p.primary}" stroke-width="2.5"/><rect x="195" y="205" width="110" height="125" stroke="${p.secondary}" stroke-width="2.5" stroke-dasharray="6 4"/><rect x="530" y="130" width="75" height="330" stroke="${p.primary}" stroke-width="2.5"/><circle cx="665" cy="295" r="42" stroke="${p.secondary}" stroke-width="2.5"/>`,
   `<rect x="170" y="100" width="240" height="340" rx="10" stroke="${p.primary}" stroke-width="2.4"/><rect x="230" y="145" width="240" height="340" rx="10" fill="${p.grid}" stroke="${p.secondary}" stroke-width="2.4"/><line x1="265" y1="210" x2="435" y2="210" stroke="${p.primary}" stroke-width="3"/>`,
   `<circle cx="310" cy="290" r="95" stroke="${p.primary}" stroke-width="3" stroke-dasharray="18 10"/><circle cx="310" cy="290" r="52" stroke="${p.secondary}" stroke-width="2.2"/><circle cx="495" cy="210" r="62" stroke="${p.secondary}" stroke-width="2.6" stroke-dasharray="14 8"/>`,
   `<circle cx="400" cy="235" r="82" stroke="${p.primary}" stroke-width="3"/><path d="M365 305 H435 L422 350 H378 Z" stroke="${p.secondary}" stroke-width="2.5"/><line x1="400" y1="90" x2="400" y2="125" stroke="${p.primary}" stroke-width="3"/>`,
   `<circle cx="240" cy="210" r="24" stroke="${p.secondary}" stroke-width="2.5"/><circle cx="400" cy="155" r="30" stroke="${p.primary}" stroke-width="3"/><circle cx="560" cy="210" r="24" stroke="${p.secondary}" stroke-width="2.5"/><line x1="264" y1="210" x2="370" y2="162" stroke="${p.secondary}" stroke-width="1.8"/><line x1="430" y1="162" x2="536" y2="210" stroke="${p.primary}" stroke-width="1.8"/>`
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
  if (state.currentView === 'view-especiales') return 2;
  if (state.currentView === 'view-historial') return 4;
  if (state.currentView === 'view-ajustes') return 5;
  return 0;
 }

 function refreshSceneBackground() {
  const layer = $('theme-bg-layer');
  if (layer) layer.innerHTML = getThemeSceneSVG(state.theme, resolveSceneSlot());
 }

 function syncThemeSelectorUI(theme) {
  document.querySelectorAll('#theme-selector .theme-card, .theme-card[data-theme], [data-90g-set-theme]').forEach((b) => {
   const t = b.dataset.theme || b.getAttribute('data-90g-set-theme');
   b.classList.toggle('active', t === theme);
   b.setAttribute('aria-pressed', t === theme ? 'true' : 'false');
  });
 }

 function applyTheme(t) {
  const valid = ['ingenieria', 'albanileria', 'tablaroca', 'piso'];
  state.theme = valid.includes(t) ? t : 'ingenieria';
  document.body.className = `theme-${state.theme}`;
  document.documentElement.setAttribute('data-90g-theme', state.theme);
  syncThemeSelectorUI(state.theme);
  writeLS(KEYS.THEME, state.theme);
  try { localStorage.setItem(KEYS.THEME_GLOBAL, state.theme); } catch {}
  refreshSceneBackground();
 }

 function updateNetworkUI() {
  const online = navigator.onLine;
  document.querySelectorAll('.ai-only').forEach((el) => el.classList.toggle('hidden', !online));
  if ($('offline-pill')) $('offline-pill').classList.toggle('hidden', online);
 }

 function isConstructionDomain(q) {
  const lower = q.toLowerCase();
  const blocked = ['presidente', 'elecciones', 'política', 'fútbol', 'partido de', 'champions', 'receta', 'cocina', 'chiste', 'novela', 'horóscopo', 'cripto', 'bitcoin', 'javascript', 'python', 'película', 'canción'];
  return !blocked.some((w) => lower.includes(w));
 }

 function renderChatLog() {
  const log = $('ai-chat-log');
  if (!log) return;
  if (!state.chat.length) {
   log.innerHTML = `<div class="chat-msg ai">Hola, soy el Asistente Técnico de 90 Grados. Pregúntame sobre pisos, entortado, adhesivos, llanas, plafones, spots y luminarias, muros de tablaroca, yeso, mortero, estuco, pintura, impermeabilizante, trabajos especiales o cómo usar cualquier herramienta de la app.</div>`;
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
    try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw new Error('No se pudo conectar con Gemini. Revisa tu internet.'); }
    if (res.ok) {
     const data = await res.json();
     const cp = data?.candidates?.[0]?.content?.parts || [];
     const text = cp.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n').trim();
     if (text) return { text, image: null };
     lastMsg = 'Gemini no devolvió texto. Intenta de nuevo.';
     continue;
    }
    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch {}
    if (/API key/i.test(detail) || res.status === 401) throw new Error('API Key inválida.');
    if (res.status === 403) throw new Error('Gemini rechazó la clave (403).');
    if (res.status === 429) { lastMsg = 'Límite gratis de Gemini alcanzado.'; continue; }
    if (res.status === 404 || (res.status === 400 && /model/i.test(detail))) { lastMsg = 'Modelo de Gemini no disponible.'; continue; }
    throw new Error(`Error Gemini (${res.status}).`);
   }
   throw new Error(lastMsg);
  }
  const endpoint = provider === 'custom' && customUrl ? customUrl : 'https://api.openai.com/v1/chat/completions';
  const messages = [{ role: 'system', content: AI_SYSTEM_PROMPT }, ...past.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })), { role: 'user', content: prompt }];
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ model: 'gpt-4o-mini', messages, temperature: 0.3 }) });
  if (!res.ok) throw new Error(`Error IA (${res.status}).`);
  const data = await res.json();
  return { text: data?.choices?.[0]?.message?.content || 'Sin respuesta.', image: null };
 }

 /* =========================================================================
  * MÓDULO 1: PISO
  * ========================================================================= */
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

  const precioEl = $('piso-entortado-precio-m2');
  const recargoEl = $('piso-entortado-recargo-cm');
  const precioRaw = precioEl ? precioEl.value.trim() : '';
  const recargoRaw = recargoEl ? recargoEl.value.trim() : '';
  const entFallback = getModulePriceValue('piso', 'entortado');
  const precioM2 = precioRaw !== '' ? Math.max(0, parseFloat(precioRaw) || 0) : (entFallback !== '' ? Math.max(0, parseFloat(entFallback) || 0) : 0);
  const recargoCm = recargoRaw !== '' ? Math.max(0, parseFloat(recargoRaw) || 0) : 0;
  const espesorPromedioM = desnivelCm > 0 ? Math.max(0.025, (desnivelCm / 2 + 1.5) / 100) : 0;
  const volEntortadoM3 = geom.area * espesorPromedioM;
  const hasEntPrice = precioRaw !== '' || recargoRaw !== '' || entFallback !== '';
  const presupuestoEntortado = (desnivelCm > 0 && hasEntPrice) ? geom.area * (precioM2 + desnivelCm * recargoCm) : 0;

  const r = {
   type: 'piso', timestamp: Date.now(), geom, tile,
   mermaPct: Math.round(geom.status.merma * 100), areaMerma, piezas, m2Caja, cajas,
   puertasM, zocloMl, desnivelCm, sacos,
   precioM2, recargoCm, hasEntPrice, espesorPromedioM, volEntortadoM3, presupuestoEntortado
  };
  state.lastPiso = r;
  $('piso-results-wrap').classList.remove('hidden');
  $('piso-alert-box').className = `status-banner status-${geom.status.level}`;
  $('piso-alert-box').textContent = `${geom.status.label} (${dispSmall(geom.descuadreMaxCm, 1)}) — Merma ${r.mermaPct}% | Crítica: ${geom.criticalCorner.name} (${fmt(geom.criticalCorner.angleDeg, 1)}°)`;
  const entValTxt = desnivelCm <= 0 ? 'No requiere' : (hasEntPrice ? fmtMoney(presupuestoEntortado) : 'Captura precio');
  $('piso-metrics-grid').innerHTML = `
   <div class="metric-item highlight"><span class="m-label">Área Real</span><span class="m-val">${dispArea(geom.area)}</span></div>
   <div class="metric-item ${geom.descuadreMaxCm > 3 ? 'danger' : ''}"><span class="m-label">Descuadre Máx.</span><span class="m-val">${dispSmall(geom.descuadreMaxCm, 1)}</span></div>
   <div class="metric-item highlight"><span class="m-label">Piezas (${r.mermaPct}%)</span><span class="m-val">${piezas} pzas</span></div>
   <div class="metric-item"><span class="m-label">Cajas (${dispArea(m2Caja)})</span><span class="m-val">${cajas} cajas</span></div>
   <div class="metric-item"><span class="m-label">Zoclo</span><span class="m-val">${dispLen(zocloMl)}</span></div>
   <div class="metric-item"><span class="m-label">Adhesivo 20kg</span><span class="m-val">${sacos} sacos</span></div>
   <div class="metric-item ${desnivelCm > 0 ? 'highlight' : ''}"><span class="m-label">Entortado (${dispSmall(desnivelCm, 1)})</span><span class="m-val">${entValTxt}</span></div>
   <div class="metric-item"><span class="m-label">Vol. Entortado</span><span class="m-val">${desnivelCm > 0 ? dispVol(volEntortadoM3) : dispVol(0)}</span></div>
  `;
  $('piso-extra-notes').innerHTML = `
   <p><strong>Llana dentada:</strong> ${esc(tile.llana)} · <strong>Formato:</strong> ${esc(tile.name)}</p>
   <p><strong>Presupuesto de entortado:</strong> ${desnivelCm > 0
    ? (hasEntPrice
     ? `Estimado de <strong>${fmtMoney(presupuestoEntortado)}</strong> para ${dispArea(geom.area)} con desnivel de ${dispSmall(desnivelCm, 1)} (espesor prom. ${dispSmall(espesorPromedioM * 100, 1)}, volumen ${dispVol(volEntortadoM3)}).`
     : `Desnivel de ${dispSmall(desnivelCm, 1)} (volumen ${dispVol(volEntortadoM3)}). Captura el precio de entortado en el botón Precios superior.`)
    : 'Sin desnivel capturado en el piso; no se requiere presupuesto de entortado.'}</p>
  `;
  if (save) {
   pushHistory({
    id: `H-${Date.now()}`, module: 'piso',
    title: `Piso ${dispArea(geom.area)} (${tile.name})`,
    summary: `Descuadre ${dispSmall(geom.descuadreMaxCm, 1)} | ${piezas} pzas${desnivelCm > 0 && hasEntPrice ? ` | Entortado ${fmtMoney(presupuestoEntortado)}` : ''}`,
    descuadreMaxCm: geom.descuadreMaxCm,
    inputs: { f, c, i, d, d1, d2, fmtVal: $('piso-formato').value, cw: tile.w, cl: tile.l, cajaM2: cajaIn > 0 ? m2Caja : '', puertasM: puertasM || '', desnivelCm: desnivelCm || '', precioRaw, recargoRaw },
    result: r
   });
  }
 }

 /* =========================================================================
  * MÓDULO 2: FALSO PLAFÓN Y MUROS DE TABLAROCA (RENDIMIENTOS CORREGIDOS)
  * ========================================================================= */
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

  const sis = 'tablaroca', bast = parseFloat($('plaf-bastidor').value) || 0.61;
  const aw = (f + c) / 2, al = (i + d) / 2, areaM = geom.area * (1 + geom.status.merma);
  const spotCount = Math.max(0, Math.min(64, parseInt($('plaf-spot-cantidad')?.value || '0', 10) || 0));
  const lamparaCount = Math.max(0, Math.min(64, parseInt($('plaf-lampara-cantidad')?.value || '0', 10) || 0));
  const lumCount = spotCount + lamparaCount;
  const lumType = state.plafLumType || (spotCount > 0 ? 'spot_empotrable' : 'lampara_colgante');
  const lumInfo = LUM_CATALOG[lumType] || LUM_CATALOG.spot_empotrable;

  const ac = { x: antiCuchillas(aw, 1.22), y: antiCuchillas(al, 2.44) };
  const hojas = Math.ceil(areaM / 2.9768);
  const canalesListon = Math.ceil((aw * (Math.floor(al / bast) + 1)) / 3.05);
  const postesColgantes = Math.ceil(geom.perimetro / 2.44) + Math.ceil((aw / 1.22) * (al / 1.22));
  const cintaRollos = Math.max(1, Math.ceil((geom.area * 1.4) / 75));
  const pastaCubetas = Math.max(1, Math.ceil(geom.area / 55));
  const tornillosPlaca = hojas * 34;
  const tornillosEst = Math.ceil(geom.area * 16);
  const qtyLbl = 'Hojas 1.22×2.44 (4\'×8\')', qtyVal = `${hojas} hojas`;
  const mats = [
   `Hojas Tablaroca: <strong>${hojas} hojas</strong>`,
   `Canal Listón 3.05 m (@ ${dispSmall(bast * 100, 0)}): <strong>${canalesListon} pzas</strong>`,
   `Canaleta carga 3.05 m: <strong>${Math.ceil((al * Math.ceil(aw / 1.22)) / 3.05)} pzas</strong>`,
   `Postes / colgantes: <strong>${postesColgantes} pzas</strong>`,
   `Ángulo perimetral 3.05 m: <strong>${Math.ceil(geom.perimetro / 3.05)} pzas</strong>`,
   `Cinta (rollo 75 m): <strong>${cintaRollos}</strong> | Pasta Redimix (uniones): <strong>${pastaCubetas} cub.</strong>`,
   `Pija punta de broca / framing #8 × 1/2" (metal): <strong>${tornillosEst} pzas</strong>`,
   `Pija cabeza de corneta #6 × 1-1/4" (tablaroca): <strong>${tornillosPlaca} pzas</strong>`
  ];
  const costData = { hojas, canalesListon, postesColgantes, cintaRollos, pastaCubetas, tornillosMetal: tornillosEst, tornillosTablaroca: tornillosPlaca, tornillosTotal: tornillosPlaca + tornillosEst, spotCount, lamparaCount };
  if (spotCount > 0) mats.push(`<strong>Spots empotrables:</strong> ${spotCount} pzas`);
  if (lamparaCount > 0) mats.push(`<strong>Lámparas:</strong> ${lamparaCount} pzas`);

  const r = {
   type: 'plafon', timestamp: Date.now(), geom, sis,
   sistemaNombre: 'Tablaroca Placa Corrida',
   bast, antiCut: ac, mermaPct: Math.round(geom.status.merma * 100),
   mainQtyLabel: qtyLbl, mainQtyVal: qtyVal, materials: mats, costData,
   spotCount, lamparaCount, lumCount, lumType, lumName: lumInfo.name
  };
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
   <div class="metric-item highlight"><span class="m-label">Luminarias</span><span class="m-val">${lumCount} pzas</span></div>
  `;
  $('plafon-materials-list').innerHTML = `<ul>${mats.map((m) => `<li>${m}</li>`).join('')}</ul>`;
  if (save) {
   pushHistory({
    id: `H-${Date.now()}`, module: 'plafon',
    title: `${r.sistemaNombre} ${dispArea(geom.area)}`,
    summary: `${qtyVal}${lumCount > 0 ? ` | ${lumCount} ${lumInfo.short}` : ''} | Pasta: ${pastaCubetas} cub.`,
    descuadreMaxCm: geom.descuadreMaxCm,
    inputs: { f, c, i, d, d1, d2, sis, bast: $('plaf-bastidor').value, lumCount, lumType },
    result: r
   });
  }
 }

 function calculateTablarocaMuro(save = true) {
  const largo = inToM(parseFloat($('tr-muro-largo').value));
  const alto = inToM(parseFloat($('tr-muro-alto').value));
  const angulo = parseFloat($('tr-muro-angulo').value) || 90;
  const pandeoCm = Math.max(0, inToCm(parseFloat($('tr-muro-descuadre').value) || 0));
  const calibre = $('tr-muro-calibre').value;
  const sepPoste = parseFloat($('tr-muro-poste-sep').value) || 0.61;
  const caras = parseInt($('tr-muro-caras').value, 10) || 2;

  if (!(largo > 0 && alto > 0)) { toast('Ingresa largo y alto válidos del muro de tablaroca.'); return; }

  const desvAngCm = Math.abs(largo * Math.sin(((angulo - 90) * Math.PI) / 180)) * 100;
  const descuadreTotalCm = Math.max(pandeoCm, desvAngCm);
  const areaCara = largo * alto;
  const areaPlacaTotal = areaCara * caras * 1.10;
  const hojas = Math.ceil(areaPlacaTotal / 2.9768);
  const canales = Math.ceil((largo * 2) / 3.05) + 1;
  const postes = Math.ceil(largo / sepPoste) + 2;
  const cintaRollos = Math.max(1, Math.ceil((areaCara * caras * 1.25) / 75));
  const pastaCubetas = Math.max(1, Math.ceil((areaCara * caras) / 60));
  const tornillosTablaroca = hojas * 34;
  const tornillosMetal = postes * 12;
  const tornillosPzas = tornillosTablaroca + tornillosMetal;

  const empiezaEnEsquinaAbierta = angulo < 90;
  const dondeEmpezar = descuadreTotalCm > 1.0
   ? (empiezaEnEsquinaAbierta
    ? `Empieza a trazar y replantear desde la esquina de ${fmt(angulo, 1)}° (donde abre el ángulo) tirando línea recta a escuadra hacia el otro extremo, dejando el remate de ajuste al final.`
    : `Empieza el trazado desde la esquina más cerrada (${fmt(angulo, 1)}°) hacia el remate libre, compensando el descuadre de ${dispSmall(descuadreTotalCm, 1)} antes de fijar el canal superior/inferior.`)
   : `El muro está prácticamente a escuadra (${fmt(angulo, 1)}°). Empieza el replanteo desde cualquier extremo tirando reventón a plomo y colocando el primer poste a ${dispSmall(sepPoste * 100, 0)} del arranque.`;

  const levelClass = descuadreTotalCm > 2.5 ? 'status-warn' : 'status-ok';
  const r = { type: 'tablaroca_muro', timestamp: Date.now(), largo, alto, angulo, pandeoCm, descuadreTotalCm, calibre, sepPoste, caras, areaCara, hojas, canales, postes, cintaRollos, pastaCubetas, tornillosMetal, tornillosTablaroca, tornillosPzas, dondeEmpezar };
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
    <li>Pasta Redimix para encintado y resane de uniones (rend. ~60 m²/cub): <strong>${pastaCubetas} cubeta(s)</strong></li>
    <li>Pija punta de broca / framing #8 × 1/2" (metal): <strong>~${tornillosMetal} pzas</strong></li>
    <li>Pija cabeza de corneta #6 × 1-1/4" (tablaroca): <strong>~${tornillosTablaroca} pzas</strong></li>
   </ul>
  `;

  if (save) {
   pushHistory({
    id: `H-${Date.now()}`,
    module: 'tablaroca_muro',
    title: `Muro Tablaroca ${dispArea(areaCara)} (${caras} cara${caras > 1 ? 's' : ''})`,
    summary: `Descuadre ${dispSmall(descuadreTotalCm, 1)} | ${hojas} hojas | ${postes} postes | ${pastaCubetas} cub. pasta`,
    descuadreMaxCm: descuadreTotalCm,
    inputs: { largo, alto, angulo, pandeoCm, calibre, sepPoste, caras },
    result: r
   });
  }
 }

 /* =========================================================================
  * MÓDULO 3: MUROS, BOQUILLAS Y COLUMNAS
  * ========================================================================= */
 function updateMuroCuartoPreview() {
  const prev = $('muro-preview-cuarto');
  if (!prev) return;
  prev.textContent = 'Listo para agregar cuarto o muro.';
 }
 function recalcMuros() {
  const crit = document.querySelector('input[name="muro-criterio"]:checked')?.value || 'descontar';
  const acabadoTipo = $('muro-acabado-tipo') ? $('muro-acabado-tipo').value : 'yeso';
  const bruta = state.murosItems.reduce((a, m) => a + m.area, 0);
  const vanosA = state.vanosItems.reduce((a, v) => a + v.areaTotal, 0);
  const mlBoq = state.vanosItems.reduce((a, v) => a + v.boquillaTotal, 0);
  const colA = state.colsItems.reduce((a, c) => a + c.areaLateral, 0);
  const colV = state.colsItems.reduce((a, c) => a + c.volumen, 0);
  const neta = Math.max(0, bruta - (crit === 'descontar' ? vanosA : 0)) + ($('col-sumar-acabado')?.checked ? colA : 0);
  state.lastMuros = {
   type: 'muros', timestamp: Date.now(), criterio: crit, acabadoTipo, areaBrutaMuros: bruta,
   areaDescontada: crit === 'descontar' ? vanosA : 0, areaCols: colA, volCols: colV,
   mlBoquillas: mlBoq, totalEsquinerosMl: mlBoq, piezasEsquinero: Math.ceil(mlBoq / 2.44),
   areaTotalAcabados: neta,
   bultosYeso: Math.ceil(neta / 10),
   bultosMortero: Math.ceil(neta / 6.5),
   sacosEstuco: Math.ceil(neta / 8),
   litrosPintura1: Math.ceil(neta / 9),
   litrosPintura: Math.ceil((neta * 2) / 9),
   litrosImpermeabilizante1: Math.ceil(neta / 6),
   litrosImpermeabilizante: Math.ceil((neta * 2) / 6),
   mallaM2: neta > 0 ? Math.ceil(neta * 1.10) : 0,
   mallaRollos: neta > 0 ? Math.max(1, Math.ceil((neta * 1.10) / 100)) : 0,
   cementoPlasticoL: neta > 0 ? Math.max(1, Math.ceil(neta * 0.15)) : 0,
   muros: [...state.murosItems], vanos: [...state.vanosItems], cols: [...state.colsItems]
  };
 }
 function updateCalibStatus() {}

 /* =========================================================================
  * SISTEMA UNIFICADO DE BOTÓN "PRECIOS" Y MODAL EMERGENTE
  * ========================================================================= */
 const SAVE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>';
 const CHECK_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

 function getModulePriceValue(sectionId, key) {
  const sec = state.modulePrices && state.modulePrices[sectionId];
  if (!sec || sec[key] === undefined || sec[key] === null) return '';
  return String(sec[key]);
 }

 function setModulePriceValue(sectionId, key, val) {
  if (!state.modulePrices || typeof state.modulePrices !== 'object') state.modulePrices = {};
  if (!state.modulePrices[sectionId] || typeof state.modulePrices[sectionId] !== 'object') {
   state.modulePrices[sectionId] = {};
  }
  state.modulePrices[sectionId][key] = val === undefined || val === null ? '' : String(val);
  writeLS(KEYS.MODULE_PRICES, state.modulePrices);
 }

 function getPreviewCostSpec(sectionId) {
  if (sectionId === 'piso') {
   if (state.lastPiso) return buildCostItemsForReport(state.lastPiso);
   const tile = getTileSpec();
   return {
    sectionId: 'piso', modulo: 'Piso', titulo: 'Descuadre y Colocación de Piso',
    items: [
     { key: 'loseta_piso', nombre: `Loseta / piso (${tile.name})`, cantidad: 0, unidad: 'm²' },
     { key: 'adhesivo', nombre: 'Adhesivo (bulto 20 kg)', cantidad: 0, unidad: 'bulto' },
     { key: 'zoclo', nombre: 'Zoclo', cantidad: 0, unidad: 'metro lineal' },
     { key: 'entortado', nombre: 'Entortado por desnivel', cantidad: 0, unidad: 'm²' }
    ],
    cantidadManoObra: 0
   };
  }
  if (sectionId === 'plafon') {
   if (state.lastPlafon) return buildCostItemsForReport(state.lastPlafon);
   return {
    sectionId: 'plafon', modulo: 'Plafón', titulo: 'Falso Plafón y Tablaroca',
    items: [
     { key: 'hojaTablaroca', nombre: 'Hoja de tablaroca', cantidad: 0, unidad: 'pieza' },
     { key: 'canal', nombre: 'Canal listón 3.05 m', cantidad: 0, unidad: 'pieza' },
     { key: 'poste', nombre: 'Postes / colgantes', cantidad: 0, unidad: 'pieza' },
     { key: 'cinta', nombre: 'Cinta (rollo 75 m)', cantidad: 0, unidad: 'rollo' },
     { key: 'pasta', nombre: 'Pasta Redimix (cubeta 28 kg)', cantidad: 0, unidad: 'cubeta' },
     { key: 'tornillo_metal', nombre: 'Pija framing #8 × 1/2" (metal)', cantidad: 0, unidad: 'caja' },
     { key: 'tornillo_tablaroca', nombre: 'Pija #6 × 1-1/4" (tablaroca)', cantidad: 0, unidad: 'caja' },
     { key: 'spot', nombre: 'Spot empotrable', cantidad: 0, unidad: 'pieza' },
     { key: 'lampara', nombre: 'Lámpara', cantidad: 0, unidad: 'pieza' }
    ],
    cantidadManoObra: 0
   };
  }
  if (sectionId === 'tablaroca_muro') {
   if (state.lastTablarocaMuro) return buildCostItemsForReport(state.lastTablarocaMuro);
   return {
    sectionId: 'tablaroca_muro', modulo: 'Muros de Tablaroca', titulo: 'Muro de Tablaroca',
    items: [
     { key: 'hojaTablaroca', nombre: 'Hoja de tablaroca', cantidad: 0, unidad: 'pieza' },
     { key: 'canal', nombre: 'Canal de amarre 3.05 m', cantidad: 0, unidad: 'pieza' },
     { key: 'poste', nombre: 'Poste metálico 3.05 m', cantidad: 0, unidad: 'pieza' },
     { key: 'cinta', nombre: 'Cinta (rollo 75 m)', cantidad: 0, unidad: 'rollo' },
     { key: 'pasta', nombre: 'Pasta Redimix (cubeta 28 kg)', cantidad: 0, unidad: 'cubeta' },
     { key: 'tornillo_metal', nombre: 'Pija framing #8 × 1/2" (metal)', cantidad: 0, unidad: 'caja' },
     { key: 'tornillo_tablaroca', nombre: 'Pija #6 × 1-1/4" (tablaroca)', cantidad: 0, unidad: 'caja' }
    ],
    cantidadManoObra: 0
   };
  }
  if (sectionId === 'muros') {
   if (state.lastMuros) return buildCostItemsForReport(state.lastMuros);
   return {
    sectionId: 'muros', modulo: 'Muros / Acabados', titulo: 'm² de Muros, Boquillas y Columnas',
    items: [
     { key: 'yeso', nombre: 'Yeso (40 kg)', cantidad: 0, unidad: 'bulto' },
     { key: 'mortero_repello', nombre: 'Mortero / repello (50 kg)', cantidad: 0, unidad: 'bulto' },
     { key: 'estuco', nombre: 'Estuco (25 kg)', cantidad: 0, unidad: 'bulto' },
     { key: 'pintura_vinilica', nombre: 'Pintura vinílica (cubeta 19 L)', cantidad: 0, unidad: 'cubeta' },
     { key: 'impermeabilizante', nombre: 'Impermeabilizante (cubeta 19 L)', cantidad: 0, unidad: 'cubeta' },
     { key: 'esquineros', nombre: 'Esquineros 2.44 m', cantidad: 0, unidad: 'pieza' }
    ],
    cantidadManoObra: 0
   };
  }
  return { sectionId: 'especiales', modulo: 'Trabajos Especiales', titulo: 'Trabajos Especiales', items: [], cantidadManoObra: 0 };
 }

 function buildCostItemsForReport(r) {
  if (!r) return { sectionId: 'general', modulo: '', titulo: '', items: [], cantidadManoObra: 0 };
  if (r.type === 'piso') {
   const items = [
    { key: 'loseta_piso', nombre: 'Loseta / piso (' + r.tile.name + ')', cantidad: Number(r.areaMerma.toFixed(2)), unidad: 'm²' },
    { key: 'adhesivo', nombre: 'Adhesivo (bulto 20 kg)', cantidad: r.sacos, unidad: 'bulto' },
    { key: 'zoclo', nombre: 'Zoclo', cantidad: Number(r.zocloMl.toFixed(2)), unidad: 'metro lineal' }
   ];
   if (r.desnivelCm > 0) items.push({ key: 'entortado', nombre: 'Entortado por desnivel', cantidad: Number(r.geom.area.toFixed(2)), unidad: 'm²' });
   return { sectionId: 'piso', modulo: 'Piso', titulo: 'Piso ' + dispArea(r.geom.area), items, cantidadManoObra: Number(r.geom.area.toFixed(2)) };
  }
  if (r.type === 'plafon') {
   const cd = r.costData || {};
   return {
    sectionId: 'plafon', modulo: 'Plafón', titulo: r.sistemaNombre + ' ' + dispArea(r.geom.area),
    items: [
     { key: 'hojaTablaroca', nombre: 'Hoja de tablaroca', cantidad: cd.hojas || 0, unidad: 'pieza' },
     { key: 'canal', nombre: 'Canal listón 3.05 m', cantidad: cd.canalesListon || 0, unidad: 'pieza' },
     { key: 'poste', nombre: 'Postes / colgantes', cantidad: cd.postesColgantes || 0, unidad: 'pieza' },
     { key: 'cinta', nombre: 'Cinta (rollo 75 m)', cantidad: cd.cintaRollos || 1, unidad: 'rollo' },
     { key: 'pasta', nombre: 'Pasta Redimix (cubeta 28 kg)', cantidad: cd.pastaCubetas || 1, unidad: 'cubeta' },
     { key: 'tornillo_metal', nombre: 'Pija framing #8 × 1/2" (metal)', cantidad: Math.max(1, Math.ceil((cd.tornillosMetal || 0) / 1000)), unidad: 'caja' },
     { key: 'tornillo_tablaroca', nombre: 'Pija #6 × 1-1/4" (tablaroca)', cantidad: Math.max(1, Math.ceil((cd.tornillosTablaroca || 0) / 1000)), unidad: 'caja' },
     ...(r.spotCount > 0 ? [{ key: 'spot', nombre: 'Spot empotrable', cantidad: r.spotCount, unidad: 'pieza' }] : []),
     ...(r.lamparaCount > 0 ? [{ key: 'lampara', nombre: 'Lámpara', cantidad: r.lamparaCount, unidad: 'pieza' }] : [])
    ],
    cantidadManoObra: Number(r.geom.area.toFixed(2))
   };
  }
  if (r.type === 'tablaroca_muro') {
   const tM = r.tornillosMetal || 0, tT = r.tornillosTablaroca || 0;
   return {
    sectionId: 'tablaroca_muro', modulo: 'Muros de Tablaroca', titulo: 'Muro Tablaroca ' + dispArea(r.areaCara),
    items: [
     { key: 'hojaTablaroca', nombre: 'Hoja de tablaroca', cantidad: r.hojas, unidad: 'pieza' },
     { key: 'canal', nombre: 'Canal de amarre 3.05 m', cantidad: r.canales, unidad: 'pieza' },
     { key: 'poste', nombre: 'Poste metálico 3.05 m', cantidad: r.postes, unidad: 'pieza' },
     { key: 'cinta', nombre: 'Cinta (rollo 75 m)', cantidad: r.cintaRollos, unidad: 'rollo' },
     { key: 'pasta', nombre: 'Pasta Redimix (cubeta 28 kg)', cantidad: r.pastaCubetas, unidad: 'cubeta' },
     { key: 'tornillo_metal', nombre: 'Pija framing #8 × 1/2" (metal)', cantidad: Math.max(1, Math.ceil(tM / 1000)), unidad: 'caja' },
     { key: 'tornillo_tablaroca', nombre: 'Pija #6 × 1-1/4" (tablaroca)', cantidad: Math.max(1, Math.ceil(tT / 1000)), unidad: 'caja' }
    ],
    cantidadManoObra: Number(r.areaCara.toFixed(2))
   };
  }
  return { sectionId: 'muros', modulo: 'Muros / Acabados', titulo: 'Muros ' + dispArea(r.areaTotalAcabados || 0), items: [], cantidadManoObra: Number((r.areaTotalAcabados || 0).toFixed(2)) };
 }

 function flashBtn(btn) {
  if (!btn) return;
  const orig = btn.innerHTML;
  btn.classList.add('saved-flash');
  btn.innerHTML = CHECK_SVG;
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.classList.remove('saved-flash'); btn.innerHTML = orig; }, 900);
 }

 function ensurePricesModal90G() {
  let modal = $('precios-90g-modal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'precios-90g-modal';
  modal.className = 'precios-90g-modal-overlay hidden';
  modal.innerHTML = `
   <div class="precios-90g-modal-box">
    <div class="precios-90g-modal-head">
     <h3 id="p90-modal-title">Precios</h3>
     <button type="button" class="precios-90g-modal-close" id="p90-modal-close" aria-label="Cerrar">&times;</button>
    </div>
    <div class="precios-90g-modal-body" id="p90-modal-body"></div>
    <div class="precios-90g-modal-foot">
     <button type="button" class="precios-90g-modal-done" id="p90-modal-done">Listo</button>
    </div>
   </div>`;
  document.body.appendChild(modal);
  const close = () => modal.classList.add('hidden');
  modal.querySelector('#p90-modal-close').onclick = close;
  modal.querySelector('#p90-modal-done').onclick = close;
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  return modal;
 }

 function openSectionPricesModal(sectionId) {
  const modal = ensurePricesModal90G();
  const cfg = getPreviewCostSpec(sectionId);
  const titles = {
   piso: 'Precios — Descuadre y Colocación de Piso',
   plafon: 'Precios — Falso Plafón',
   tablaroca_muro: 'Precios — Muros de Tablaroca',
   muros: 'Precios — Muros, Boquillas y Columnas'
  };
  modal.querySelector('#p90-modal-title').textContent = titles[sectionId] || 'Precios';
  const body = modal.querySelector('#p90-modal-body');

  const updateTotals = () => {
   let tMat = 0;
   (cfg.items || []).forEach((it) => {
    const raw = getModulePriceValue(sectionId, it.key);
    const val = raw !== '' ? Math.max(0, parseFloat(raw) || 0) : 0;
    const sub = Number(it.cantidad || 0) * val;
    tMat += sub;
    const el = body.querySelector(`[data-msub="${it.key}"]`);
    if (el) el.textContent = raw !== '' ? fmtMoney(sub) : '—';
   });
   const moRaw = getModulePriceValue(sectionId, 'mano_obra');
   const moVal = moRaw !== '' ? Math.max(0, parseFloat(moRaw) || 0) : 0;
   const tMo = Number(cfg.cantidadManoObra || 0) * moVal;
   const moEl = body.querySelector('[data-msub="mano_obra"]');
   if (moEl) moEl.textContent = moRaw !== '' ? fmtMoney(tMo) : '—';
   if (body.querySelector('[data-mt-mat]')) body.querySelector('[data-mt-mat]').textContent = fmtMoney(tMat);
   if (body.querySelector('[data-mt-mo]')) body.querySelector('[data-mt-mo]').textContent = fmtMoney(tMo);
   if (body.querySelector('[data-mt-gen]')) body.querySelector('[data-mt-gen]').textContent = fmtMoney(tMat + tMo);
  };

  const rowsHtml = (cfg.items || []).map((it) => {
   const saved = getModulePriceValue(sectionId, it.key);
   const qtyText = it.cantidad > 0 ? `${fmt(it.cantidad, 2)} ${it.unidad}` : `Por ${it.unidad}`;
   return `
    <div class="p90-row">
     <div>
      <div class="p90-row-name">${esc(it.nombre)}</div>
      <div class="p90-row-sub">${esc(qtyText)}</div>
     </div>
     <input type="number" step="0.01" min="0" inputmode="decimal" class="p90-input" data-mkey="${esc(it.key)}" value="${esc(saved)}" placeholder="$ 0.00" />
     <button type="button" class="btn-save-mini" data-msave="${esc(it.key)}" title="Guardar precio" aria-label="Guardar precio">${SAVE_SVG}</button>
     <button type="button" class="mini-icon-btn" data-mclr="${esc(it.key)}" title="Borrar precio" aria-label="Borrar precio">&times;</button>
     <span class="p90-sub" data-msub="${esc(it.key)}">—</span>
    </div>`;
  }).join('');

  const moSaved = getModulePriceValue(sectionId, 'mano_obra');
  const moQtyText = cfg.cantidadManoObra > 0 ? `${fmt(cfg.cantidadManoObra, 2)} m²` : 'Por m²';

  body.innerHTML = `
   <p class="small-note" style="margin:0 0 10px 0;">Usa el botón verde para guardar rápido o la <strong>×</strong> para borrar rápido.</p>
   ${rowsHtml}
   <div class="p90-row p90-row-mo">
    <div>
     <div class="p90-row-name">Mano de obra</div>
     <div class="p90-row-sub">${esc(moQtyText)}</div>
    </div>
    <input type="number" step="0.01" min="0" inputmode="decimal" class="p90-input" data-mkey="mano_obra" value="${esc(moSaved)}" placeholder="$ 0.00" />
    <button type="button" class="btn-save-mini" data-msave="mano_obra" title="Guardar mano de obra" aria-label="Guardar mano de obra">${SAVE_SVG}</button>
    <button type="button" class="mini-icon-btn" data-mclr="mano_obra" title="Borrar mano de obra" aria-label="Borrar mano de obra">&times;</button>
    <span class="p90-sub" data-msub="mano_obra">—</span>
   </div>
   <div class="p90-totals">
    <div><span>Materiales:</span><strong data-mt-mat>$0.00</strong></div>
    <div><span>Mano de obra:</span><strong data-mt-mo>$0.00</strong></div>
    <div><span>Total est.:</span><strong data-mt-gen style="color:var(--accent,#d4b86a);">$0.00</strong></div>
   </div>`;

  body.querySelectorAll('.p90-input').forEach((inp) => {
   inp.addEventListener('input', () => {
    setModulePriceValue(sectionId, inp.dataset.mkey, inp.value.trim());
    updateTotals();
   });
  });
  body.querySelectorAll('[data-msave]').forEach((btn) => {
   btn.addEventListener('click', () => {
    const key = btn.dataset.msave;
    const inp = body.querySelector(`[data-mkey="${key}"]`);
    setModulePriceValue(sectionId, key, inp ? inp.value.trim() : '');
    updateTotals();
    flashBtn(btn);
    toast('Precio guardado.');
   });
  });
  body.querySelectorAll('[data-mclr]').forEach((btn) => {
   btn.addEventListener('click', () => {
    const key = btn.dataset.mclr;
    const inp = body.querySelector(`[data-mkey="${key}"]`);
    if (inp) inp.value = '';
    setModulePriceValue(sectionId, key, '');
    updateTotals();
    toast('Precio borrado.');
   });
  });

  updateTotals();
  modal.classList.remove('hidden');
 }

 function injectTopPricesButtons() {
  const specs = [
   { viewId: 'view-piso', sectionId: () => 'piso' },
   { viewId: 'view-plafon', sectionId: () => (state.currentSubtab === 'plafon-muro-tr' ? 'tablaroca_muro' : 'plafon') },
   { viewId: 'view-muros', sectionId: () => 'muros' }
  ];
  specs.forEach(({ viewId, sectionId }) => {
   const view = $(viewId);
   if (!view) return;
   const header = view.querySelector('.module-header');
   if (!header || header.querySelector('.precios-90g-open-btn')) return;
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = 'precios-90g-open-btn';
   btn.textContent = 'Precios';
   btn.onclick = () => openSectionPricesModal(sectionId());
   header.appendChild(btn);
  });
 }

 function pushHistory(entry) {
  state.history.unshift(entry);
  if (state.history.length > 40) state.history = state.history.slice(0, 40);
  writeLS(KEYS.HISTORY, state.history);
 }

 function navTo(viewId) {
  state.currentView = viewId;
  document.querySelectorAll('.module-view').forEach((v) => v.classList.toggle('active', v.id === viewId));
  const activeBtn = document.querySelector(`#${viewId} .subtab-btn.active`);
  state.currentSubtab = activeBtn ? activeBtn.dataset.subtab : '';
  injectTopPricesButtons();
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

 function bindEvents() {
  window.addEventListener('online', updateNetworkUI);
  window.addEventListener('offline', updateNetworkUI);
  if ($('btn-brand-home')) $('btn-brand-home').onclick = () => navTo('view-home');
  document.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => navTo(b.dataset.nav); });
  if ($('btn-go-settings')) $('btn-go-settings').onclick = () => navTo('view-ajustes');
  if ($('btn-open-ai')) $('btn-open-ai').onclick = () => { renderChatLog(); $('ai-modal')?.classList.remove('hidden'); };
  document.querySelectorAll('.unit-btn').forEach((b) => { b.onclick = () => setUnitSystem(b.dataset.unit); });

  // Selector de temas: actualizar tema Y borde .active de la tarjeta seleccionada
  document.querySelectorAll('#theme-selector .theme-card, .theme-card[data-theme], [data-90g-set-theme]').forEach((b) => {
   b.addEventListener('click', () => {
    const t = b.dataset.theme || b.getAttribute('data-90g-set-theme');
    if (t) applyTheme(t);
   });
  });

  // Si otro script (ej. 90g-theme-init.js) cambia data-90g-theme en <html>, sincronizar selector
  if (typeof MutationObserver !== 'undefined') {
   const mo = new MutationObserver(() => {
    const attrTheme = document.documentElement.getAttribute('data-90g-theme');
    if (attrTheme && attrTheme !== state.theme) {
     state.theme = attrTheme;
     syncThemeSelectorUI(attrTheme);
     refreshSceneBackground();
    }
   });
   mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-90g-theme'] });
  }

  document.querySelectorAll('.subtab-bar .subtab-btn').forEach((b) => {
   b.onclick = () => switchSubtab(b.closest('.subtab-bar').dataset.group, b.dataset.subtab);
  });
  if ($('btn-calc-piso')) $('btn-calc-piso').onclick = () => calculatePiso(true);
  if ($('btn-calc-plafon')) $('btn-calc-plafon').onclick = () => calculatePlafon(true);
  if ($('btn-calc-tablaroca-muro')) $('btn-calc-tablaroca-muro').onclick = () => calculateTablarocaMuro(true);
  document.querySelectorAll('[data-close]').forEach((b) => {
   b.onclick = () => $(b.dataset.close)?.classList.add('hidden');
  });
 }

 function init() {
  state.profile = readLS(KEYS.PROFILE, state.profile);
  const globalTheme = (() => { try { return localStorage.getItem(KEYS.THEME_GLOBAL); } catch { return null; } })();
  const attrTheme = document.documentElement.getAttribute('data-90g-theme');
  state.theme = attrTheme || globalTheme || readLS(KEYS.THEME, 'ingenieria');
  state.units = readLS(KEYS.UNITS, 'metric');
  state.modulePrices = readLS(KEYS.MODULE_PRICES, {}) || {};
  initIcons();
  applyTheme(state.theme);
  syncUnitLabels();
  updateNetworkUI();
  bindEvents();
  injectTopPricesButtons();
  setTimeout(() => {
   $('splash-screen')?.classList.add('hidden');
   $('app-shell')?.classList.remove('hidden');
  }, 500);
 }

 document.addEventListener('DOMContentLoaded', init);
})();
