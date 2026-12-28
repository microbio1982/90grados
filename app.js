if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}

function heron(a, b, c) {
  var s = (a + b + c) / 2;
  var t = s * (s - a) * (s - b) * (s - c);
  return t > 0 && isFinite(t) ? Math.sqrt(t) : 0;
}

function showView(id) {
  document.querySelectorAll('[data-view]').forEach(function (el) {
    el.classList.toggle('hidden', el.getAttribute('data-view') !== id);
  });
  if (id === 'home' && window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  if (id === 'historial') renderModuleHistory();
  if (id === 'trabajos') {
    if (window.Precios90G) window.Precios90G.close();
    var membrete = document.getElementById('membrete-modal');
    if (membrete) membrete.classList.add('hidden');
    if (window.cerrarAsistenteIA) window.cerrarAsistenteIA();
    syncCotizadorTheme();
    requestCotizadorHeight();
    window.setTimeout(function () {
      syncCotizadorTheme();
      requestCotizadorHeight();
    }, 120);
  }
}

function syncCotizadorTheme(theme) {
  var frame = document.getElementById('cotizador-zonas-frame');
  if (!frame || !frame.contentWindow) return;
  var activeTheme = theme || document.documentElement.getAttribute('data-theme') || 'ingenieria';
  var targetOrigin = window.location.protocol === 'file:' || window.location.origin === 'null' ? '*' : window.location.origin;
  frame.contentWindow.postMessage({ type: '90g-theme', theme: activeTheme }, targetOrigin);
}

function requestCotizadorHeight() {
  var frame = document.getElementById('cotizador-zonas-frame');
  if (frame && frame.contentWindow) {
    var targetOrigin = window.location.protocol === 'file:' || window.location.origin === 'null' ? '*' : window.location.origin;
    frame.contentWindow.postMessage({ type: '90g-request-height' }, targetOrigin);
  }
}

window.__90gSyncCotizadorTheme = syncCotizadorTheme;

var cotizadorModalOpen = false;
var cotizadorScrollAntes = 0;

window.addEventListener('message', function (event) {
  var frame = document.getElementById('cotizador-zonas-frame');
  var isLocalFileMessage = window.location.protocol === 'file:' && event.origin === 'null' &&
    frame && frame.contentWindow === event.source;
  if ((!isLocalFileMessage && event.origin !== window.location.origin) ||
      !frame || frame.contentWindow !== event.source || !event.data ||
      event.data.type !== '90g-cotizador-height') return;
  var height = Number(event.data.height);
  if (!Number.isFinite(height) || height < 200) return;
  var nextHeight = Math.max(320, Math.min(20000, Math.ceil(height)));
  if (frame.clientHeight !== nextHeight) frame.style.height = nextHeight + 'px';

  // Al abrir un modal se muestra su inicio; al cerrarlo se regresa a donde estaba
  var modalOpen = !!event.data.modalOpen;
  if (modalOpen !== cotizadorModalOpen && frame.offsetParent) {
    if (modalOpen) {
      cotizadorScrollAntes = window.scrollY;
      var header = document.querySelector('.app-header');
      var top = frame.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0);
      window.scrollTo(0, Math.max(0, top));
    } else {
      window.scrollTo(0, cotizadorScrollAntes);
    }
    cotizadorModalOpen = modalOpen;
  }
});

window.addEventListener('storage', function (event) {
  if (!event || event.key === '90g_theme') syncCotizadorTheme(event.newValue || 'ingenieria');
});

window.addEventListener('resize', requestCotizadorHeight);

window.addEventListener('DOMContentLoaded', function () {
  var frame = document.getElementById('cotizador-zonas-frame');
  if (frame) {
    frame.addEventListener('load', function () {
      syncCotizadorTheme();
      requestCotizadorHeight();
    });
  }
  syncCotizadorTheme();
  requestCotizadorHeight();
});

function calcPisoUI() {
  var f = Number(document.getElementById('p-frente').value) || 4;
  var fo = Number(document.getElementById('p-fondo').value) || f;
  var iz = Number(document.getElementById('p-izq').value) || 4;
  var de = Number(document.getElementById('p-der').value) || iz;
  var d1 = Number(document.getElementById('p-d1').value) || Math.hypot((f + fo) / 2, (iz + de) / 2);
  var d2 = Number(document.getElementById('p-d2').value) || d1;
  var formatoEl = document.getElementById('p-formato') || document.getElementById('p-loseta');
  var formato = formatoEl ? formatoEl.value : '45x45';

  var res = __90gCalcPisoPreciso(f, fo, iz, de, d1, d2, formato);
  var m2Caja = Number(document.getElementById('p-m2caja').value) || 1.44;
  var cajas = res.areaConMerma > 0 ? Math.ceil(res.areaConMerma / m2Caja) : 0;
  var boq = res.areaPromedio > 0 ? Math.max(1, Math.ceil(res.areaPromedio / 12)) : 0;
  var hiloTexto = res.direccion === 'A escuadra'
    ? 'A escuadra (0.0 cm/m)'
    : res.direccion + ' ' + res.desfaseCmPorMetro.toFixed(1) + ' cm/m';

  var out = document.getElementById('p-result');
  out.innerHTML =
    '<strong>Área Herón (promedio 2 diag.):</strong> ' + res.areaPromedio.toFixed(2) + ' m²' +
    ' · <strong>Δ Diagonal:</strong> ' + res.diffCm.toFixed(1) + ' cm' +
    ' · <strong>Merma:</strong> ' + res.mermaPct + '%<br>' +
    '<strong>Total con merma:</strong> ' + res.areaConMerma.toFixed(2) + ' m²' +
    ' · <strong>Cajas:</strong> ' + cajas +
    ' · <strong>Adhesivo 20 kg:</strong> ' + res.bultos + ' bultos (' + res.rendimiento.toFixed(1) + ' m²/bulto)' +
    ' · <strong>Boquilla:</strong> ' + boq + ' bolsas<br>' +
    '<strong>Hilo Maestro (3-4-5):</strong> ' + hiloTexto;
  __90gUpdateModulePreview('piso');
}

