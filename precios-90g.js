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

  var SECTIONS = {
    piso: {
      label: 'Descuadre y Colocación de Piso',
      units: [
        ['u-piso', 'Colocación de piso', 'm²'],
        ['u-entortado', 'Entortado / nivelación', 'm²'],
        ['u-desnivel', 'Recargo por cm de desnivel', 'cm'],
        ['u-zoclo', 'Colocación de zoclo', 'ml']
      ],
      mats: [
        ['m-loseta', 'Loseta / Porcelanato', 'caja / m²'],
        ['m-adhesivo', 'Adhesivo / Pega azulejo', 'bulto 20 kg'],
        ['m-boquilla', 'Boquilla / Lechada', 'caja / bolsa'],
        ['m-crucetas', 'Separadores / Crucetas', 'bolsa'],
        ['m-cunas', 'Cuñas / Niveladores', 'bolsa'],
        ['m-cemento-entortado', 'Cemento gris para entortado', 'bulto 50 kg'],
        ['m-arena-cribada', 'Arena cribada', 'bulto / m³'],
        ['m-zoclo', 'Zoclo', 'pza / ml']
      ]
    },
    tablaroca: {
      label: 'Muros y Plafones de Tablaroca',
      units: [
        ['u-plafon-liso', 'Plafón liso de tablaroca', 'm²'],
        ['u-muro-tablaroca', 'Muro de tablaroca 2 caras', 'm²'],
        ['u-forro-tablaroca', 'Forro de muro de tablaroca 1 cara', 'm²'],
        ['u-cajillo', 'Cajillo / faldón de tablaroca', 'ml'],
        ['u-juntas', 'Encintado y pasta / tratamiento de juntas', 'm²'],
        ['u-luminarias-tablaroca', 'Instalación de spots/lámparas en tablaroca', 'pza']
      ],
      mats: [
        ['m-hoja', 'Hoja de tablaroca estándar 1.22×2.44 m', 'hoja 1/2" y 5/8"'],
        ['m-hoja-rh', 'Hoja de tablaroca RH resistente a humedad 1.22×2.44 m', 'hoja'],
        ['m-poste', 'Poste metálico cal. 26/20', 'tramo 3.05 m / 2.44 m'],
        ['m-canal-amarre', 'Canal de amarre cal. 26/20', 'tramo 3.05 m'],
        ['m-canaleta-carga', 'Canaleta de carga', 'tramo 3.05 m'],
        ['m-canal-liston', 'Canal listón', 'tramo 3.05 m'],
        ['m-angulo-amarre', 'Ángulo de amarre', 'tramo 3.05 m'],
        ['m-alambre', 'Alambre galvanizado cal. 12 para colganteo', 'kg / rollo'],
        ['m-redimix', 'Pasta Redimix / compuesto para juntas', 'cubeta 28 kg / caja 21.8 kg'],
        ['m-cinta-juntas', 'Cinta de papel o malla de fibra de vidrio', 'rollo'],
        ['m-pija-broca', 'Pija punta de broca para metal', 'caja / millar'],
        ['m-pija-fina', 'Pija punta fina para hoja de yeso', 'caja / millar'],
        ['m-taquetes', 'Taquetes y anclas de fijación', 'caja']
      ]
    },
    muros: {
      label: 'm² de Muros, Techos, Columnas y Boquillas',
      units: [
        ['u-yeso-mortero', 'Yeso / Mortero / Repello', 'm²'],
        ['u-estuco', 'Estuco / Pasta fina', 'm²'],
        ['u-pintura', 'Pintura vinílica 1 y 2 manos', 'm²'],
        ['u-impermeabilizante', 'Impermeabilizante 1 y 2 manos / con malla', 'm²'],
        ['u-boquillas-columnas', 'Boquillas y columnas', 'ml']
      ],
      mats: [
        ['m-yeso', 'Yeso', 'bulto 40 kg'],
        ['m-mortero', 'Mortero / Repello', 'bulto 50 kg'],
        ['m-estuco', 'Estuco / Pasta fina', 'saco / cubeta'],
        ['m-pintura', 'Pintura vinílica', 'cubeta 19 L / galón 4 L'],
        ['m-imperm', 'Impermeabilizante acrílico', 'cubeta 19 L'],
        ['m-malla-refuerzo', 'Malla de refuerzo', 'rollo 100 m²'],
        ['m-cemento-plastico', 'Cemento plástico', 'cubeta 4 L']
      ]
    }
  };
  var activeSection = 'piso';

  function defaultSection(sectionKey) {
    var config = SECTIONS[sectionKey];
    return {
      units: config.units.map(function (row) {
        return { id: row[0], concepto: row[1], unidad: row[2], precio: 0 };
      }),
      mats: config.mats.map(function (row) {
        return { id: row[0], material: row[1], unidad: row[2], precio: 0 };
      }),
      globales: { mo: 0, mat: 0 }
    };
  }

  function safeParse(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); }
    catch (e) { return null; }
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        sections: store.sections || {}
      }));
    } catch (e) {}
  }

  function migrateSectionData(current, sectionKey) {
    var section = defaultSection(sectionKey);
    var previousUnits = current && Array.isArray(current.units) ? current.units : [];
    var previousMats = current && Array.isArray(current.mats) ? current.mats : [];
    var unitAliases = {
      'u-plafon-liso': ['u-plafon'],
      'u-muro-tablaroca': ['u-tablaroca'],
      'u-yeso-mortero': ['u-muro'],
      'u-boquillas-columnas': ['u-boquilla'],
      'u-impermeabilizante': ['u-imperm']
    };
    section.units.forEach(function (row) {
      var previous = previousUnits.find(function (item) { return item.id === row.id; });
      if (!previous) {
        var aliases = unitAliases[row.id] || [];
        previous = previousUnits.find(function (item) { return aliases.indexOf(item.id) !== -1; });
      }
      if (previous) row.precio = Number(previous.precio) || 0;
    });
    section.mats.forEach(function (row) {
      var previous = previousMats.find(function (item) { return item.id === row.id; });
      if (previous) row.precio = Number(previous.precio) || 0;
    });
    return section;
  }

  function migrateAndLoadStore() {
    var current = safeParse(localStorage.getItem(STORAGE_KEY));
    var legacyUnits = safeParse(localStorage.getItem(LEGACY_UNIT_KEY));
    var legacyMats = safeParse(localStorage.getItem(LEGACY_MAT_KEY));
    if (current && current.sections && typeof current.sections === 'object') return current;

    var previous = current || {};
    if (!Array.isArray(previous.units) && Array.isArray(legacyUnits)) previous.units = legacyUnits;
    if (!Array.isArray(previous.mats) && Array.isArray(legacyMats)) previous.mats = legacyMats;
    var migrated = { sections: {} };
    Object.keys(SECTIONS).forEach(function (sectionKey) {
      migrated.sections[sectionKey] = migrateSectionData(previous, sectionKey);
    });
    if (current || Array.isArray(legacyUnits) || Array.isArray(legacyMats)) {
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
    getActiveSection: function () {
      return activeSection;
    },
    getStore: function () {
      return migrateAndLoadStore();
    },
    getUnits: function (sectionKey) {
      var store = migrateAndLoadStore();
      var section = store.sections[sectionKey || activeSection];
      return section ? section.units : [];
    },
    getMats: function (sectionKey) {
      var store = migrateAndLoadStore();
      var section = store.sections[sectionKey || activeSection];
      return section ? section.mats : [];
    },
    getMatPrice: function (key, sectionKey) {
      var matchKey = String(key == null ? '' : key).trim().toLowerCase();
      var item = this.getMats(sectionKey).find(function (row) {
        return String(row.id || '').toLowerCase() === matchKey ||
          String(row.material || '').trim().toLowerCase() === matchKey;
      });
      return item ? Math.max(0, Number(item.precio) || 0) : 0;
    },
    getGlobales: function (sectionKey) {
      var store = migrateAndLoadStore();
      var section = store.sections[sectionKey || activeSection];
      return section && section.globales ? section.globales : { mo: 0, mat: 0 };
    },
    saveGlobal: function (key, value) {
      var store = migrateAndLoadStore();
      var section = store.sections[activeSection];
      if (!section.globales) section.globales = { mo: 0, mat: 0 };
      section.globales[key] = Number(value) || 0;
      saveStore(store);
    },
    saveUnits: function (arr, sectionKey) {
      var store = migrateAndLoadStore();
      store.sections[sectionKey || activeSection].units = Array.isArray(arr) ? arr : [];
      saveStore(store);
    },
    saveMats: function (arr, sectionKey) {
      var store = migrateAndLoadStore();
      store.sections[sectionKey || activeSection].mats = Array.isArray(arr) ? arr : [];
      saveStore(store);
    },
    clearAll: function () {
      var store = migrateAndLoadStore();
      store.sections[activeSection] = defaultSection(activeSection);
      saveStore(store);
      this.render();
    },
    resetDefaults: function () {
      var store = migrateAndLoadStore();
      store.sections[activeSection] = defaultSection(activeSection);
      saveStore(store);
      this.render();
    },
    open: function (sectionKey) {
      var modal = document.getElementById('precios-modal');
      if (!modal) return;
      if (SECTIONS[sectionKey]) {
        activeSection = sectionKey;
      } else {
        var activeView = document.querySelector('[data-view]:not(.hidden)');
        var view = activeView && activeView.getAttribute('data-view');
        activeSection = SECTIONS[view] ? view : 'piso';
      }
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
      var title = document.getElementById('precios-section-title');
      if (title) title.textContent = SECTIONS[activeSection].label;
      var globales = self.getGlobales(activeSection);
      var globalMo = document.getElementById('precios-global-mo');
      var globalMat = document.getElementById('precios-global-mat');
      if (globalMo) {
        globalMo.value = globales.mo || '';
        globalMo.oninput = function () { self.saveGlobal('mo', globalMo.value); };
      }
      if (globalMat) {
        globalMat.value = globales.mat || '';
        globalMat.oninput = function () { self.saveGlobal('mat', globalMat.value); };
      }
      if (uWrap) {
        var units = self.getUnits(activeSection);
        uWrap.innerHTML = units.map(function (r, idx) {
          return '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
            '<div style="flex:1;min-width:0"><input class="field" style="width:100%;margin:0" value="' + escAttr(r.concepto) + '" data-u-name="' + idx + '">' +
            '<small style="display:block;font-size:10px;opacity:.75">' + escAttr(r.unidad) + '</small></div>' +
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
            self.saveUnits(arr, activeSection);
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
            self.saveUnits(arr, activeSection);
          };
        });
      }
      if (mWrap) {
        var mats = self.getMats(activeSection);
        mWrap.innerHTML = mats.map(function (r, idx) {
          return '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
            '<div style="flex:1;min-width:0"><input class="field" style="width:100%;margin:0" value="' + escAttr(r.material) + '" data-m-name="' + idx + '">' +
            '<small style="display:block;font-size:10px;opacity:.75">' + escAttr(r.unidad) + '</small></div>' +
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
            self.saveMats(arr, activeSection);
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
            self.saveMats(arr, activeSection);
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
      var arr = this.getMats(activeSection);
      arr.push({ id: 'm-' + Date.now(), material: name, unidad: unit, precio: price });
      this.saveMats(arr, activeSection);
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