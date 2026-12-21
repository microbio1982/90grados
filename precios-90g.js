/* Módulo único de precios editables por sección — 90 Grados (guardado automático en localStorage) */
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
      key: KEYS.piso,
      title: 'Precios — Descuadre y Colocación de Piso',
      keywords: [
        'descuadre',
        'colocación de piso',
        'colocacion de piso',
        'modulo-piso',
        'sec-piso',
        'tab-piso',
        'view-piso',
        'piso',
      ],
      fields: [
        { id: 'loseta', label: 'Loseta / Piso (m²)', placeholder: '0.00', tipo: 'material' },
        { id: 'adhesivo', label: 'Adhesivo / Pega azulejo (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'boquilla', label: 'Boquilla / Lechada (bolsa)', placeholder: '0.00', tipo: 'material' },
        { id: 'zoclo', label: 'Zoclo (ml)', placeholder: '0.00', tipo: 'material' },
        { id: 'entortado', label: 'Entortado / Nivelación (m²)', placeholder: '0.00', tipo: 'material' },
        { id: 'manoObra', label: 'Mano de obra (m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'plafon',
      key: KEYS.plafon,
      title: 'Precios — Falso Plafón y Tablaroca',
      keywords: [
        'falso plafón',
        'falso plafon',
        'tablaroca',
        'plafón',
        'plafon',
        'modulo-plafon',
        'sec-plafon',
        'tab-plafon',
        'view-plafon',
      ],
      fields: [
        { id: 'hojaTablaroca', label: 'Hoja de tablaroca (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'canal', label: 'Canal de amarre / perimetral (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'poste', label: 'Poste / canal listón (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'cinta', label: 'Cinta de papel / malla (rollo)', placeholder: '0.00', tipo: 'material' },
        { id: 'pasta', label: 'Pasta / Redimix (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'tornilleria', label: 'Tornillería y fijación (caja)', placeholder: '0.00', tipo: 'material' },
        { id: 'manoObra', label: 'Mano de obra (m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'muros',
      key: KEYS.muros,
      title: 'Precios — Muros, Boquillas y Columnas',
      keywords: [
        'boquillas',
        'columnas',
        'muros',
        'modulo-muros',
        'sec-muros',
        'tab-muros',
        'view-muros',
      ],
      fields: [
        { id: 'yeso', label: 'Yeso (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'mortero', label: 'Mortero / Repellado (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'estuco', label: 'Estuco / Pasta (bulto)', placeholder: '0.00', tipo: 'material' },
        { id: 'pintura', label: 'Pintura / Sellador (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'esquineros', label: 'Esquineros / Boquillas (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'impermeabilizante', label: 'Impermeabilizante (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'manoObra', label: 'Mano de obra (m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
    {
      id: 'especiales',
      key: KEYS.especiales,
      title: 'Precios — Trabajos Especiales',
      keywords: [
        'trabajos especiales',
        'especiales',
        'modulo-especiales',
        'sec-especiales',
        'tab-especiales',
        'view-especiales',
      ],
      fields: [
        { id: 'material', label: 'Material principal (unidad / m²)', placeholder: '0.00', tipo: 'material' },
        { id: 'adhesivoEspecial', label: 'Adhesivo / Sellador especial (pieza)', placeholder: '0.00', tipo: 'material' },
        { id: 'impermeabilizante', label: 'Impermeabilizante / Recubrimiento (cubeta)', placeholder: '0.00', tipo: 'material' },
        { id: 'insumos', label: 'Insumos y consumibles (lote)', placeholder: '0.00', tipo: 'material' },
        { id: 'manoObra', label: 'Mano de obra (unidad / m²)', placeholder: '0.00', tipo: 'manoObra' },
      ],
    },
  ];

  function getSectionDef(sectionIdOrKey) {
    for (var i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].id === sectionIdOrKey || SECTIONS[i].key === sectionIdOrKey) {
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
    var cleaned = String(val).replace(/,/g, '').trim();
    var num = parseFloat(cleaned);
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
    } catch (_e) {
      parsed = null;
    }

    if (def) {
      for (var i = 0; i < def.fields.length; i++) {
        var f = def.fields[i];
        var val = '';
        if (parsed && parsed[f.id] !== undefined && parsed[f.id] !== null) {
          val = normalizeValue(parsed[f.id]);
        } else {
          try {
            var single = window.localStorage.getItem(fieldStorageKey(def.id, f.id));
            if (single !== null && single !== undefined) {
              val = normalizeValue(single);
            }
          } catch (_e2) {
            val = '';
          }
        }
        out[f.id] = val;
      }

      if (parsed && parsed.material !== undefined && parsed.material !== null) {
        out.material = normalizeValue(parsed.material);
      } else {
        try {
          var singleMat = window.localStorage.getItem(fieldStorageKey(def.id, 'material'));
          if (singleMat !== null && singleMat !== undefined && out.material === undefined) {
            out.material = normalizeValue(singleMat);
          }
        } catch (_e3) {
          /* ignorar */
        }
      }
    } else if (parsed && typeof parsed === 'object') {
      for (var prop in parsed) {
        if (Object.prototype.hasOwnProperty.call(parsed, prop) && prop !== 'actualizado') {
          out[prop] = normalizeValue(parsed[prop]);
        }
      }
    }

    if (out.manoObra === undefined) out.manoObra = '';
    if (out.material === undefined) out.material = '';

    return out;
  }

  function writeSectionRaw(sectionOrKey, data) {
    var def = getSectionDef(sectionOrKey);
    var key = def ? def.key : sectionOrKey;
    var current = readSectionRaw(def ? def.id : key);
    var payload = {};

    for (var prop in current) {
      if (Object.prototype.hasOwnProperty.call(current, prop)) {
        payload[prop] = current[prop];
      }
    }

    if (data && typeof data === 'object') {
      for (var k in data) {
        if (Object.prototype.hasOwnProperty.call(data, k) && k !== 'actualizado') {
          payload[k] = normalizeValue(data[k]);
          if (def) {
            try {
              var sk = fieldStorageKey(def.id, k);
              if (payload[k] === '') {
                window.localStorage.removeItem(sk);
              } else {
                window.localStorage.setItem(sk, payload[k]);
              }
            } catch (_eField) {
              /* almacenamiento no disponible */
            }
          }
        }
      }
    }

    payload.actualizado = new Date().toISOString();

    try {
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch (_e) {
      /* almacenamiento no disponible */
    }

    return payload;
  }

  function dispatchValueUpdate(input) {
    try {
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (_e) {
      /* ignorar navegadores sin Event constructor */
    }
  }

  function emitUpdate(sectionId, fieldId, value) {
    var def = getSectionDef(sectionId);
    var key = def ? def.key : sectionId;
    var precios = readSectionRaw(sectionId);
    try {
      window.dispatchEvent(
        new CustomEvent('90g:precios-actualizados', {
          detail: {
            section: sectionId,
            key: key,
            field: fieldId,
            value: value,
            precios: precios,
          },
        })
      );
    } catch (_e) {
      /* ignorar navegadores sin CustomEvent */
    }
  }

  function hasSavedValues(rawObj) {
    if (!rawObj) return false;
    for (var k in rawObj) {
      if (Object.prototype.hasOwnProperty.call(rawObj, k) && k !== 'actualizado') {
        if (normalizeValue(rawObj[k]) !== '') return true;
      }
    }
    return false;
  }

  function findSectionContainer(section) {
    var candidates = document.querySelectorAll(
      'section, [data-view], [data-module], [data-tab-panel], main > div, .view, .panel, .module, .tab-content'
    );
    var best = null;
    var bestScore = 0;

    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      var tag = el.tagName.toLowerCase();
      if (tag === 'nav' || tag === 'header' || tag === 'footer') continue;
      if (el.classList && (el.classList.contains('precios-seccion-90g') || el.classList.contains('panel-precios-90g'))) continue;

      var idAndClass = (
        (el.id || '') + ' ' +
        (el.className || '') + ' ' +
        (el.getAttribute('data-view') || '') + ' ' +
        (el.getAttribute('data-module') || '')
      ).toLowerCase();

      var headingEl = el.querySelector('h1, h2, h3, h4');
      var headingText = headingEl ? (headingEl.textContent || '').toLowerCase() : '';
      var score = 0;

      for (var k = 0; k < section.keywords.length; k++) {
        var kw = section.keywords[k];
        if (idAndClass.indexOf(kw) !== -1) score += kw.length > 6 ? 12 : 6;
        if (headingText.indexOf(kw) !== -1) score += kw.length > 6 ? 14 : 7;
      }

      var childSections = el.querySelectorAll('section, [data-view]').length;
      if (childSections > 1) score -= 20;

      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }

    return bestScore >= 6 ? best : null;
  }

  /* Localiza el botón principal de calcular dentro del módulo */
  function findCalculateButton(container) {
    var buttons = container.querySelectorAll('button, input[type="submit"]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      if (btn.closest && btn.closest('.precios-seccion-90g')) continue;
      var text = (btn.textContent || btn.value || '').toLowerCase();
      if (text.indexOf('calcular') !== -1) {
        return btn;
      }
    }
    return null;
  }

  /* Elimina tarjetas de precios antiguas o duplicadas ("Precios de referencia", .panel-precios-90g, etc.) */
  function cleanupOldPriceBoxes() {
    var oldPanels = document.querySelectorAll('.panel-precios-90g, [data-90g-legacy-precios="true"]');
    for (var i = 0; i < oldPanels.length; i++) {
      if (oldPanels[i].parentNode) oldPanels[i].parentNode.removeChild(oldPanels[i]);
    }

    var headings = document.querySelectorAll('h2, h3, h4, p');
    for (var j = 0; j < headings.length; j++) {
      var h = headings[j];
      if (h.closest && h.closest('.precios-seccion-90g')) continue;
      var txt = (h.textContent || '').trim().toLowerCase();
      if (txt.indexOf('precios de referencia') === 0 || txt.indexOf('precios unitarios —') === 0) {
        var card = h.closest('.card, .panel, .module-card, section, div');
        if (card && card.parentNode && !card.classList.contains('view') && card.tagName.toLowerCase() !== 'section') {
          card.parentNode.removeChild(card);
        } else if (card) {
          card.style.display = 'none';
        }
      }
    }
  }

  function removeDuplicateBoxes(sectionId, keepBox) {
    var allBoxes = document.querySelectorAll('.precios-seccion-90g[data-section="' + sectionId + '"]');
    for (var i = 0; i < allBoxes.length; i++) {
      if (allBoxes[i] !== keepBox && allBoxes[i].parentNode) {
        allBoxes[i].parentNode.removeChild(allBoxes[i]);
      }
    }
  }

  function injectToggleStyles() {
    if (document.getElementById('precios-90g-inline-styles')) return;
    var style = document.createElement('style');
    style.id = 'precios-90g-inline-styles';
    style.textContent =
      '.precios-90g-toggle-btn {' +
      '  width: 100%;' +
      '  margin-top: 10px;' +
      '  min-height: 44px;' +
      '  padding: 10px 14px;' +
      '  border-radius: 12px;' +
      '  border: 1.5px solid var(--border-accent, rgba(212, 168, 83, 0.55));' +
      '  background: rgba(255, 255, 255, 0.06);' +
      '  color: var(--accent, var(--accent-gold, #e2b862));' +
      '  font-size: 13px;' +
      '  font-weight: 700;' +
      '  cursor: pointer;' +
      '  display: flex;' +
      '  align-items: center;' +
      '  justify-content: center;' +
      '  gap: 6px;' +
      '}' +
      '.precios-90g-desglose { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.14); }' +
      '.precios-90g-desglose.hidden { display: none !important; }' +
      '.precios-90g-summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }';
    document.head.appendChild(style);
  }

  function bindAutoSave(input, section, fieldId, statusEl) {
    if (!input) return;
    var bindToken = section.id + ':' + fieldId;
    if (input.getAttribute('data-90g-price-bound') === bindToken) return;
    input.setAttribute('data-90g-price-bound', bindToken);

    var saved = readSectionRaw(section.id);
    if (saved[fieldId] !== undefined && saved[fieldId] !== '') {
      input.value = saved[fieldId];
    } else if (input.value !== '') {
      input.value = '';
    }

    var saveHandler = function () {
      var patch = {};
      patch[fieldId] = input.value;
      writeSectionRaw(section.id, patch);
      if (statusEl) {
        statusEl.textContent = 'Guardado automáticamente en este dispositivo.';
      }
      emitUpdate(section.id, fieldId, input.value);
    };

    input.addEventListener('input', saveHandler);
    input.addEventListener('change', saveHandler);
  }

  function createFieldEl(section, field, saved, statusNote, idPrefix) {
    var wrapper = document.createElement('div');
    wrapper.className = 'precios-seccion-90g__field';
    wrapper.setAttribute('data-tipo', field.tipo);

    var label = document.createElement('label');
    var inputId = (idPrefix || 'precio-') + section.id + '-' + field.id;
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
    input.setAttribute('data-storage-key', section.key);
    input.value = saved[field.id] !== undefined ? saved[field.id] : '';

    wrapper.appendChild(label);
    wrapper.appendChild(input);
    bindAutoSave(input, section, field.id, statusNote);
    return wrapper;
  }

  function buildPriceBox(section) {
    injectToggleStyles();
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
    statusNote.textContent = hasSavedValues(saved)
      ? 'Precios cargados desde tu última captura.'
      : 'Se guardan automáticamente en este dispositivo (MXN).';

    /* Vista compacta principal: Precio de materiales + Precio de mano de obra */
    var summaryGrid = document.createElement('div');
    summaryGrid.className = 'precios-90g-summary-grid';

    var materialFields = section.fields.filter(function (f) { return f.tipo === 'material'; });
    var hasGlobalMaterial = section.fields.some(function (f) { return f.id === 'material'; });

    if (!hasGlobalMaterial) {
      summaryGrid.appendChild(
        createFieldEl(
          section,
          { id: 'material', label: 'Precio de materiales (MXN)', placeholder: '0.00', tipo: 'material' },
          saved,
          statusNote,
          'precio-resumen-'
        )
      );
    } else {
      var globalMatField = section.fields.find(function (f) { return f.id === 'material'; });
      summaryGrid.appendChild(createFieldEl(section, globalMatField, saved, statusNote, 'precio-resumen-'));
    }

    var moField = section.fields.find(function (f) { return f.id === 'manoObra'; }) || {
      id: 'manoObra',
      label: 'Precio de mano de obra (MXN)',
      placeholder: '0.00',
      tipo: 'manoObra',
    };
    summaryGrid.appendChild(
      createFieldEl(
        section,
        { id: moField.id, label: 'Precio de mano de obra (MXN)', placeholder: '0.00', tipo: 'manoObra' },
        saved,
        statusNote,
        'precio-resumen-'
      )
    );

    /* Botón desplegable: Desglosar materiales */
    var toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'precios-90g-toggle-btn';
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.textContent = 'Desglosar materiales ▾';

    /* Lista desplegable con cada material individual */
    var desgloseWrap = document.createElement('div');
    desgloseWrap.className = 'precios-90g-desglose hidden';

    var desgloseGrid = document.createElement('div');
    desgloseGrid.className = 'precios-seccion-90g__grid';

    for (var i = 0; i < materialFields.length; i++) {
      var mf = materialFields[i];
      if (hasGlobalMaterial && mf.id === 'material') continue;
      desgloseGrid.appendChild(createFieldEl(section, mf, saved, statusNote, 'precio-'));
    }

    desgloseWrap.appendChild(desgloseGrid);

    toggleBtn.addEventListener('click', function () {
      var isHidden = desgloseWrap.classList.contains('hidden');
      if (isHidden) {
        desgloseWrap.classList.remove('hidden');
        toggleBtn.setAttribute('aria-expanded', 'true');
        toggleBtn.textContent = 'Ocultar desglose de materiales ▴';
      } else {
        desgloseWrap.classList.add('hidden');
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.textContent = 'Desglosar materiales ▾';
      }
    });

    box.appendChild(heading);
    box.appendChild(summaryGrid);
    box.appendChild(toggleBtn);
    box.appendChild(desgloseWrap);
    box.appendChild(statusNote);

    return box;
  }

  function placeBoxBeforeCalculate(container, box) {
    var calcBtn = findCalculateButton(container);
    if (calcBtn && calcBtn.parentNode) {
      calcBtn.parentNode.insertBefore(box, calcBtn);
    } else if (container.lastElementChild !== box) {
      container.appendChild(box);
    }
  }

  function ensurePriceBox(container, section) {
    var existingBox = container.querySelector('.precios-seccion-90g[data-section="' + section.id + '"]');
    if (existingBox) {
      removeDuplicateBoxes(section.id, existingBox);
      placeBoxBeforeCalculate(container, existingBox);
      return existingBox;
    }

    removeDuplicateBoxes(section.id, null);
    var box = buildPriceBox(section);
    placeBoxBeforeCalculate(container, box);
    return box;
  }

  function initAll() {
    cleanupOldPriceBoxes();
    for (var i = 0; i < SECTIONS.length; i++) {
      var sec = SECTIONS[i];
      var container = findSectionContainer(sec);
      if (container) {
        ensurePriceBox(container, sec);
      }
    }
  }

  function getSectionPrices(seccion) {
    var def = getSectionDef(seccion);
    var raw = readSectionRaw(def ? def.id : seccion);
    var materiales = {};
    var sumMateriales = 0;
    var firstMaterial = 0;
    var firstMaterialFound = false;

    if (def) {
      for (var i = 0; i < def.fields.length; i++) {
        var f = def.fields[i];
        var num = toNumber(raw[f.id]);
        if (f.tipo === 'material') {
          materiales[f.id] = num;
          sumMateriales += num;
          if (!firstMaterialFound && num > 0) {
            firstMaterial = num;
            firstMaterialFound = true;
          }
        }
      }
    }

    var manoObraNum = toNumber(raw.manoObra);
    var explicitMaterial = toNumber(raw.material);
    var materialCompat = explicitMaterial > 0 ? explicitMaterial : (sumMateriales > 0 ? firstMaterial : 0);

    var result = {
      material: materialCompat,
      manoObra: manoObraNum,
      materialTexto: raw.material !== '' ? raw.material : (firstMaterialFound ? String(firstMaterial) : ''),
      manoObraTexto: raw.manoObra || '',
      materiales: materiales,
      raw: raw,
    };

    if (def) {
      for (var j = 0; j < def.fields.length; j++) {
        var fld = def.fields[j];
        result[fld.id] = toNumber(raw[fld.id]);
      }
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
      for (var i = 0; i < def.fields.length; i++) {
        var f = def.fields[i];
        var qty = toNumber(qtyMap[f.id]);
        var unit = toNumber(precios[f.id]);
        var subtotal = qty * unit;

        if (f.tipo === 'manoObra') {
          subtotalManoObra += subtotal;
        } else {
          subtotalMaterial += subtotal;
        }

        items.push({
          id: f.id,
          label: f.label,
          tipo: f.tipo,
          cantidad: qty,
          precioUnitario: unit,
          subtotal: subtotal,
        });
      }
    }

    return {
      seccion: def ? def.id : seccion,
      items: items,
      subtotalMaterial: subtotalMaterial,
      subtotalManoObra: subtotalManoObra,
      total: subtotalMaterial + subtotalManoObra,
    };
  }

  window.Precios90G = {
    KEYS: KEYS,
    SECTIONS: SECTIONS.map(function (s) {
      return {
        id: s.id,
        key: s.key,
        title: s.title,
        fields: s.fields.slice(),
      };
    }),
    getFields: function (seccion) {
      var def = getSectionDef(seccion);
      return def ? def.fields.slice() : [];
    },
    get: getSectionPrices,
    getField: function (seccion, fieldId) {
      var raw = readSectionRaw(seccion);
      return toNumber(raw[fieldId]);
    },
    setField: function (seccion, fieldId, value) {
      var def = getSectionDef(seccion);
      var targetId = def ? def.id : seccion;
      var patch = {};
      patch[fieldId] = value;
      writeSectionRaw(targetId, patch);

      var inputs = document.querySelectorAll(
        '.precios-seccion-90g[data-section="' + targetId + '"] input[data-field="' + fieldId + '"]'
      );
      for (var i = 0; i < inputs.length; i++) {
        if (inputs[i].value !== normalizeValue(value)) {
          inputs[i].value = normalizeValue(value);
          dispatchValueUpdate(inputs[i]);
        }
      }
      emitUpdate(targetId, fieldId, value);
    },
    set: function (seccion, valores) {
      var def = getSectionDef(seccion);
      var targetId = def ? def.id : seccion;
      writeSectionRaw(targetId, valores || {});

      if (valores && typeof valores === 'object') {
        for (var k in valores) {
          if (Object.prototype.hasOwnProperty.call(valores, k)) {
            var inputs = document.querySelectorAll(
              '.precios-seccion-90g[data-section="' + targetId + '"] input[data-field="' + k + '"]'
            );
            for (var i = 0; i < inputs.length; i++) {
              if (inputs[i].value !== normalizeValue(valores[k])) {
                inputs[i].value = normalizeValue(valores[k]);
                dispatchValueUpdate(inputs[i]);
              }
            }
          }
        }
      }
      emitUpdate(targetId, '*', null);
    },
    getAll: function () {
      var out = {};
      for (var i = 0; i < SECTIONS.length; i++) {
        out[SECTIONS[i].id] = getSectionPrices(SECTIONS[i].id);
      }
      return out;
    },
    calcularDesglose: calcularDesglose,
    calcularTotal: function (seccion, cantidadOObjeto) {
      if (cantidadOObjeto && typeof cantidadOObjeto === 'object') {
        var desglose = calcularDesglose(seccion, cantidadOObjeto);
        var pObj = getSectionPrices(seccion);
        return {
          cantidad: toNumber(cantidadOObjeto.manoObra || cantidadOObjeto.area || 0),
          precioMaterial: pObj.material,
          precioManoObra: pObj.manoObra,
          subtotalMaterial: desglose.subtotalMaterial,
          subtotalManoObra: desglose.subtotalManoObra,
          total: desglose.total,
          items: desglose.items,
        };
      }

      var p = getSectionPrices(seccion);
      var qty = toNumber(cantidadOObjeto);
      var subtotalMaterial = qty * p.material;
      var subtotalManoObra = qty * p.manoObra;
      return {
        cantidad: qty,
        precioMaterial: p.material,
        precioManoObra: p.manoObra,
        subtotalMaterial: subtotalMaterial,
        subtotalManoObra: subtotalManoObra,
        total: subtotalMaterial + subtotalManoObra,
        items: [],
      };
    },
    getResumenParaPDF: function (seccion, cantidades) {
      var desglose = calcularDesglose(seccion, cantidades);
      var lineas = [];
      for (var i = 0; i < desglose.items.length; i++) {
        var it = desglose.items[i];
        if (it.cantidad > 0 || it.precioUnitario > 0) {
          lineas.push({
            concepto: it.label,
            tipo: it.tipo,
            cantidad: it.cantidad,
            precioUnitario: it.precioUnitario,
            subtotal: it.subtotal,
          });
        }
      }
      return {
        seccion: desglose.seccion,
        lineas: lineas,
        subtotalMaterial: desglose.subtotalMaterial,
        subtotalManoObra: desglose.subtotalManoObra,
        total: desglose.total,
      };
    },
    sync: initAll,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
