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
        { id: 'tornillo_metal', label: 'Pija metal #8 × 1/2" (caja)', placeholder: '0.00', tipo: 'material' },
        { id: 'tornillo_tablaroca', label: 'Pija tablaroca #6 × 1-1/4" (caja)', placeholder: '0.00', tipo: 'material' },
        /* Mano de obra desglosada */
        { id: 'mo_plafon', label: 'Mano de obra: Falso plafón (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_muro_tablaroca', label: 'Mano de obra: Muro de tablaroca (m²)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_spot', label: 'Mano de obra: Spot (pieza)', placeholder: '0.00', tipo: 'manoObra' },
        { id: 'mo_lampara', label: 'Mano de obra: Lámpara (pieza)', placeholder: '0.00', tipo: 'manoObra' },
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
];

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
    // Limpiar contenedores viejos al final de los módulos
    ['price-card-piso', 'price-card-plafon', 'price-card-tablaroca-muro', 'price-card-muros', 'price-card-especiales'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = '';
    });
  }

  function bindAutoSave(input, section, fieldId, statusEl) {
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
      if (statusEl) statusEl.textContent = 'Guardado automáticamente en este dispositivo.';
      emitUpdate(section.id, fieldId, input.value);
    };

    input.addEventListener('input', saveHandler);
    input.addEventListener('change', saveHandler);
  }

  function createFieldEl(section, field, saved, statusNote, prefix) {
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

    var inputWrap = document.createElement('div');
    inputWrap.className = 'precios-seccion-90g__input-wrap';
    var currencySign = document.createElement('span');
    currencySign.className = 'precios-seccion-90g__currency';
    currencySign.setAttribute('aria-hidden', 'true');
    currencySign.textContent = '$';
    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'precios-save-icon-btn';
    saveBtn.title = 'Guardar precio';
    saveBtn.setAttribute('aria-label', 'Guardar ' + field.label);
    saveBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>';

    saveBtn.addEventListener('click', function () {
      var patch = {};
      patch[field.id] = input.value;
      writeSectionRaw(section.id, patch);
      emitUpdate(section.id, field.id, input.value);
      if (statusNote) statusNote.textContent = 'Guardado: ' + field.label;
      var origHtml = saveBtn.innerHTML;
      saveBtn.classList.add('saved-flash');
      saveBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      window.clearTimeout(saveBtn._90gT);
      saveBtn._90gT = window.setTimeout(function () {
        saveBtn.classList.remove('saved-flash');
        saveBtn.innerHTML = origHtml;
      }, 950);
    });

    inputWrap.appendChild(currencySign);
    inputWrap.appendChild(input);
    inputWrap.appendChild(saveBtn);

    wrap.appendChild(label);
    wrap.appendChild(inputWrap);
    // Load saved value initially without replacing explicit button save
    var savedInit = readSectionRaw(section.id);
    if (savedInit[field.id] !== undefined && savedInit[field.id] !== '') {
      input.value = savedInit[field.id];
    }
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

    var statusNote = document.createElement('p');
    statusNote.className = 'precios-seccion-90g__nota';
    statusNote.textContent = 'Precios editables (MXN) — toca el ícono de guardar junto a cada precio.';

    /* Fila compacta principal: Precio de materiales + Precio de mano de obra */
    var summaryGrid = document.createElement('div');
    summaryGrid.className = 'precios-90g-summary-grid';
    summaryGrid.appendChild(
      createFieldEl(section, { id: 'material', label: 'Precio de materiales (MXN)', placeholder: '0.00', tipo: 'material' }, saved, statusNote, 'p-res-')
    );
    summaryGrid.appendChild(
      createFieldEl(section, { id: 'manoObra', label: 'Precio de mano de obra (MXN)', placeholder: '0.00', tipo: 'manoObra' }, saved, statusNote, 'p-res-')
    );

    /* Botones desplegables independientes */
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

    /* Panel desplegable: Materiales */
    var matWrap = document.createElement('div');
    matWrap.className = 'precios-90g-desglose hidden';
    var matTitle = document.createElement('p');
    matTitle.className = 'precios-90g-desglose-sub';
    matTitle.textContent = 'Precios por material individual';
    var matGrid = document.createElement('div');
    matGrid.className = 'precios-seccion-90g__grid';

    section.fields.filter(function (f) { return f.tipo === 'material' && f.id !== 'material'; }).forEach(function (f) {
      matGrid.appendChild(createFieldEl(section, f, saved, statusNote, 'p-mat-'));
    });
    matWrap.appendChild(matTitle);
    matWrap.appendChild(matGrid);

    /* Panel desplegable: Mano de obra por m² / ml */
    var moWrap = document.createElement('div');
    moWrap.className = 'precios-90g-desglose hidden';
    var moTitle = document.createElement('p');
    moTitle.className = 'precios-90g-desglose-sub';
    moTitle.textContent = 'Mano de obra por m² / ml / pieza';
    var moGrid = document.createElement('div');
    moGrid.className = 'precios-seccion-90g__grid';

    section.fields.filter(function (f) { return f.tipo === 'manoObra'; }).forEach(function (f) {
      moGrid.appendChild(createFieldEl(section, f, saved, statusNote, 'p-mo-'));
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

    box.appendChild(heading);
    box.appendChild(summaryGrid);
    box.appendChild(toggleRow);
    box.appendChild(matWrap);
    box.appendChild(moWrap);
    box.appendChild(statusNote);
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
    get: getSectionPrices,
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
