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
        ['m-loseta', 'Loseta / Piso cerámico', 'caja / m²'],
        ['m-porcelanato', 'Porcelanato', 'caja / m²'],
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
        ['m-cal', 'Cal hidratada', 'bulto 25 kg'],
        ['m-sellador', 'Sellador vinílico / acrílico', 'cubeta 19 L'],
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

  var PRESENTACIONES = {
    'm-loseta': ['caja', 'm²'],
    'm-adhesivo': ['bulto 20 kg', 'bulto 25 kg'],
    'm-boquilla': ['bolsa', 'caja'],
    'm-crucetas': ['bolsa', 'paquete'],
    'm-cunas': ['bolsa', 'cubeta'],
    'm-cemento-entortado': ['bulto 50 kg', 'bulto 25 kg'],
    'm-arena-cribada': ['bulto', 'm³'],
    'm-zoclo': ['pza', 'ml'],
    'm-hoja': ['hoja 1/2"', 'hoja 5/8"'],
    'm-hoja-rh': ['hoja 1/2"', 'hoja 5/8"'],
    'm-poste': ['tramo 3.05 m', 'tramo 2.44 m'],
    'm-canal-amarre': ['tramo 3.05 m', 'paquete'],
    'm-canaleta-carga': ['tramo 3.05 m', 'paquete'],
    'm-canal-liston': ['tramo 3.05 m', 'paquete'],
    'm-angulo-amarre': ['tramo 3.05 m', 'paquete'],
    'm-alambre': ['kg', 'rollo'],
    'm-redimix': ['cubeta 28 kg', 'caja 21.8 kg'],
    'm-cinta-juntas': ['rollo papel', 'rollo fibra de vidrio'],
    'm-pija-broca': ['caja', 'millar', 'ciento'],
    'm-pija-fina': ['caja', 'millar', 'ciento'],
    'm-taquetes': ['caja', 'ciento'],
    'm-yeso': ['bulto 40 kg', 'bulto 20 kg'],
    'm-mortero': ['bulto 50 kg', 'bulto 25 kg'],
    'm-estuco': ['saco', 'cubeta'],
    'm-pintura': ['cubeta 19 L', 'galón 4 L'],
    'm-imperm': ['cubeta 19 L', 'galón 4 L'],
    'm-malla-refuerzo': ['rollo 100 m²', 'm²'],
    'm-cemento-plastico': ['cubeta 4 L', 'cubeta 19 L']
  };
  var CATALOGO = {
    'm-loseta': ['m²', 'm²=1|Caja chica (1.00 m²)|Caja (1.44 m²)|Caja (1.80 m²)|Caja (2.00 m²)'],
    'm-porcelanato': ['m²', 'm²=1|Caja (1.44 m²)|Caja (1.92 m²)'],
    'm-adhesivo': ['kg', 'Bolsa chica (5 kg)|Bolsa (10 kg)|Bulto (20 kg)|Bulto (40 kg)'],
    'm-boquilla': ['kg', 'Bolsa chica (1 kg)|Bolsa (2 kg)|Bolsa (5 kg)|Caja (10 kg)'],
    'm-yeso': ['kg', 'Bolsa chica (5 kg)|Bulto (25 kg)|Bulto (40 kg)'],
    'm-mortero': ['kg', 'Bolsa chica (5 kg)|Bulto (25 kg)|Bulto (50 kg)'],
    'm-cemento-entortado': ['kg', 'Bolsa chica (5 kg)|Bulto (25 kg)|Bulto (50 kg)'],
    'm-cal': ['kg', 'Bolsa chica (5 kg)|Bulto (25 kg)'],
    'm-estuco': ['kg', 'Bolsa chica (5 kg)|Bulto (20 kg)|Bulto (25 kg)|Cubeta (19 L)=28'],
    'm-pintura': ['L', 'Litro (1 L)=1|Galón (4 L)|Cubeta (19 L)'],
    'm-sellador': ['L', 'Litro (1 L)=1|Galón (4 L)|Cubeta (19 L)'],
    'm-imperm': ['L', 'Litro (1 L)=1|Galón (4 L)|Cubeta (19 L)'],
    'm-cemento-plastico': ['L', 'Litro (1 L)=1|Galón (4 L)|Cubeta (19 L)'],
    'm-malla-refuerzo': ['m²', 'Metro lineal (ml)=1|Rollo chico (10 m²)|Rollo (100 m²)'],
    'm-redimix': ['kg', 'Cubeta chica (4.5 kg)|Cubeta (20 kg)|Caja (21.8 kg)|Cubeta (28 kg)'],
    'm-arena-cribada': ['L', 'Bote (19 L)|Costal (30–40 kg)=25|m³=1000'],
    'm-zoclo': ['ml', 'Metro lineal (ml)=1|Pieza (2.40 m)=2.4|Caja=24'],
    'm-cinta-juntas': ['m', 'Rollo chico (20 m)|Rollo (75 m)|Rollo (150 m)'],
    'm-pija-broca': ['pzas', 'Bolsa chica (50 pzas)|Caja (100 pzas)|Caja (500 pzas)|Millar (1,000 pzas)=1000'],
    'm-pija-fina': ['pzas', 'Bolsa chica (50 pzas)|Caja (100 pzas)|Caja (500 pzas)|Millar (1,000 pzas)=1000']
  };
  // Nombres de presentación de la versión anterior -> nombres nuevos
  var ALIAS = { 'm-loseta': { 'caja': 2 }, 'm-adhesivo': { 'bulto 20 kg': 2, 'bulto 25 kg': 2 }, 'm-boquilla': { 'bolsa': 2, 'caja': 3 },
    'm-estuco': { 'saco': 2, 'cubeta': 3 }, 'm-pija-broca': { 'caja': 1, 'millar': 3, 'ciento': 1 }, 'm-pija-fina': { 'caja': 1, 'millar': 3, 'ciento': 1 } };
  function opciones(r) {
    var c = CATALOGO[r.id];
    if (!c) return (PRESENTACIONES[r.id] || [r.unidad || 'pza']).map(function (n) { return { label: n, size: 1 }; });
    return c[1].split('|').map(function (t) {
      var p = t.split('='), m = p[0].match(/\(([\d.]+)/);
      return { label: p[0], size: Number((r.presSizes || {})[p[0]]) || Number(p[1] || (m && m[1])) || 1 };
    });
  }
  function actualizarFila(r) {
    var c = CATALOGO[r.id];
    if (!c || r.v2) return;
    var list = opciones(r), saved = r.presPrecios || {}, next = {};
    function nuevo(old) {
      var a = (ALIAS[r.id] || {})[old];
      if (a !== undefined) return list[a].label;
      var num = String(old).match(/[\d.]+/);
      var hit = list.find(function (o) { return o.label === old; }) ||
        list.find(function (o) { return num ? o.label.indexOf('(' + num[0] + ' ') > -1 : o.label.toLowerCase().indexOf(String(old).toLowerCase()) === 0; });
      return hit ? hit.label : old;
    }
    Object.keys(saved).forEach(function (k) { next[nuevo(k)] = saved[k]; });
    var antes = r.pres || (PRESENTACIONES[r.id] || [])[0];
    if (antes && (r.pres || r.precio > 0)) r.pres = nuevo(antes);
    r.presPrecios = next;
    r.v2 = 1;
  }
  function presList(r) {
    return opciones(r).map(function (o) { return o.label; });
  }
  function completar(store) {
    Object.keys(SECTIONS).forEach(function (key) {
      var sec = store.sections[key] || (store.sections[key] = defaultSection(key));
      defaultSection(key).mats.forEach(function (row) {
        if (!sec.mats.some(function (m) { return m.id === row.id; })) sec.mats.push(row);
      });
      sec.mats.forEach(actualizarFila);
    });
    return store;
  }
  // need: cantidad en la unidad base (kg, L, m², m, pzas)
  function recomendar(r, need, preferida) {
    var list = opciones(r).sort(function (a, b) { return a.size - b.size; });
    var precio = function (o) { return Number(o.label === r.pres ? r.precio : (r.presPrecios || {})[o.label]) || 0; };
    var fila = function (o, n) { return { label: o.label, count: n, price: precio(o), subtotal: n * precio(o) }; };
    var up = function (q, size) { return Math.ceil(q / size - 1e-9); };
    if (!(need > 0)) return [];
    var rows;
    if (preferida) {
      var o = need <= 4 ? list[0] : list.find(function (x) { return x.size === preferida && x.label !== 'm²'; }) || { label: 'Caja (' + preferida + ' m²)', size: preferida };
      rows = [fila(o, up(need, o.size))];
    } else {
      var big = list[list.length - 1], full = Math.floor(need / big.size), rest = need - full * big.size, best = null;
      if (rest > 1e-9) list.forEach(function (x) {
        var n = up(rest, x.size), waste = n * x.size - rest;
        if (n <= 4 && (!best || waste < best.waste - 1e-9 || (waste < best.waste + 1e-9 && n < best.n))) best = { o: x, n: n, waste: waste };
      });
      if (best && best.o === big) { full += best.n; best = null; }
      rows = [];
      if (full) rows.push(fila(big, full));
      if (best) rows.push(fila(best.o, best.n));
    }
    // Sin precio en la recomendada: convertir a la presentación activa
    var activa = list.find(function (x) { return x.label === r.pres; });
    if (activa && r.precio > 0 && rows.some(function (x) { return !x.price; })) rows = [fila(activa, up(need, activa.size))];
    return rows;
  }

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
    if (current && current.sections && typeof current.sections === 'object') return completar(current);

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
    return completar(migrated);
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
    calcular: function (key, sectionKey, area, need, factor, preferida) {
      var store = migrateAndLoadStore();
      var r = store.sections[sectionKey].mats.find(function (m) { return m.id === key; });
      if (!r) return [];
      r.areaBase = Number(area.toFixed(2));
      saveStore(store);
      if (r.consumo > 0) need = r.consumo * area * (factor || 1);
      return recomendar(r, need, preferida);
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
      [['mo', globalMo], ['mat', globalMat]].forEach(function (pair) {
        var key = pair[0], input = pair[1];
        if (!input) return;
        input.value = globales[key] || '';
        input.oninput = function () { self.saveGlobal(key, input.value); };
        var save = document.getElementById('precios-save-' + key);
        var clr = document.getElementById('precios-clr-' + key);
        if (save) save.onclick = function () {
          self.saveGlobal(key, input.value);
          save.classList.remove('flash-ok'); void save.offsetWidth; save.classList.add('flash-ok');
        };
        if (clr) clr.onclick = function () { input.value = ''; self.saveGlobal(key, 0); };
      });
      if (uWrap) {
        var units = self.getUnits(activeSection);
        uWrap.innerHTML = units.map(function (r, idx) {
          return '<div class="pr-row">' +
            '<div class="pr-name" data-u-name="' + idx + '">' + escAttr(r.concepto) + '</div>' +
            '<small class="pr-unit">' + 'Precio por ' + escAttr(r.unidad) + ' · ' + escAttr(SECTIONS[activeSection].label) + '</small>' +
            '<div class="pr-line"><input class="field" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Precio de ' + escAttr(r.concepto) + '" value="' + (r.precio || '') + '" placeholder="$ 0" data-u-price="' + idx + '">' +
            '<button type="button" class="btn btn-sec" data-u-save="' + idx + '" title="Guardar precio"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 3h12l4 4v14H4zM8 3v5h7M8 21v-7h8v7"/></svg></button>' +
            '<button type="button" class="btn btn-sec" data-u-del="' + idx + '" title="Borrar precio">×</button></div>' +
            '</div>';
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
          return '<div class="pr-row">' +
            '<div class="pr-name" data-m-name="' + idx + '">' + escAttr(r.material) + '</div>' +
            '<small class="pr-unit">' + 'Presentación: ' + escAttr(r.pres || r.unidad) + '</small>' +
            '<div class="pr-line"><input class="field" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Precio de ' + escAttr(r.material) + '" value="' + (r.precio || '') + '" placeholder="$ 0" data-m-price="' + idx + '">' +
            '<button type="button" class="btn btn-sec" data-m-save="' + idx + '" title="Guardar precio"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 3h12l4 4v14H4zM8 3v5h7M8 21v-7h8v7"/></svg></button>' +
            '<button type="button" class="btn btn-sec" data-m-del="' + idx + '" title="Borrar precio">×</button></div>' +
            '<button type="button" class="btn btn-sec pr-pres-btn" data-m-toggle="' + idx + '" aria-expanded="false">Presentaciones ▾</button>' +
            '<div class="pr-pres hidden">' + presList(r).map(function (name, j) {
              var active = name === (r.pres || presList(r)[0]);
              var saved = active ? r.precio : (r.presPrecios || {})[name];
              return '<button type="button" class="btn btn-sec' + (active ? ' is-active' : '') + '" data-m-pres="' + idx + '" data-j="' + j + '">' +
                escAttr(name) + (saved ? ' $' + Number(saved) : '') + '</button>';
            }).join('') + (CATALOGO[r.id] ? [['size', 'Contenido de la activa', opciones(r).filter(function (o) { return o.label === (r.pres || presList(r)[0]); }).map(function (o) { return o.size; })[0]], ['consumo', 'Consumo por m² (vacío = automático)', r.consumo || '']].map(function (f) {
              return '<label class="pr-yield">' + f[1] + ' (' + CATALOGO[r.id][0] + ')<input class="field" type="number" min="0" step="0.01" data-m-' + f[0] + '="' + idx + '" value="' + (f[2] || '') + '"></label>';
            }).join('') : '') + '</div>' +
            '</div>';
        }).join('');
        var openPres = function (btn, open) {
          btn.nextElementSibling.classList.toggle('hidden', !open);
          btn.setAttribute('aria-expanded', String(open));
        };
        mWrap.querySelectorAll('[data-m-toggle]').forEach(function (btn) {
          btn.onclick = function () { openPres(btn, btn.getAttribute('aria-expanded') !== 'true'); };
        });
        mWrap.querySelectorAll('[data-m-pres]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-pres'));
            var arr = self.getMats();
            var r = arr[i];
            if (!r) return;
            var list = presList(r);
            var current = r.pres || list[0];
            var next = list[Number(btn.getAttribute('data-j'))];
            if (next === current) return;
            r.presPrecios = r.presPrecios || {};
            r.presPrecios[current] = r.precio;
            r.pres = next;
            r.precio = Number(r.presPrecios[next]) || 0;
            self.saveMats(arr, activeSection);
            var box = btn.closest('.modal-box');
            var top = box ? box.scrollTop : 0;
            self.render();
            openPres(mWrap.querySelector('[data-m-toggle="' + i + '"]'), true);
            if (box) box.scrollTop = top;
          };
        });
        mWrap.querySelectorAll('[data-m-size], [data-m-consumo]').forEach(function (input) {
          input.onchange = function () {
            var size = input.hasAttribute('data-m-size');
            var arr = self.getMats();
            var r = arr[Number(input.getAttribute(size ? 'data-m-size' : 'data-m-consumo'))];
            if (!r) return;
            var v = Math.max(0, Number(input.value) || 0);
            if (size) (r.presSizes = r.presSizes || {})[r.pres || presList(r)[0]] = v;
            else r.consumo = v;
            self.saveMats(arr, activeSection);
          };
        });
        mWrap.querySelectorAll('[data-m-save]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-save'));
            var arr = self.getMats();
            if (!arr[i]) return;
            arr[i].precio = Number(mWrap.querySelector('[data-m-price="' + i + '"]').value) || 0;
            if (arr[i].pres) (arr[i].presPrecios = arr[i].presPrecios || {})[arr[i].pres] = arr[i].precio;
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
            if (arr[i].pres) (arr[i].presPrecios = arr[i].presPrecios || {})[arr[i].pres] = 0;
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