function calcTablarocaUI() {
  var sys = document.getElementById('plaf-sistema').value;
  var l = Number(document.getElementById('t-largo').value) || 4;
  var a = Number(document.getElementById('t-ancho').value) || 3;
  var spotsEl = document.getElementById('t-spots') || document.getElementById('plaf-spots');
  var lamparasEl = document.getElementById('t-lamparas') || document.getElementById('plaf-lamparas');
  var spots = spotsEl ? (Number(spotsEl.value) || 0) : 0;
  var lamparas = lamparasEl ? (Number(lamparasEl.value) || 0) : 0;

  var res = __90gCalcTablarocaPreciso(sys, l, a, spots, lamparas);
  var lumHtml = ' · <strong>Luminarias:</strong> ' + res.totalLum +
    ' (' + res.spots + ' spots, ' + res.lamparas + ' lámparas)';

  var tipoEtiqueta = res.tipo === 'placa_muro' ? 'Muro 2 caras' : 'Plafón liso';
  var outHtml =
    '<strong>Sistema:</strong> ' + sys + ' (' + tipoEtiqueta + ') · <strong>Área:</strong> ' + res.area.toFixed(2) + ' m²<br>' +
    '<strong>Hojas 1.22×2.44 (+10%):</strong> ' + res.hojas +
    ' · <strong>Redimix 28 kg:</strong> ' + res.redimix + ' cubeta(s)' +
    ' · <strong>Cinta:</strong> ' + res.cinta + ' rollo(s)' +
    ' · <strong>Tornillos:</strong> ' + res.tornillos + ' pzas' +
    lumHtml;

  document.getElementById('t-result').innerHTML = outHtml;
  var printEl = document.getElementById('t-print-result');
  if (printEl) {
    printEl.innerHTML = outHtml;
  }
  __90gUpdateModulePreview('tablaroca');
}

function onMatChange() {
  var val = document.getElementById('m-material').value;
  if (val.indexOf('imperm') === 0) {
    document.getElementById('m-area-mode').value = 'techo';
  }
  calcMurosUI();
}

function calcMurosUI() {
  var mode = document.getElementById('m-area-mode').value;
  var mat = document.getElementById('m-material').value;
  var l = Number(document.getElementById('m-largo').value) || 4;
  var a = Number(document.getElementById('m-ancho').value) || 3.5;
  var h = Number(document.getElementById('m-alto').value) || 2.6;
  var vanosEl = document.getElementById('m-vanos') || document.getElementById('m-descuento-vanos');
  var vanos = vanosEl ? Math.max(0, Number(vanosEl.value) || 0) : 0;

  var m2Bruta = mode === 'muro' ? l * h : mode === 'cuarto' ? 2 * (l + a) * h + l * a : l * a;
  var m2 = Math.max(0, m2Bruta - vanos);
  var res = '';

  if (mat === 'yeso') {
    var y = __90gCalcMurosPreciso(m2Bruta, vanos, 1, 'yeso');
    res = y.cantidad + ' bultos yeso 40 kg';
  } else if (mat === 'mortero') {
    var mo = __90gCalcMurosPreciso(m2Bruta, vanos, 1, 'mortero');
    res = mo.cantidad + ' bultos mortero 50 kg';
  } else if (mat === 'estuco') {
    var es = __90gCalcMurosPreciso(m2Bruta, vanos, 1, 'estuco');
    res = es.cantidad + ' sacos estuco 25 kg';
  } else if (mat === 'pintura1') {
    var p1 = __90gCalcMurosPreciso(m2Bruta, vanos, 1, 'pintura');
    res = Math.ceil(p1.cantidad) + ' L pintura (1 mano)';
  } else if (mat === 'pintura2') {
    var p2 = __90gCalcMurosPreciso(m2Bruta, vanos, 2, 'pintura');
    res = Math.ceil(p2.cantidad) + ' L pintura (2 manos)';
  } else if (mat === 'imperm1') {
    var i1 = __90gCalcMurosPreciso(m2Bruta, vanos, 1, 'imperm1');
    res = Math.ceil(i1.cantidad) + ' L imperm. (1 mano) · ' + i1.cubetas19L + ' cubeta(s) 19 L';
  } else if (mat === 'imperm2') {
    var i2 = __90gCalcMurosPreciso(m2Bruta, vanos, 2, 'imperm2');
    res = Math.ceil(i2.cantidad) + ' L imperm. (2 manos) · ' + i2.cubetas19L + ' cubeta(s) 19 L';
  } else if (mat === 'imperm_malla') {
    var im = __90gCalcMurosPreciso(m2Bruta, vanos, 2, 'imperm_malla');
    res = Math.ceil(im.cantidad) + ' L imperm. · ' + im.cubetas19L + ' cubeta(s) 19 L + ' +
      im.mallaM2.toFixed(2) + ' m² malla (' + im.rollos100 + ' rollo(s) de 100 m²)';
  } else {
    res = (m2 / 3).toFixed(2) + ' L cemento plástico · ' + Math.ceil(m2 / 12) + ' cubeta(s) 4 L';
  }

  var vanosInfo = vanos > 0 ? ' (bruta ' + m2Bruta.toFixed(2) + ' − vanos ' + vanos.toFixed(2) + ' m²)' : '';
  document.getElementById('m-result').innerHTML =
    '<strong>Superficie:</strong> ' + m2.toFixed(2) + ' m²' + vanosInfo + ' · <strong>Material:</strong> ' + res;
  __90gUpdateModulePreview('muros');
}

