/* 90 Grados — Precisión en Obra | app.js v2.1 (100% Offline, es-MX) */
(() => {
  'use strict';

  const KEYS = {
    profile: '90g_profile_v2',
    settings: '90g_settings_v2',
    history: '90g_history_v2',
    onboarded: '90g_onboarded_v2',
    pinHash: '90g_pin_hash_v2'
  };

  const DEFAULT_PROFILE = { nombre: '', tel: '', empresa: '', telEmpresa: '' };
  const DEFAULT_SETTINGS = { theme: 'ingenieria', unit: 'm', lockEnabled: false, bioEnabled: false };

  const THEME_LABELS = {
    ingenieria: 'Ingeniería / Trazo',
    albanileria: 'Albañilería',
    tablaroca: 'Tablaroca y Plafón',
    piso: 'Colocación de Piso'
  };

  const CATALOG_DESIGNS = [
    { id: 'cajillo', name: 'Cajillo Perimetral', desc: 'Luz indirecta LED en bordes' },
    { id: 'nube', name: 'Nube Central', desc: 'Isla flotante contemporánea' },
    { id: 'doble', name: 'Doble Escalón', desc: 'Volumen en 2 niveles con LED' },
    { id: 'lineas', name: 'Líneas Láser', desc: 'Canalizaciones lineales paralelas' },
    { id: 'reticula', name: 'Retícula Acústica', desc: 'Cuadrícula moderna con luz' },
    { id: 'spots', name: 'Marco con Spots', desc: 'Perímetro geométrico + focos' }
  ];

  const state = {
    profile: loadJSON(KEYS.profile, DEFAULT_PROFILE),
    settings: loadJSON(KEYS.settings, DEFAULT_SETTINGS),
    history: loadJSON(KEYS.history, []),
    bgSeed: 0,
    pinBuffer: '',
    bioFails: 0,
    lastReport: null,
    muros: [],
    vanos: [],
    cols: [],
    pisoPhoto: null,
    pisoTile: null,
    pisoQuad: [{ x: 0.10, y: 0.56 }, { x: 0.90, y: 0.56 }, { x: 0.98, y: 0.96 }, { x: 0.02, y: 0.96 }],
    pisoDrag: -1,
    plafPhoto: null,
    plafTile: null,
    plafQuad: [{ x: 0.10, y: 0.05 }, { x: 0.90, y: 0.05 }, { x: 0.96, y: 0.48 }, { x: 0.04, y: 0.48 }],
    plafDrag: -1,
    catPhoto: null,
    catDesign: 'cajillo',
    wallPhoto: null,
    wallPts: [],
    wallLastCalc: null
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const num = (v, fb = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fb; };
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function loadJSON(k, fb) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return Array.isArray(fb) ? [] : { ...fb };
      const parsed = JSON.parse(raw);
      if (Array.isArray(fb)) return Array.isArray(parsed) ? parsed : [];
      return Object.assign({}, fb, parsed);
    } catch {
      return Array.isArray(fb) ? [] : { ...fb };
    }
  }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

  function fmtLen(m) {
    return state.settings.unit === 'in' ? (m * 39.3701).toFixed(1) + ' in' : m.toFixed(2) + ' m';
  }
  function fmtArea(m2) {
    return state.settings.unit === 'in' ? (m2 * 10.7639).toFixed(2) + ' ft²' : m2.toFixed(2) + ' m²';
  }
  function fmtDate(d = new Date()) {
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function folioNow() {
    const d = new Date();
    return '90G-' + String(d.getFullYear()).slice(-2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(Math.floor(Math.random() * 900 + 100));
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  /* LOGO OFICIAL 90 GRADOS */
  function getLogoSVG(size = 64) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
      <rect width="512" height="512" rx="96" fill="#0F172A"/>
      <path d="M0 128h512M0 256h512M0 384h512M128 0v512M256 0v512M384 0v512" stroke="#1E293B" stroke-width="4"/>
      <path d="M124 88h76v248h224v76H124z" fill="#F59E0B"/>
      <path d="M200 220a116 116 0 0 1 116 116" fill="none" stroke="#06B6D4" stroke-width="18" stroke-linecap="round"/>
      <line x1="200" y1="336" x2="366" y2="170" stroke="#06B6D4" stroke-width="12" stroke-dasharray="18 14"/>
      <circle cx="366" cy="170" r="16" fill="#06B6D4"/>
      <text x="295" y="152" fill="#06B6D4" font-family="Arial,sans-serif" font-size="76" font-weight="900">90°</text>
    </svg>`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawLogoOnCanvas(ctx, x, y, size) {
    const s = size / 512;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    roundRect(ctx, 0, 0, 512, 512, 96);
    ctx.fillStyle = '#0F172A'; ctx.fill();
    ctx.save(); roundRect(ctx, 0, 0, 512, 512, 96); ctx.clip();
    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 4;
    for (const g of [128, 256, 384]) {
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(124, 88); ctx.lineTo(200, 88); ctx.lineTo(200, 336);
    ctx.lineTo(424, 336); ctx.lineTo(424, 412); ctx.lineTo(124, 412);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 18; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(200, 336, 116, -Math.PI / 2, 0); ctx.stroke();
    ctx.setLineDash([18, 14]); ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(200, 336); ctx.lineTo(366, 170); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#06B6D4';
    ctx.beginPath(); ctx.arc(366, 170, 16, 0, Math.PI * 2); ctx.fill();
    ctx.font = '900 76px Arial, sans-serif';
    ctx.fillText('90°', 295, 152);
    ctx.restore();
  }

  function generateIconDataURL(size) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    drawLogoOnCanvas(c.getContext('2d'), 0, 0, size);
    return c.toDataURL('image/png');
  }

  function downloadDataURL(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function initLogos() {
    $('#splash-logo').innerHTML = getLogoSVG(120);
    $('#onboarding-logo').innerHTML = getLogoSVG(56);
    $('#lock-logo').innerHTML = getLogoSVG(56);
    $('#header-logo').innerHTML = getLogoSVG(38);
    try {
      const i192 = generateIconDataURL(192);
      $('#app-favicon').href = i192;
      $('#app-apple-icon').href = i192;
    } catch {}
  }

  /* FONDOS DINÁMICOS Y TEMAS */
  function renderThemeBG() {
    const t = state.settings.theme;
    const shift = (state.bgSeed % 4) * 35;
    let body = '';
    if (t === 'albanileria') {
      for (let y = 0; y < 800; y += 64) {
        const off = ((y / 64) % 2) * 50 + shift;
        for (let x = -100; x < 600; x += 100) {
          body += `<rect x="${x + off % 100}" y="${y}" width="96" height="58" fill="none" stroke="#F97316" stroke-width="1.5"/>`;
        }
      }
    } else if (t === 'tablaroca') {
      for (let x = -40; x < 600; x += 61) body += `<line x1="${x + shift % 61}" y1="0" x2="${x + shift % 61}" y2="800" stroke="#38BDF8" stroke-width="1.2"/>`;
      for (let y = -40; y < 800; y += 61) body += `<line x1="0" y1="${y + shift % 61}" x2="600" y2="${y + shift % 61}" stroke="#38BDF8" stroke-width="1.2"/>`;
    } else if (t === 'piso') {
      for (let x = -60; x < 640; x += 90) {
        for (let y = -60; y < 860; y += 90) {
          body += `<rect x="${x + shift % 45}" y="${y}" width="84" height="84" fill="none" stroke="#10B981" stroke-width="1.4"/>`;
        }
      }
      body += `<line x1="0" y1="${400 - shift}" x2="600" y2="${400 + shift}" stroke="#F59E0B" stroke-width="2" stroke-dasharray="10 8"/>`;
    } else {
      for (let i = 0; i <= 600; i += 40) body += `<line x1="${i}" y1="0" x2="${i}" y2="800" stroke="#06B6D4" stroke-width="0.7"/>`;
      for (let j = 0; j <= 800; j += 40) body += `<line x1="0" y1="${j}" x2="600" y2="${j}" stroke="#06B6D4" stroke-width="0.7"/>`;
      body += `<circle cx="${260 + shift}" cy="${300 + shift}" r="140" fill="none" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="8 8"/>`;
    }
    $('#theme-bg-layer').innerHTML = `<svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
  }

  function applyTheme(theme) {
    state.settings.theme = THEME_LABELS[theme] ? theme : 'ingenieria';
    document.body.className = 'theme-' + state.settings.theme;
    $('#header-trade-label').textContent = THEME_LABELS[state.settings.theme];
    $$('#theme-selector .theme-card').forEach((b) => b.classList.toggle('active', b.dataset.theme === state.settings.theme));
    saveJSON(KEYS.settings, state.settings);
    renderThemeBG();
  }

  function applyUnit(unit) {
    state.settings.unit = unit === 'in' ? 'in' : 'm';
    $$('.unit-btn').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.settings.unit));
    saveJSON(KEYS.settings, state.settings);
    if (!$('#piso-results-wrap').classList.contains('hidden')) calcPiso(true);
    if (!$('#plafon-results-wrap').classList.contains('hidden')) calcPlafon(true);
    renderMurosSummary();
    renderHistory();
  }

  function updateNetworkPill() {
    const p = $('#net-pill');
    const on = navigator.onLine;
    p.textContent = on ? 'En línea (Listo Offline)' : '100% Offline';
    p.className = 'net-pill ' + (on ? 'online' : 'offline');
  }

  /* NAVEGACIÓN */
  function openView(id) {
    $$('.module-view').forEach((v) => v.classList.toggle('active', v.id === id));
    state.bgSeed++;
    renderThemeBG();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (id === 'view-piso') renderSimCanvas('piso');
    if (id === 'view-plafon') { renderSimCanvas('plaf'); renderCatalogCanvas(); }
    if (id === 'view-historial') renderHistory();
  }

  function setupNavigation() {
    $('#btn-brand-home').addEventListener('click', () => openView('view-home'));
    $('#btn-go-settings').addEventListener('click', () => { syncSettingsForm(); openView('view-ajustes'); });
    $('#btn-open-tips').addEventListener('click', openTipsModal);
    $$('[data-open-view]').forEach((b) => b.addEventListener('click', () => openView(b.dataset.openView)));
    $$('.subtab-bar').forEach((bar) => {
      bar.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          bar.querySelectorAll('.subtab-btn').forEach((x) => x.classList.remove('active'));
          btn.classList.add('active');
          bar.parentElement.querySelectorAll('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.subtab));
          if (btn.dataset.subtab === 'piso-sim') renderSimCanvas('piso');
          if (btn.dataset.subtab === 'plafon-sim') renderSimCanvas('plaf');
          if (btn.dataset.subtab === 'plafon-cat') renderCatalogCanvas();
        });
      });
    });
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => $('#' + b.dataset.close).classList.add('hidden')));
    $$('.unit-btn').forEach((b) => b.addEventListener('click', () => applyUnit(b.dataset.unit)));
  }

  /* SEGURIDAD SHA-256 + WEBAUTHN */
  async function sha256(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return 'fb_' + Math.abs(h).toString(16);
  }

  function updatePinDots() {
    const dots = $('#pin-dots'); dots.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const d = document.createElement('span');
      d.className = 'pin-dot' + (i < state.pinBuffer.length ? ' filled' : '');
      dots.appendChild(d);
    }
  }

  function unlockApp() {
    $('#lock-screen').classList.add('hidden');
    $('#app-shell').classList.remove('hidden');
    state.pinBuffer = ''; state.bioFails = 0;
  }

  function showPinPad() {
    $('#biometric-box').classList.add('hidden');
    $('#pin-pad-box').classList.remove('hidden');
    $('#lock-status').textContent = 'Ingresa tu PIN de seguridad';
  }

  async function tryBiometric() {
    if (!window.PublicKeyCredential) {
      $('#bio-attempts-text').textContent = 'Huella no disponible. Usa tu PIN.';
      showPinPad(); return;
    }
    try {
      const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!ok) { showPinPad(); return; }
      const ch = new Uint8Array(16); crypto.getRandomValues(ch);
      await navigator.credentials.create({
        publicKey: {
          challenge: ch,
          rp: { name: '90 Grados' },
          user: { id: new Uint8Array([1, 2, 3, 4]), name: 'usuario@90grados', displayName: 'Usuario 90 Grados' },
          pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
          authenticatorSelection: { userVerification: 'required', authenticatorAttachment: 'platform' },
          timeout: 25000
        }
      });
      unlockApp();
    } catch {
      state.bioFails++;
      $('#bio-attempts-text').textContent = `Intento fallido (${state.bioFails}/3).`;
      if (state.bioFails >= 3) showPinPad();
    }
  }

  function setupSecurity() {
    $$('.key-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.key;
        if (k === 'clear') state.pinBuffer = '';
        else if (k === 'back') state.pinBuffer = state.pinBuffer.slice(0, -1);
        else if (state.pinBuffer.length < 6) state.pinBuffer += k;
        updatePinDots();
      });
    });
    $('#btn-switch-pin').addEventListener('click', showPinPad);
    $('#btn-try-biometric').addEventListener('click', tryBiometric);
    $('#btn-pin-enter').addEventListener('click', async () => {
      const saved = localStorage.getItem(KEYS.pinHash);
      if (!saved) { unlockApp(); return; }
      if ((await sha256(state.pinBuffer)) === saved) unlockApp();
      else { state.pinBuffer = ''; updatePinDots(); $('#lock-status').textContent = 'PIN incorrecto, intenta de nuevo.'; }
    });
    $('#btn-save-pin').addEventListener('click', async () => {
      const p1 = $('#cfg-pin-new').value.trim(), p2 = $('#cfg-pin-confirm').value.trim();
      const msg = $('#sec-msg');
      if (!/^\d{4,6}$/.test(p1)) { msg.textContent = 'El PIN debe tener de 4 a 6 números.'; return; }
      if (p1 !== p2) { msg.textContent = 'Los PIN no coinciden.'; return; }
      localStorage.setItem(KEYS.pinHash, await sha256(p1));
      state.settings.lockEnabled = true; $('#cfg-lock-enabled').checked = true;
      saveJSON(KEYS.settings, state.settings);
      $('#cfg-pin-new').value = ''; $('#cfg-pin-confirm').value = '';
      msg.textContent = 'PIN guardado y cifrado localmente (SHA-256).';
      toast('PIN actualizado');
    });
    $('#cfg-lock-enabled').addEventListener('change', (e) => {
      if (e.target.checked && !localStorage.getItem(KEYS.pinHash)) {
        e.target.checked = false; toast('Primero guarda un PIN de 4 a 6 dígitos.'); return;
      }
      state.settings.lockEnabled = e.target.checked; saveJSON(KEYS.settings, state.settings);
    });
    $('#cfg-bio-enabled').addEventListener('change', (e) => {
      state.settings.bioEnabled = e.target.checked; saveJSON(KEYS.settings, state.settings);
    });
  }

  /* ONBOARDING Y AJUSTES */
  function syncSettingsForm() {
    $('#cfg-nombre').value = state.profile.nombre || '';
    $('#cfg-tel').value = state.profile.tel || '';
    $('#cfg-empresa').value = state.profile.empresa || '';
    $('#cfg-tel-empresa').value = state.profile.telEmpresa || '';
    $('#cfg-lock-enabled').checked = !!state.settings.lockEnabled;
    $('#cfg-bio-enabled').checked = !!state.settings.bioEnabled;
  }

  function setupProfileAndOnboarding() {
    $('#onboarding-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('#ob-nombre').value.trim(),
        tel: $('#ob-tel').value.trim(),
        empresa: $('#ob-empresa').value.trim(),
        telEmpresa: $('#ob-tel-empresa').value.trim()
      };
      saveJSON(KEYS.profile, state.profile);
      localStorage.setItem(KEYS.onboarded, 'true');
      $('#onboarding-screen').classList.add('hidden');
      $('#app-shell').classList.remove('hidden');
      toast('Membrete guardado');
    });
    $('#btn-ob-skip').addEventListener('click', () => {
      localStorage.setItem(KEYS.onboarded, 'true');
      $('#onboarding-screen').classList.add('hidden');
      $('#app-shell').classList.remove('hidden');
    });
    $('#profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile = {
        nombre: $('#cfg-nombre').value.trim(),
        tel: $('#cfg-tel').value.trim(),
        empresa: $('#cfg-empresa').value.trim(),
        telEmpresa: $('#cfg-tel-empresa').value.trim()
      };
      saveJSON(KEYS.profile, state.profile);
      renderSimCanvas('piso'); renderSimCanvas('plaf'); renderCatalogCanvas();
      toast('Membrete actualizado en app y fotomontajes');
    });
    $$('#theme-selector .theme-card').forEach((b) => b.addEventListener('click', () => { applyTheme(b.dataset.theme); toast('Tema aplicado'); }));
    $('#btn-dl-icon-192').addEventListener('click', () => downloadDataURL(generateIconDataURL(192), 'icon-192.png'));
    $('#btn-dl-icon-512').addEventListener('click', () => downloadDataURL(generateIconDataURL(512), 'icon-512.png'));
    $('#btn-open-install').addEventListener('click', () => {
      $('#info-modal-title').textContent = 'Guía de Instalación';
      $('#info-modal-body').innerHTML = `
        <p><strong>Android (Chrome):</strong> Menú (&#8942;) &#8594; <em>Instalar aplicación</em> o <em>Agregar a pantalla principal</em>.</p>
        <p><strong>iPhone / iPad (Safari):</strong> <em>Compartir</em> &#8594; <em>Agregar a inicio</em>.</p>
        <p><strong>Huawei (Navegador):</strong> Menú &#8594; <em>Agregar acceso directo</em>.</p>`;
      $('#info-modal').classList.remove('hidden');
    });
    $('#btn-open-privacy').addEventListener('click', () => {
      $('#info-modal-title').textContent = 'Política de Privacidad y Uso Local';
      $('#info-modal-body').innerHTML = `
        <p><strong>90 Grados — Precisión en Obra</strong> no recopila ni transmite datos personales, fotos ni reportes a servidores externos.</p>
        <p>Toda tu información se procesa y guarda localmente en tu teléfono.</p>`;
      $('#info-modal').classList.remove('hidden');
    });
  }

  /* GEOMETRÍA Y MÓDULO 1: PISO */
  function heron(a, b, c) {
    const s = (a + b + c) / 2;
    const v = s * (s - a) * (s - b) * (s - c);
    return v > 0 ? Math.sqrt(v) : 0;
  }

  function buildQuadSVG(frente, fondo, izq, der, d1, d2, opts = {}) {
    const light = !!opts.light;
    const bg = light ? '#F8FAFC' : '#0B1222', grid = light ? '#E2E8F0' : '#1E293B';
    const ideal = light ? '#0284C7' : '#06B6D4', real = light ? '#D97706' : '#F59E0B';
    const ink = light ? '#0F172A' : '#E2E8F0';
    const pad = 44, W = 500, H = 310;
    const avgW = (frente + fondo) / 2, avgH = (izq + der) / 2;
    const sc = Math.min((W - pad * 2) / Math.max(avgW, 0.5), (H - pad * 2) / Math.max(avgH, 0.5));
    const iw = avgW * sc, ih = avgH * sc, ox = (W - iw) / 2, oy = (H - ih) / 2;
    const delta = d1 - d2, skew = Math.max(-28, Math.min(28, delta * sc * 0.65));
    const p1 = [ox, oy], p2 = [ox + iw, oy], p3 = [ox + iw + skew, oy + ih], p4 = [ox + skew, oy + ih];
    const crit = Math.abs(delta) > 0.03 ? (delta > 0 ? p3 : p4) : null;
    let extra = '';
    if (opts.gridRows && opts.gridCols) {
      for (let c = 1; c < opts.gridCols; c++) {
        const gx = ox + (iw * c) / opts.gridCols;
        extra += `<line x1="${gx}" y1="${oy}" x2="${gx + skew}" y2="${oy + ih}" stroke="${ideal}" stroke-width="1" opacity="0.55"/>`;
      }
      for (let r = 1; r < opts.gridRows; r++) {
        const gy = oy + (ih * r) / opts.gridRows, sx = (skew * r) / opts.gridRows;
        extra += `<line x1="${ox + sx}" y1="${gy}" x2="${ox + iw + sx}" y2="${gy}" stroke="${ideal}" stroke-width="1" opacity="0.55"/>`;
      }
    }
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${W}" height="${H}" fill="${bg}"/>
      <path d="M0 78h${W}M0 155h${W}M0 232h${W}M125 0v${H}M250 0v${H}M375 0v${H}" stroke="${grid}" stroke-width="1"/>
      <rect x="${ox}" y="${oy}" width="${iw}" height="${ih}" fill="none" stroke="${ideal}" stroke-width="2" stroke-dasharray="7 5"/>
      ${extra}
      <polygon points="${p1.join(',')} ${p2.join(',')} ${p3.join(',')} ${p4.join(',')}" fill="${real}" fill-opacity="0.10" stroke="${real}" stroke-width="2.5"/>
      <line x1="${ox}" y1="${oy}" x2="${ox + iw}" y2="${oy + ih}" stroke="${ideal}" stroke-width="1" opacity="0.5"/>
      <line x1="${ox + iw}" y1="${oy}" x2="${ox}" y2="${oy + ih}" stroke="${ideal}" stroke-width="1" opacity="0.5"/>
      ${crit ? `<circle cx="${crit[0]}" cy="${crit[1]}" r="9" fill="#EF4444" fill-opacity="0.35" stroke="#EF4444" stroke-width="2"/>` : ''}
      <text x="${W / 2}" y="${oy - 12}" text-anchor="middle" fill="${ink}" font-size="12" font-weight="700">Frente: ${fmtLen(frente)}</text>
      <text x="${W / 2}" y="${oy + ih + 22}" text-anchor="middle" fill="${ink}" font-size="12" font-weight="700">Fondo: ${fmtLen(fondo)}</text>
      <text x="${ox - 10}" y="${oy + ih / 2}" text-anchor="end" fill="${ink}" font-size="11" font-weight="700">${fmtLen(izq)}</text>
      <text x="${ox + iw + 10}" y="${oy + ih / 2}" text-anchor="start" fill="${ink}" font-size="11" font-weight="700">${fmtLen(der)}</text>
      <text x="${W - 12}" y="${H - 10}" text-anchor="end" fill="${ink}" opacity="0.45" font-size="11" font-weight="800">90° • 90 Grados</text>
    </svg>`;
  }

  function calcPiso(silent = false) {
    const f = num($('#piso-frente').value), fo = num($('#piso-fondo').value);
    const iz = num($('#piso-izq').value), de = num($('#piso-der').value);
    const d1 = num($('#piso-d1').value), d2 = num($('#piso-d2').value);
    if ([f, fo, iz, de, d1, d2].some((x) => x <= 0)) { toast('Ingresa medidas positivas válidas.'); return; }
    const fmt = $('#piso-formato').value;
    let pw = 0.6, pl = 0.6;
    if (fmt === '45x45') { pw = pl = 0.45; }
    else if (fmt === '33x33') { pw = pl = 0.33; }
    else if (fmt === '20x120') { pw = 0.20; pl = 1.20; }
    else if (fmt === 'custom') { pw = num($('#piso-custom-w').value, 60) / 100; pl = num($('#piso-custom-l').value, 60) / 100; }

    const area = (heron(f, de, d1) + heron(fo, iz, d1) + heron(f, iz, d2) + heron(fo, de, d2)) / 2 || ((f + fo) / 2) * ((iz + de) / 2);
    const diffCm = Math.abs(d1 - d2) * 100;
    const mermaPct = diffCm > 3 ? 15 : 10;
    const areaConMerma = area * (1 + mermaPct / 100);
    const piezas = Math.ceil(areaConMerma / (pw * pl));
    const cajaM2 = num($('#piso-caja-m2').value, 0);
    const cajas = cajaM2 > 0 ? Math.ceil(areaConMerma / cajaM2) : 0;
    const zoclo = Math.max(0, f + fo + iz + de - num($('#piso-puertas').value, 0));
    const adhesivo = Math.ceil(areaConMerma / 4.2);
    const desnivel = num($('#piso-desnivel').value, 0);

    const status = diffCm <= 1.5 ? 'ok' : (diffCm <= 3 ? 'warn' : 'crit');
    const banner = $('#piso-alert-box');
    banner.className = 'status-banner status-' + status;
    banner.textContent = status === 'ok'
      ? `Escuadra excelente: diferencia de ${diffCm.toFixed(1)} cm. Arranque paralelo al muro principal.`
      : status === 'warn'
      ? `Descuadre moderado: ${diffCm.toFixed(1)} cm. Traza línea maestra al centro y manda cortes al fondo.`
      : `Descuadre crítico: ${diffCm.toFixed(1)} cm (> 3 cm). Aumenta merma al 15% y oculta recortes en muros menos visibles.`;

    $('#piso-metrics-grid').innerHTML = [
      ['Área real (Herón)', fmtArea(area), 'highlight'],
      ['Descuadre', diffCm.toFixed(1) + ' cm', status === 'crit' ? 'danger' : ''],
      ['Merma sugerida', mermaPct + '%', ''],
      ['Área con merma', fmtArea(areaConMerma), ''],
      ['Piezas estimadas', piezas + ' pzas', ''],
      ['Adhesivo (20 kg)', adhesivo + ' bultos', '']
    ].map(([l, v, cls]) => `<div class="metric-item ${cls}"><span class="m-label">${l}</span><span class="m-val">${v}</span></div>`).join('');

    $('#piso-extra-notes').innerHTML = `
      <p><strong>Zoclo perimetral neto:</strong> ${fmtLen(zoclo)} ${cajas ? `| <strong>Cajas:</strong> ${cajas} (${cajaM2} m²/c)` : ''}</p>
      <p><strong>Línea maestra:</strong> ${d1 >= d2 ? 'Esquina Fondo-Derecha abre; alinea escuadra con muro Frente.' : 'Esquina Fondo-Izquierda abre; alinea escuadra con muro Frente.'}</p>
      ${desnivel > 1 ? `<p><strong>Aviso desnivel (${desnivel} cm):</strong> considera autonivelante o cama calibrada antes de pegar.</p>` : ''}`;

    $('#piso-svg-container').innerHTML = buildQuadSVG(f, fo, iz, de, d1, d2, { light: false });
    $('#piso-results-wrap').classList.remove('hidden');

    const record = {
      id: Date.now(), tipo: 'Piso', fecha: fmtDate(), descuadreCm: +diffCm.toFixed(1),
      resumen: `${fmtArea(area)} • Descuadre ${diffCm.toFixed(1)} cm • ${piezas} pzas`,
      diagramSVG: buildQuadSVG(f, fo, iz, de, d1, d2, { light: true }),
      rows: [
        ['Área real (Herón)', fmtArea(area)],
        ['Descuadre diagonales', `${diffCm.toFixed(1)} cm`],
        ['Merma sugerida', `${mermaPct}% (${fmtArea(areaConMerma)})`],
        ['Formato / Piezas', `${Math.round(pw * 100)}×${Math.round(pl * 100)} cm — ${piezas} pzas`],
        ['Adhesivo estimado', `${adhesivo} bultos (20 kg)`],
        ['Zoclo neto', fmtLen(zoclo)]
      ],
      dictamen: banner.textContent
    };
    state.lastReport = record;
    if (!silent) { pushHistory(record); toast('Cálculo guardado en historial'); }
  }

  /* MÓDULO 2: PLAFÓN */
  function calcPlafon(silent = false) {
    const f = num($('#plaf-frente').value), fo = num($('#plaf-fondo').value);
    const iz = num($('#plaf-izq').value), de = num($('#plaf-der').value);
    const d1 = num($('#plaf-d1').value), d2 = num($('#plaf-d2').value);
    if ([f, fo, iz, de, d1, d2].some((x) => x <= 0)) { toast('Ingresa medidas positivas.'); return; }
    const sis = $('#plaf-sistema').value, bast = num($('#plaf-bastidor').value, 0.61);
    const avgW = (f + fo) / 2, avgL = (iz + de) / 2;
    const area = (heron(f, de, d1) + heron(fo, iz, d1) + heron(f, iz, d2) + heron(fo, de, d2)) / 2 || avgW * avgL;
    const diffCm = Math.abs(d1 - d2) * 100, perim = f + fo + iz + de;

    let modW = 0.61, modL = 0.61, cols = Math.ceil(avgW / 0.61), rows = Math.ceil(avgL / 0.61);
    let edgeX = (avgW - Math.floor(avgW / 0.61) * 0.61) / 2, edgeY = (avgL - Math.floor(avgL / 0.61) * 0.61) / 2;
    if (sis === 'tablaroca') {
      modW = bast; modL = 1.22; cols = Math.ceil(avgW / bast); rows = Math.ceil(avgL / 1.22);
      edgeX = (avgW - Math.floor(avgW / bast) * bast) / 2; edgeY = (avgL - Math.floor(avgL / 1.22) * 1.22) / 2;
    }
    const shiftX = edgeX > 0 && edgeX < 0.15, shiftY = edgeY > 0 && edgeY < 0.15;
    const effX = shiftX ? (edgeX + modW / 2) : (edgeX || modW), effY = shiftY ? (edgeY + modL / 2) : (edgeY || modL);
    const mermaPct = diffCm > 3 ? 15 : 10, areaM = area * (1 + mermaPct / 100);
    const placas = sis === 'reticular' ? Math.ceil(areaM / (0.61 * 0.61)) : Math.ceil(areaM / (1.22 * 2.44));
    const angulos = Math.ceil(perim / 3.05), canaletas = Math.ceil((area * 1.15) / (bast * 3.05));

    const status = (shiftX || shiftY || diffCm > 3) ? 'warn' : 'ok';
    const banner = $('#plafon-alert-box');
    banner.className = 'status-banner status-' + status;
    banner.textContent = (shiftX || shiftY)
      ? `Anti-Cuchillas activado: desplaza 1/2 módulo para evitar recortes < 15 cm. Recortes simétricos: ${(effX * 100).toFixed(0)} × ${(effY * 100).toFixed(0)} cm.`
      : `Modulación simétrica limpia. Recortes perimetrales de ${(effX * 100).toFixed(0)} × ${(effY * 100).toFixed(0)} cm.`;

    $('#plafon-metrics-grid').innerHTML = [
      ['Área techo', fmtArea(area), 'highlight'],
      ['Descuadre', diffCm.toFixed(1) + ' cm', diffCm > 3 ? 'danger' : ''],
      [sis === 'reticular' ? 'Paneles 61×61' : 'Hojas 1.22×2.44', placas + ' pzas', ''],
      ['Ángulo perimetral', angulos + ' tramos (3.05 m)', ''],
      ['Canales / Tee princ.', canaletas + ' tramos', ''],
      ['Merma', mermaPct + '%', '']
    ].map(([l, v, cls]) => `<div class="metric-item ${cls}"><span class="m-label">${l}</span><span class="m-val">${v}</span></div>`).join('');

    $('#plafon-materials-list').innerHTML = `
      <p><strong>Sistema:</strong> ${sis === 'reticular' ? 'Plafón reticular modular 61×61 cm' : 'Tablaroca placa corrida 1.22×2.44 m'}</p>
      <p><strong>Colgantes / Tornillería aprox.:</strong> ${Math.ceil(area * 1.2)} colgantes / ${Math.ceil(area * 24)} pijas.</p>`;

    $('#plafon-svg-container').innerHTML = buildQuadSVG(f, fo, iz, de, d1, d2, { light: false, gridRows: Math.min(rows, 10), gridCols: Math.min(cols, 12) });
    $('#plafon-results-wrap').classList.remove('hidden');

    const record = {
      id: Date.now(), tipo: 'Plafón', fecha: fmtDate(), descuadreCm: +diffCm.toFixed(1),
      resumen: `${fmtArea(area)} • ${sis === 'reticular' ? 'Reticular' : 'Tablaroca'} • ${placas} pzas`,
      diagramSVG: buildQuadSVG(f, fo, iz, de, d1, d2, { light: true, gridRows: Math.min(rows, 10), gridCols: Math.min(cols, 12) }),
      rows: [
        ['Área techo', fmtArea(area)],
        ['Descuadre', `${diffCm.toFixed(1)} cm`],
        ['Sistema', sis === 'reticular' ? 'Plafón Reticular 61×61 cm' : 'Tablaroca 1.22×2.44 m'],
        ['Piezas con merma', `${placas} pzas (${mermaPct}%)`],
        ['Recorte perimetral', `${(effX * 100).toFixed(0)} × ${(effY * 100).toFixed(0)} cm`],
        ['Ángulo perimetral', `${angulos} tramos de 3.05 m`]
      ],
      dictamen: banner.textContent
    };
    state.lastReport = record;
    if (!silent) { pushHistory(record); toast('Plafón guardado en historial'); }
  }

  /* MÓDULO 3: MUROS, BOQUILLAS Y COLUMNAS */
  function renderMurosLists() {
    $('#lista-muros').innerHTML = state.muros.map((m, i) =>
      `<div class="item-chip"><span>${esc(m.nombre)} (${fmtLen(m.l)} × ${fmtLen(m.h)} = ${fmtArea(m.l * m.h)})</span><button data-del="muro" data-i="${i}">Quitar</button></div>`).join('');
    $('#lista-vanos').innerHTML = state.vanos.map((v, i) =>
      `<div class="item-chip"><span>${esc(v.nombre)} ×${v.c} (${v.tipo === 'ventana' ? '4 lados' : '3 lados'})</span><button data-del="vano" data-i="${i}">Quitar</button></div>`).join('');
    $('#lista-cols').innerHTML = state.cols.map((c, i) =>
      `<div class="item-chip"><span>${c.tipo === 'redonda' ? 'Col. redonda Ø' + fmtLen(c.d) : 'Col. ' + fmtLen(c.a) + '×' + fmtLen(c.b)} ×${c.c}</span><button data-del="col" data-i="${i}">Quitar</button></div>`).join('');
    $$('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i;
      if (b.dataset.del === 'muro') state.muros.splice(i, 1);
      if (b.dataset.del === 'vano') state.vanos.splice(i, 1);
      if (b.dataset.del === 'col') state.cols.splice(i, 1);
      renderMurosLists(); renderMurosSummary();
    }));
  }

  function calcMurosTotals() {
    const criterio = (document.querySelector('input[name="muro-criterio"]:checked') || { value: 'descontar' }).value;
    const areaBruta = state.muros.reduce((s, m) => s + m.l * m.h, 0);
    const areaVanos = state.vanos.reduce((s, v) => s + v.w * v.h * v.c, 0);
    const boqMl = state.vanos.reduce((s, v) => s + (v.tipo === 'ventana' ? 2 * (v.w + v.h) : 2 * v.h + v.w) * v.c, 0);
    const areaCols = state.cols.reduce((s, c) => s + (c.tipo === 'redonda' ? Math.PI * c.d * c.h : 2 * (c.a + c.b) * c.h) * c.c, 0);
    const areaNeta = Math.max(0, (criterio === 'descontar' ? areaBruta - areaVanos : areaBruta) + ($('#col-sumar-acabado').checked ? areaCols : 0));
    return { criterio, areaBruta, areaVanos, boqMl, areaCols, areaNeta };
  }

  function renderMurosSummary() {
    const t = calcMurosTotals();
    $('#muros-metrics-grid').innerHTML = [
      ['Muros / Techos', fmtArea(t.areaBruta), ''],
      ['Vanos descontados', t.criterio === 'descontar' ? fmtArea(t.areaVanos) : 'No descontados', ''],
      ['Boquillas lineales', fmtLen(t.boqMl), ''],
      ['Columnas', fmtArea(t.areaCols), ''],
      ['TOTAL NETO', fmtArea(t.areaNeta), 'highlight']
    ].map(([l, v, cls]) => `<div class="metric-item ${cls}"><span class="m-label">${l}</span><span class="m-val">${v}</span></div>`).join('');
    $('#muros-yields').innerHTML = `<p><strong>Pintura (2 manos aprox.):</strong> ${(t.areaNeta * 2 / 8).toFixed(1)} L | <strong>Yeso (40 kg):</strong> ${Math.ceil(t.areaNeta / 3.5)} bultos | <strong>Estuco (20 kg):</strong> ${Math.ceil(t.areaNeta / 5.5)} sacos</p>`;
  }

  function setupMuros() {
    $$('input[name="muro-criterio"]').forEach((r) => r.addEventListener('change', renderMurosSummary));
    $('#col-sumar-acabado').addEventListener('change', renderMurosSummary);
    $('#col-tipo').addEventListener('change', (e) => {
      $('#col-dims-cuad').classList.toggle('hidden', e.target.value !== 'cuadrada');
      $('#col-dims-red').classList.toggle('hidden', e.target.value !== 'redonda');
    });
    $('#btn-add-muro').addEventListener('click', () => {
      const l = num($('#muro-largo').value), h = num($('#muro-alto').value);
      if (l <= 0 || h <= 0) { toast('Captura largo y alto válidos.'); return; }
      state.muros.push({ nombre: $('#muro-nombre').value.trim() || `Muro ${state.muros.length + 1}`, l, h });
      $('#muro-nombre').value = ''; $('#muro-largo').value = ''; $('#muro-alto').value = '';
      renderMurosLists(); renderMurosSummary();
    });
    $('#btn-add-vano').addEventListener('click', () => {
      const w = num($('#vano-ancho').value), h = num($('#vano-alto').value), c = Math.max(1, Math.round(num($('#vano-cant').value, 1)));
      if (w <= 0 || h <= 0) { toast('Captura ancho y alto del vano.'); return; }
      state.vanos.push({ nombre: $('#vano-nombre').value.trim() || 'Vano', tipo: $('#vano-tipo').value, w, h, c });
      $('#vano-nombre').value = ''; $('#vano-ancho').value = ''; $('#vano-alto').value = '';
      renderMurosLists(); renderMurosSummary();
    });
    $('#btn-add-col').addEventListener('click', () => {
      const tipo = $('#col-tipo').value, h = num($('#col-alto').value), c = Math.max(1, Math.round(num($('#col-cant').value, 1)));
      const a = num($('#col-lado-a').value), b = num($('#col-lado-b').value), d = num($('#col-diametro').value);
      if (h <= 0 || (tipo === 'cuadrada' ? (a <= 0 || b <= 0) : d <= 0)) { toast('Completa medidas de columna.'); return; }
      state.cols.push({ tipo, h, c, a, b, d });
      renderMurosLists(); renderMurosSummary();
    });
    $('#btn-muros-report').addEventListener('click', () => {
      const t = calcMurosTotals();
      if (t.areaNeta <= 0 && t.areaBruta <= 0) { toast('Agrega al menos un muro o techo.'); return; }
      const rec = {
        id: Date.now(), tipo: 'Muros', fecha: fmtDate(), descuadreCm: 0,
        resumen: `Neto ${fmtArea(t.areaNeta)} • Boquillas ${fmtLen(t.boqMl)}`,
        diagramSVG: `<svg viewBox="0 0 460 120"><rect width="460" height="120" fill="#F8FAFC" stroke="#CBD5E1"/><text x="230" y="54" text-anchor="middle" fill="#0F172A" font-size="18" font-weight="800">Total Neto: ${fmtArea(t.areaNeta)}</text><text x="230" y="82" text-anchor="middle" fill="#475569" font-size="13">Boquillas: ${fmtLen(t.boqMl)} • Columnas: ${fmtArea(t.areaCols)}</text></svg>`,
        rows: [
          ['Criterio aplicado', t.criterio === 'descontar' ? 'Descontando vanos' : 'Medido parejo'],
          ['Muros/Techos brutos', fmtArea(t.areaBruta)],
          ['Vanos', fmtArea(t.areaVanos)],
          ['Boquillas lineales', fmtLen(t.boqMl)],
          ['Área columnas', fmtArea(t.areaCols)],
          ['Total Neto', fmtArea(t.areaNeta)]
        ],
        dictamen: `Cómputo de ${state.muros.length} muro(s), ${state.vanos.length} vano(s) y ${state.cols.length} grupo(s) de columnas.`
      };
      state.lastReport = rec; pushHistory(rec); openClientPrompt();
    });
    renderMurosSummary();
    setupWallPhoto();
  }

  /* FOTO CON REFERENCIA CALIBRADA */
  function setupWallPhoto() {
    const cvs = $('#canvas-muro-foto'), ctx = cvs.getContext('2d');
    const draw = () => {
      ctx.fillStyle = '#0B1222'; ctx.fillRect(0, 0, cvs.width, cvs.height);
      if (state.wallPhoto) {
        const s = Math.min(cvs.width / state.wallPhoto.width, cvs.height / state.wallPhoto.height);
        const w = state.wallPhoto.width * s, h = state.wallPhoto.height * s;
        ctx.drawImage(state.wallPhoto, (cvs.width - w) / 2, (cvs.height - h) / 2, w, h);
      } else {
        ctx.fillStyle = '#64748B'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Sube una foto frontal del muro', cvs.width / 2, cvs.height / 2);
      }
      state.wallPts.forEach((p, i) => {
        ctx.fillStyle = i < 2 ? '#06B6D4' : '#F59E0B';
        ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(i < 2 ? 'R' + (i + 1) : String(i - 1), p.x, p.y + 4);
      });
      if (state.wallPts.length >= 2) {
        ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(state.wallPts[0].x, state.wallPts[0].y); ctx.lineTo(state.wallPts[1].x, state.wallPts[1].y); ctx.stroke();
      }
      if (state.wallPts.length === 6) {
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(state.wallPts[2].x, state.wallPts[2].y);
        for (let i = 3; i < 6; i++) ctx.lineTo(state.wallPts[i].x, state.wallPts[i].y);
        ctx.closePath(); ctx.stroke();
      }
    };
    const updateStatus = () => {
      const n = state.wallPts.length;
      if (n < 2) $('#calib-status').textContent = `Paso 1/2: toca 2 extremos del objeto referencia (${n}/2).`;
      else if (n < 6) $('#calib-status').textContent = `Paso 2/2: toca las 4 esquinas del muro en orden (${n - 2}/4).`;
      else {
        const refPx = Math.hypot(state.wallPts[1].x - state.wallPts[0].x, state.wallPts[1].y - state.wallPts[0].y);
        const scale = num($('#ref-meters').value, 0.28) / Math.max(refPx, 1);
        const poly = state.wallPts.slice(2, 6);
        let aPx = 0;
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; aPx += poly[i].x * poly[j].y - poly[j].x * poly[i].y; }
        const area = Math.abs(aPx / 2) * scale * scale;
        const wAvg = (Math.hypot(poly[1].x - poly[0].x, poly[1].y - poly[0].y) + Math.hypot(poly[2].x - poly[3].x, poly[2].y - poly[3].y)) / 2 * scale;
        const hAvg = (Math.hypot(poly[3].x - poly[0].x, poly[3].y - poly[0].y) + Math.hypot(poly[2].x - poly[1].x, poly[2].y - poly[1].y)) / 2 * scale;
        state.wallLastCalc = { w: wAvg, h: hAvg, area };
        $('#calib-status').textContent = 'Calibración lista.';
        $('#foto-muro-metrics').innerHTML = `
          <div class="metric-item"><span class="m-label">Ancho aprox.</span><span class="m-val">${fmtLen(wAvg)}</span></div>
          <div class="metric-item"><span class="m-label">Alto aprox.</span><span class="m-val">${fmtLen(hAvg)}</span></div>
          <div class="metric-item highlight"><span class="m-label">Área muro</span><span class="m-val">${fmtArea(area)}</span></div>`;
        $('#foto-muro-result').classList.remove('hidden');
      }
      draw();
    };
    cvs.addEventListener('pointerdown', (e) => {
      if (state.wallPts.length >= 6) return;
      const r = cvs.getBoundingClientRect();
      state.wallPts.push({ x: (e.clientX - r.left) * (cvs.width / r.width), y: (e.clientY - r.top) * (cvs.height / r.height) });
      updateStatus();
    });
    $('#foto-muro-input').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.wallPhoto = img; state.wallPts = []; $('#foto-muro-name').textContent = f.name; $('#foto-muro-result').classList.add('hidden'); updateStatus(); });
    });
    $('#ref-preset').addEventListener('change', (e) => { if (e.target.value !== 'custom') $('#ref-meters').value = e.target.value; updateStatus(); });
    $('#btn-foto-undo').addEventListener('click', () => { state.wallPts.pop(); $('#foto-muro-result').classList.add('hidden'); updateStatus(); });
    $('#btn-foto-reset').addEventListener('click', () => { state.wallPts = []; $('#foto-muro-result').classList.add('hidden'); updateStatus(); });
    $('#btn-foto-to-list').addEventListener('click', () => {
      if (!state.wallLastCalc) return;
      state.muros.push({ nombre: 'Muro (Foto)', l: +state.wallLastCalc.w.toFixed(2), h: +state.wallLastCalc.h.toFixed(2) });
      renderMurosLists(); renderMurosSummary(); toast('Muro agregado a Medidas Rápidas');
    });
    $('#btn-foto-report').addEventListener('click', () => {
      if (!state.wallLastCalc) return;
      const rec = {
        id: Date.now(), tipo: 'Muro Foto', fecha: fmtDate(), descuadreCm: 0,
        resumen: `${fmtArea(state.wallLastCalc.area)} (${fmtLen(state.wallLastCalc.w)} × ${fmtLen(state.wallLastCalc.h)})`,
        diagramSVG: `<svg viewBox="0 0 460 120"><rect width="460" height="120" fill="#F8FAFC" stroke="#CBD5E1"/><text x="230" y="55" text-anchor="middle" fill="#0F172A" font-size="18" font-weight="800">Muro calibrado: ${fmtArea(state.wallLastCalc.area)}</text><text x="230" y="82" text-anchor="middle" fill="#475569" font-size="13">${fmtLen(state.wallLastCalc.w)} × ${fmtLen(state.wallLastCalc.h)}</text></svg>`,
        rows: [['Ancho estimado', fmtLen(state.wallLastCalc.w)], ['Alto estimado', fmtLen(state.wallLastCalc.h)], ['Área estimada', fmtArea(state.wallLastCalc.area)]],
        dictamen: 'Medición aproximada por foto frontal con referencia. Verificar en obra antes del corte final.'
      };
      state.lastReport = rec; pushHistory(rec); openClientPrompt();
    });
    draw();
  }

  /* FOTOMONTAJE MEMBRETADO (PISO, PLAFÓN Y CATÁLOGO) */
  function loadImageFile(file, cb) {
    const reader = new FileReader();
    reader.onload = () => { const img = new Image(); img.onload = () => cb(img); img.src = reader.result; };
    reader.readAsDataURL(file);
  }
  const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const bilerp = (q, u, v) => lerpPt(lerpPt(q[0], q[1], u), lerpPt(q[3], q[2], u), v);

  function drawDemoRoom(ctx, w, h, kind) {
    const wall = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    wall.addColorStop(0, '#334155'); wall.addColorStop(1, '#1E293B');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0F172A'; ctx.fillRect(0, h * 0.54, w, h * 0.46);
    ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, h * 0.54); ctx.lineTo(w * 0.14, h * 0.12); ctx.lineTo(w * 0.86, h * 0.12); ctx.lineTo(w, h * 0.54); ctx.stroke();
    ctx.fillStyle = 'rgba(248,250,252,0.08)'; ctx.fillRect(w * 0.14, h * 0.12, w * 0.72, h * 0.42);
    ctx.fillStyle = 'rgba(226,232,240,0.48)'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(kind === 'piso' ? 'Vista demo • Sube tu foto del piso' : 'Vista demo • Sube tu foto del techo', w / 2, h * 0.34);
  }

  function makeTilePatternCanvas(img, grout, cols, mode) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 600;
    const ctx = c.getContext('2d');
    ctx.fillStyle = grout; ctx.fillRect(0, 0, 600, 600);
    const cell = 600 / cols, gap = Math.max(2, Math.round(cell * 0.035));
    for (let r = 0; r < cols; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cell + gap / 2, y = r * cell + gap / 2, s = cell - gap;
        if (img) ctx.drawImage(img, x, y, s, s);
        else {
          ctx.fillStyle = mode === 'plaf' ? ((r + col) % 2 ? '#E2E8F0' : '#CBD5E1') : ((r + col) % 2 ? '#94A3B8' : '#7C8BA1');
          ctx.fillRect(x, y, s, s);
          if (mode === 'piso') {
            const g = ctx.createLinearGradient(x, y, x + s, y + s);
            g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
            ctx.fillStyle = g; ctx.fillRect(x, y, s, s);
          }
        }
      }
    }
    return c;
  }

  function drawTri(ctx, img, sx0, sy0, sx1, sy1, sx2, sy2, dx0, dy0, dx1, dy1, dx2, dy2) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(dx0, dy0); ctx.lineTo(dx1, dy1); ctx.lineTo(dx2, dy2); ctx.closePath(); ctx.clip();
    const denom = sx0 * (sy2 - sy1) - sx1 * sy2 + sx2 * sy1 + (sx1 - sx2) * sy0;
    if (Math.abs(denom) > 0.0001) {
      const m11 = -(sy0 * (dx2 - dx1) - sy1 * dx2 + sy2 * dx1 + (sy1 - sy2) * dx0) / denom;
      const m12 = (sy1 * dy2 + sy0 * (dy1 - dy2) - sy2 * dy1 + (sy2 - sy1) * dy0) / denom;
      const m21 = (sx0 * (dx2 - dx1) - sx1 * dx2 + sx2 * dx1 + (sx1 - sx2) * dx0) / denom;
      const m22 = -(sx1 * dy2 + sx0 * (dy1 - dy2) - sx2 * dy1 + (sx2 - sx1) * dy0) / denom;
      const dx = (sx0 * (sy2 * dx1 - sy1 * dx2) + sy0 * (sx1 * dx2 - sx2 * dx1) + (sx2 * sy1 - sx1 * sy2) * dx0) / denom;
      const dy = (sx0 * (sy2 * dy1 - sy1 * dy2) + sy0 * (sx1 * dy2 - sx2 * dy1) + (sx2 * sy1 - sx1 * sy2) * dy0) / denom;
      ctx.transform(m11, m12, m21, m22, dx, dy);
      ctx.drawImage(img, 0, 0);
    }
    ctx.restore();
  }

  function drawWarpedQuad(ctx, tex, q, opacity) {
    const N = 8; ctx.save(); ctx.globalAlpha = opacity;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const u0 = c / N, u1 = (c + 1) / N, v0 = r / N, v1 = (r + 1) / N;
        const p00 = bilerp(q, u0, v0), p10 = bilerp(q, u1, v0), p01 = bilerp(q, u0, v1), p11 = bilerp(q, u1, v1);
        const sx0 = u0 * tex.width, sx1 = u1 * tex.width, sy0 = v0 * tex.height, sy1 = v1 * tex.height;
        drawTri(ctx, tex, sx0, sy0, sx1, sy0, sx1, sy1, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
        drawTri(ctx, tex, sx0, sy0, sx1, sy1, sx0, sy1, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
      }
    }
    ctx.restore();
  }

  function drawLetterheadBands(ctx, W, H, subtitle) {
    const topH = 82, botH = 56;
    ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, topH);
    ctx.fillStyle = '#F59E0B'; ctx.fillRect(0, topH - 4, W, 4);
    drawLogoOnCanvas(ctx, 18, 11, 58);

    ctx.textAlign = 'left'; ctx.fillStyle = '#F59E0B'; ctx.font = '900 24px Arial, sans-serif';
    ctx.fillText('90 GRADOS — PRECISIÓN EN OBRA', 90, 38);
    ctx.fillStyle = '#06B6D4'; ctx.font = '700 14px Arial, sans-serif';
    ctx.fillText(subtitle, 90, 61);

    ctx.textAlign = 'right'; ctx.fillStyle = '#F8FAFC'; ctx.font = '700 14px Arial, sans-serif';
    const who = [state.profile.empresa, state.profile.nombre].filter(Boolean).join(' • ') || 'Propuesta Visual Técnica';
    const phone = [state.profile.telEmpresa, state.profile.tel].filter(Boolean).join(' / ');
    ctx.fillText(who.slice(0, 38), W - 20, 36);
    ctx.fillStyle = '#CBD5E1'; ctx.font = '600 13px Arial, sans-serif';
    ctx.fillText([phone, fmtDate()].filter(Boolean).join('  •  '), W - 20, 58);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    roundRect(ctx, W - 188, H - botH - 46, 172, 34, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#F8FAFC'; ctx.font = '800 13px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('90° • 90 Grados', W - 102, H - botH - 24);
    ctx.restore();

    ctx.fillStyle = '#0F172A'; ctx.fillRect(0, H - botH, W, botH);
    ctx.fillStyle = '#06B6D4'; ctx.fillRect(0, H - botH, W, 2);
    ctx.fillStyle = '#E2E8F0'; ctx.font = '600 14px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Simulación referencial membretada con 90 Grados — Herramienta de Precisión en Obra', W / 2, H - 22);
  }

  function renderSimCanvas(kind, forExport = false) {
    const cvs = kind === 'piso' ? $('#canvas-piso-sim') : $('#canvas-plaf-sim');
    const ctx = cvs.getContext('2d');
    const W = cvs.width, H = cvs.height, topH = 82, botH = 56, innerH = H - topH - botH;
    const photo = kind === 'piso' ? state.pisoPhoto : state.plafPhoto;
    const tile = kind === 'piso' ? state.pisoTile : state.plafTile;
    const normQuad = kind === 'piso' ? state.pisoQuad : state.plafQuad;
    const cols = kind === 'piso' ? +$('#piso-sim-scale').value : +$('#plaf-sim-scale').value;
    const opacity = (kind === 'piso' ? +$('#piso-sim-opacity').value : +$('#plaf-sim-opacity').value) / 100;
    const grout = kind === 'piso' ? $('#piso-sim-grout').value : '#334155';

    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, topH, W, innerH); ctx.clip();
    if (photo) {
      const s = Math.max(W / photo.width, innerH / photo.height);
      const dw = photo.width * s, dh = photo.height * s;
      ctx.drawImage(photo, (W - dw) / 2, topH + (innerH - dh) / 2, dw, dh);
    } else {
      ctx.save(); ctx.translate(0, topH); drawDemoRoom(ctx, W, innerH, kind); ctx.restore();
    }
    const qPx = normQuad.map((p) => ({ x: p.x * W, y: topH + p.y * innerH }));
    drawWarpedQuad(ctx, makeTilePatternCanvas(tile, grout, cols, kind), qPx, opacity);

    if (!forExport) {
      ctx.strokeStyle = '#06B6D4'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(qPx[0].x, qPx[0].y); qPx.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath(); ctx.stroke();
      qPx.forEach((p, i) => {
        ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#F59E0B'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), p.x, p.y + 5);
      });
    }
    ctx.restore();
    drawLetterheadBands(ctx, W, H, kind === 'piso' ? 'Fotomontaje Visual • Colocación de Piso' : 'Fotomontaje Visual • Plafón y Tablaroca');
  }

  function exportSimPNG(kind) {
    renderSimCanvas(kind, true);
    const cvs = kind === 'piso' ? $('#canvas-piso-sim') : $('#canvas-plaf-sim');
    const dataUrl = cvs.toDataURL('image/png');
    renderSimCanvas(kind, false);
    return { dataUrl, cvs, name: `90grados-${kind}-membretado.png` };
  }

  async function shareCanvas(kind) {
    const pkg = kind === 'cat'
      ? { dataUrl: $('#canvas-cat-sim').toDataURL('image/png'), cvs: $('#canvas-cat-sim'), name: '90grados-catalogo-membretado.png' }
      : exportSimPNG(kind);
    if (navigator.share && navigator.canShare) {
      try {
        const blob = await new Promise((res) => pkg.cvs.toBlob(res, 'image/png'));
        const file = new File([blob], pkg.name, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: '90 Grados — Propuesta Membretada', files: [file] });
          return;
        }
      } catch {}
    }
    downloadDataURL(pkg.dataUrl, pkg.name);
    toast('Imagen descargada para compartir.');
  }

  function bindQuadDrag(kind) {
    const cvs = kind === 'piso' ? $('#canvas-piso-sim') : $('#canvas-plaf-sim');
    const topH = 82, botH = 56;
    const toNorm = (e) => {
      const r = cvs.getBoundingClientRect();
      const x = (e.clientX - r.left) * (cvs.width / r.width);
      const y = (e.clientY - r.top) * (cvs.height / r.height);
      const innerH = cvs.height - topH - botH;
      return { x: Math.max(0.01, Math.min(0.99, x / cvs.width)), y: Math.max(0.01, Math.min(0.99, (y - topH) / innerH)) };
    };
    cvs.addEventListener('pointerdown', (e) => {
      const n = toNorm(e), q = kind === 'piso' ? state.pisoQuad : state.plafQuad;
      let best = -1, bestD = 0.09;
      q.forEach((p, i) => { const d = Math.hypot(p.x - n.x, p.y - n.y); if (d < bestD) { bestD = d; best = i; } });
      if (best >= 0) {
        if (kind === 'piso') state.pisoDrag = best; else state.plafDrag = best;
        cvs.setPointerCapture(e.pointerId);
      }
    });
    cvs.addEventListener('pointermove', (e) => {
      const idx = kind === 'piso' ? state.pisoDrag : state.plafDrag;
      if (idx < 0) return;
      (kind === 'piso' ? state.pisoQuad : state.plafQuad)[idx] = toNorm(e);
      renderSimCanvas(kind, false);
    });
    const end = () => { if (kind === 'piso') state.pisoDrag = -1; else state.plafDrag = -1; };
    cvs.addEventListener('pointerup', end);
    cvs.addEventListener('pointercancel', end);
  }

  /* CATÁLOGO DECORATIVO PLAFÓN */
  function catalogSVGThumb(id) {
    if (id === 'cajillo') return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><rect x="10" y="10" width="100" height="40" fill="#0F172A" stroke="#FDE68A" stroke-width="3"/></svg>`;
    if (id === 'nube') return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><rect x="24" y="16" width="72" height="28" rx="6" fill="#CBD5E1" stroke="#FDE68A" stroke-width="3"/></svg>`;
    if (id === 'doble') return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><rect x="8" y="8" width="104" height="44" fill="#334155" stroke="#67E8F9" stroke-width="2"/><rect x="22" y="18" width="76" height="24" fill="#0F172A" stroke="#FDE68A" stroke-width="2.5"/></svg>`;
    if (id === 'lineas') return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><line x1="15" y1="18" x2="105" y2="18" stroke="#FDE68A" stroke-width="3"/><line x1="15" y1="30" x2="105" y2="30" stroke="#FDE68A" stroke-width="3"/><line x1="15" y1="42" x2="105" y2="42" stroke="#FDE68A" stroke-width="3"/></svg>`;
    if (id === 'reticula') return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><path d="M10 10h100v40H10zM43 10v40M76 10v40M10 30h100" fill="none" stroke="#94A3B8" stroke-width="2"/></svg>`;
    return `<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#1E293B"/><rect x="12" y="10" width="96" height="40" fill="none" stroke="#CBD5E1" stroke-width="4"/><circle cx="24" cy="18" r="2.5" fill="#FDE68A"/><circle cx="96" cy="18" r="2.5" fill="#FDE68A"/><circle cx="24" cy="42" r="2.5" fill="#FDE68A"/><circle cx="96" cy="42" r="2.5" fill="#FDE68A"/></svg>`;
  }

  function renderCatalogCanvas() {
    const cvs = $('#canvas-cat-sim'), ctx = cvs.getContext('2d');
    const W = cvs.width, H = cvs.height, topH = 82, botH = 56, innerH = H - topH - botH;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, topH, W, innerH); ctx.clip();
    if (state.catPhoto) {
      const s = Math.max(W / state.catPhoto.width, innerH / state.catPhoto.height);
      const dw = state.catPhoto.width * s, dh = state.catPhoto.height * s;
      ctx.drawImage(state.catPhoto, (W - dw) / 2, topH + (innerH - dh) / 2, dw, dh);
    } else {
      ctx.save(); ctx.translate(0, topH); drawDemoRoom(ctx, W, innerH, 'plaf'); ctx.restore();
    }
    const cx = W / 2 + (+$('#cat-pos-x').value / 100) * W;
    const cy = topH + (+$('#cat-pos-y').value / 100) * innerH;
    const sc = +$('#cat-scale').value / 100, led = $('#cat-led-color').value;
    const rw = 520 * sc, rh = 190 * sc;
    ctx.save(); ctx.translate(cx, cy); ctx.shadowColor = led; ctx.shadowBlur = 22;
    if (state.catDesign === 'cajillo') {
      ctx.fillStyle = 'rgba(241,245,249,0.88)'; ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      ctx.fillStyle = 'rgba(15,23,42,0.72)'; ctx.fillRect(-rw / 2 + 28, -rh / 2 + 22, rw - 56, rh - 44);
      ctx.strokeStyle = led; ctx.lineWidth = 5; ctx.strokeRect(-rw / 2 + 28, -rh / 2 + 22, rw - 56, rh - 44);
    } else if (state.catDesign === 'nube') {
      roundRect(ctx, -rw * 0.42, -rh * 0.36, rw * 0.84, rh * 0.72, 18);
      ctx.fillStyle = 'rgba(248,250,252,0.92)'; ctx.fill();
      ctx.strokeStyle = led; ctx.lineWidth = 6; ctx.stroke();
    } else if (state.catDesign === 'doble') {
      ctx.fillStyle = 'rgba(226,232,240,0.85)'; ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      ctx.strokeStyle = led; ctx.lineWidth = 4; ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      ctx.fillStyle = 'rgba(15,23,42,0.80)'; ctx.fillRect(-rw * 0.34, -rh * 0.28, rw * 0.68, rh * 0.56);
      ctx.strokeStyle = led; ctx.lineWidth = 5; ctx.strokeRect(-rw * 0.34, -rh * 0.28, rw * 0.68, rh * 0.56);
    } else if (state.catDesign === 'lineas') {
      ctx.fillStyle = 'rgba(226,232,240,0.70)'; ctx.fillRect(-rw / 2, -rh * 0.4, rw, rh * 0.8);
      ctx.strokeStyle = led; ctx.lineWidth = 7;
      for (const dy of [-rh * 0.24, 0, rh * 0.24]) { ctx.beginPath(); ctx.moveTo(-rw * 0.44, dy); ctx.lineTo(rw * 0.44, dy); ctx.stroke(); }
    } else if (state.catDesign === 'reticula') {
      ctx.fillStyle = 'rgba(226,232,240,0.65)'; ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { const x = -rw / 2 + (rw * i) / 4; ctx.beginPath(); ctx.moveTo(x, -rh / 2); ctx.lineTo(x, rh / 2); ctx.stroke(); }
      for (let j = 0; j <= 2; j++) { const y = -rh / 2 + (rh * j) / 2; ctx.beginPath(); ctx.moveTo(-rw / 2, y); ctx.lineTo(rw / 2, y); ctx.stroke(); }
      ctx.strokeStyle = led; ctx.lineWidth = 3; ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
    } else {
      ctx.strokeStyle = 'rgba(248,250,252,0.92)'; ctx.lineWidth = 22; ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      ctx.fillStyle = led;
      for (const [sx, sy] of [[-rw / 2, -rh / 2], [0, -rh / 2], [rw / 2, -rh / 2], [-rw / 2, rh / 2], [0, rh / 2], [rw / 2, rh / 2]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore(); ctx.restore();
    drawLetterheadBands(ctx, W, H, 'Catálogo Decorativo • Plafón Arquitectónico');
  }

  function setupSimulators() {
    $('#piso-foto-area').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.pisoPhoto = img; $('#piso-foto-area-name').textContent = f.name; renderSimCanvas('piso'); });
    });
    $('#piso-foto-pieza').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.pisoTile = img; $('#piso-foto-pieza-name').textContent = f.name; renderSimCanvas('piso'); });
    });
    ['#piso-sim-scale', '#piso-sim-opacity', '#piso-sim-grout'].forEach((s) => $(s).addEventListener('input', () => renderSimCanvas('piso')));
    $('#btn-piso-quad-reset').addEventListener('click', () => { state.pisoQuad = [{ x: 0.10, y: 0.56 }, { x: 0.90, y: 0.56 }, { x: 0.98, y: 0.96 }, { x: 0.02, y: 0.96 }]; renderSimCanvas('piso'); });
    $('#btn-dl-piso-sim').addEventListener('click', () => { const r = exportSimPNG('piso'); downloadDataURL(r.dataUrl, r.name); toast('PNG membretado descargado'); });
    $('#btn-share-piso-sim').addEventListener('click', () => shareCanvas('piso'));
    bindQuadDrag('piso');

    $('#plaf-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.plafPhoto = img; $('#plaf-foto-techo-name').textContent = f.name; renderSimCanvas('plaf'); });
    });
    $('#plaf-foto-panel').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.plafTile = img; $('#plaf-foto-panel-name').textContent = f.name; renderSimCanvas('plaf'); });
    });
    ['#plaf-sim-scale', '#plaf-sim-opacity'].forEach((s) => $(s).addEventListener('input', () => renderSimCanvas('plaf')));
    $('#btn-plaf-quad-reset').addEventListener('click', () => { state.plafQuad = [{ x: 0.10, y: 0.05 }, { x: 0.90, y: 0.05 }, { x: 0.96, y: 0.48 }, { x: 0.04, y: 0.48 }]; renderSimCanvas('plaf'); });
    $('#btn-dl-plaf-sim').addEventListener('click', () => { const r = exportSimPNG('plaf'); downloadDataURL(r.dataUrl, r.name); toast('PNG membretado descargado'); });
    $('#btn-share-plaf-sim').addEventListener('click', () => shareCanvas('plaf'));
    bindQuadDrag('plaf');

    $('#catalog-grid').innerHTML = CATALOG_DESIGNS.map((d) =>
      `<button type="button" class="cat-card ${d.id === state.catDesign ? 'active' : ''}" data-design="${d.id}">${catalogSVGThumb(d.id)}<strong>${d.name}</strong><small>${d.desc}</small></button>`).join('');
    $$('#catalog-grid .cat-card').forEach((b) => b.addEventListener('click', () => {
      state.catDesign = b.dataset.design;
      $$('#catalog-grid .cat-card').forEach((x) => x.classList.toggle('active', x.dataset.design === state.catDesign));
      renderCatalogCanvas();
    }));
    $('#cat-foto-techo').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadImageFile(f, (img) => { state.catPhoto = img; $('#cat-foto-techo-name').textContent = f.name; renderCatalogCanvas(); });
    });
    ['#cat-pos-y', '#cat-pos-x', '#cat-scale', '#cat-led-color'].forEach((s) => $(s).addEventListener('input', renderCatalogCanvas));
    $('#btn-dl-cat-sim').addEventListener('click', () => { renderCatalogCanvas(); downloadDataURL($('#canvas-cat-sim').toDataURL('image/png'), '90grados-catalogo-membretado.png'); toast('Propuesta membretada descargada'); });
    $('#btn-share-cat-sim').addEventListener('click', () => shareCanvas('cat'));
  }

  /* HISTORIAL, INFORMES Y CONSEJOS */
  function pushHistory(rec) {
    state.history.unshift(rec);
    state.history = state.history.slice(0, 30);
    saveJSON(KEYS.history, state.history);
  }

  function renderHistory() {
    const box = $('#history-list');
    if (!state.history.length) {
      box.innerHTML = `<div class="card"><p class="muted-text">Aún no hay mediciones guardadas. Realiza un cálculo en Piso, Plafón o Muros.</p></div>`;
      return;
    }
    box.innerHTML = state.history.map((h, i) => `
      <div class="history-card">
        <div class="history-top"><span class="hist-tag">${esc(h.tipo)}</span><small class="muted-text">${esc(h.fecha)}</small></div>
        <p>${esc(h.resumen)}</p>
        <div class="btn-row mt-sm">
          <button type="button" class="btn btn-cyan small-btn" data-hist-rpt="${i}">Ver Informe</button>
          <button type="button" class="btn btn-ghost small-btn" data-hist-del="${i}">Borrar</button>
        </div>
      </div>`).join('');
    $$('[data-hist-rpt]').forEach((b) => b.addEventListener('click', () => { state.lastReport = state.history[+b.dataset.histRpt]; openClientPrompt(); }));
    $$('[data-hist-del]').forEach((b) => b.addEventListener('click', () => { state.history.splice(+b.dataset.histDel, 1); saveJSON(KEYS.history, state.history); renderHistory(); }));
  }

  function openClientPrompt() {
    if (!state.lastReport) { toast('Primero realiza un cálculo.'); return; }
    $('#client-prompt-modal').classList.remove('hidden');
  }

  function renderLetterReport(cliente, espacio) {
    const r = state.lastReport, p = state.profile;
    $('#report-sheet').innerHTML = `
      <div class="rpt-header">
        <div class="rpt-brand">
          ${getLogoSVG(54)}
          <div>
            <h1>${esc(p.empresa || '90 Grados — Precisión en Obra')}</h1>
            <p>${esc([p.nombre, p.tel].filter(Boolean).join(' • ') || 'Profesional de la Construcción')}</p>
            ${p.telEmpresa ? `<p>Tel. Empresa: ${esc(p.telEmpresa)}</p>` : ''}
          </div>
        </div>
        <div class="rpt-meta">
          <p><strong>Folio:</strong> ${folioNow()}</p>
          <p><strong>Fecha:</strong> ${esc(r.fecha)}</p>
          <p><strong>Módulo:</strong> ${esc(r.tipo)}</p>
        </div>
      </div>
      <div class="rpt-client-box">
        <span><strong>Cliente:</strong> ${esc(cliente || 'Público en general')}</span>
        <span><strong>Área / Espacio:</strong> ${esc(espacio || 'Área evaluada')}</span>
      </div>
      <div class="rpt-diagram">${r.diagramSVG}</div>
      <table class="rpt-table">
        ${r.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
      </table>
      <div class="rpt-dictamen"><strong>Dictamen Técnico:</strong> ${esc(r.dictamen)}</div>
      <div class="rpt-footer">Documento técnico generado con 90 Grados — Herramienta de Precisión en Obra</div>`;
    $('#report-modal').classList.remove('hidden');
  }

  function openTipsModal() {
    const big = state.history.some((h) => h.descuadreCm > 3);
    const count = state.history.length;
    $('#tips-content').innerHTML = `
      <p><strong>Tema activo:</strong> ${THEME_LABELS[state.settings.theme]}</p>
      <ul>
        ${big ? '<li><strong>Descuadres &gt; 3 cm detectados:</strong> calcula 15% de merma y arranca siempre sobre tu línea maestra en el muro más visible.</li>' : '<li><strong>Regla 3-4-5:</strong> verifica escuadras rápidas en obra antes de tirar la primera hilada o canal listón.</li>'}
        ${count < 2 ? '<li><strong>Primeros pasos:</strong> mide ambos lados y ambas diagonales en cruz para detectar si el cuarto se abre o se cierra.</li>' : `<li><strong>Historial activo (${count} registros):</strong> puedes abrir cualquier informe pasado desde <em>Historial de Obra</em>.</li>`}
        <li><strong>Fotomontaje membretado:</strong> en <em>Piso</em> y <em>Plafón</em> arrastra las 4 esquinas directamente con el dedo y pulsa <em>Descargar PNG Membretado</em>.</li>
      </ul>`;
    $('#tips-modal').classList.remove('hidden');
  }

  /* INICIALIZACIÓN */
  function init() {
    initLogos();
    applyTheme(state.settings.theme);
    applyUnit(state.settings.unit);
    updateNetworkPill();
    window.addEventListener('online', updateNetworkPill);
    window.addEventListener('offline', updateNetworkPill);

    setupNavigation();
    setupSecurity();
    setupProfileAndOnboarding();
    setupMuros();
    setupSimulators();

    $('#piso-formato').addEventListener('change', (e) => $('#piso-custom-dims').classList.toggle('hidden', e.target.value !== 'custom'));
    $('#btn-calc-piso').addEventListener('click', () => calcPiso(false));
    $('#btn-piso-report').addEventListener('click', openClientPrompt);
    $('#btn-calc-plafon').addEventListener('click', () => calcPlafon(false));
    $('#btn-plafon-report').addEventListener('click', openClientPrompt);
    $('#btn-clear-history').addEventListener('click', () => { state.history = []; saveJSON(KEYS.history, state.history); renderHistory(); toast('Historial limpio'); });

    $('#client-prompt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      $('#client-prompt-modal').classList.add('hidden');
      renderLetterReport($('#rpt-cliente').value.trim(), $('#rpt-espacio').value.trim());
    });
    $('#btn-print-pdf').addEventListener('click', () => window.print());
    $('#btn-share-wa').addEventListener('click', () => {
      const r = state.lastReport; if (!r) return;
      const txt = `Informe 90 Grados (${r.tipo})\n${r.resumen}\n${r.dictamen}`;
      window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
    });

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    setTimeout(() => {
      $('#splash-screen').classList.add('hidden');
      if (!localStorage.getItem(KEYS.onboarded)) {
        $('#onboarding-screen').classList.remove('hidden');
      } else if (state.settings.lockEnabled && localStorage.getItem(KEYS.pinHash)) {
        $('#lock-screen').classList.remove('hidden');
        updatePinDots();
        if (state.settings.bioEnabled) {
          $('#biometric-box').classList.remove('hidden');
          $('#pin-pad-box').classList.add('hidden');
          tryBiometric();
        }
      } else {
        $('#app-shell').classList.remove('hidden');
      }
    }, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
