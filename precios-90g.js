/* Módulo único de precios editables al INICIO de cada sección — 90 Grados (autoguardado en localStorage) */
(function () {
  'use strict';

  var KEYS = {
    piso: '90g_precios_piso',
    plafon: '90g_precios_plafon',
    muros: '90g_precios_muros',
    especiales: '90g_precios_especiales',
  };

  var SECTIONS = [
    {
      id: 'piso',
      viewId: 'view-piso',
      key: KEYS.piso,
      title: 'Precios — Descuadre y Colocación de Piso',
      fields: [
        /* Materiales */
        { id: 'loseta', label: 'Loseta / Piso (m²)', placeholder: '0.00', tipo: 'material' },
        { id: 'adhesivo', label: 'Adhesivo / Pega azulejo (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'boquilla', label: 'Boquilla / Lechada (bolsa)', placeholder: '0.00', tipo: 'material' },
        { id: 'zoclo', label: 'Zoclo (ml)', placeholder: '0.00', tipo: 'material' },
        { id: 'entortado', label: 'Material entortado / nivelación (m²)', placeholder: '0.00', tipo: 'material' },
        /* Mano de obra desglosada */
        { id: 'mo_piso', label: 'Mano de obra: Piso (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_entortado', label: 'Mano de obra: Entortado (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_zoclo', label: 'Mano de obra: Zoclo (ml)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'plafon',
      viewId: 'view-plafon',
      key: KEYS.plafon,
      title: 'Precios — Falso Plafón y Tablaroca',
      fields: [
        /* Materiales */
        { id: 'hojaTablaroca', label: 'Hoja de tablaroca (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'canal', label: 'Canal de amarre / perimetral (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'poste', label: 'Poste / canal listón (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'cinta', label: 'Cinta de papel / malla (rollo)', placeholder: '0.00', tipo: 'material' },
        { id: 'pasta', label: 'Pasta / Redimix (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'tornilleria', label: 'Tornillería y fijación (caja)', placeholder: '0.00', tipo: 'material' },
        /* Mano de obra desglosada */
        { id: 'mo_plafon', label: 'Mano de obra: Falso plafón (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_muro_tablaroca', label: 'Mano de obra: Muro de tablaroca (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_luminarias', label: 'Mano de obra: Spot / luminaria (pieza)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'muros',
      viewId: 'view-muros',
      key: KEYS.muros,
      title: 'Precios — Muros, Boquillas y Columnas',
      fields: [
        /* Materiales */
        { id: 'yeso', label: 'Yeso (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'mortero', label: 'Mortero / Repellado (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'estuco', label: 'Estuco / Pasta (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'pintura', label: 'Pintura / Sellador (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'esquineros', label: 'Esquineros / Boquillas (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'impermeabilizante', label: 'Impermeabilizante (cubeta)', placeholder: '0.00', tipo: 'material' },
        /* Mano de obra desglosada */
        { id: 'mo_yeso', label: 'Mano de obra: Yeso (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_mortero', label: 'Mano de obra: Mortero / repello (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_estuco', label: 'Mano de obra: Estuco (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_pintura', label: 'Mano de obra: Pintura (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_boquilla', label: 'Mano de obra: Boquilla / columna (ml)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_imper', label: 'Mano de obra: Impermeabilizante (m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'especiales',
      viewId: 'view-especiales',
      key: KEYS.especiales,
      title: 'Precios — Trabajos Especiales',
      fields: [
        /* Materiales */
        { id: 'material', label: 'Material principal (m² / unidad)', placeholder: '0.00', tipo: 'material' },
        { id: 'adhesivoEspecial', label: 'Adhesivo / Sellador especial (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'lambrin', label: 'Lambrín / Moldura (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'insumos', label: 'Insumos y consumibles (lote)', placeholder: '0.00', tipo: 'material' },
        /* Mano de obra desglosada */
        { id: 'mo_muro_completo', label: 'Mano de obra: Muro completo (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_medio_muro', label: 'Mano de obra: Medio muro / lambrín (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_techo', label: 'Mano de obra: Techo / plafón especial (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_columnas', label: 'Mano de obra: Columnas (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_piso_esp', label: 'Mano de obra: Piso / tapete cenefa (m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
  ];

  // Estado de bloqueo en memoria por sección ('locked' = conservar precios, 'edit' = editando)
  var sectionModes = {};

  function getSectionDef(idOrKey) {
    for (var i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].id === idOrKey || SECTIONS[i].key === idOrKey || SECTIONS[i].viewId === idOrKey) {
        return SECTIONS[i];
      }
    }
    return null;
  }

  function fieldStorageKey(sectionId, fieldId) {
    return '90g_precio_' + sectionId + '_' + fieldId;
  }

  function normalizeValue(val) {
    if (val === undefined || val === null) return '';
    return String(val).trim();
  }

  function toNumber(val) {
    if (val === undefined || val === null || val === '') return 0;
    var num = parseFloat(String(val).replace(/,/g, '').trim());
    return isFinite(num) && num >= 0 ? num : 0;
  }

  function fmtMoney(n) {
    return '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function readSectionRaw(sectionOrKey) {
    var def = getSectionDef(sectionOrKey);
    var key = def ? def.key : sectionOrKey;
    var out = {};
    var parsed = null;
    try {
      var raw = window.localStorage.getItem(key);
      if (raw) parsed = JSON.parse(raw);
    } catch (_e) {}

    var extraIds = ['material', 'manoObra'];
    if (def) {
      def.fields.forEach(function (f) {
        var val = '';
        if (parsed && parsed[f.id] !== undefined && parsed[f.id] !== null) {
          val = normalizeValue(parsed[f.id]);
        } else {
          try {
            var s = window.localStorage.getItem(fieldStorageKey(def.id, f.id));
            if (s !== null) val = normalizeValue(s);
          } catch (_e2) {}
        }
        out[f.id] = val;
      });
      extraIds.forEach(function (eid) {
        if (out[eid] === undefined) {
          if (parsed && parsed[eid] !== undefined && parsed[eid] !== null) {
            out[eid] = normalizeValue(parsed[eid]);
          } else {
            try {
              var s2 = window.localStorage.getItem(fieldStorageKey(def.id, eid));
              out[eid] = s2 !== null ? normalizeValue(s2) : '';
            } catch (_e3) {
              out[eid] = '';
            }
          }
        }
      });
    }
    return out;
  }

  function countSavedFields(sectionOrKey) {
    var raw = readSectionRaw(sectionOrKey);
    var count = 0;
    Object.keys(raw).forEach(function (k) {
      if (k !== 'actualizado' && raw[k] !== '') count += 1;
    });
    return count;
  }

  function hasSavedPrices(sectionOrKey) {
    return countSavedFields(sectionOrKey) > 0;
  }

  function writeSectionRaw(sectionOrKey, data) {
    var def = getSectionDef(sectionOrKey);
    var key = def ? def.key : sectionOrKey;
    var current = readSectionRaw(def ? def.id : key);
    var payload = Object.assign({}, current);

    if (data && typeof data === 'object') {
      Object.keys(data).forEach(function (k) {
        if (k === 'actualizado') return;
        payload[k] = normalizeValue(data[k]);
        if (def) {
          try {
            var sk = fieldStorageKey(def.id, k);
            if (payload[k] === '') window.localStorage.removeItem(sk);
            else window.localStorage.setItem(sk, payload[k]);
          } catch (_e) {}
        }
      });
    }

    payload.actualizado = new Date().toISOString();
    try {
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch (_e2) {}
    return payload;
  }

  function emitUpdate(sectionId, fieldId, value) {
    var def = getSectionDef(sectionId);
    try {
      window.dispatchEvent(new CustomEvent('90g:precios-actualizados', {
        detail: {
          section: sectionId,
          key: def ? def.key : sectionId,
          field: fieldId,
          value: value,
          precios: readSectionRaw(sectionId),
        },
      }));
    } catch (_e) {}
  }

  function cleanupDuplicateBoxes() {
    var legacy = document.querySelectorAll('.panel-precios-90g, [data-90g-legacy-precios="true"]');
    legacy.forEach(function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    ['price-card-piso', 'price-card-plafon', 'price-card-tablaroca-muro', 'price-card-muros', 'price-card-especiales'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = '';
    });
  }

  function updateLockedSummary(box, section) {
    var saved = readSectionRaw(section.id);
    var matEl = box.querySelector('[data-lock-mat]');
    var moEl = box.querySelector('[data-lock-mo]');
    var cntEl = box.querySelector('[data-lock-count]');
    var count = countSavedFields(section.id);

    if (matEl) matEl.textContent = saved.material !== '' ? fmtMoney(toNumber(saved.material)) : 'Sin capturar';
    if (moEl) moEl.textContent = saved.manoObra !== '' ? fmtMoney(toNumber(saved.manoObra)) : 'Sin capturar';
    if (cntEl) cntEl.textContent = count + (count === 1 ? ' precio guardado' : ' precios guardados');
  }

  function applyBoxMode(box, section, mode) {
    var hasSaved = hasSavedPrices(section.id);
    var effectiveMode = mode || (hasSaved ? 'locked' : 'edit');
    sectionModes[section.id] = effectiveMode;

    var modeBar = box.querySelector('.precios-90g-mode-bar');
    var lockedPanel = box.querySelector('.precios-90g-locked-summary');
    var fieldsWrap = box.querySelector('.precios-90g-fields-wrap');
    var btnKeep = box.querySelector('[data-action="keep"]');
    var btnEdit = box.querySelector('[data-action="edit"]');
    var statusEl = box.querySelector('.precios-seccion-90g__nota');

    if (modeBar) modeBar.classList.toggle('hidden', !hasSaved && effectiveMode !== 'locked');
    if (btnKeep) btnKeep.classList.toggle('active', effectiveMode === 'locked');
    if (btnEdit) btnEdit.classList.toggle('active', effectiveMode === 'edit');

    var isLocked = effectiveMode === 'locked';
    if (lockedPanel) {
      lockedPanel.classList.toggle('hidden', !isLocked);
      if (isLocked) updateLockedSummary(box, section);
    }
    if (fieldsWrap) {
      fieldsWrap.classList.toggle('hidden', isLocked);
      fieldsWrap.querySelectorAll('input').forEach(function (inp) {
        inp.disabled = isLocked;
      });
    }
    if (statusEl) {
      if (isLocked) {
        statusEl.textContent = 'Precios guardados activos (bloqueados para evitar ediciones accidentales).';
      } else if (hasSaved) {
        statusEl.textContent = 'Edición habilitada: los cambios se guardan automáticamente en este dispositivo.';
      } else {
        statusEl.textContent = 'Precios vacíos: captura tus tarifas (MXN) y se guardarán automáticamente.';
      }
    }
  }

  function bindAutoSave(input, section, fieldId, box) {
    if (!input) return;
    var token = section.id + ':' + fieldId;
    if (input.getAttribute('data-90g-price-bound') === token) return;
    input.setAttribute('data-90g-price-bound', token);

    var saved = readSectionRaw(section.id);
    if (saved[fieldId] !== undefined && saved[fieldId] !== '') {
      input.value = saved[fieldId];
    }

    var saveHandler = function () {
      var patch = {};
      patch[fieldId] = input.value;
      writeSectionRaw(section.id, patch);
      updateLockedSummary(box, section);
      var modeBar = box.querySelector('.precios-90g-mode-bar');
      var hasSaved = hasSavedPrices(section.id);
      if (modeBar) modeBar.classList.toggle('hidden', !hasSaved);
      var statusEl = box.querySelector('.precios-seccion-90g__nota');
      if (statusEl) statusEl.textContent = hasSaved
        ? 'Guardado automáticamente en este dispositivo.'
        : 'Precios vacíos: captura tus tarifas (MXN) y se guardarán automáticamente.';
      emitUpdate(section.id, fieldId, input.value);
    };

    input.addEventListener('input', saveHandler);
    input.addEventListener('change', saveHandler);
  }

  function createFieldEl(section, field, saved, box, prefix) {
    var wrap = document.createElement('div');
    wrap.className = 'precios-seccion-90g__field';
    wrap.setAttribute('data-tipo', field.tipo);

    var label = document.createElement('label');
    var inputId = (prefix || 'precio-') + section.id + '-' + field.id;
    label.setAttribute('for', inputId);
    label.textContent = field.label;

    var input = document.createElement('input');
    input.id = inputId;
    input.type = 'number';
    input.min = '0';
    input.step = '0.01';
    input.inputMode = 'decimal';
    input.placeholder = field.placeholder || '0.00';
    input.autocomplete = 'off';
    input.setAttribute('data-section', section.id);
    input.setAttribute('data-field', field.id);
    input.setAttribute('data-tipo', field.tipo);
    input.value = saved[field.id] !== undefined ? saved[field.id] : '';

    wrap.appendChild(label);
    wrap.appendChild(input);
    bindAutoSave(input, section, field.id, box);
    return wrap;
  }

  function buildPriceBox(section) {
    var saved = readSectionRaw(section.id);
    var box = document.createElement('div');
    box.className = 'precios-seccion-90g';
    box.setAttribute('data-section', section.id);
    box.setAttribute('data-storage-key', section.key);

    var heading = document.createElement('p');
    heading.className = 'precios-seccion-90g__titulo';
    heading.textContent = section.title;

    /* Barra de dos opciones claras: Conservar precios / Editar precios */
    var modeBar = document.createElement('div');
    modeBar.className = 'precios-90g-mode-bar';

    var btnKeep = document.createElement('button');
    btnKeep.type = 'button';
    btnKeep.className = 'precios-90g-mode-btn';
    btnKeep.setAttribute('data-action', 'keep');
    btnKeep.textContent = 'Conservar precios';

    var btnEdit = document.createElement('button');
    btnEdit.type = 'button';
    btnEdit.className = 'precios-90g-mode-btn';
    btnEdit.setAttribute('data-action', 'edit');
    btnEdit.textContent = 'Editar precios';

    modeBar.appendChild(btnKeep);
    modeBar.appendChild(btnEdit);

    /* Resumen bloqueado (visible en modo "Conservar precios") */
    var lockedPanel = document.createElement('div');
    lockedPanel.className = 'precios-90g-locked-summary hidden';
    lockedPanel.innerHTML =
      '<div><span class="p-lbl">Precio de material</span><strong class="p-val" data-lock-mat>—</strong></div>' +
      '<div><span class="p-lbl">Precio de mano de obra</span><strong class="p-val" data-lock-mo>—</strong></div>' +
      '<div class="p-meta" data-lock-count></div>';

    /* Contenedor de campos editables */
    var fieldsWrap = document.createElement('div');
    fieldsWrap.className = 'precios-90g-fields-wrap';

    var summaryGrid = document.createElement('div');
    summaryGrid.className = 'precios-90g-summary-grid';
    summaryGrid.appendChild(
      createFieldEl(section, { id: 'material', label: 'Precio de material (MXN)', placeholder: 'Captura precio', tipo: 'material' }, saved, box, 'p-res-')
    );
    summaryGrid.appendChild(
      createFieldEl(section, { id: 'manoObra', label: 'Precio de mano de obra (MXN)', placeholder: 'Captura precio', tipo: 'manoObra' }, saved, box, 'p-res-')
    );

    var toggleRow = document.createElement('div');
    toggleRow.className = 'precios-90g-toggle-row';

    var btnMat = document.createElement('button');
    btnMat.type = 'button';
    btnMat.className = 'precios-90g-toggle-btn';
    btnMat.textContent = 'Desglosar materiales ▾';

    var btnMo = document.createElement('button');
    btnMo.type = 'button';
    btnMo.className = 'precios-90g-toggle-btn';
    btnMo.textContent = 'Desglosar mano de obra ▾';

    toggleRow.appendChild(btnMat);
    toggleRow.appendChild(btnMo);

    var matWrap = document.createElement('div');
    matWrap.className = 'precios-90g-desglose hidden';
    var matTitle = document.createElement('p');
    matTitle.className = 'precios-90g-desglose-sub';
    matTitle.textContent = 'Precios por material individual';
    var matGrid = document.createElement('div');
    matGrid.className = 'precios-seccion-90g__grid';

    section.fields.filter(function (f) { return f.tipo === 'material' && f.id !== 'material'; }).forEach(function (f) {
      matGrid.appendChild(createFieldEl(section, f, saved, box, 'p-mat-'));
    });
    matWrap.appendChild(matTitle);
    matWrap.appendChild(matGrid);

    var moWrap = document.createElement('div');
    moWrap.className = 'precios-90g-desglose hidden';
    var moTitle = document.createElement('p');
    moTitle.className = 'precios-90g-desglose-sub';
    moTitle.textContent = 'Mano de obra por m² / ml / pieza';
    var moGrid = document.createElement('div');
    moGrid.className = 'precios-seccion-90g__grid';

    section.fields.filter(function (f) { return f.tipo === 'manoObra'; }).forEach(function (f) {
      moGrid.appendChild(createFieldEl(section, f, saved, box, 'p-mo-'));
    });
    moWrap.appendChild(moTitle);
    moWrap.appendChild(moGrid);

    btnMat.addEventListener('click', function () {
      var open = matWrap.classList.contains('hidden');
      matWrap.classList.toggle('hidden', !open);
      btnMat.textContent = open ? 'Ocultar materiales ▴' : 'Desglosar materiales ▾';
    });

    btnMo.addEventListener('click', function () {
      var open = moWrap.classList.contains('hidden');
      moWrap.classList.toggle('hidden', !open);
      btnMo.textContent = open ? 'Ocultar mano de obra ▴' : 'Desglosar mano de obra ▾';
    });

    btnKeep.addEventListener('click', function () {
      applyBoxMode(box, section, 'locked');
    });
    btnEdit.addEventListener('click', function () {
      applyBoxMode(box, section, 'edit');
      var firstInp = fieldsWrap.querySelector('input');
      if (firstInp) firstInp.focus();
    });

    fieldsWrap.appendChild(summaryGrid);
    fieldsWrap.appendChild(toggleRow);
    fieldsWrap.appendChild(matWrap);
    fieldsWrap.appendChild(moWrap);

    var statusNote = document.createElement('p');
    statusNote.className = 'precios-seccion-90g__nota';

    box.appendChild(heading);
    box.appendChild(modeBar);
    box.appendChild(lockedPanel);
    box.appendChild(fieldsWrap);
    box.appendChild(statusNote);

    applyBoxMode(box, section, sectionModes[section.id]);
    return box;
  }

  function mountAtStartOfModule(section) {
    var view = document.getElementById(section.viewId);
    if (!view) return;

    var allBoxes = document.querySelectorAll('.precios-seccion-90g[data-section="' + section.id + '"]');
    var box = allBoxes.length ? allBoxes[0] : buildPriceBox(section);
    for (var i = 1; i < allBoxes.length; i++) {
      if (allBoxes[i].parentNode) allBoxes[i].parentNode.removeChild(allBoxes[i]);
    }

    var subtabBar = view.querySelector('.subtab-bar');
    var moduleHeader = view.querySelector('.module-header');
    var anchor = subtabBar || moduleHeader;

    if (anchor && anchor.parentNode === view) {
      if (anchor.nextElementSibling !== box) {
        view.insertBefore(box, anchor.nextSibling);
      }
    } else if (view.firstElementChild !== box) {
      view.insertBefore(box, view.firstChild);
    }
  }

  function initAll() {
    cleanupDuplicateBoxes();
    SECTIONS.forEach(mountAtStartOfModule);
  }

  function getSectionPrices(seccion) {
    var def = getSectionDef(seccion);
    var raw = readSectionRaw(def ? def.id : seccion);
    var materiales = {};
    var result = {
      material: toNumber(raw.material),
      manoObra: toNumber(raw.manoObra),
      materiales: materiales,
      raw: raw,
    };
    if (def) {
      def.fields.forEach(function (f) {
        var val = toNumber(raw[f.id]);
        result[f.id] = val;
        if (f.tipo === 'material') materiales[f.id] = val;
      });
    }
    return result;
  }

  function calcularDesglose(seccion, cantidades) {
    var def = getSectionDef(seccion);
    var precios = getSectionPrices(seccion);
    var qtyMap = cantidades && typeof cantidades === 'object' ? cantidades : {};
    var items = [];
    var subtotalMaterial = 0;
    var subtotalManoObra = 0;

    if (def) {
      def.fields.forEach(function (f) {
        var qty = toNumber(qtyMap[f.id]);
        var unit = toNumber(precios[f.id]);
        var subtotal = qty * unit;
        if (f.tipo === 'manoObra') subtotalManoObra += subtotal;
        else subtotalMaterial += subtotal;
        items.push({ id: f.id, label: f.label, tipo: f.tipo, cantidad: qty, precioUnitario: unit, subtotal: subtotal });
      });
    }
    return { seccion: def ? def.id : seccion, items: items, subtotalMaterial: subtotalMaterial, subtotalManoObra: subtotalManoObra, total: subtotalMaterial + subtotalManoObra };
  }

  window.Precios90G = {
    KEYS: KEYS,
    SECTIONS: SECTIONS,
    hasSaved: hasSavedPrices,
    get: getSectionPrices,
    getRaw: readSectionRaw,
    getField: function (seccion, fieldId) { return toNumber(readSectionRaw(seccion)[fieldId]); },
    setField: function (seccion, fieldId, value) {
      var def = getSectionDef(seccion);
      var targetId = def ? def.id : seccion;
      var patch = {}; patch[fieldId] = value;
      writeSectionRaw(targetId, patch);
      emitUpdate(targetId, fieldId, value);
    },
    getAll: function () {
      var out = {};
      SECTIONS.forEach(function (s) { out[s.id] = getSectionPrices(s.id); });
      return out;
    },
    calcularDesglose: calcularDesglose,
    calcularTotal: function (seccion, cantidadOObjeto) {
      if (cantidadOObjeto && typeof cantidadOObjeto === 'object') {
        var d = calcularDesglose(seccion, cantidadOObjeto);
        var pObj = getSectionPrices(seccion);
        return { cantidad: toNumber(cantidadOObjeto.area || 0), precioMaterial: pObj.material, precioManoObra: pObj.manoObra, subtotalMaterial: d.subtotalMaterial, subtotalManoObra: d.subtotalManoObra, total: d.total, items: d.items };
      }
      var p = getSectionPrices(seccion);
      var qty = toNumber(cantidadOObjeto);
      return { cantidad: qty, precioMaterial: p.material, precioManoObra: p.manoObra, subtotalMaterial: qty * p.material, subtotalManoObra: qty * p.manoObra, total: qty * (p.material + p.manoObra), items: [] };
    },
    sync: initAll,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