window.addEventListener('DOMContentLoaded', function () {
  var t = localStorage.getItem('90g_theme') || 'ingenieria';
  if (window.set90gTheme) window.set90gTheme(t);
  calcPisoUI();
  calcTablarocaUI();
  calcMurosUI();
  ['piso', 'tablaroca', 'muros'].forEach(__90gRenderModuleBreakdown);
  renderModuleHistory();
});

var __90gModuleItemsKey = '90g_module_items_v1';
var __90gModuleHistoryKey = '90g_module_history_v1';

function __90gReadStoredList(key) {
  try {
    var value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch (e) {
    return [];
  }
}

function __90gWriteStoredList(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    __90gShowModuleToast('No se pudo guardar en este dispositivo.');
    return false;
  }
}

function __90gShowModuleToast(message) {
  var toast = document.getElementById('module-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(window.__90gModuleToastTimer);
  window.__90gModuleToastTimer = setTimeout(function () { toast.classList.add('hidden'); }, 2200);
}

function __90gCurrentReportData(moduleName) {
  var previousModule = __90gReportModule;
  __90gReportModule = moduleName;
  try {
    return __90gReportSnapshot();
  } finally {
    __90gReportModule = previousModule;
  }
}

function __90gCaptureModuleInputs(moduleName) {
  var ids = moduleName === 'piso'
    ? ['p-frente', 'p-fondo', 'p-izq', 'p-der', 'p-d1', 'p-d2', 'p-m2caja', 'p-formato']
    : moduleName === 'tablaroca'
      ? ['plaf-sistema', 't-largo', 't-ancho', 't-spots', 't-lamparas', 't-lamp-type']
      : ['m-material', 'm-area-mode', 'm-largo', 'm-ancho', 'm-alto', 'm-vanos'];
  var values = {};
  ids.forEach(function (id) {
    var input = document.getElementById(id);
    if (input) values[id] = input.value;
  });
  return values;
}

function __90gCaptureModuleMeasurement(moduleName) {
  var data = __90gCurrentReportData(moduleName);
  var resultId = moduleName === 'piso' ? 'p-result' : moduleName === 'tablaroca' ? 't-result' : 'm-result';
  var resultEl = document.getElementById(resultId);
  var materialRows = Array.isArray(data.materialRows) ? data.materialRows : [];
  var materialTotal = materialRows.reduce(function (total, row) { return total + (Number(row.subtotal) || 0); }, 0);
  var laborTotal = Number(data.laborTotal) || 0;
  return {
    id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8),
    module: moduleName,
    title: data.title,
    createdAt: new Date().toISOString(),
    quantity: Number(data.quantity) || 0,
    unit: 'm²',
    result: resultEl ? resultEl.innerText : '',
    inputs: __90gCaptureModuleInputs(moduleName),
    materialRows: materialRows.map(function (row) {
      return {
        name: row.name,
        unit: row.unit,
        quantity: Number(row.quantity) || 0,
        price: Number(row.priceValue) || 0,
        subtotal: Number(row.subtotal) || 0
      };
    }),
    materialTotal: materialTotal,
    laborRate: Number(data.laborRate) || 0,
    laborTotal: laborTotal,
    grandTotal: materialTotal + laborTotal
  };
}

function __90gUpdateModulePreview(moduleName) {
  var liveId = moduleName === 'piso' ? 'p-live-area' : moduleName === 'tablaroca' ? 't-live-area' : 'm-live-area';
  var live = document.getElementById(liveId);
  if (!live) return;
  var data = __90gCurrentReportData(moduleName);
  live.textContent = (Number(data.quantity) || 0).toFixed(2) + ' m²';
}

function __90gRenderModuleBreakdown(moduleName) {
  var prefix = moduleName === 'piso' ? 'p' : moduleName === 'tablaroca' ? 't' : 'm';
  var listEl = document.getElementById(prefix + '-items-list');
  var totalEl = document.getElementById(prefix + '-total');
  if (!listEl || !totalEl) return;
  var entries = __90gReadStoredList(__90gModuleItemsKey).filter(function (item) { return item.module === moduleName; });
  var total = entries.reduce(function (sum, item) { return sum + (Number(item.grandTotal) || 0); }, 0);
  if (!entries.length) {
    listEl.innerHTML = '<p class="module-empty">Agrega medidas para ver aquí el desglose de materiales y mano de obra.</p>';
  } else {
    listEl.innerHTML = entries.map(function (item) {
      var materialLines = (Array.isArray(item.materialRows) ? item.materialRows : []).map(function (row) {
        return '<div><span>' + __90gReportEscape(row.name) + ' · ' +
          (Number(row.quantity) || 0).toFixed(2) + ' ' + __90gReportEscape(row.unit) +
          '</span><strong>' + __90gReportMoney(row.subtotal) + '</strong></div>';
      }).join('');
      var date = item.createdAt ? new Date(item.createdAt).toLocaleString('es-MX') : '';
      return '<article class="module-breakdown-item"><div class="module-item-head"><div><strong>' +
        __90gReportEscape(item.title) + '</strong><div class="module-item-meta">' +
        (Number(item.quantity) || 0).toFixed(2) + ' ' + __90gReportEscape(item.unit || 'm²') +
        (date ? ' · ' + __90gReportEscape(date) : '') + '</div></div><button type="button" class="btn btn-sec module-item-remove" data-remove-module-item="' +
        __90gReportEscape(item.id) + '">Quitar</button></div><div class="module-item-detail">' +
        materialLines + '<div><span>Mano de obra · ' + __90gReportMoney(item.laborRate) + ' / m²</span><strong>' +
        __90gReportMoney(item.laborTotal) + '</strong></div></div></article>';
    }).join('');
  }
  totalEl.innerHTML = '<span>Total General</span><strong>' + __90gReportMoney(total) + '</strong>';
}

