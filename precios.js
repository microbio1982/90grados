/* =========================================================================
 * precios.js — Módulo de precios personalizables por sección (localStorage),
 * autoguardado con opciones "Conservar precios" / "Editar precios",
 * modal "Revisar Costos" sin precios fijos precargados y tabla PDF ordenada.
 * 100% offline-first. Compatible con los 4 temas de 90 Grados.
 * ========================================================================= */
(function (global) {
  'use strict';

  var STORAGE_DATA_KEY = '90g_precios_data_v1';
  var STORAGE_STATE_KEY = '90g_precios_estado_v1';
  var STORAGE_URL_KEY = '90g_precios_remote_url_v1';
  var STORAGE_META_KEY = '90g_precios_sync_meta_v1';
  var STORAGE_SECTION_PRICES_KEY = '90g_section_prices_v1';
  var STORAGE_CUSTOM_UNIT_PRICES_KEY = '90g_custom_unit_prices_v1';

  var DEFAULT_REMOTE_URL = "";
  var DEFAULT_STATE_ID = "CMX";

  var UNIDADES_PERMITIDAS = ["m²","pieza","caja","saco","bulto","litro","cubeta","rollo","metro lineal"];
  var CATALOGO_MATERIALES = [
    { key: "loseta_piso", label: "Loseta / piso", unit: "m²", detail: "Cerámico o porcelánico estándar" },
    { key: "adhesivo", label: "Adhesivo", unit: "bulto", detail: "Bulto 20 kg" },
    { key: "zoclo", label: "Zoclo", unit: "metro lineal", detail: "Cerámico / porcelánico" },
    { key: "entortado", label: "Entortado", unit: "m²", detail: "Mortero de nivelación" },
    { key: "plafon_reticular", label: "Plafón reticular", unit: "m²", detail: "Sistema modular y suspensión" },
    { key: "hoja_tablaroca", label: "Hoja de tablaroca", unit: "pieza", detail: "1.22 × 2.44 m (1/2\")" },
    { key: "canal", label: "Canal", unit: "pieza", detail: "Perfil metálico 3.05 m" },
    { key: "poste", label: "Poste", unit: "pieza", detail: "Perfil metálico 3.05 m" },
    { key: "cinta", label: "Cinta", unit: "rollo", detail: "Cinta de papel / refuerzo 75 m" },
    { key: "pasta_redimix", label: "Pasta Redimix", unit: "cubeta", detail: "Cubeta 28 kg" },
    { key: "tornilleria", label: "Tornillería", unit: "caja", detail: "Caja 1,000 pzas" },
    { key: "yeso", label: "Yeso", unit: "bulto", detail: "Bulto 40 kg" },
    { key: "mortero_repello", label: "Mortero / repello", unit: "bulto", detail: "Bulto 50 kg" },
    { key: "estuco", label: "Estuco", unit: "bulto", detail: "Bulto 40 kg" },
    { key: "pintura_vinilica", label: "Pintura vinílica", unit: "cubeta", detail: "Cubeta 19 L" },
    { key: "impermeabilizante", label: "Impermeabilizante", unit: "cubeta", detail: "Cubeta 19 L" },
    { key: "esquineros", label: "Esquineros", unit: "pieza", detail: "Perfil metálico 3.05 m" },
    { key: "luminaria", label: "Luminaria / spot", unit: "pieza", detail: "Spot o lámpara seleccionada" }
  ];

  var ESTADOS_MX = [
    { id: "AGU", name: "Aguascalientes", region: "Bajío" },
    { id: "BCN", name: "Baja California", region: "Noroeste" },
    { id: "BCS", name: "Baja California Sur", region: "Noroeste" },
    { id: "CAM", name: "Campeche", region: "Sureste" },
    { id: "CHP", name: "Chiapas", region: "Sur" },
    { id: "CHH", name: "Chihuahua", region: "Norte" },
    { id: "CMX", name: "Ciudad de México", region: "Centro" },
    { id: "COA", name: "Coahuila", region: "Norte" },
    { id: "COL", name: "Colima", region: "Occidente" },
    { id: "DUR", name: "Durango", region: "Norte" },
    { id: "MEX", name: "Estado de México", region: "Centro" },
    { id: "GUA", name: "Guanajuato", region: "Bajío" },
    { id: "GRO", name: "Guerrero", region: "Sur" },
    { id: "HID", name: "Hidalgo", region: "Centro" },
    { id: "JAL", name: "Jalisco", region: "Occidente" },
    { id: "MIC", name: "Michoacán", region: "Occidente" },
    { id: "MOR", name: "Morelos", region: "Centro" },
    { id: "NAY", name: "Nayarit", region: "Occidente" },
    { id: "NLE", name: "Nuevo León", region: "Noreste" },
    { id: "OAX", name: "Oaxaca", region: "Sur" },
    { id: "PUE", name: "Puebla", region: "Centro" },
    { id: "QUE", name: "Querétaro", region: "Bajío" },
    { id: "ROO", name: "Quintana Roo", region: "Sureste" },
    { id: "SLP", name: "San Luis Potosí", region: "Bajío" },
    { id: "SIN", name: "Sinaloa", region: "Noroeste" },
    { id: "SON", name: "Sonora", region: "Noroeste" },
    { id: "TAB", name: "Tabasco", region: "Sureste" },
    { id: "TAM", name: "Tamaulipas", region: "Noreste" },
    { id: "TLA", name: "Tlaxcala", region: "Centro" },
    { id: "VER", name: "Veracruz", region: "Golfo" },
    { id: "YUC", name: "Yucatán", region: "Sureste" },
    { id: "ZAC", name: "Zacatecas", region: "Norte" }
  ];

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function formatMXN(n) {
    var num = Number(n);
    if (!Number.isFinite(num)) num = 0;
    try {
      return num.toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    } catch (_) {
      return '$' + num.toFixed(2) + ' MXN';
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* =========================================================================
   * PRECIOS PERSONALIZABLES POR SECCIÓN (localStorage, SIN precios fijos)
   * ========================================================================= */
  function readAllSectionPrices() {
    var raw = safeParse(localStorage.getItem(STORAGE_SECTION_PRICES_KEY), {});
    return (raw && typeof raw === 'object') ? raw : {};
  }

  function writeAllSectionPrices(all) {
    try {
      localStorage.setItem(STORAGE_SECTION_PRICES_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function obtenerPreciosSeccion(sectionId) {
    var all = readAllSectionPrices();
    var entry = all[sectionId];
    if (!entry || typeof entry !== 'object') {
      return { material: '', manoObra: '', locked: false, hasSaved: false, updatedAt: '' };
    }
    var mat = entry.material != null ? String(entry.material) : '';
    var mo = entry.manoObra != null ? String(entry.manoObra) : '';
    var hasSaved = mat.trim() !== '' || mo.trim() !== '';
    return {
      material: mat,
      manoObra: mo,
      locked: !!entry.locked && hasSaved,
      hasSaved: hasSaved,
      updatedAt: entry.updatedAt || ''
    };
  }

  function guardarPreciosSeccion(sectionId, partial) {
    var all = readAllSectionPrices();
    var prev = all[sectionId] || { material: '', manoObra: '', locked: false };
    var next = {
      material: partial.material !== undefined ? String(partial.material) : String(prev.material || ''),
      manoObra: partial.manoObra !== undefined ? String(partial.manoObra) : String(prev.manoObra || ''),
      locked: partial.locked !== undefined ? !!partial.locked : !!prev.locked,
      updatedAt: new Date().toISOString()
    };
    all[sectionId] = next;
    writeAllSectionPrices(all);
    try {
      global.dispatchEvent(new CustomEvent('precios90:seccion', {
        detail: { sectionId: sectionId, data: obtenerPreciosSeccion(sectionId) }
      }));
    } catch (_) {}
    return obtenerPreciosSeccion(sectionId);
  }

  function readCustomUnitPrices() {
    var raw = safeParse(localStorage.getItem(STORAGE_CUSTOM_UNIT_PRICES_KEY), {});
    return (raw && typeof raw === 'object') ? raw : {};
  }

  function saveCustomUnitPrice(sectionId, itemKey, value) {
    var all = readCustomUnitPrices();
    if (!all[sectionId] || typeof all[sectionId] !== 'object') all[sectionId] = {};
    var clean = value == null ? '' : String(value).trim();
    if (clean === '') {
      delete all[sectionId][itemKey];
    } else {
      all[sectionId][itemKey] = clean;
    }
    try {
      localStorage.setItem(STORAGE_CUSTOM_UNIT_PRICES_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function getCustomUnitPrice(sectionId, itemKey) {
    var all = readCustomUnitPrices();
    return (all[sectionId] && all[sectionId][itemKey] != null) ? String(all[sectionId][itemKey]) : '';
  }

  function hasAnyCustomUnitPrice(sectionId) {
    var all = readCustomUnitPrices();
    var map = all[sectionId];
    if (!map || typeof map !== 'object') return false;
    return Object.keys(map).some(function (k) { return String(map[k] || '').trim() !== ''; });
  }

  // Renderiza la tarjeta de precios personalizables dentro de cada sección:
  // - Sin precios guardados: campos vacíos listos para capturar (autoguardado en localStorage).
  // - Con precios guardados: opciones claras "Conservar precios" y "Editar precios".
  function renderizarTarjetaPreciosSeccion(contenedor, opts) {
    if (!contenedor || !opts || !opts.sectionId) return;
    var sectionId = opts.sectionId;
    var titulo = opts.titulo || 'Precios de esta sección';
    var lblMat = opts.labelMaterial || 'Precio de material (MXN)';
    var lblMo = opts.labelManoObra || 'Precio de mano de obra (MXN)';

    var saved = obtenerPreciosSeccion(sectionId);
    // Al cargar una sección que ya tiene precios guardados, iniciar en modo "Conservar precios"
    // para evitar ediciones accidentales, a menos que el usuario ya haya elegido editar explícitamente.
    var isEditing = !saved.hasSaved || !saved.locked;
    if (opts.forceInitialLock && saved.hasSaved) {
      isEditing = false;
      guardarPreciosSeccion(sectionId, { locked: true });
    }

    function draw(editingMode) {
      var data = obtenerPreciosSeccion(sectionId);
      var showSavedBanner = data.hasSaved;
      var matVal = data.material;
      var moVal = data.manoObra;
      var matText = matVal.trim() !== '' ? formatMXN(parseFloat(matVal)) : 'Sin capturar';
      var moText = moVal.trim() !== '' ? formatMXN(parseFloat(moVal)) : 'Sin capturar';

      var bodyHtml = '';
      if (showSavedBanner && !editingMode) {
        bodyHtml =
          '<div class="g90-sec-price-summary">' +
            '<div><span class="p-lbl">' + escapeHtml(lblMat) + '</span><span class="p-val">' + escapeHtml(matText) + '</span></div>' +
            '<div><span class="p-lbl">' + escapeHtml(lblMo) + '</span><span class="p-val">' + escapeHtml(moText) + '</span></div>' +
          '</div>';
      } else {
        bodyHtml =
          '<div class="grid-2">' +
            '<label class="field"><span>' + escapeHtml(lblMat) + '</span>' +
              '<input type="number" min="0" step="0.01" class="g90-sec-in-mat" value="' + escapeHtml(matVal) + '" placeholder="Captura precio">' +
            '</label>' +
            '<label class="field"><span>' + escapeHtml(lblMo) + '</span>' +
              '<input type="number" min="0" step="0.01" class="g90-sec-in-mo" value="' + escapeHtml(moVal) + '" placeholder="Captura precio">' +
            '</label>' +
          '</div>';
      }

      var actionsHtml = '';
      if (showSavedBanner) {
        actionsHtml =
          '<div class="g90-sec-price-actions">' +
            '<button type="button" class="btn ' + (!editingMode ? 'btn-primary' : 'btn-secondary') + ' g90-btn-conservar">Conservar precios</button>' +
            '<button type="button" class="btn ' + (editingMode ? 'btn-primary' : 'btn-ghost') + ' g90-btn-editar">Editar precios</button>' +
          '</div>';
      }

      contenedor.innerHTML =
        '<div class="g90-sec-price-card" data-section-price="' + escapeHtml(sectionId) + '">' +
          '<div class="g90-sec-price-head">' +
            '<h4>' + escapeHtml(titulo) + '</h4>' +
            '<span class="g90-sec-price-badge ' + (showSavedBanner ? '' : 'empty') + '">' +
              (showSavedBanner ? 'Guardados localmente' : 'Sin precios guardados') +
            '</span>' +
          '</div>' +
          bodyHtml +
          actionsHtml +
          '<p class="g90-sec-price-note">' +
            (showSavedBanner && !editingMode
              ? 'Usando tus precios guardados (bloqueados contra edición accidental).'
              : 'Lo que escribas se guarda automáticamente en este dispositivo.') +
          '</p>' +
        '</div>';

      var inMat = contenedor.querySelector('.g90-sec-in-mat');
      var inMo = contenedor.querySelector('.g90-sec-in-mo');

      function onAutoSave() {
        var m = inMat ? inMat.value : '';
        var o = inMo ? inMo.value : '';
        var updated = guardarPreciosSeccion(sectionId, { material: m, manoObra: o, locked: false });
        var badge = contenedor.querySelector('.g90-sec-price-badge');
        if (badge) {
          if (updated.hasSaved) {
            badge.textContent = 'Guardado automático';
            badge.classList.remove('empty');
          } else {
            badge.textContent = 'Sin precios guardados';
            badge.classList.add('empty');
          }
        }
        // Si antes no había acciones y ahora ya hay precio guardado, mostrar los botones al salir del input
      }

      function onBlurRefresh() {
        var cur = obtenerPreciosSeccion(sectionId);
        if (cur.hasSaved && !contenedor.querySelector('.g90-sec-price-actions')) {
          draw(true);
        }
      }

      if (inMat) {
        inMat.addEventListener('input', onAutoSave);
        inMat.addEventListener('blur', onBlurRefresh);
      }
      if (inMo) {
        inMo.addEventListener('input', onAutoSave);
        inMo.addEventListener('blur', onBlurRefresh);
      }

      var btnConservar = contenedor.querySelector('.g90-btn-conservar');
      var btnEditar = contenedor.querySelector('.g90-btn-editar');
      if (btnConservar) {
        btnConservar.addEventListener('click', function () {
          guardarPreciosSeccion(sectionId, { locked: true });
          draw(false);
        });
      }
      if (btnEditar) {
        btnEditar.addEventListener('click', function () {
          guardarPreciosSeccion(sectionId, { locked: false });
          draw(true);
          var firstIn = contenedor.querySelector('.g90-sec-in-mat');
          if (firstIn) firstIn.focus();
        });
      }
    }

    draw(isEditing);
  }

  /* =========================================================================
   * COMPATIBILIDAD: SELECTOR DE ESTADO Y TABLA REFERENCIA (SIN PRECARGAR EN CÁLCULOS)
   * ========================================================================= */
  function cargarPreciosLocal() {
    var stored = safeParse(localStorage.getItem(STORAGE_DATA_KEY), null);
    if (stored && stored.states) return stored;
    return { version: 'Personalizado', currency: 'MXN', states: {} };
  }

  function guardarPreciosLocal(data) {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function obtenerUrlRemota() {
    var saved = localStorage.getItem(STORAGE_URL_KEY);
    return (saved != null && saved.trim() !== '') ? saved.trim() : DEFAULT_REMOTE_URL;
  }

  function configurarUrlRemota(url) {
    var clean = String(url || '').trim();
    try {
      if (clean) localStorage.setItem(STORAGE_URL_KEY, clean);
      else localStorage.removeItem(STORAGE_URL_KEY);
    } catch (_) {}
    return clean;
  }

  function obtenerEstadoSeleccionado() {
    var saved = localStorage.getItem(STORAGE_STATE_KEY);
    if (saved && ESTADOS_MX.some(function (s) { return s.id === saved; })) return saved;
    return DEFAULT_STATE_ID;
  }

  function obtenerNombreEstado(estadoId) {
    var id = estadoId || obtenerEstadoSeleccionado();
    var found = ESTADOS_MX.find(function (s) { return s.id === id; });
    return found ? found.name : 'México';
  }

  function obtenerPreciosEstado() {
    // No precargamos precios fijos: el usuario captura sus propios precios con autoguardado.
    var out = {};
    for (var i = 0; i < CATALOGO_MATERIALES.length; i++) {
      var m = CATALOGO_MATERIALES[i];
      out[m.key] = { key: m.key, label: m.label, unit: m.unit, detail: m.detail, price: '' };
    }
    return out;
  }

  function obtenerMetaSync() {
    return safeParse(localStorage.getItem(STORAGE_META_KEY), {
      lastChecked: null,
      lastResult: 'local',
      message: 'Precios personalizados en este dispositivo'
    });
  }

  function guardarMetaSync(meta) {
    try {
      localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
    } catch (_) {}
  }

  function seleccionarEstado(estadoId) {
    if (!ESTADOS_MX.some(function (s) { return s.id === estadoId; })) return null;
    try {
      localStorage.setItem(STORAGE_STATE_KEY, estadoId);
    } catch (_) {}
    document.querySelectorAll('.g90-precios-select-sync').forEach(function (sel) {
      if (sel.value !== estadoId) sel.value = estadoId;
    });
    var detalle = { estadoId: estadoId, estadoNombre: obtenerNombreEstado(estadoId), precios: obtenerPreciosEstado() };
    try {
      global.dispatchEvent(new CustomEvent('precios90:actualizado', { detail: detalle }));
    } catch (_) {}
    return detalle;
  }

  async function verificarActualizacionRemota() {
    var meta = {
      lastChecked: new Date().toISOString(),
      lastResult: 'local',
      message: 'Precios 100% personalizables en este dispositivo'
    };
    guardarMetaSync(meta);
    return { updated: false, reason: 'custom_only', version: 'local', meta: meta };
  }

  function renderizarSelectorEstado(contenedor, opts) {
    if (!contenedor) return;
    var options = opts || {};
    var actualId = obtenerEstadoSeleccionado();
    var stateOpts = ESTADOS_MX.map(function (st) {
      var sel = st.id === actualId ? ' selected' : '';
      return '<option value="' + escapeHtml(st.id) + '"' + sel + '>' + escapeHtml(st.name) + '</option>';
    }).join('');
    var selectId = options.selectId || ('g90-estado-select-' + Math.floor(Math.random() * 10000));
    contenedor.innerHTML =
      '<div class="g90-precios-bar">' +
        '<div class="g90-precios-field">' +
          '<label for="' + escapeHtml(selectId) + '">Estado de referencia (MXN)</label>' +
          '<select id="' + escapeHtml(selectId) + '" class="g90-precios-select g90-precios-select-sync">' + stateOpts + '</select>' +
        '</div>' +
        '<div class="g90-precios-actions">' +
          '<span class="g90-precios-status g90-precios-status-sync">Precios capturados por ti · Autoguardado local</span>' +
        '</div>' +
      '</div>';
    var selEl = contenedor.querySelector('select');
    if (selEl) {
      selEl.addEventListener('change', function () {
        seleccionarEstado(selEl.value);
      });
    }
  }

  function generarTablaReferenciaHtml() {
    var secNames = [
      { id: 'piso', label: 'Descuadre y Colocación de Piso' },
      { id: 'plafon', label: 'Falso Plafón' },
      { id: 'tablaroca_muro', label: 'Muros de Tablaroca' },
      { id: 'muros', label: 'Muros, Boquillas y Columnas' },
      { id: 'especiales', label: 'Trabajos Especiales' }
    ];
    var rows = secNames.map(function (s) {
      var d = obtenerPreciosSeccion(s.id);
      var matTxt = d.material.trim() !== '' ? formatMXN(parseFloat(d.material)) : 'Sin capturar';
      var moTxt = d.manoObra.trim() !== '' ? formatMXN(parseFloat(d.manoObra)) : 'Sin capturar';
      return '<tr>' +
        '<td>' + escapeHtml(s.label) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;">' + escapeHtml(matTxt) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;">' + escapeHtml(moTxt) + '</td>' +
      '</tr>';
    }).join('');
    return '<table class="g90-ref-table"><thead><tr><th>Sección</th><th style="text-align:right;">Material</th><th style="text-align:right;">Mano de obra</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  /* =========================================================================
   * HOJA MEMBRETADA: TABLA "DESGLOSE DE COSTOS" SIN DUPLICADOS NI <tfoot>
   * ========================================================================= */
  function generarHtmlHojaMembretada(resultado) {
    if (!resultado) return '';
    var matRows = (resultado.materiales || []).map(function (it) {
      return '<tr>' +
        '<td class="g90-costos-col-concepto">' + escapeHtml(it.nombre) + '</td>' +
        '<td class="g90-costos-col-cant">' + escapeHtml(it.cantidad) + ' ' + escapeHtml(it.unidad) + '</td>' +
        '<td class="g90-costos-col-unit">' + formatMXN(it.precioUnitario) + '</td>' +
        '<td class="g90-costos-col-imp"><strong>' + formatMXN(it.subtotal) + '</strong></td>' +
      '</tr>';
    }).join('');

    var moDesc = resultado.manoObra.modo === 'completo'
      ? 'Precio por trabajo completo'
      : (formatMXN(resultado.manoObra.tarifa) + ' por ' + resultado.manoObra.modo + ' × ' + resultado.manoObra.cantidad);

    // SIN <tfoot>: subtotales y TOTAL GENERAL van como filas finales normales dentro de <tbody>
    // para que aparezcan UNA SOLA VEZ al terminar TODAS las partidas.
    var summaryRows =
      '<tr class="g90-costos-subtotal-row">' +
        '<td colspan="3" style="text-align:right;">Subtotal de materiales</td>' +
        '<td class="g90-costos-col-imp">' + formatMXN(resultado.subtotalMateriales) + '</td>' +
      '</tr>' +
      '<tr class="g90-costos-subtotal-row">' +
        '<td colspan="3" style="text-align:right;">Subtotal de mano de obra (' + escapeHtml(moDesc) + ')</td>' +
        '<td class="g90-costos-col-imp">' + formatMXN(resultado.subtotalManoObra) + '</td>' +
      '</tr>' +
      '<tr class="g90-costos-total-row">' +
        '<td colspan="3" style="text-align:right;"><strong>TOTAL GENERAL (MXN)</strong></td>' +
        '<td class="g90-costos-col-imp"><strong>' + formatMXN(resultado.totalGeneral) + '</strong></td>' +
      '</tr>';

    return '<section class="g90-costos-membrete">' +
      '<h3>Desglose de Costos — ' + escapeHtml(resultado.estadoNombre) + '</h3>' +
      '<p class="g90-costos-sub">Precios capturados y guardados por el usuario (MXN)</p>' +
      '<table class="g90-costos-table">' +
        '<colgroup>' +
          '<col style="width:46%">' +
          '<col style="width:18%">' +
          '<col style="width:18%">' +
          '<col style="width:18%">' +
        '</colgroup>' +
        '<thead><tr>' +
          '<th class="g90-costos-col-concepto">Concepto</th>' +
          '<th class="g90-costos-col-cant">Cantidad</th>' +
          '<th class="g90-costos-col-unit">Costo unitario</th>' +
          '<th class="g90-costos-col-imp">Importe</th>' +
        '</tr></thead>' +
        '<tbody>' + matRows + summaryRows + '</tbody>' +
      '</table>' +
    '</section>';
  }

  function generarTextoWhatsApp(resultado, encabezado) {
    if (!resultado) return '';
    var lineas = [];
    if (encabezado) lineas.push(encabezado);
    lineas.push('*DESGLOSE DE COSTOS — ' + (resultado.estadoNombre || 'México') + ' (MXN)*');
    (resultado.materiales || []).forEach(function (it) {
      lineas.push('• ' + it.nombre + ': ' + it.cantidad + ' ' + it.unidad + ' × ' + formatMXN(it.precioUnitario) + ' = ' + formatMXN(it.subtotal));
    });
    lineas.push('Subtotal materiales: ' + formatMXN(resultado.subtotalMateriales));
    if (resultado.manoObra.modo === 'completo') {
      lineas.push('Mano de obra (trabajo completo): ' + formatMXN(resultado.subtotalManoObra));
    } else {
      lineas.push(
        'Mano de obra (' + resultado.manoObra.cantidad + ' ' + resultado.manoObra.modo +
        ' × ' + formatMXN(resultado.manoObra.tarifa) + '): ' + formatMXN(resultado.subtotalManoObra)
      );
    }
    lineas.push('*TOTAL GENERAL: ' + formatMXN(resultado.totalGeneral) + '*');
    return lineas.join('\n');
  }

  /* =========================================================================
   * MODAL "REVISAR COSTOS" — SIN PRECIOS FIJOS PRECARGADOS, AUTOGUARDADO LS
   * ========================================================================= */
  function abrirRevisarCostos(config) {
    var cfg = config || {};
    var sectionId = cfg.sectionId || 'general';
    var estadoId = cfg.estadoId || obtenerEstadoSeleccionado();
    var estadoNombre = obtenerNombreEstado(estadoId);
    var savedSec = obtenerPreciosSeccion(sectionId);
    var hasSavedAny = savedSec.hasSaved || hasAnyCustomUnitPrice(sectionId);

    var itemsBase = (cfg.items && cfg.items.length ? cfg.items : []).map(function (it, idx) {
      var cant = Number(it.cantidad);
      if (!Number.isFinite(cant) || cant < 0) cant = 0;
      cant = Math.round(cant * 100) / 100;
      var unit = it.unidad || 'pieza';
      var key = it.key || ('item_' + idx);
      var savedUnit = getCustomUnitPrice(sectionId, key);
      return {
        id: idx,
        key: key,
        nombre: it.nombre || 'Material',
        cantidad: cant,
        unidad: unit,
        precioGuardado: savedUnit
      };
    });

    var cantidadMO = Number(cfg.cantidadManoObra || cfg.area || 0);
    if (!Number.isFinite(cantidadMO) || cantidadMO < 0) cantidadMO = 0;
    cantidadMO = Math.round(cantidadMO * 100) / 100;

    return new Promise(function (resolve) {
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-overlay g90-cost-overlay';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-label', 'Revisar Costos');

      var unitOpts = function (selected) {
        return UNIDADES_PERMITIDAS.map(function (u) {
          var s = u === selected ? ' selected' : '';
          return '<option value="' + escapeHtml(u) + '"' + s + '>' + escapeHtml(u) + '</option>';
        }).join('');
      };

      var rowsHtml = itemsBase.map(function (it) {
        var initialVal = it.precioGuardado !== '' ? it.precioGuardado : (savedSec.material !== '' && it.id === 0 ? savedSec.material : '');
        var initNum = parseFloat(initialVal);
        var initSub = Number.isFinite(initNum) ? it.cantidad * initNum : 0;
        return '<tr data-idx="' + it.id + '">' +
          '<td>' + escapeHtml(it.nombre) + '</td>' +
          '<td><input type="number" min="0" step="0.01" class="g90-in-cant" value="' + escapeHtml(it.cantidad) + '"></td>' +
          '<td><select class="g90-in-unit">' + unitOpts(it.unidad) + '</select></td>' +
          '<td><input type="number" min="0" step="0.01" class="g90-in-price" value="' + escapeHtml(initialVal) + '" placeholder="Captura precio"></td>' +
          '<td class="g90-row-sub">' + formatMXN(initSub) + '</td>' +
        '</tr>';
      }).join('');

      var toggleButtonsHtml = hasSavedAny
        ? '<div class="g90-sec-price-actions" style="margin-top:0;">' +
            '<button type="button" class="btn btn-primary" id="g90-modal-conservar">Conservar precios</button>' +
            '<button type="button" class="btn btn-ghost" id="g90-modal-editar">Editar precios</button>' +
          '</div>'
        : '';

      backdrop.innerHTML =
        '<div class="modal-box modal-lg g90-modal-box">' +
          '<div class="modal-head">' +
            '<h3>Revisar Costos — ' + escapeHtml(cfg.titulo || cfg.modulo || 'Presupuesto') + '</h3>' +
            '<button type="button" class="modal-close-btn g90-cancel" aria-label="Cerrar">&times;</button>' +
          '</div>' +
          '<div class="g90-modal-body">' +
            '<p class="small-note" style="margin:0;">Sin precios precargados. Todo precio que captures se guarda automáticamente en este dispositivo.</p>' +
            toggleButtonsHtml +
            '<div class="g90-table-scroll">' +
              '<table class="g90-mat-table">' +
                '<thead><tr><th>Material</th><th>Cant.</th><th>Unidad / porción</th><th>Costo unit. ($)</th><th style="text-align:right;">Subtotal</th></tr></thead>' +
                '<tbody>' + (rowsHtml || '<tr><td colspan="5">Sin materiales registrados en este cálculo.</td></tr>') + '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="g90-mo-box">' +
              '<h4>Mano de Obra</h4>' +
              '<p class="small-note">Se guarda automáticamente en este dispositivo para la próxima vez.</p>' +
              '<div class="grid-3 mt-sm">' +
                '<label class="field"><span>Modalidad</span>' +
                  '<select id="g90-mo-modo">' +
                    '<option value="m²">Por m²</option>' +
                    '<option value="metro lineal">Por metro lineal</option>' +
                    '<option value="unidad">Por unidad</option>' +
                    '<option value="completo">Precio por trabajo completo</option>' +
                  '</select>' +
                '</label>' +
                '<label class="field" id="g90-mo-cant-wrap"><span>Cantidad</span>' +
                  '<input id="g90-mo-cant" type="number" min="0" step="0.01" value="' + escapeHtml(cantidadMO > 0 ? cantidadMO : '') + '" placeholder="Ej. 20">' +
                '</label>' +
                '<label class="field"><span id="g90-mo-tarifa-label">Costo por m² ($)</span>' +
                  '<input id="g90-mo-tarifa" type="number" min="0" step="0.01" value="' + escapeHtml(savedSec.manoObra) + '" placeholder="Captura precio">' +
                '</label>' +
              '</div>' +
            '</div>' +
            '<div class="g90-totals">' +
              '<div class="g90-totals-row"><span>Subtotal de materiales</span><strong id="g90-sub-mat">' + formatMXN(0) + '</strong></div>' +
              '<div class="g90-totals-row"><span>Subtotal de mano de obra</span><strong id="g90-sub-mo">' + formatMXN(0) + '</strong></div>' +
              '<div class="g90-totals-row g90-totals-final"><span>Total general (MXN)</span><strong id="g90-total-gen">' + formatMXN(0) + '</strong></div>' +
            '</div>' +
            '<div id="g90-modal-error" class="g90-modal-error"></div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-ghost g90-cancel">Cancelar</button>' +
              '<button type="button" class="btn btn-primary g90-confirm">Confirmar y continuar</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      document.body.appendChild(backdrop);

      var moModo = backdrop.querySelector('#g90-mo-modo');
      var moCantWrap = backdrop.querySelector('#g90-mo-cant-wrap');
      var moCant = backdrop.querySelector('#g90-mo-cant');
      var moTarifa = backdrop.querySelector('#g90-mo-tarifa');
      var moTarifaLabel = backdrop.querySelector('#g90-mo-tarifa-label');
      var subMatEl = backdrop.querySelector('#g90-sub-mat');
      var subMoEl = backdrop.querySelector('#g90-sub-mo');
      var totalEl = backdrop.querySelector('#g90-total-gen');
      var errEl = backdrop.querySelector('#g90-modal-error');
      var btnConservar = backdrop.querySelector('#g90-modal-conservar');
      var btnEditar = backdrop.querySelector('#g90-modal-editar');

      var isLocked = hasSavedAny;

      function applyLockUI() {
        backdrop.querySelectorAll('.g90-in-price, .g90-in-unit').forEach(function (el) {
          el.disabled = isLocked;
        });
        if (moTarifa) moTarifa.disabled = isLocked;
        if (btnConservar && btnEditar) {
          btnConservar.className = 'btn ' + (isLocked ? 'btn-primary' : 'btn-secondary');
          btnEditar.className = 'btn ' + (!isLocked ? 'btn-primary' : 'btn-ghost');
        }
      }

      if (btnConservar) {
        btnConservar.addEventListener('click', function () {
          isLocked = true;
          guardarPreciosSeccion(sectionId, { locked: true });
          applyLockUI();
        });
      }
      if (btnEditar) {
        btnEditar.addEventListener('click', function () {
          isLocked = false;
          guardarPreciosSeccion(sectionId, { locked: false });
          applyLockUI();
          var firstIn = backdrop.querySelector('.g90-in-price');
          if (firstIn) firstIn.focus();
        });
      }

      function recalcular(persist) {
        var subMat = 0;
        backdrop.querySelectorAll('tbody tr[data-idx]').forEach(function (tr) {
          var idx = parseInt(tr.getAttribute('data-idx'), 10);
          var base = itemsBase[idx];
          var cantEl = tr.querySelector('.g90-in-cant');
          var priceEl = tr.querySelector('.g90-in-price');
          var subEl = tr.querySelector('.g90-row-sub');
          var c = parseFloat(cantEl.value);
          var pRaw = String(priceEl.value || '').trim();
          var p = pRaw === '' ? 0 : parseFloat(pRaw);
          if (!Number.isFinite(c) || c < 0) c = 0;
          if (!Number.isFinite(p) || p < 0) p = 0;
          if (persist) {
            saveCustomUnitPrice(sectionId, base.key, pRaw);
          }
          var sub = c * p;
          subMat += sub;
          if (subEl) subEl.textContent = formatMXN(sub);
        });

        var isCompleto = moModo.value === 'completo';
        moCantWrap.style.display = isCompleto ? 'none' : 'flex';
        moTarifaLabel.textContent = isCompleto
          ? 'Precio total mano de obra ($)'
          : ('Costo por ' + moModo.value + ' ($)');

        var tarifaRaw = String(moTarifa.value || '').trim();
        if (persist) {
          guardarPreciosSeccion(sectionId, { manoObra: tarifaRaw });
        }
        var tarifaVal = tarifaRaw === '' ? NaN : parseFloat(tarifaRaw);
        var cantMoVal = isCompleto ? 1 : (parseFloat(moCant.value) || 0);
        var subMo = Number.isFinite(tarifaVal) && tarifaVal >= 0
          ? (isCompleto ? tarifaVal : tarifaVal * cantMoVal)
          : 0;

        subMatEl.textContent = formatMXN(subMat);
        subMoEl.textContent = formatMXN(subMo);
        totalEl.textContent = formatMXN(subMat + subMo);
        return {
          subMat: subMat,
          subMo: subMo,
          isCompleto: isCompleto,
          tarifaRaw: tarifaRaw,
          tarifaVal: Number.isFinite(tarifaVal) ? tarifaVal : 0,
          cantMoVal: cantMoVal
        };
      }

      backdrop.addEventListener('input', function () { recalcular(true); });
      moModo.addEventListener('change', function () { recalcular(false); });
      applyLockUI();
      recalcular(false);

      function cerrar(val) {
        if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(val);
        if (val && typeof cfg.alConfirmar === 'function') cfg.alConfirmar(val);
      }

      backdrop.querySelectorAll('.g90-cancel').forEach(function (btn) {
        btn.addEventListener('click', function () { cerrar(null); });
      });

      backdrop.querySelector('.g90-confirm').addEventListener('click', function () {
        var calc = recalcular(true);
        if (calc.tarifaRaw === '' || !Number.isFinite(calc.tarifaVal) || calc.tarifaVal < 0) {
          errEl.textContent = 'Captura el precio de mano de obra antes de continuar.';
          isLocked = false;
          applyLockUI();
          moTarifa.focus();
          return;
        }
        if (!calc.isCompleto && (!Number.isFinite(calc.cantMoVal) || calc.cantMoVal <= 0)) {
          errEl.textContent = 'Ingresa una cantidad mayor a cero para calcular la mano de obra.';
          moCant.focus();
          return;
        }
        errEl.textContent = '';

        var materialesFinal = [];
        backdrop.querySelectorAll('tbody tr[data-idx]').forEach(function (tr) {
          var idx = parseInt(tr.getAttribute('data-idx'), 10);
          var base = itemsBase[idx];
          var c = parseFloat(tr.querySelector('.g90-in-cant').value) || 0;
          var u = tr.querySelector('.g90-in-unit').value;
          var p = parseFloat(tr.querySelector('.g90-in-price').value) || 0;
          materialesFinal.push({
            key: base.key,
            nombre: base.nombre,
            cantidad: c,
            unidad: u,
            precioUnitario: p,
            subtotal: c * p
          });
        });

        var resultado = {
          modulo: cfg.modulo || '',
          titulo: cfg.titulo || '',
          sectionId: sectionId,
          estadoId: estadoId,
          estadoNombre: estadoNombre,
          modoPrecios: 'personalizado',
          materiales: materialesFinal,
          manoObra: {
            modo: moModo.value,
            cantidad: calc.isCompleto ? 1 : calc.cantMoVal,
            tarifa: calc.tarifaVal,
            subtotal: calc.subMo
          },
          subtotalMateriales: calc.subMat,
          subtotalManoObra: calc.subMo,
          totalGeneral: calc.subMat + calc.subMo,
          fecha: new Date().toISOString()
        };
        resultado.htmlMembrete = generarHtmlHojaMembretada(resultado);
        resultado.textoWhatsApp = generarTextoWhatsApp(resultado);
        cerrar(resultado);
      });
    });
  }

  global.Precios90 = {
    UNIDADES_PERMITIDAS: UNIDADES_PERMITIDAS,
    CATALOGO_MATERIALES: CATALOGO_MATERIALES,
    ESTADOS_MX: ESTADOS_MX,
    cargarPreciosLocal: cargarPreciosLocal,
    guardarPreciosLocal: guardarPreciosLocal,
    obtenerEstadoSeleccionado: obtenerEstadoSeleccionado,
    obtenerNombreEstado: obtenerNombreEstado,
    obtenerPreciosEstado: obtenerPreciosEstado,
    seleccionarEstado: seleccionarEstado,
    obtenerUrlRemota: obtenerUrlRemota,
    configurarUrlRemota: configurarUrlRemota,
    obtenerMetaSync: obtenerMetaSync,
    verificarActualizacionRemota: verificarActualizacionRemota,
    renderizarSelectorEstado: renderizarSelectorEstado,
    generarTablaReferenciaHtml: generarTablaReferenciaHtml,
    obtenerPreciosSeccion: obtenerPreciosSeccion,
    guardarPreciosSeccion: guardarPreciosSeccion,
    renderizarTarjetaPreciosSeccion: renderizarTarjetaPreciosSeccion,
    abrirRevisarCostos: abrirRevisarCostos,
    generarHtmlHojaMembretada: generarHtmlHojaMembretada,
    generarTextoWhatsApp: generarTextoWhatsApp,
    formatMXN: formatMXN
  };
})(typeof window !== 'undefined' ? window : globalThis);
