/* 90 Grados — Módulo unificado de Precios con botón superior derecho y modal por sección */
(function () {
  'use strict';

  var STORAGE_PREFIX = '90g_precios_v2_';

  var SAVE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1-2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>';
  var CHECK_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  var SECTIONS = [
    {
      id: 'piso',
      viewId: 'view-piso',
      barLabel: 'Precios de Piso',
      title: 'Precios — Descuadre y Colocación de Piso',
      services: [
        { id: 'mo_piso', label: 'Colocación de piso', unit: 'm²' },
        { id: 'mo_porcelanato', label: 'Colocación de porcelanato / formato grande', unit: 'm²' },
        { id: 'mo_entortado', label: 'Entortado / nivelación de firme', unit: 'm²' },
        { id: 'mo_recargo_cm', label: 'Recargo por cm de desnivel', unit: 'cm' },
        { id: 'mo_zoclo', label: 'Colocación de zoclo', unit: 'ml' },
        { id: 'mo_corte_45', label: 'Cortes a 45° / biselados', unit: 'ml' }
      ],
      materials: [
        { id: 'loseta', name: 'Piso / loseta cerámica', pres: ['Caja (1.44 m²)', 'Caja (1.80 m²)', 'Caja (2.00 m²)', 'm²'] },
        { id: 'porcelanato', name: 'Porcelanato / formato grande', pres: ['Caja (1.44 m²)', 'Caja (1.92 m²)', 'm²'] },
        { id: 'adhesivo', name: 'Adhesivo / pegaazulejo', pres: ['Bulto (20 kg)', 'Bulto (40 kg)'] },
        { id: 'boquilla', name: 'Boquilla / junteador', pres: ['Bolsa (2 kg)', 'Bolsa (5 kg)', 'Caja (10 kg)'] },
        { id: 'zoclo', name: 'Zoclo cerámico / porcelánico', pres: ['Pieza (2.40 m)', 'Metro lineal (ml)', 'Caja'] },
        { id: 'separadores', name: 'Separadores / crucetas y cuñas', pres: ['Bolsa (100 pzas)', 'Bolsa (250 pzas)', 'Kit nivelador'] },
        { id: 'cemento', name: 'Cemento gris (entortado)', pres: ['Bulto (50 kg)', 'Bulto (25 kg)'] },
        { id: 'arena', name: 'Arena cribada (entortado)', pres: ['Bote (19 L)', 'Costal', 'm³', 'Camión (6 m³)'] },
        { id: 'sellador_piso', name: 'Sellador / limpiador final', pres: ['Litro (1 L)', 'Galón (4 L)'] }
      ]
    },
    {
      id: 'plafon',
      viewId: 'view-plafon',
      barLabel: 'Precios de Plafón y Tablaroca',
      title: 'Precios — Falso Plafón y Tablaroca',
      services: [
        { id: 'mo_plafon_liso', label: 'Plafón liso de tablaroca', unit: 'm²' },
        { id: 'mo_plafon_reticular', label: 'Plafón reticular (61×61 cm)', unit: 'm²' },
        { id: 'mo_cajillo_led', label: 'Cajillo LED perimetral', unit: 'ml' },
        { id: 'mo_muro_tablaroca', label: 'Muro de tablaroca (2 caras)', unit: 'm²' },
        { id: 'mo_forro_tablaroca', label: 'Forro de muro (1 cara)', unit: 'm²' },
        { id: 'mo_spot', label: 'Instalación de spot empotrable', unit: 'pza' },
        { id: 'mo_lampara', label: 'Instalación de lámpara / luminaria', unit: 'pza' },
        { id: 'mo_encintado', label: 'Encintado y pasta (tratamiento de juntas)', unit: 'm²' }
      ],
      materials: [
        { id: 'hoja_tablaroca', name: 'Hoja de tablaroca (1.22×2.44 m)', pres: ['Hoja 1/2"', 'Hoja 5/8"'] },
        { id: 'hoja_rh', name: 'Hoja tablaroca RH (humedad)', pres: ['Hoja RH 1/2"', 'Hoja RH 5/8"'] },
        { id: 'galleta_reticular', name: 'Galleta / panel reticular (61×61 cm)', pres: ['Pieza', 'Caja (8 pzas)', 'Caja (12 pzas)'] },
        { id: 'poste', name: 'Poste metálico', pres: ['Tramo 3.05 m (cal. 26)', 'Tramo 2.44 m (cal. 26)', 'Tramo 3.05 m (cal. 20)'] },
        { id: 'canal', name: 'Canal metálico', pres: ['Tramo 3.05 m (cal. 26)', 'Tramo 3.05 m (cal. 20)'] },
        { id: 'canaleta', name: 'Canaleta de carga', pres: ['Tramo 3.05 m'] },
        { id: 'canal_liston', name: 'Canal listón', pres: ['Tramo 3.05 m'] },
        { id: 'angulo', name: 'Ángulo de amarre / perimetral', pres: ['Tramo 3.05 m'] },
        { id: 'tee_reticular', name: 'Tee principal / secundaria (reticular)', pres: ['Tramo 3.66 m', 'Tramo 1.22 m', 'Tramo 0.61 m'] },
        { id: 'alambre', name: 'Alambre galvanizado cal. 12', pres: ['Kg', 'Rollo (5 kg)', 'Rollo (20 kg)'] },
        { id: 'taquetes', name: 'Taquetes / anclas de fijación', pres: ['Caja (100 pzas)', 'Pieza'] },
        { id: 'cinta', name: 'Cinta para junta (papel / malla)', pres: ['Rollo (75 m)', 'Rollo (150 m)', 'Pieza'] },
        { id: 'pasta_redimix', name: 'Pasta / compuesto Redimix', pres: ['Cubeta (28 kg)', 'Cubeta (20 kg)', 'Caja (21.8 kg)'] },
        { id: 'pija_broca', name: 'Pija punta de broca (metal)', pres: ['Caja (100 pzas)', 'Caja (500 pzas)', 'Millar (1,000 pzas)'] },
        { id: 'pija_fina', name: 'Pija punta fina (hoja de yeso)', pres: ['Caja (100 pzas)', 'Caja (500 pzas)', 'Millar (1,000 pzas)'] },
        { id: 'spot_mat', name: 'Spot empotrable', pres: ['Pieza', 'Paquete (4 pzas)', 'Paquete (6 pzas)'] },
        { id: 'lampara_mat', name: 'Lámpara / luminaria', pres: ['Pieza', 'Paquete (2 pzas)'] }
      ]
    },
    {
      id: 'muros',
      viewId: 'view-muros',
      barLabel: 'Precios de Muros y Columnas',
      title: 'Precios — m² de Muros, Boquillas y Columnas',
      services: [
        { id: 'mo_yeso', label: 'Aplanado de yeso', unit: 'm²' },
        { id: 'mo_mortero', label: 'Enjarre / mortero / repello', unit: 'm²' },
        { id: 'mo_estuco', label: 'Estuco / pasta fina', unit: 'm²' },
        { id: 'mo_pintura', label: 'Pintura vinílica (2 manos)', unit: 'm²' },
        { id: 'mo_sellador', label: 'Aplicación de sellador', unit: 'm²' },
        { id: 'mo_imper', label: 'Impermeabilizante en azotea', unit: 'm²' },
        { id: 'mo_boquilla', label: 'Boquillas / perfilado de vanos', unit: 'ml' },
        { id: 'mo_columna', label: 'Aplanado / acabado en columnas', unit: 'm²' }
      ],
      materials: [
        { id: 'yeso', name: 'Yeso', pres: ['Bulto (40 kg)', 'Bulto (25 kg)'] },
        { id: 'mortero', name: 'Mortero / cemento albañilería', pres: ['Bulto (50 kg)', 'Bulto (25 kg)'] },
        { id: 'cemento', name: 'Cemento gris', pres: ['Bulto (50 kg)', 'Bulto (25 kg)'] },
        { id: 'arena', name: 'Arena cribada', pres: ['Bote (19 L)', 'Costal', 'm³', 'Camión (6 m³)'] },
        { id: 'cal', name: 'Cal hidratada', pres: ['Bulto (25 kg)'] },
        { id: 'estuco', name: 'Estuco / pasta fina', pres: ['Bulto (20 kg)', 'Bulto (25 kg)', 'Cubeta (19 L)'] },
        { id: 'pintura', name: 'Pintura vinílica', pres: ['Litro (1 L)', 'Galón (4 L)', 'Cubeta (19 L)'] },
        { id: 'sellador', name: 'Sellador vinílico / acrílico', pres: ['Litro (1 L)', 'Galón (4 L)', 'Cubeta (19 L)'] },
        { id: 'imper', name: 'Impermeabilizante acrílico', pres: ['Cubeta (19 L)', 'Galón (4 L)'] },
        { id: 'malla_ref', name: 'Malla de refuerzo (impermeabilizar)', pres: ['Rollo (100 m²)', 'Metro lineal (ml)'] },
        { id: 'cemento_plastico', name: 'Cemento plástico / tapagoteras', pres: ['Litro (1 L)', 'Galón (4 L)', 'Cubeta (19 L)'] },
        { id: 'esquinero', name: 'Esquinero / boquillera', pres: ['Tramo 2.44 m', 'Tramo 3.05 m', 'Pieza'] }
      ]
    }
  ];

  var DEFAULT_EXTRA_PRES = ['Pieza', 'Caja', 'Bulto (20 kg)', 'Bulto (50 kg)', 'Cubeta (19 L)', 'Galón (4 L)', 'Litro (1 L)', 'Metro lineal (ml)', 'm²', 'Rollo', 'Juego / Kit'];

  function loadSec(secId) {
    var empty = { globalMO: 0, globalMat: 0, services: {}, materials: {}, pres: {}, extraMaterials: [] };
    try {
      var raw = localStorage.getItem(STORAGE_PREFIX + secId);
      if (!raw) return empty;
      var parsed = JSON.parse(raw);
      return Object.assign(empty, parsed || {});
    } catch (_) {
      return empty;
    }
  }

  function saveSec(secId, data) {
    try {
      localStorage.setItem(STORAGE_PREFIX + secId, JSON.stringify(data));
    } catch (_) {}
  }

  function money(n) {
    return '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function injectStyles() {
    if (document.getElementById('p90g-v2-styles')) return;
    var css = [
      '.p90g-topbar-btn-card{display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.22);border-radius:14px;padding:10px 14px;margin:8px 0 12px 0;}',
      '.p90g-topbar-label{font-weight:800;font-size:0.95rem;color:#10B981;}',
      '.p90g-open-btn{background:#10B981;color:#06281E;border:none;border-radius:10px;padding:9px 18px;font-weight:800;font-size:0.92rem;cursor:pointer;box-shadow:0 2px 10px rgba(16,185,129,0.25);}',
      '.p90g-open-btn:active{transform:scale(0.97);}',
      '.p90g-modal-bg{position:fixed;inset:0;z-index:9990;background:rgba(2,6,23,0.88);display:flex;align-items:center;justify-content:center;padding:10px;overflow-y:auto;}',
      '.p90g-modal-bg.hidden{display:none !important;}',
      '.p90g-modal-card{width:100%;max-width:680px;max-height:92vh;overflow-y:auto;background:#111927;border:1px solid #2A384C;border-radius:16px;padding:14px;color:#F8FAFC;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;}',
      '.p90g-modal-head{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid #2A384C;padding-bottom:8px;margin-bottom:10px;}',
      '.p90g-modal-head h3{margin:0;color:#10B981;font-size:1.05rem;font-weight:800;}',
      '.p90g-close-x{background:#223047;color:#F8FAFC;border:1px solid #2E3D54;border-radius:8px;width:36px;height:36px;font-size:1.25rem;cursor:pointer;}',
      '.p90g-muted{font-size:0.8rem;color:#94A3B8;margin:0 0 10px 0;}',
      '.p90g-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}',
      '.p90g-field label{display:block;font-size:0.78rem;color:#CBD5E1;font-weight:700;margin-bottom:4px;}',
      '.p90g-global-wrap{display:flex;gap:5px;align-items:center;}',
      '.p90g-global-wrap input,.p90g-price-row input,.p90g-mat-row input,.p90g-mat-pres select,.p90g-extra-item input,.p90g-extra-item select{width:100%;min-height:42px;padding:6px 10px;border-radius:10px;border:1px solid #2E3D54;background:#090E17;color:#F8FAFC;font-size:15px;outline:none;box-sizing:border-box;}',
      '.p90g-global-wrap input:focus,.p90g-price-row input:focus,.p90g-mat-row input:focus{border-color:#10B981;}',
      '.p90g-sec-title{color:#F59E0B;margin:14px 0 6px 0;font-size:0.9rem;font-weight:800;}',
      '.p90g-price-row{display:grid;grid-template-columns:1fr 104px 36px 34px;gap:6px;align-items:center;padding:7px 0;border-bottom:1px solid rgba(51,65,85,0.45);}',
      '.p90g-mat-row{display:grid;grid-template-columns:1fr 104px 36px 34px;gap:6px;align-items:center;padding:8px 0;border-bottom:1px solid rgba(51,65,85,0.45);}',
      '.p90g-mat-pres{grid-column:1 / -1;display:grid;grid-template-columns:1fr 34px;gap:6px;margin-top:4px;}',
      '.p90g-btn-save{width:36px;height:38px;border-radius:8px;border:1px solid rgba(16,185,129,0.55);background:rgba(16,185,129,0.16);color:#10B981;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;flex-shrink:0;}',
      '.p90g-btn-save.saved{background:#10B981 !important;color:#052E16 !important;}',
      '.p90g-btn-clr{width:34px;height:38px;border-radius:8px;border:1px solid #2E3D54;background:#090E17;color:#94A3B8;font-size:1.1rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;flex-shrink:0;}',
      '.p90g-btn-clr:active,.p90g-btn-save:active{transform:scale(0.93);}',
      '.p90g-extra-box{margin-top:14px;background:rgba(9,14,23,0.75);border:1px solid #2E3D54;border-radius:12px;padding:10px;}',
      '.p90g-extra-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;}',
      '.p90g-extra-add-btn{background:#223047;color:#F8FAFC;border:1px solid #3B4E6B;border-radius:9px;padding:7px 12px;font-weight:700;font-size:0.84rem;cursor:pointer;}',
      '.p90g-extra-item{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px 0;border-bottom:1px solid rgba(51,65,85,0.45);}',
      '.p90g-extra-actions{grid-column:1 / -1;display:grid;grid-template-columns:1fr 36px 34px;gap:6px;align-items:center;}',
      '.p90g-footer{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;}',
      '.p90g-btn-listo{min-height:44px;border-radius:10px;border:1px solid #3B4E6B;background:#223047;color:#F8FAFC;font-weight:800;font-size:0.95rem;cursor:pointer;}',
      '.p90g-btn-reset{min-height:44px;border-radius:10px;border:1px solid #2E3D54;background:transparent;color:#94A3B8;font-weight:700;font-size:0.9rem;cursor:pointer;}',
      '.p90g-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#0F172A;color:#F8FAFC;border:1px solid #10B981;padding:8px 16px;border-radius:99px;font-size:0.84rem;font-weight:700;z-index:10020;pointer-events:none;}',
      '.p90g-toast.hidden{display:none !important;}',
      '@media(max-width:480px){.p90g-grid-2{grid-template-columns:1fr;}.p90g-price-row,.p90g-mat-row{grid-template-columns:1fr 90px 34px 32px;}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'p90g-v2-styles';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('p90g-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'p90g-toast';
      el.className = 'p90g-toast hidden';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 1900);
  }

  function flashSaved(btn) {
    if (!btn) return;
    var orig = btn.innerHTML;
    btn.classList.add('saved');
    btn.innerHTML = CHECK_SVG;
    setTimeout(function () {
      btn.classList.remove('saved');
      btn.innerHTML = orig;
    }, 900);
  }

  function ensureModal() {
    var m = document.getElementById('p90g-modal-bg');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'p90g-modal-bg';
    m.className = 'p90g-modal-bg hidden';
    m.innerHTML = '<div class="p90g-modal-card" id="p90g-modal-card"></div>';
    m.addEventListener('click', function (e) {
      if (e.target === m) m.classList.add('hidden');
    });
    document.body.appendChild(m);
    return m;
  }

  function openModal(secId) {
    var cfg = SECTIONS.find(function (s) { return s.id === secId; });
    if (!cfg) return;
    var data = loadSec(secId);
    var modal = ensureModal();
    var card = document.getElementById('p90g-modal-card');

    function renderExtraHtml() {
      var list = data.extraMaterials || [];
      if (!list.length) {
        return '<p class="p90g-muted" style="margin:6px 0 0 0;">Sin materiales extra agregados.</p>';
      }
      return list.map(function (ex, idx) {
        var presOpts = DEFAULT_EXTRA_PRES.map(function (p) {
          return '<option value="' + esc(p) + '"' + (p === ex.pres ? ' selected' : '') + '>' + esc(p) + '</option>';
        }).join('');
        return (
          '<div class="p90g-extra-item" data-ex-idx="' + idx + '">' +
            '<input type="text" data-ex-name="' + idx + '" value="' + esc(ex.name || '') + '" placeholder="Nombre del material">' +
            '<select data-ex-pres="' + idx + '">' + presOpts + '</select>' +
            '<div class="p90g-extra-actions">' +
              '<input type="number" step="0.01" min="0" data-ex-price="' + idx + '" value="' + (ex.price > 0 ? ex.price : '') + '" placeholder="$ 0.00">' +
              '<button type="button" class="p90g-btn-save" data-ex-save="' + idx + '" title="Guardar material extra">' + SAVE_SVG + '</button>' +
              '<button type="button" class="p90g-btn-clr" data-ex-del="' + idx + '" title="Eliminar material extra">&times;</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    var svcsHtml = cfg.services.map(function (s) {
      var val = data.services[s.id] > 0 ? data.services[s.id] : '';
      return (
        '<div class="p90g-price-row">' +
          '<div><strong style="font-size:0.86rem;">' + esc(s.label) + '</strong> <span style="font-size:0.78rem;color:#94A3B8;">(' + esc(s.unit) + ')</span></div>' +
          '<input type="number" step="0.01" min="0" data-p90-svc="' + s.id + '" value="' + val + '" placeholder="$ 0.00">' +
          '<button type="button" class="p90g-btn-save" data-p90-save-svc="' + s.id + '" title="Guardar precio">' + SAVE_SVG + '</button>' +
          '<button type="button" class="p90g-btn-clr" data-p90-clr-svc="' + s.id + '" title="Borrar precio">&times;</button>' +
        '</div>'
      );
    }).join('');

    var matsHtml = cfg.materials.map(function (mat) {
      var val = data.materials[mat.id] > 0 ? data.materials[mat.id] : '';
      var curPres = data.pres[mat.id] || mat.pres[0];
      var opts = mat.pres.map(function (p) {
        return '<option value="' + esc(p) + '"' + (p === curPres ? ' selected' : '') + '>' + esc(p) + '</option>';
      }).join('');
      return (
        '<div class="p90g-mat-row">' +
          '<div><strong style="font-size:0.86rem;">' + esc(mat.name) + '</strong></div>' +
          '<input type="number" step="0.01" min="0" data-p90-mat="' + mat.id + '" value="' + val + '" placeholder="$ 0.00">' +
          '<button type="button" class="p90g-btn-save" data-p90-save-mat="' + mat.id + '" title="Guardar material">' + SAVE_SVG + '</button>' +
          '<button type="button" class="p90g-btn-clr" data-p90-clr-mat="' + mat.id + '" title="Borrar precio">&times;</button>' +
          '<div class="p90g-mat-pres">' +
            '<select data-p90-pres="' + mat.id + '">' + opts + '</select>' +
            '<button type="button" class="p90g-btn-clr" data-p90-rst-pres="' + mat.id + '" title="Restablecer presentación">&#8634;</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    card.innerHTML = (
      '<div class="p90g-modal-head">' +
        '<h3>' + esc(cfg.title) + '</h3>' +
        '<button type="button" class="p90g-close-x" id="p90g-btn-close">&times;</button>' +
      '</div>' +
      '<p class="p90g-muted">Los precios de mano de obra global, material global, tarifas y materiales se guardan solo para esta sección.</p>' +
      '<div class="p90g-grid-2">' +
        '<div class="p90g-field">' +
          '<label for="p90g-global-mo">Mano de obra global ($)</label>' +
          '<div class="p90g-global-wrap">' +
            '<input type="number" step="0.01" min="0" id="p90g-global-mo" value="' + (data.globalMO > 0 ? data.globalMO : '') + '" placeholder="0.00">' +
            '<button type="button" class="p90g-btn-save" id="p90g-save-gmo" title="Guardar mano de obra global">' + SAVE_SVG + '</button>' +
            '<button type="button" class="p90g-btn-clr" id="p90g-clr-gmo" title="Borrar mano de obra global">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div class="p90g-field">' +
          '<label for="p90g-global-mat">Material global ($)</label>' +
          '<div class="p90g-global-wrap">' +
            '<input type="number" step="0.01" min="0" id="p90g-global-mat" value="' + (data.globalMat > 0 ? data.globalMat : '') + '" placeholder="0.00">' +
            '<button type="button" class="p90g-btn-save" id="p90g-save-gmat" title="Guardar material global">' + SAVE_SVG + '</button>' +
            '<button type="button" class="p90g-btn-clr" id="p90g-clr-gmat" title="Borrar material global">&times;</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<h4 class="p90g-sec-title">Trabajos (Mano de obra por m² / ml / pza)</h4>' +
      '<div>' + svcsHtml + '</div>' +
      '<h4 class="p90g-sec-title">Materiales y presentaciones (México)</h4>' +
      '<div>' + matsHtml + '</div>' +
      '<div class="p90g-extra-box">' +
        '<div class="p90g-extra-head">' +
          '<strong style="color:#F59E0B;font-size:0.9rem;">Materiales extra</strong>' +
          '<button type="button" class="p90g-extra-add-btn" id="p90g-btn-add-extra">+ Agregar material extra</button>' +
        '</div>' +
        '<p class="p90g-muted">Agrega cualquier material adicional con su presentación y precio.</p>' +
        '<div id="p90g-extra-list">' + renderExtraHtml() + '</div>' +
      '</div>' +
      '<div class="p90g-footer">' +
        '<button type="button" class="p90g-btn-listo" id="p90g-btn-listo">Listo</button>' +
        '<button type="button" class="p90g-btn-reset" id="p90g-btn-reset">Restablecer sección</button>' +
      '</div>'
    );

    function close() { modal.classList.add('hidden'); }
    card.querySelector('#p90g-btn-close').onclick = close;
    card.querySelector('#p90g-btn-listo').onclick = close;

    card.querySelector('#p90g-save-gmo').onclick = function () {
      data.globalMO = parseFloat(card.querySelector('#p90g-global-mo').value) || 0;
      saveSec(secId, data);
      flashSaved(this);
      showToast('Mano de obra global guardada.');
    };
    card.querySelector('#p90g-clr-gmo').onclick = function () {
      card.querySelector('#p90g-global-mo').value = '';
      data.globalMO = 0;
      saveSec(secId, data);
      showToast('Mano de obra global borrada.');
    };

    card.querySelector('#p90g-save-gmat').onclick = function () {
      data.globalMat = parseFloat(card.querySelector('#p90g-global-mat').value) || 0;
      saveSec(secId, data);
      flashSaved(this);
      showToast('Material global guardado.');
    };
    card.querySelector('#p90g-clr-gmat').onclick = function () {
      card.querySelector('#p90g-global-mat').value = '';
      data.globalMat = 0;
      saveSec(secId, data);
      showToast('Material global borrado.');
    };

    card.querySelectorAll('[data-p90-save-svc]').forEach(function (btn) {
      btn.onclick = function () {
        var sid = btn.getAttribute('data-p90-save-svc');
        var inp = card.querySelector('[data-p90-svc="' + sid + '"]');
        data.services[sid] = parseFloat(inp ? inp.value : 0) || 0;
        saveSec(secId, data);
        flashSaved(btn);
        showToast('Precio guardado.');
      };
    });
    card.querySelectorAll('[data-p90-clr-svc]').forEach(function (btn) {
      btn.onclick = function () {
        var sid = btn.getAttribute('data-p90-clr-svc');
        var inp = card.querySelector('[data-p90-svc="' + sid + '"]');
        if (inp) inp.value = '';
        data.services[sid] = 0;
        saveSec(secId, data);
        showToast('Precio borrado.');
      };
    });

    card.querySelectorAll('[data-p90-save-mat]').forEach(function (btn) {
      btn.onclick = function () {
        var mid = btn.getAttribute('data-p90-save-mat');
        var inp = card.querySelector('[data-p90-mat="' + mid + '"]');
        var sel = card.querySelector('[data-p90-pres="' + mid + '"]');
        data.materials[mid] = parseFloat(inp ? inp.value : 0) || 0;
        if (sel) data.pres[mid] = sel.value;
        saveSec(secId, data);
        flashSaved(btn);
        showToast('Material guardado.');
      };
    });
    card.querySelectorAll('[data-p90-clr-mat]').forEach(function (btn) {
      btn.onclick = function () {
        var mid = btn.getAttribute('data-p90-clr-mat');
        var inp = card.querySelector('[data-p90-mat="' + mid + '"]');
        if (inp) inp.value = '';
        data.materials[mid] = 0;
        saveSec(secId, data);
        showToast('Material borrado.');
      };
    });
    card.querySelectorAll('[data-p90-rst-pres]').forEach(function (btn) {
      btn.onclick = function () {
        var mid = btn.getAttribute('data-p90-rst-pres');
        var mat = cfg.materials.find(function (x) { return x.id === mid; });
        var sel = card.querySelector('[data-p90-pres="' + mid + '"]');
        if (mat && sel) {
          sel.value = mat.pres[0];
          data.pres[mid] = mat.pres[0];
          saveSec(secId, data);
          showToast('Presentación restablecida.');
        }
      };
    });

    function bindExtras() {
      var listEl = card.querySelector('#p90g-extra-list');
      listEl.querySelectorAll('[data-ex-save]').forEach(function (btn) {
        btn.onclick = function () {
          var idx = parseInt(btn.getAttribute('data-ex-save'), 10);
          var n = listEl.querySelector('[data-ex-name="' + idx + '"]');
          var p = listEl.querySelector('[data-ex-pres="' + idx + '"]');
          var v = listEl.querySelector('[data-ex-price="' + idx + '"]');
          data.extraMaterials[idx] = {
            name: n ? n.value.trim() : '',
            pres: p ? p.value : DEFAULT_EXTRA_PRES[0],
            price: parseFloat(v ? v.value : 0) || 0
          };
          saveSec(secId, data);
          flashSaved(btn);
          showToast('Material extra guardado.');
        };
      });
      listEl.querySelectorAll('[data-ex-del]').forEach(function (btn) {
        btn.onclick = function () {
          var idx = parseInt(btn.getAttribute('data-ex-del'), 10);
          data.extraMaterials.splice(idx, 1);
          saveSec(secId, data);
          listEl.innerHTML = renderExtraHtml();
          bindExtras();
          showToast('Material extra eliminado.');
        };
      });
    }
    bindExtras();

    card.querySelector('#p90g-btn-add-extra').onclick = function () {
      data.extraMaterials = data.extraMaterials || [];
      data.extraMaterials.push({ name: '', pres: DEFAULT_EXTRA_PRES[0], price: 0 });
      saveSec(secId, data);
      var listEl = card.querySelector('#p90g-extra-list');
      listEl.innerHTML = renderExtraHtml();
      bindExtras();
    };

    card.querySelector('#p90g-btn-reset').onclick = function () {
      data = { globalMO: 0, globalMat: 0, services: {}, materials: {}, pres: {}, extraMaterials: [] };
      saveSec(secId, data);
      openModal(secId);
      showToast('Precios de la sección restablecidos.');
    };

    modal.classList.remove('hidden');
  }

  function injectTopBars() {
    SECTIONS.forEach(function (cfg) {
      var view = document.getElementById(cfg.viewId);
      if (!view) return;
      // Remove any legacy inline "Precios actuales" panels
      view.querySelectorAll('.p90g-card,.precios-actuales-panel,[data-precios-panel]').forEach(function (el) {
        el.remove();
      });
      if (view.querySelector('.p90g-topbar-btn-card[data-p90-sec="' + cfg.id + '"]')) return;

      var bar = document.createElement('div');
      bar.className = 'p90g-topbar-btn-card';
      bar.setAttribute('data-p90-sec', cfg.id);
      bar.innerHTML = (
        '<span class="p90g-topbar-label">' + esc(cfg.barLabel) + '</span>' +
        '<button type="button" class="p90g-open-btn">Precios</button>'
      );
      bar.querySelector('.p90g-open-btn').addEventListener('click', function () {
        openModal(cfg.id);
      });

      var header = view.querySelector('.module-header');
      if (header && header.parentNode) {
        header.parentNode.insertBefore(bar, header.nextSibling);
      } else {
        view.insertBefore(bar, view.firstChild);
      }
    });
  }

  function buildCostosTableHTML(secId) {
    var cfg = SECTIONS.find(function (s) { return s.id === secId; });
    if (!cfg) return '';
    var data = loadSec(secId);
    var rows = [];
    if (data.globalMO > 0) rows.push('<tr><td>Mano de obra global</td><td>Global</td><td class="num">' + money(data.globalMO) + '</td></tr>');
    if (data.globalMat > 0) rows.push('<tr><td>Material global</td><td>Global</td><td class="num">' + money(data.globalMat) + '</td></tr>');
    cfg.services.forEach(function (s) {
      var v = parseFloat(data.services[s.id]) || 0;
      if (v > 0) rows.push('<tr><td>' + esc(s.label) + '</td><td>' + esc(s.unit) + '</td><td class="num">' + money(v) + '</td></tr>');
    });
    cfg.materials.forEach(function (m) {
      var v = parseFloat(data.materials[m.id]) || 0;
      if (v > 0) rows.push('<tr><td>' + esc(m.name) + '</td><td>' + esc(data.pres[m.id] || m.pres[0]) + '</td><td class="num">' + money(v) + '</td></tr>');
    });
    (data.extraMaterials || []).forEach(function (ex) {
      if (ex && ex.price > 0) rows.push('<tr><td>' + esc(ex.name || 'Material extra') + '</td><td>' + esc(ex.pres || '') + '</td><td class="num">' + money(ex.price) + '</td></tr>');
    });
    if (!rows.length) return '';
    return '<div class="g90-costos-membrete"><h4>Precios de referencia</h4><table class="g90-costos-table"><thead><tr><th>Concepto</th><th>Presentación / Unidad</th><th class="num">Precio</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  window.Precios90G = {
    get: loadSec,
    openModal: openModal,
    buildCostosTableHTML: buildCostosTableHTML
  };

  function init() {
    injectStyles();
    injectTopBars();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