function addModuleMeasurement(moduleName) {
  if (moduleName === 'piso') calcPisoUI();
  else if (moduleName === 'tablaroca') calcTablarocaUI();
  else calcMurosUI();
  var entries = __90gReadStoredList(__90gModuleItemsKey);
  entries.push(__90gCaptureModuleMeasurement(moduleName));
  if (!__90gWriteStoredList(__90gModuleItemsKey, entries)) return;
  __90gRenderModuleBreakdown(moduleName);
  __90gShowModuleToast('Medidas agregadas al desglose.');
}

function saveModuleAndContinue(moduleName) {
  if (moduleName === 'piso') calcPisoUI();
  else if (moduleName === 'tablaroca') calcTablarocaUI();
  else calcMurosUI();
  var snapshot = __90gCaptureModuleMeasurement(moduleName);
  var history = __90gReadStoredList(__90gModuleHistoryKey);
  history.unshift(snapshot);
  if (!__90gWriteStoredList(__90gModuleHistoryKey, history)) return;
  renderModuleHistory();
  __90gShowModuleToast('Medidas guardadas en el Historial. Puedes seguir cotizando.');
}

function clearModuleMeasurements(moduleName) {
  var entries = __90gReadStoredList(__90gModuleItemsKey).filter(function (item) { return item.module !== moduleName; });
  if (!__90gWriteStoredList(__90gModuleItemsKey, entries)) return;
  __90gRenderModuleBreakdown(moduleName);
  __90gShowModuleToast('Desglose limpiado.');
}

function renderModuleHistory() {
  var host = document.getElementById('module-history-list');
  if (!host) return;
  var history = __90gReadStoredList(__90gModuleHistoryKey);
  if (!history.length) {
    host.className = 'module-history-list empty-state-90g';
    host.innerHTML = 'Aún no hay presupuestos guardados.<br>Aquí podrás consultar tus medidas guardadas en este teléfono.';
    return;
  }
  host.className = 'module-history-list';
  host.innerHTML = history.map(function (item) {
    var date = item.createdAt ? new Date(item.createdAt).toLocaleString('es-MX') : '';
    return '<article class="module-history-item"><div><strong>' + __90gReportEscape(item.title) +
      '</strong><div class="module-item-meta">' + (Number(item.quantity) || 0).toFixed(2) + ' m² · ' +
      __90gReportEscape(date) + '</div></div><b>' + __90gReportMoney(item.grandTotal) + '</b></article>';
  }).join('');
}

function shareModuleSummary(moduleName) {
  var entries = __90gReadStoredList(__90gModuleItemsKey).filter(function (item) { return item.module === moduleName; });
  if (!entries.length) {
    if (moduleName === 'piso') calcPisoUI();
    else if (moduleName === 'tablaroca') calcTablarocaUI();
    else calcMurosUI();
    entries = [__90gCaptureModuleMeasurement(moduleName)];
  }
  var lines = ['*90 Grados — ' + entries[0].title + '*', ''];
  var total = 0;
  entries.forEach(function (item) {
    lines.push((Number(item.quantity) || 0).toFixed(2) + ' m²');
    (Array.isArray(item.materialRows) ? item.materialRows : []).forEach(function (row) {
      lines.push('• ' + row.name + ': ' + (Number(row.quantity) || 0).toFixed(2) + ' ' + row.unit + ' = ' + __90gReportMoney(row.subtotal));
    });
    lines.push('• Mano de obra: ' + __90gReportMoney(item.laborTotal));
    lines.push('Subtotal: ' + __90gReportMoney(item.grandTotal), '');
    total += Number(item.grandTotal) || 0;
  });
  lines.push('*TOTAL GENERAL: ' + __90gReportMoney(total) + '*');
  window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
}

document.addEventListener('click', function (event) {
  var target = event.target;
  var button = target && target.closest ? target.closest('[data-remove-module-item]') : null;
  if (!button) return;
  var id = button.getAttribute('data-remove-module-item');
  var item = __90gReadStoredList(__90gModuleItemsKey).find(function (entry) { return entry.id === id; });
  if (!item) return;
  var entries = __90gReadStoredList(__90gModuleItemsKey).filter(function (entry) { return entry.id !== id; });
  if (!__90gWriteStoredList(__90gModuleItemsKey, entries)) return;
  __90gRenderModuleBreakdown(item.module);
});

