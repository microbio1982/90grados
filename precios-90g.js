/* Módulo de precios editables por sección — 90 Grados (guardado automático en localStorage) */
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
      keywords: ['descuadre', 'colocación de piso', 'colocacion de piso', 'modulo-piso', 'sec-piso', 'tab-piso', 'view-piso', 'piso'],
    },
    {
      id: 'plafon',
      key: KEYS.plafon,
      title: 'Precios — Falso Plafón y Tablaroca',
      keywords: ['falso plafón', 'falso plafon', 'tablaroca', 'plafón', 'plafon', 'modulo-plafon', 'sec-plafon', 'tab-plafon', 'view-plafon'],
    },
    {
      id: 'muros',
      key: KEYS.muros,
      title: 'Precios — Muros, Boquillas y Columnas',
      keywords: ['boquillas', 'columnas', 'muros', 'modulo-muros', 'sec-muros', 'tab-muros', 'view-muros'],
    },
    {
      id: 'especiales',
      key: KEYS.especiales,
      title: 'Precios — Trabajos Especiales',
      keywords: ['trabajos especiales', 'especiales', 'modulo-especiales', 'sec-especiales', 'tab-especiales', 'view-especiales'],
    },
  ];

  function readPrices(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return { material: '', manoObra: '' };
      var parsed = JSON.parse(raw);
      return {
        material: parsed && parsed.material !== undefined && parsed.material !== null ? String(parsed.material) : '',
        manoObra: parsed && parsed.manoObra !== undefined && parsed.manoObra !== null ? String(parsed.manoObra) : '',
      };
    } catch (_e) {
      return { material: '', manoObra: '' };
    }
  }

  function writePrices(key, data) {
    try {
      window.localStorage.setItem(
        key,
        JSON.stringify({
          material: data.material === undefined || data.material === null ? '' : String(data.material),
          manoObra: data.manoObra === undefined || data.manoObra === null ? '' : String(data.manoObra),
          actualizado: new Date().toISOString(),
        })
      );
    } catch (_e) {
      /* almacenamiento no disponible */
    }
  }

  function dispatchValueUpdate(input) {
    try {
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (_e) {
      /* ignorar navegadores sin Event constructor */
    }
  }

  function isStatePriceNode(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html' || tag === 'main' || tag === 'nav' || tag === 'header') return false;
    var text = (el.textContent || '').toLowerCase();
    if (
      text.indexOf('descuadre y colocación de piso') !== -1 ||
      text.indexOf('falso plafón y tablaroca') !== -1 ||
      text.indexOf('historial y reportes membretados') !== -1
    ) {
      return false;
    }
    var meta = ((el.id || '') + ' ' + (el.className || '') + ' ' + (el.getAttribute('data-section') || '')).toLowerCase();
    return (
      /estado(s)?[_-]?(y[_-]?)?precio|precio(s)?[_-]?estado|tabla[_-]?estados|selector[_-]?estado/.test(meta) ||
      (el.matches && el.matches('section, article, fieldset, .card, .panel, .settings-section, div') &&
        /^s*(precios por estado|estados y precios|tarifas por estado)/i.test((el.querySelector('h1,h2,h3,h4,legend,label') || {}).textContent || ''))
    );
  }

  function hideLeftoverStatePriceUI() {
    var all = document.querySelectorAll('section, article, fieldset, .card, .panel, .settings-section, div[id*="estado" i], select[id*="estado" i]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (isStatePriceNode(el)) {
        el.setAttribute('data-removed-estados-90g', 'true');
        el.style.display = 'none';
      }
    }
  }

  function findSectionContainer(section) {
    var candidates = document.querySelectorAll('section, [data-view], [data-module], [data-tab-panel], main > div, .view, .panel, .module, .tab-content');
    var best = null;
    var bestScore = 0;

    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (el.getAttribute('data-removed-estados-90g') === 'true') continue;
      if (el.tagName.toLowerCase() === 'nav' || el.tagName.toLowerCase() === 'header') continue;

      var idAndClass = ((el.id || '') + ' ' + (el.className || '') + ' ' + (el.getAttribute('data-view') || '') + ' ' + (el.getAttribute('data-module') || '')).toLowerCase();
      var headingEl = el.querySelector('h1, h2, h3, h4');
      var headingText = headingEl ? (headingEl.textContent || '').toLowerCase() : '';
      var score = 0;

      for (var k = 0; k < section.keywords.length; k++) {
        var kw = section.keywords[k];
        if (idAndClass.indexOf(kw) !== -1) score += kw.length > 6 ? 12 : 6;
        if (headingText.indexOf(kw) !== -1) score += kw.length > 6 ? 14 : 7;
      }

      // Evitar contenedores globales que agrupan múltiples módulos
      var childSections = el.querySelectorAll('section, [data-view]').length;
      if (childSections > 1) score -= 20;

      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }

    return bestScore >= 6 ? best : null;
  }

  function findExistingInput(container, kind) {
    var inputs = container.querySelectorAll('input[type="number"], input[type="text"], input:not([type])');
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i];
      if (input.closest && input.closest('.precios-seccion-90g')) continue;
      var meta = (
        (input.id || '') + ' ' +
        (input.name || '') + ' ' +
        (input.placeholder || '') + ' ' +
        (input.getAttribute('aria-label') || '') + ' ' +
        (input.getAttribute('data-price-type') || '')
      ).toLowerCase();

      var labelEl = input.id ? document.querySelector('label[for="' + input.id + '"]') : null;
      if (labelEl) meta += ' ' + (labelEl.textContent || '').toLowerCase();
      var parentLabel = input.closest && input.closest('label');
      if (parentLabel) meta += ' ' + (parentLabel.textContent || '').toLowerCase();

      if (kind === 'material') {
        if (/material/.test(meta) && /precio|costo|tarifa|m2|m²|unitario|$/.test(meta)) return input;
      } else {
        if (/(mano[_s-]?de[_s-]?obra|manoobra|mo|labor)/.test(meta) && /precio|costo|tarifa|m2|m²|unitario|$|obra/.test(meta)) return input;
      }
    }
    return null;
  }

  function bindAutoSave(input, key, field, statusEl) {
    if (!input || input.getAttribute('data-90g-price-bound') === key + ':' + field) return;
    input.setAttribute('data-90g-price-bound', key + ':' + field);

    var saved = readPrices(key);
    if (saved[field] !== '') {
      input.value = saved[field];
      dispatchValueUpdate(input);
    }

    var saveHandler = function () {
      var current = readPrices(key);
      current[field] = input.value;
      writePrices(key, current);
      if (statusEl) {
        statusEl.textContent = 'Guardado automáticamente';
      }
      window.dispatchEvent(
        new CustomEvent('90g:precios-actualizados', {
          detail: { key: key, field: field, value: input.value, precios: current },
        })
      );
    };

    input.addEventListener('input', saveHandler);
    input.addEventListener('change', saveHandler);
  }

  function ensurePriceBox(container, section) {
    var existingMat = findExistingInput(container, 'material');
    var existingMo = findExistingInput(container, 'manoObra');
    var saved = readPrices(section.key);

    if (existingMat && existingMo) {
      bindAutoSave(existingMat, section.key, 'material', null);
      bindAutoSave(existingMo, section.key, 'manoObra', null);
      return;
    }

    var existingBox = container.querySelector('.precios-seccion-90g[data-section="' + section.id + '"]');
    if (existingBox) {
      var boxMat = existingBox.querySelector('input[data-field="material"]');
      var boxMo = existingBox.querySelector('input[data-field="manoObra"]');
      var boxNote = existingBox.querySelector('.precios-seccion-90g__nota');
      bindAutoSave(boxMat, section.key, 'material', boxNote);
      bindAutoSave(boxMo, section.key, 'manoObra', boxNote);
      return;
    }

    var box = document.createElement('div');
    box.className = 'precios-seccion-90g';
    box.setAttribute('data-section', section.id);
    box.setAttribute('data-storage-key', section.key);

    var heading = document.createElement('p');
    heading.className = 'precios-seccion-90g__titulo';
    heading.textContent = section.title;

    var grid = document.createElement('div');
    grid.className = 'precios-seccion-90g__grid';

    var statusNote = document.createElement('p');
    statusNote.className = 'precios-seccion-90g__nota';
    statusNote.textContent = (saved.material !== '' || saved.manoObra !== '')
      ? 'Precios cargados desde tu última captura.'
      : 'Los valores se guardan automáticamente en este dispositivo.';

    if (existingMat) {
      bindAutoSave(existingMat, section.key, 'material', statusNote);
    } else {
      var fMat = document.createElement('div');
      fMat.className = 'precios-seccion-90g__field';
      var lMat = document.createElement('label');
      lMat.setAttribute('for', 'precio-mat-' + section.id);
      lMat.textContent = 'Precio del material';
      var iMat = document.createElement('input');
      iMat.id = 'precio-mat-' + section.id;
      iMat.type = 'number';
      iMat.min = '0';
      iMat.step = '0.01';
      iMat.inputMode = 'decimal';
      iMat.placeholder = '0.00';
      iMat.setAttribute('data-field', 'material');
      iMat.setAttribute('data-storage-key', section.key);
      iMat.value = saved.material;
      fMat.appendChild(lMat);
      fMat.appendChild(iMat);
      grid.appendChild(fMat);
      bindAutoSave(iMat, section.key, 'material', statusNote);
    }

    if (existingMo) {
      bindAutoSave(existingMo, section.key, 'manoObra', statusNote);
    } else {
      var fMo = document.createElement('div');
      fMo.className = 'precios-seccion-90g__field';
      var lMo = document.createElement('label');
      lMo.setAttribute('for', 'precio-mo-' + section.id);
      lMo.textContent = 'Precio de la mano de obra';
      var iMo = document.createElement('input');
      iMo.id = 'precio-mo-' + section.id;
      iMo.type = 'number';
      iMo.min = '0';
      iMo.step = '0.01';
      iMo.inputMode = 'decimal';
      iMo.placeholder = '0.00';
      iMo.setAttribute('data-field', 'manoObra');
      iMo.setAttribute('data-storage-key', section.key);
      iMo.value = saved.manoObra;
      fMo.appendChild(lMo);
      fMo.appendChild(iMo);
      grid.appendChild(fMo);
      bindAutoSave(iMo, section.key, 'manoObra', statusNote);
    }

    box.appendChild(heading);
    box.appendChild(grid);
    box.appendChild(statusNote);

    var anchor = container.querySelector('form, .calc-grid, .form-grid, .inputs-grid') || container;
    if (anchor !== container && anchor.parentNode) {
      anchor.parentNode.insertBefore(box, anchor.nextSibling);
    } else {
      container.appendChild(box);
    }
  }

  function initAll() {
    hideLeftoverStatePriceUI();
    for (var i = 0; i < SECTIONS.length; i++) {
      var sec = SECTIONS[i];
      var container = findSectionContainer(sec);
      if (container) {
        ensurePriceBox(container, sec);
      }
    }
  }

  window.Precios90G = {
    KEYS: KEYS,
    get: function (seccion) {
      var key = KEYS[seccion] || seccion;
      var raw = readPrices(key);
      return {
        material: parseFloat(raw.material) || 0,
        manoObra: parseFloat(raw.manoObra) || 0,
        materialTexto: raw.material,
        manoObraTexto: raw.manoObra,
      };
    },
    set: function (seccion, valores) {
      var key = KEYS[seccion] || seccion;
      writePrices(key, valores || {});
    },
    getAll: function () {
      var out = {};
      for (var i = 0; i < SECTIONS.length; i++) {
        out[SECTIONS[i].id] = this.get(SECTIONS[i].id);
      }
      return out;
    },
    calcularTotal: function (seccion, cantidad) {
      var p = this.get(seccion);
      var qty = parseFloat(cantidad) || 0;
      var subtotalMaterial = qty * p.material;
      var subtotalManoObra = qty * p.manoObra;
      return {
        cantidad: qty,
        precioMaterial: p.material,
        precioManoObra: p.manoObra,
        subtotalMaterial: subtotalMaterial,
        subtotalManoObra: subtotalManoObra,
        total: subtotalMaterial + subtotalManoObra,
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
