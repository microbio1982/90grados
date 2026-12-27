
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

(function () {
  var UNIT_KEY = '90g_prices_unit_v1';
  var MAT_KEY = '90g_prices_materials_v1';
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
  function load(k, fb) {
    try { var v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) && v.length ? v : fb; }
    catch (e) { return fb; }
  }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  window.Precios90G = {
    globales: { mo: 0, mat: 0 },
    getUnits: function () { return load(UNIT_KEY, defaultUnits); },
    getMats: function () { return load(MAT_KEY, defaultMats); },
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
            '<input class="field" style="flex:1;margin:0" value="' + r.concepto + '" data-u-name="' + idx + '">' +
            '<input class="field" style="width:90px;margin:0" type="number" value="' + (r.precio || '') + '" placeholder="0" data-u-price="' + idx + '">' +
            '<button class="btn btn-sec" data-u-save="' + idx + '" title="Guardar">💾</button>' +
            '<button class="btn btn-sec" data-u-del="' + idx + '" title="Eliminar">×</button></div>';
        }).join('');
        uWrap.querySelectorAll('[data-u-save]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-u-save'));
            var arr = self.getUnits();
            arr[i].concepto = uWrap.querySelector('[data-u-name="' + i + '"]').value;
            arr[i].precio = Number(uWrap.querySelector('[data-u-price="' + i + '"]').value) || 0;
            save(UNIT_KEY, arr);
            btn.classList.remove('flash-ok'); void btn.offsetWidth; btn.classList.add('flash-ok');
          };
        });
        uWrap.querySelectorAll('[data-u-del]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-u-del'));
            var arr = self.getUnits(); arr.splice(i, 1); save(UNIT_KEY, arr); self.render();
          };
        });
      }
      if (mWrap) {
        var mats = self.getMats();
        mWrap.innerHTML = mats.map(function (r, idx) {
          return '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
            '<input class="field" style="flex:1;margin:0" value="' + r.material + '" data-m-name="' + idx + '">' +
            '<input class="field" style="width:90px;margin:0" type="number" value="' + (r.precio || '') + '" placeholder="0" data-m-price="' + idx + '">' +
            '<button class="btn btn-sec" data-m-save="' + idx + '" title="Guardar">💾</button>' +
            '<button class="btn btn-sec" data-m-del="' + idx + '" title="Eliminar">×</button></div>';
        }).join('');
        mWrap.querySelectorAll('[data-m-save]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-save'));
            var arr = self.getMats();
            arr[i].material = mWrap.querySelector('[data-m-name="' + i + '"]').value;
            arr[i].precio = Number(mWrap.querySelector('[data-m-price="' + i + '"]').value) || 0;
            save(MAT_KEY, arr);
            btn.classList.remove('flash-ok'); void btn.offsetWidth; btn.classList.add('flash-ok');
          };
        });
        mWrap.querySelectorAll('[data-m-del]').forEach(function (btn) {
          btn.onclick = function () {
            var i = Number(btn.getAttribute('data-m-del'));
            var arr = self.getMats(); arr.splice(i, 1); save(MAT_KEY, arr); self.render();
          };
        });
      }
    },
    addExtra: function () {
      var name = (document.getElementById('extra-mat-name').value || '').trim();
      if (!name) return;
      var unit = (document.getElementById('extra-mat-unit').value || 'pza').trim();
      var price = Number(document.getElementById('extra-mat-price').value) || 0;
      var arr = this.getMats();
      arr.push({ id: 'm-' + Date.now(), material: name, unidad: unit, precio: price });
      save(MAT_KEY, arr);
      document.getElementById('extra-mat-name').value = '';
      document.getElementById('extra-mat-price').value = '';
      this.render();
    }
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') window.Precios90G.close();
  });
})();