/* 90G_PATCH_PISO_START */
function __90gHeron(a, b, c) {
  const s = (a + b + c) / 2;
  const v = s * (s - a) * (s - b) * (s - c);
  return v > 0 && isFinite(v) ? Math.sqrt(v) : 0;
}

function __90gCalcPisoPreciso(L1, L2, A1, A2, d1, d2, formato) {
  const areaD1 = __90gHeron(L1, A1, d1) + __90gHeron(L2, A2, d1);
  const areaD2 = __90gHeron(L1, A2, d2) + __90gHeron(L2, A1, d2);
  const areaPromedio = areaD1 > 0 && areaD2 > 0
    ? (areaD1 + areaD2) / 2
    : (areaD1 || areaD2 || ((L1 + L2) / 2) * ((A1 + A2) / 2));
  const diffCm = Math.abs(d1 - d2) * 100;
  const mermaPct = diffCm <= 1.5 ? 8 : diffCm <= 4 ? 10 : diffCm <= 8 ? 13 : 16;
  const areaConMerma = areaPromedio * (1 + mermaPct / 100);
  const rendMap = { '33x33': 4.5, '45x45': 3.5, '60x60': 2.7, 'duela': 2.7 };
  const rendimiento = rendMap[formato] || 3.5;
  const bultos = areaConMerma > 0 ? Math.ceil(areaConMerma / rendimiento) : 0;
  const ladoL = (L1 + L2) / 2;
  const ladoA = (A1 + A2) / 2;
  const denom = 2 * ladoL * ladoA;
  const cosA = denom > 0 ? Math.max(-1, Math.min(1, (ladoL * ladoL + ladoA * ladoA - d1 * d1) / denom)) : 0;
  const angRad = Math.acos(cosA);
  const desfaseCmPorMetro = Math.abs(Math.sin(angRad - Math.PI / 2) * 100);
  const direccion = diffCm <= 0.5 ? 'A escuadra' : (angRad * 180 / Math.PI) > 90 ? 'Abre' : 'Cierra';
  return { areaD1, areaD2, areaPromedio, diffCm, mermaPct, areaConMerma, rendimiento, bultos, desfaseCmPorMetro, direccion };
}
/* 90G_PATCH_PISO_END */

/* 90G_PATCH_TABLAROCA_START */
function __90gCalcTablarocaPreciso(sistema, largo, anchoOAltura, spots, lamparas) {
  const area = Math.max(0, Number(largo) || 0) * Math.max(0, Number(anchoOAltura) || 0);
  const nSpots = Math.max(0, parseInt(spots, 10) || 0);
  const nLamparas = Math.max(0, parseInt(lamparas, 10) || 0);
  const totalLum = nSpots + nLamparas;
  const sys = String(sistema || '').toLowerCase();
  const esMuro = sys.includes('muro');
  const caras = esMuro ? 2 : 1;
  const hojas = Math.ceil((area * caras * 1.10) / (1.22 * 2.44));
  const redimix = Math.max(area > 0 ? 1 : 0, Math.ceil((area * caras) / (esMuro ? 60 : 55)));
  const cinta = Math.max(area > 0 ? 1 : 0, Math.ceil((area * caras * 1.5) / 76));
  const tornillos = Math.ceil(hojas * 38);
  return { tipo: esMuro ? 'placa_muro' : 'placa_plafon', area, hojas, redimix, cinta, tornillos, spots: nSpots, lamparas: nLamparas, totalLum };
}
/* 90G_PATCH_TABLAROCA_END */

/* 90G_PATCH_MUROS_START */
function __90gCalcMurosPreciso(areaBruta, descuentoVanos, manos, tipoMaterial) {
  const areaNeta = Math.max(0, (Number(areaBruta) || 0) - Math.max(0, Number(descuentoVanos) || 0));
  const nManos = Math.max(1, parseInt(manos, 10) || 1);
  if (tipoMaterial === 'yeso') return { areaNeta, cantidad: Math.ceil(areaNeta / 10), unidad: 'bultos' };
  if (tipoMaterial === 'mortero') return { areaNeta, cantidad: Math.ceil(areaNeta / 6.5), unidad: 'bultos' };
  if (tipoMaterial === 'estuco') return { areaNeta, cantidad: Math.ceil(areaNeta / 8), unidad: 'sacos' };
  if (tipoMaterial === 'pintura') return { areaNeta, cantidad: Number(((areaNeta * nManos) / 9).toFixed(2)), unidad: 'L' };
  if (String(tipoMaterial).startsWith('imperm')) {
    const litros = Number(((areaNeta * nManos) / 6).toFixed(2));
    const cubetas19L = Math.ceil(litros / 19);
    if (tipoMaterial === 'imperm_malla') {
      const mallaM2 = Number((areaNeta * 1.10).toFixed(2));
      const rollos100 = Math.ceil(mallaM2 / 100);
      return { areaNeta, cantidad: litros, unidad: 'L', cubetas19L, mallaM2, rollos100 };
    }
    return { areaNeta, cantidad: litros, unidad: 'L', cubetas19L };
  }
  return { areaNeta, cantidad: areaNeta, unidad: 'm²' };
}
/* 90G_PATCH_MUROS_END */

var __90gReportModule = 'piso';
var __90gReportClient = '';
var __90gReportSpace = '';
var __90gReportFolio = '';
var __90gReportGeneratedAt = '';

