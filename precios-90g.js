/* 90G_PATCH_BTN_GUARD */
function __90gExisteBotonPrecios(headerEl) {
  if (!headerEl) return false;
  if (headerEl.querySelector('[data-90g-precios-btn], .btn-precios-90g, #btn-precios-90g')) return true;
  var btns = headerEl.querySelectorAll('button, a');
  for (var i = 0; i < btns.length; i++) {
    if (/^\s*precios\s*$/i.test((btns[i].textContent || '').trim())) return true;
  }
  return false;
}

window.__90gExisteBotonPrecios = __90gExisteBotonPrecios;

(function () {
  var STORAGE_KEY = '90g_precios_v1';
  var LEGACY_UNIT_KEY = '90g_prices_unit_v1';
  var LEGACY_MAT_KEY = '90g_prices_materials_v1';

  var defaultUnits = [
    { id: 'u-piso', concepto: 'Colocación de piso', unidad: 'm²', precio: 0 },
    { id: 'u-zoclo', concepto: 'Colocación de zoclo', unidad: 'ml', precio: 0 },
    { id: 'u-plafon', concepto: 'Falso plafón', unidad: 'm²', precio: 0 },
    { id: 'u-tablaroca', concepto: 'Muro de tablaroca', unidad: 'm²', precio: 0 },
    { id: 'u-muro', concepto: 'Acabado en muros / techos', unidad: 'm²', precio: 0 },
    { id: 'u-boquilla', concepto: 'Boquillas', unidad: 'ml', precio: 0 },
    { id: 'u-imperm', concepto: 'Impermeabilizante', unidad: 'm²', precio: 0 }
  ];
  var defaultMats = [
    { id: 'm-adhesivo', material: 'Adhesivo (20 kg)', unidad: 'bulto', precio: 0 },
    { id: 'm-boquilla', material: 'Boquilla (5 kg)', unidad: 'bolsa', precio: 0 },
    { id: 'm-hoja', material: 'Hoja Tablaroca 1.22×2.44', unidad: 'hoja', precio: 0 },
    { id: 'm-redimix', material: 'Pasta Redimix 28 kg', unidad: 'cubeta', precio: 0 },
    { id: 'm-yeso', material: 'Yeso (40 kg)', unidad: 'bulto', precio: 0 },
    { id: 'm-mortero', material: 'Mortero (50 kg)', unidad: 'bulto', precio: 0 },
    { id: 'm-estuco', material: 'Estuco (25 kg)', unidad: 'saco', precio: 0 },
    { id: 'm-pintura', material: 'Pintura vinílica', unidad: 'galón', precio: 0 },
    { id: 'm-imperm', material: 'Impermeabilizante (19 L)', unidad: 'cubeta', precio: 0 }
  ];

  function cloneList(list) {
    return list.map(function (item) {
      return Object.assign({}, item);
    });
  }

  function safeParse(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); }
    catch (e) { return null; }
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        units: Array.isArray(store.units) ? store.units : [],
        mats: Array.isArray(store.mats) ? store.mats : []
      }));
    } catch (e) {}
  }

  function migrateAndLoadStore() {
    var current = safeParse(localStorage.getItem(STORAGE_KEY));
    if (current && typeof current === 'object' && Array.isArray(current.units) && Array.isArray(current.mats)) {
      return current;
    }

    var legacyUnits = safeParse(localStorage.getItem(LEGACY_UNIT_KEY));
    var legacyMats = safeParse(localStorage.getItem(LEGACY_MAT_KEY));
    var hasLegacy = Array.isArray(legacyUnits) || Array.isArray(legacyMats);

    var migrated = {
      units: Array.isArray(legacyUnits) ? legacyUnits : cloneList(defaultUnits),
      mats: Array.isArray(legacyMats) ? legacyMats : cloneList(defaultMats)
    };

    if (hasLegacy || !current) {
      saveStore(migrated);
    }
    return migrated;
  }

  function escAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function dedupePreciosButtons() {
    var headers = document.querySelectorAll('header, .module-header, .card-header, .section-header');
    for (var i = 0; i < headers.length; i++) {
      var header = headers[i];
      var found = [];
      var candidates = header.querySelectorAll('[data-90g-precios-btn], .btn-precios-90g, #btn-precios-90g, button, a');
      for (var j = 0; j < candidates.length; j++) {
        var el = candidates[j];
        var isPrecios =
          el.hasAttribute('data-90g-precios-btn') ||
          el.classList.contains('btn-precios-90g') ||
          el.id === 'btn-precios-90g' ||
          /^\s*precios\s*$/i.test((el.textContent || '').trim());
        if (isPrecios && found.indexOf(el) === -1) {
          found.push(el);
        }
      }
      if (found.length > 0) {
        found[0].setAttribute('data-90g-precios-btn', '1');
        for (var k = 1; k < found.length; k++) {
          if (found[k].parentNode) found[k].parentNode.removeChild(found[k]);
        }
      }
    }
  }

  // Ejecuta migración al cargar para garantizar la clave única de localStorage
  migrateAndLoadStore();

  window.Precios90G = {
    STORAGE_KEY: STORAGE_KEY,
    globales: { mo: 0, mat: 0 },
    getStore: function () {
      return migrateAndLoadStore();
    },
    getUnits: function () {
      return migrateAndLoadStore().units;
    },
    getMats: function () {
      return migrateAndLoadStore().mats;
    },
    getMatPrice: function (key) {
      var matchKey = String(key == null ? '' : key).trim().toLowerCase();
      var item = this.getMats().find(function (row) {
        return String(row.id || '').toLowerCase() === matchKey ||
          String(row.material || '').trim().toLowerCase() === matchKey;
      });
      return item ? Math.max(0, Number(item.precio) || 0) : 0;
    },
    saveUnits: function (arr) {
      var store = migrateAndLoadStore();
      store.units = Array.isArray(arr) ? arr : [];
      saveStore(store);
    },
    saveMats: function (arr) {
      var store = migrateAndLoadStore();
      store.mats = Array.isArray(arr) ? arr : [];
      saveStore(store);
    },
    clearAll: function () {
      saveStore({ units: [], mats: [] });
      this.render();
    },
    resetDefaults: function () {
      saveStore({ units: cloneList(defaultUnits), mats: cloneList(defaultMats) });
      this.render();
    },
    open: function () {
      var modal = document.getElementById('precios-modal');
      if (!modal) return;
      this.render();
      modal.classList.remove('hidden');
    },
    close: function () {
      var modal = document.getElementById('precios-modal');
      if (modal) modal.classList.add('hidden');
    },
    render: function () {
      var self = this;
      var uWrap = document.getElementById('precios-unit-list');
      var mWrap = document.getElementById('precios-mat-list');
      if (uWrap) {
        var units = self.getUnits();
        uWrap.innerHTML = units.map(function (r, idx) {
          return '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
            '<input class="field" style="flex:1;margin:0" value="' + escAttr(r.concepto) + '" data-u-name="' + idx + '">' +
            '<input class="field" style="width:90px;margin:0" type="number" value="' + (r.precio || '') + '" placeholder="0" data-u-price="' + idx + '">' +
            '<button class="btn btn-sec" data-u-save="' + idx + '" title="Guardar">💾</button>' +
            '<button class="btn btn-sec" data-u-del="' + idx + '" title="Eliminar">×</button></div>';
        }).join('');
        uWrap.querySelectorAll('[data-u-save]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-u-save'));
            var arr = self.getUnits();
            if (!arr[i]) return;
            arr[i].precio = Number(uWrap.querySelector('[data-u-price="' + i + '"]').value) || 0;
            self.saveUnits(arr);
            btn.classList.remove('flash-ok'); void btn.offsetWidth; btn.classList.add('flash-ok');
          };
        });
        uWrap.querySelectorAll('[data-u-del]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-u-del'));
            var arr = self.getUnits();
            if (!arr[i]) return;
            arr[i].precio = 0;
            var priceInput = uWrap.querySelector('[data-u-price="' + i + '"]');
            if (priceInput) priceInput.value = '';
            self.saveUnits(arr);
          };
        });
      }
      if (mWrap) {
        var mats = self.getMats();
        mWrap.innerHTML = mats.map(function (r, idx) {
          return '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
            '<input class="field" style="flex:1;margin:0" value="' + escAttr(r.material) + '" data-m-name="' + idx + '">' +
            '<input class="field" style="width:90px;margin:0" type="number" value="' + (r.precio || '') + '" placeholder="0" data-m-price="' + idx + '">' +
            '<button class="btn btn-sec" data-m-save="' + idx + '" title="Guardar">💾</button>' +
            '<button class="btn btn-sec" data-m-del="' + idx + '" title="Eliminar">×</button></div>';
        }).join('');
        mWrap.querySelectorAll('[data-m-save]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-save'));
            var arr = self.getMats();
            if (!arr[i]) return;
            arr[i].precio = Number(mWrap.querySelector('[data-m-price="' + i + '"]').value) || 0;
            self.saveMats(arr);
            btn.classList.remove('flash-ok'); void btn.offsetWidth; btn.classList.add('flash-ok');
          };
        });
        mWrap.querySelectorAll('[data-m-del]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-del'));
            var arr = self.getMats();
            if (!arr[i]) return;
            arr[i].precio = 0;
            var priceInput = mWrap.querySelector('[data-m-price="' + i + '"]');
            if (priceInput) priceInput.value = '';
            self.saveMats(arr);
          };
        });
      }
    },
    addExtra: function () {
      var nameEl = document.getElementById('extra-mat-name');
      var unitEl = document.getElementById('extra-mat-unit');
      var priceEl = document.getElementById('extra-mat-price');
      if (!nameEl) return;
      var name = (nameEl.value || '').trim();
      if (!name) return;
      var unit = unitEl ? (unitEl.value || 'pza').trim() : 'pza';
      var price = priceEl ? (Number(priceEl.value) || 0) : 0;
      var arr = this.getMats();
      arr.push({ id: 'm-' + Date.now(), material: name, unidad: unit, precio: price });
      this.saveMats(arr);
      nameEl.value = '';
      if (priceEl) priceEl.value = '';
      this.render();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', dedupePreciosButtons);
  } else {
    dedupePreciosButtons();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') window.Precios90G.close();
  });
})();