function __90gMaterialRow(name, key, area, need, factor, preferida) {
  var rows = window.Precios90G && Precios90G.calcular
    ? Precios90G.calcular(key, __90gReportModule, area, need, factor, preferida) : [];
  return {
    name: name, area: area, quantity: area,
    unit: 'm² → ' + (rows.map(function (r) { return r.count + ' × ' + r.label; }).join(' + ') || 'sin cantidad'),
    pres: rows.map(function (r) { return r.count + ' × ' + r.label; }).join(' + ') || '—',
    priceValue: rows.length === 1 ? rows[0].price : 0,
    price: rows.map(function (r) { return r.price ? __90gReportMoney(r.price) : 'Sin precio'; }).join(' + ') || '—',
    subtotal: rows.reduce(function (t, r) { return t + r.subtotal; }, 0)
  };
}

function __90gReportEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function __90gReportMoney(value) {
  return '$' + (Number(value) || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function drawLuminaire3DSVG(type, count, color) {
  var symbols = {
    spot: '<circle cx="0" cy="0" r="5" fill="none" stroke="COLOR" stroke-width="2"/>',
    colgante: '<path d="M0 -10V-3M-7 -3H7L4 5H-4Z" fill="none" stroke="COLOR" stroke-width="2"/>',
    sobreponer: '<rect x="-7" y="-5" width="14" height="10" rx="2" fill="none" stroke="COLOR" stroke-width="2"/>',
    cubo: '<path d="M-5 -5H4L7 -2V6H-2L-5 3Z M4 -5V3M-5 3H-2" fill="none" stroke="COLOR" stroke-width="2"/>',
    lineal: '<path d="M-11 0H11" stroke="COLOR" stroke-width="3" stroke-linecap="round"/>',
    candelabro: '<path d="M0 -8V-2M0 -2L-8 4M0 -2L8 4M-8 4V8M8 4V8" fill="none" stroke="COLOR" stroke-width="2"/>'
  };
  var symbol = symbols[type] || symbols.spot;
  var n = Math.min(12, Math.max(0, parseInt(count, 10) || 0));
  var marks = '';
  for (var i = 0; i < n; i++) {
    var x = 40 + (i % 4) * 70;
    var y = 35 + Math.floor(i / 4) * 38;
    marks += '<g transform="translate(' + x + ' ' + y + ')">' + symbol.replace(/COLOR/g, color || '#6ec1e8') + '</g>';
  }
  return marks;
}
window.drawLuminaire3DSVG = drawLuminaire3DSVG;

function __90gReportSnapshot() {
  var title = 'Descuadre y Colocación de Piso';
  var width = 4.2, depth = 3.6, height = 2.6, quantity = 0, materials = '';
  var materialRows = [];
  var result = '';
  if (__90gReportModule === 'piso') {
    title = 'Descuadre y Colocación de Piso';
    width = Number(document.getElementById('p-frente').value) || 0;
    depth = Number(document.getElementById('p-fondo').value) || 0;
    result = document.getElementById('p-result').innerText;
    var pisoResult = __90gCalcPisoPreciso(
      width, depth,
      Number(document.getElementById('p-izq').value) || 0,
      Number(document.getElementById('p-der').value) || 0,
      Number(document.getElementById('p-d1').value) || 0,
      Number(document.getElementById('p-d2').value) || 0,
      document.getElementById('p-formato').value
    );
    quantity = pisoResult.areaPromedio;
    var a = quantity, merma = pisoResult.areaConMerma;
    materialRows.push(__90gMaterialRow('Adhesivo', 'm-adhesivo', a, merma / pisoResult.rendimiento * 20));
    materialRows.push(__90gMaterialRow('Boquilla', 'm-boquilla', a, a * 0.4));
    var tile = Precios90G.getMatPrice('m-porcelanato', 'piso') && !Precios90G.getMatPrice('m-loseta', 'piso') ? 'm-porcelanato' : 'm-loseta';
    materialRows.push(__90gMaterialRow(tile === 'm-loseta' ? 'Loseta / Piso cerámico' : 'Porcelanato', tile, a, merma, 1, Number(document.getElementById('p-m2caja').value) || 1.44));
    materials = result;
  } else if (__90gReportModule === 'tablaroca') {
    title = 'Muros y Plafones de Tablaroca';
    width = Number(document.getElementById('t-largo').value) || 0;
    depth = Number(document.getElementById('t-ancho').value) || 0;
    quantity = width * depth;
    result = document.getElementById('t-result').innerText;
    materials = result;
    var plafRes = __90gCalcTablarocaPreciso(
      document.getElementById('plaf-sistema').value,
      width,
      depth,
      Number(document.getElementById('t-spots').value) || 0,
      Number(document.getElementById('t-lamparas').value) || 0
    );
    var caras = plafRes.tipo === 'placa_muro' ? 2 : 1, a = plafRes.area;
    materialRows.push(__90gMaterialRow('Hoja de tablaroca', 'm-hoja', a, plafRes.hojas));
    materialRows.push(__90gMaterialRow('Redimix', 'm-redimix', a, a * caras / (caras === 2 ? 60 : 55) * 28, caras));
    materialRows.push(__90gMaterialRow('Cinta para junta', 'm-cinta-juntas', a, a * caras * 1.5, caras));
    materialRows.push(__90gMaterialRow('Pija punta de broca', 'm-pija-broca', a, plafRes.tornillos));
  } else {
    title = 'm² de Muros, Techos, Columnas y Boquillas';
    width = Number(document.getElementById('m-largo').value) || 0;
    depth = Number(document.getElementById('m-ancho').value) || 0;
    height = Number(document.getElementById('m-alto').value) || 0;
    result = document.getElementById('m-result').innerText;
    var areaMode = document.getElementById('m-area-mode').value;
    quantity = areaMode === 'cuarto' ? (2 * (width + depth) * height + width * depth) :
      areaMode === 'techo' ? width * depth : width * height;
    quantity = Math.max(0, quantity - (Number(document.getElementById('m-vanos').value) || 0));
    materials = result;
    var mat = document.getElementById('m-material').value;
    var matResult = __90gCalcMurosPreciso(
      areaMode === 'muro' ? width * height : areaMode === 'cuarto' ? 2 * (width + depth) * height + width * depth : width * depth,
      Number(document.getElementById('m-vanos').value) || 0,
      mat === 'pintura2' || mat === 'imperm2' || mat === 'imperm_malla' ? 2 : 1,
      mat.indexOf('pintura') === 0 ? 'pintura' : mat.indexOf('imperm') === 0 ? mat : mat
    );
    var a = matResult.areaNeta, manos = /2|malla/.test(mat) ? 2 : 1;
    if (mat === 'yeso') materialRows.push(__90gMaterialRow('Yeso', 'm-yeso', a, a * 4));
    else if (mat === 'mortero') materialRows.push(__90gMaterialRow('Mortero', 'm-mortero', a, a / 6.5 * 50));
    else if (mat === 'estuco') materialRows.push(__90gMaterialRow('Estuco / Pasta fina', 'm-estuco', a, a / 8 * 25));
    else if (mat.indexOf('pintura') === 0) materialRows.push(__90gMaterialRow('Pintura vinílica', 'm-pintura', a, matResult.cantidad, manos));
    else if (mat.indexOf('imperm') === 0) {
      materialRows.push(__90gMaterialRow('Impermeabilizante', 'm-imperm', a, matResult.cantidad, manos));
      if (mat === 'imperm_malla') materialRows.push(__90gMaterialRow('Malla (+10% traslape)', 'm-malla-refuerzo', a, matResult.mallaM2));
    } else materialRows.push(__90gMaterialRow('Cemento plástico', 'm-cemento-plastico', a, a / 3));
  }
  var units = window.Precios90G && Precios90G.getUnits ? Precios90G.getUnits(__90gReportModule) : [];
  var laborPattern = __90gReportModule === 'piso' ? /colocaci[oó]n de piso/i :
    __90gReportModule === 'tablaroca' ? (/muro/i.test(document.getElementById('plaf-sistema').value) ? /muro de tablaroca/i : /plaf[oó]n liso de tablaroca/i) : /yeso \/ mortero \/ repello/i;
  var laborItem = units.find(function (item) { return laborPattern.test(item.concepto || ''); });
  var laborRate = laborItem ? Number(laborItem.precio) || 0 : 0;
  var laborTotal = quantity * laborRate;
  var materialTotal = materialRows.reduce(function (total, row) { return total + row.subtotal; }, 0);
  return { title: title, width: width, depth: depth, height: height, quantity: quantity, result: result, materials: materials, materialRows: materialRows, materialTotal: materialTotal, laborRate: laborRate, laborTotal: laborTotal };
}

function __90gRenderReport() {
  var host = document.getElementById('membrete-generated');
  if (!host) return;
  var data = __90gReportSnapshot();
  var profile = {};
  try { profile = JSON.parse(localStorage.getItem('90g_profile') || '{}'); } catch (e) {}
  var company = document.getElementById('profile-company');
  var phone = document.getElementById('profile-phone');
  var name = document.getElementById('profile-name');
  var client = document.getElementById('report-client');
  var space = document.getElementById('report-space');
  var profileName = name ? name.value : (profile.name || '');
  var profilePhone = phone ? phone.value : (profile.phone || '');
  var profileCompany = company ? company.value : (profile.company || '');
  var accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6ec1e8';
  var secondary = getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim() || '#c9b06e';
  var folioDate = __90gReportGeneratedAt.toISOString().slice(0, 10).replace(/-/g, '');
  var points = '40,34 260,18 350,58 130,76 40,34';
  host.innerHTML =
    '<header class="membrete-head"><img src="icon-192.png" alt="90 Grados"><div><h2 id="membrete-title">90 Grados — Precisión en obra</h2><div>' + __90gReportEscape(profileCompany) + '</div></div></header>' +
    '<div class="membrete-meta"><div><b>Folio:</b> 90G-' + folioDate + '-' + __90gReportFolio + '</div><div><b>Fecha:</b> ' + __90gReportGeneratedAt.toLocaleDateString('es-MX') + '</div><div><b>Cliente:</b> ' + __90gReportEscape(client && client.value) + '</div><div><b>Espacio:</b> ' + __90gReportEscape(space && space.value) + '</div><div><b>Nombre:</b> ' + __90gReportEscape(profileName) + '</div><div><b>Teléfono:</b> ' + __90gReportEscape(profilePhone) + '</div></div>' +
    '<h3 class="membrete-section-title">Materiales</h3>' +
    '<div class="membrete-wrap"><table class="membrete-table"><thead><tr><th>Material</th><th>m² base</th><th>Presentación recomendada</th><th>Precio unitario</th><th>Subtotal</th></tr></thead><tbody>' + data.materialRows.map(function (row) {
      return '<tr><td>' + __90gReportEscape(row.name) + '</td><td>' + row.area.toFixed(2) + ' m²</td><td>' + __90gReportEscape(row.pres) + '</td><td>' + row.price + '</td><td>' + __90gReportMoney(row.subtotal) + '</td></tr>';
    }).join('') + '<tr><th colspan="4">Total materiales</th><th>' + __90gReportMoney(data.materialTotal) + '</th></tr></tbody></table></div>' +
    '<h3 class="membrete-section-title">Mano de Obra</h3><div class="membrete-wrap"><table class="membrete-table"><tbody><tr><td>' + __90gReportEscape(data.title) + '</td><td>m²</td><td>' + data.quantity.toFixed(2) + '</td><td>' + __90gReportMoney(data.laborRate) + '</td><td>' + __90gReportMoney(data.laborTotal) + '</td></tr></tbody></table></div>' +
    '<div class="membrete-total"><span>Total general</span><span>' + __90gReportMoney(data.materialTotal + data.laborTotal) + '</span></div>' +
    '<h3 class="membrete-section-title">Plano 3D con medidas capturadas</h3><svg class="membrete-plan" viewBox="0 0 390 235" role="img" aria-label="Plano 3D del espacio ' + data.width.toFixed(2) + ' por ' + data.depth.toFixed(2) + ' metros"><polygon points="40,34 260,18 350,58 130,76" fill="' + accent + '" fill-opacity=".16"/><polygon points="40,34 130,76 130,214 40,184" fill="' + secondary + '" fill-opacity=".13"/><polygon points="130,76 350,58 350,190 130,214" fill="' + accent + '" fill-opacity=".1"/><polyline points="' + points + '" fill="none" stroke="' + accent + '" stroke-width="2.5"/>' + drawLuminaire3DSVG('spot', Number(document.getElementById('t-spots') && document.getElementById('t-spots').value) || 0, secondary) + drawLuminaire3DSVG(document.getElementById('t-lamp-type').value, Number(document.getElementById('t-lamparas').value) || 0, accent) + '<text x="195" y="230" text-anchor="middle" fill="#334155" font-size="12">' + data.width.toFixed(2) + ' × ' + data.depth.toFixed(2) + ' m · altura ' + data.height.toFixed(2) + ' m</text></svg>';
}

function open90gReport(moduleName) {
  __90gReportModule = moduleName;
  __90gReportFolio = Math.random().toString(36).slice(2, 7).toUpperCase();
  __90gReportGeneratedAt = new Date();
  var profile = {};
  try { profile = JSON.parse(localStorage.getItem('90g_profile') || '{}'); } catch (e) {}
  ['name', 'phone', 'company'].forEach(function (key) {
    var input = document.getElementById('profile-' + key);
    if (input && !input.value) input.value = profile[key] || '';
  });
  var content = document.getElementById('membrete-content');
  content.innerHTML = '<div class="report-inputs no-print"><label>Cliente<input id="report-client" class="field" autocomplete="off"></label><label>Espacio<input id="report-space" class="field" autocomplete="off"></label></div><div id="membrete-generated"></div>';
  content.querySelectorAll('.field').forEach(function (input) { input.addEventListener('input', __90gRenderReport); });
  document.body.classList.add('is-printing-report');
  document.getElementById('membrete-modal').classList.remove('hidden');
  __90gRenderReport();
}

function close90gReport() {
  var modal = document.getElementById('membrete-modal');
  if (modal) modal.classList.add('hidden');
  document.body.classList.remove('is-printing-report');
}

function share90gReport() {
  __90gRenderReport();
  var data = __90gReportSnapshot();
  var text = '90 Grados — ' + data.title + ' | Cliente: ' + (document.getElementById('report-client').value || '—') +
    ' | Espacio: ' + (document.getElementById('report-space').value || '—') +
    ' | Medida: ' + data.quantity.toFixed(2) + ' m² | Total: ' + __90gReportMoney(data.laborTotal);
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
}

window.addEventListener('DOMContentLoaded', function () {
  var profile;
  try { profile = JSON.parse(localStorage.getItem('90g_profile') || '{}'); } catch (e) { profile = {}; }
  ['name', 'phone', 'company'].forEach(function (key) {
    var input = document.getElementById('profile-' + key);
    if (!input) return;
    input.value = profile[key] || '';
    input.addEventListener('input', function () {
      var next = {};
      ['name', 'phone', 'company'].forEach(function (field) {
        next[field] = document.getElementById('profile-' + field).value;
      });
      localStorage.setItem('90g_profile', JSON.stringify(next));
      if (document.getElementById('membrete-modal') && !document.getElementById('membrete-modal').classList.contains('hidden')) __90gRenderReport();
    });
  });
  document.querySelectorAll('[data-unit]').forEach(function (button) {
    button.addEventListener('click', function () {
      document.querySelectorAll('[data-unit]').forEach(function (other) {
        var active = other === button;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', String(active));
      });
      localStorage.setItem('90g_unit', button.getAttribute('data-unit'));
    });
  });
  var selectedUnit = localStorage.getItem('90g_unit') || 'm';
  var unitButton = document.querySelector('[data-unit="' + selectedUnit + '"]');
  if (unitButton) unitButton.click();
  document.addEventListener('input', function () {
    var modal = document.getElementById('membrete-modal');
    if (modal && !modal.classList.contains('hidden')) __90gRenderReport();
  });
  document.addEventListener('change', function () {
    var modal = document.getElementById('membrete-modal');
    if (modal && !modal.classList.contains('hidden')) __90gRenderReport();
  });
});
