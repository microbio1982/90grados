/* 90 Grados — Temas, fondos, botones superiores, íconos del menú y precios editables
 * - Botones #btn-open-ai, #btn-open-tips, #btn-go-settings en vertical (ícono 46px + texto debajo)
 * - Fondos reales por tema en assets/bg/
 * - Íconos PNG reales en assets/icons/ con object-fit: contain
 * - Precios editables (Material y Mano de obra) con autoguardado independiente en localStorage
 */
(function () {
  'use strict';

  var STORAGE_KEY = '90g_theme';
  var VALID_THEMES = ['piso', 'tablaroca', 'albanileria', 'ingenieria'];
  var THEME_BACKGROUNDS = {
    piso: 'assets/bg/bg-piso.jpg',
    tablaroca: 'assets/bg/bg-tablaroca.jpg',
    albanileria: 'assets/bg/bg-albanileria.jpg',
    ingenieria: 'assets/bg/bg-ingenieria.jpg'
  };
  var HEADER_BUTTONS = [
    {
      id: 'btn-open-ai',
      label: 'Chat de obra',
      src: 'assets/icons/1797818175892.png',
      size: 46
    },
    {
      id: 'btn-open-tips',
      label: 'Consejos',
      src: 'assets/icons/1797819148850.png',
      size: 46
    },
    {
      id: 'btn-go-settings',
      label: 'Configuración',
      src: 'assets/icons/1797818066644_2.png',
      size: 46
    }
  ];
  var MENU_CARD_ICONS = [
    {
      id: 'piso',
      label: 'Descuadre y Colocación de Piso',
      src: 'assets/icons/1797816965377.png',
      patterns: ['descuadre', 'colocación de piso', 'colocacion de piso']
    },
    {
      id: 'plafon',
      label: 'Falso Plafón y Tablaroca',
      src: 'assets/icons/1797816973587.png',
      patterns: ['falso plafón', 'falso plafon', 'tablaroca']
    },
    {
      id: 'muros',
      label: 'm² de Muros, Boquillas y Columnas',
      src: 'assets/icons/1797816978772.png',
      patterns: ['muros', 'boquillas', 'columnas']
    },
    {
      id: 'especiales',
      label: 'Trabajos Especiales',
      src: 'assets/icons/1797816989801.png',
      patterns: ['trabajos especiales', 'trabajos especializados']
    },
    {
      id: 'historial',
      label: 'Historial y Reportes Membretados',
      src: 'assets/icons/1797816999504.png',
      patterns: ['historial', 'reportes membretados']
    }
  ];
  var PRICE_SECTIONS = [
    {
      id: 'piso',
      label: 'Descuadre y Colocación de Piso',
      storageKey: '90g_precios_piso',
      patterns: [
        'descuadre',
        'colocación de piso',
        'colocacion de piso'
      ]
    },
    {
      id: 'plafon',
      label: 'Falso Plafón y Tablaroca',
      storageKey: '90g_precios_plafon',
      patterns: [
        'falso plafón',
        'falso plafon',
        'plafón',
        'tablaroca'
      ]
    },
    {
      id: 'muros',
      label: 'm² de Muros, Boquillas y Columnas',
      storageKey: '90g_precios_muros',
      patterns: [
        'muros',
        'boquillas',
        'columnas'
      ]
    },
    {
      id: 'especiales',
      label: 'Trabajos Especiales',
      storageKey: '90g_precios_especiales',
      patterns: [
        'trabajos especiales',
        'trabajos especializados'
      ]
    }
  ];

  function apply90gTheme(theme) {
    var next = VALID_THEMES.indexOf(theme) !== -1 ? theme : 'piso';
    var bgUrl = THEME_BACKGROUNDS[next] || THEME_BACKGROUNDS.piso;
    document.documentElement.setAttribute('data-90g-theme', next);
    if (document.body) {
      VALID_THEMES.forEach(function (t) {
        document.body.classList.remove('theme-' + t);
      });
      document.body.classList.add('theme-' + next);
      document.body.style.backgroundColor = 'transparent';
    }
    var bgLayer = document.getElementById('theme-bg-layer');
    if (bgLayer) {
      bgLayer.style.backgroundImage = 'url("' + bgUrl + '")';
      bgLayer.style.backgroundSize = 'cover';
      bgLayer.style.backgroundPosition = 'center';
      bgLayer.style.backgroundRepeat = 'no-repeat';
      bgLayer.style.backgroundColor = 'transparent';
      var bgSvgs = bgLayer.querySelectorAll('svg');
      bgSvgs.forEach(function (s) { s.remove(); });
    } else if (document.body) {
      document.body.style.backgroundImage = 'url("' + bgUrl + '")';
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundRepeat = 'no-repeat';
      document.body.style.backgroundAttachment = 'fixed';
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {}
    return next;
  }

  function read90gTheme() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && VALID_THEMES.indexOf(saved) !== -1) return saved;
    } catch (_) {}
    return 'piso';
  }

  window.set90gTheme = apply90gTheme;
  window.get90gTheme = read90gTheme;

  // --- Precios editables por sección con autoguardado ---
  function leerPrecios(storageKey) {
    try {
      var raw = window.localStorage.getItem(storageKey);
      if (!raw) return { material: 0, manoObra: 0 };
      var parsed = JSON.parse(raw);
      return {
        material: Number(parsed && parsed.material) || 0,
        manoObra: Number(parsed && parsed.manoObra) || 0,
      };
    } catch (_) {
      return { material: 0, manoObra: 0 };
    }
  }

  function guardarPrecios(storageKey, data) {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          material: Number(data.material) || 0,
          manoObra: Number(data.manoObra) || 0,
        })
      );
    } catch (_) {}
  }

  window.get90gPrecios = function (seccionId) {
    var found = PRICE_SECTIONS.find(function (s) {
      return s.id === seccionId || s.storageKey === seccionId;
    });
    return found ? leerPrecios(found.storageKey) : { material: 0, manoObra: 0 };
  };

  window.calcularTotal90g = function (seccionId, cantidad) {
    var p = window.get90gPrecios(seccionId);
    var qty = Number(cantidad) || 0;
    return {
      cantidad: qty,
      material: qty * p.material,
      manoObra: qty * p.manoObra,
      total: qty * (p.material + p.manoObra),
    };
  };

  function formatoMoneda(n) {
    return '$' + (Number(n) || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function syncLegacyInputs(container, prices) {
    var inputs = container.querySelectorAll('input[type="number"], input[type="text"]');
    inputs.forEach(function (inp) {
      if (inp.closest('.panel-precios-90g')) return;
      var hint = (
        (inp.id || '') + ' ' + (inp.name || '') + ' ' + (inp.getAttribute('placeholder') || '')
      ).toLowerCase();
      if (hint.indexOf('mano') !== -1 || hint.indexOf('labor') !== -1 || hint.indexOf('instalaci') !== -1) {
        if (prices.manoObra > 0 && document.activeElement !== inp) {
          inp.value = String(prices.manoObra);
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (hint.indexOf('material') !== -1 && hint.indexOf('precio') !== -1) {
        if (prices.material > 0 && document.activeElement !== inp) {
          inp.value = String(prices.material);
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    });
  }

  function mountEditablePricePanels() {
    var sections = document.querySelectorAll('section, .module-view, .tab-panel, [data-module], [data-section]');
    sections.forEach(function (sec) {
      if (sec.querySelector('.panel-precios-90g')) return;
      var heading = sec.querySelector('h1, h2, h3, .section-title, .module-title');
      var headerText = (heading ? heading.textContent : sec.id || '').toLowerCase();
      if (!headerText) return;
      // No montar en Historial ni en la pantalla de menú principal
      if (headerText.indexOf('historial') !== -1 || headerText.indexOf('reporte') !== -1) return;

      for (var i = 0; i < PRICE_SECTIONS.length; i++) {
        var spec = PRICE_SECTIONS[i];
        var matched = spec.patterns.some(function (p) { return headerText.indexOf(p) !== -1; });
        if (!matched) continue;

        // Evitar montar en tarjetas pequeñas del menú principal
        if (sec.offsetHeight > 0 && sec.offsetHeight < 140) continue;

        var saved = leerPrecios(spec.storageKey);
        var panel = document.createElement('div');
        panel.className = 'panel-precios-90g';
        panel.setAttribute('data-90g-price-section', spec.id);
        panel.innerHTML =
          '<p class="panel-precios-90g-titulo">Precios de referencia · ' + spec.label + '</p>' +
          '<div class="panel-precios-90g-grid">' +
            '<div class="panel-precios-90g-campo">' +
              '<label for="mat-' + spec.id + '">Precio del material</label>' +
              '<input id="mat-' + spec.id + '" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0.00" value="' + (saved.material || '') + '" />' +
            '</div>' +
            '<div class="panel-precios-90g-campo">' +
              '<label for="mo-' + spec.id + '">Precio de la mano de obra</label>' +
              '<input id="mo-' + spec.id + '" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0.00" value="' + (saved.manoObra || '') + '" />' +
            '</div>' +
          '</div>' +
          '<div class="panel-precios-90g-resumen">' +
            '<span>Costo unitario combinado</span>' +
            '<strong data-90g-unitario="' + spec.id + '">' + formatoMoneda(saved.material + saved.manoObra) + '</strong>' +
          '</div>';

        var matInput = panel.querySelector('#mat-' + spec.id);
        var moInput = panel.querySelector('#mo-' + spec.id);
        var unitEl = panel.querySelector('[data-90g-unitario="' + spec.id + '"]');

        function onPriceChange() {
          var next = {
            material: parseFloat(matInput.value) || 0,
            manoObra: parseFloat(moInput.value) || 0,
          };
          guardarPrecios(spec.storageKey, next);
          if (unitEl) {
            unitEl.textContent = formatoMoneda(next.material + next.manoObra);
          }
          syncLegacyInputs(sec, next);
          window.dispatchEvent(new CustomEvent('90g:precios-actualizados', {
            detail: { seccion: spec.id, storageKey: spec.storageKey, precios: next },
          }));
        }

        matInput.addEventListener('input', onPriceChange);
        matInput.addEventListener('change', onPriceChange);
        moInput.addEventListener('input', onPriceChange);
        moInput.addEventListener('change', onPriceChange);

        if (heading && heading.parentNode === sec) {
          heading.parentNode.insertBefore(panel, heading.nextSibling);
        } else {
          sec.insertBefore(panel, sec.firstChild);
        }
        syncLegacyInputs(sec, saved);
        break;
      }
    });
  }

  // --- Botones superiores en columna (ícono 46px arriba + texto debajo) ---
  function styleHeaderButtons() {
    HEADER_BUTTONS.forEach(function (spec) {
      var btn = document.getElementById(spec.id);
      if (!btn) return;
      if (btn.getAttribute('data-90g-header-ready') === 'true') return;
      btn.setAttribute('data-90g-header-ready', 'true');

      var existingImg = btn.querySelector('img');
      var existingSrc = existingImg ? (existingImg.getAttribute('src') || '') : '';
      var useSrc = existingSrc.indexOf('assets/icons/') === 0 ? existingSrc : spec.src;
      var img = existingImg || document.createElement('img');
      img.src = useSrc;
      img.alt = spec.label;
      img.width = spec.size;
      img.height = spec.size;
      img.style.width = spec.size + 'px';
      img.style.height = spec.size + 'px';
      img.style.objectFit = 'contain';
      img.style.display = 'block';

      var labelSpan = document.createElement('span');
      labelSpan.className = 'btn-label-90g';
      labelSpan.textContent = spec.label;

      btn.setAttribute('aria-label', spec.label);
      btn.setAttribute('title', spec.label);
      btn.innerHTML = '';
      btn.appendChild(img);
      btn.appendChild(labelSpan);
    });
  }

  // --- Íconos PNG reales en las 5 tarjetas del menú principal ---
  function styleMenuCardIcons() {
    var selector = [
      '.menu-card',
      '.home-card',
      '.tool-card',
      '.nav-card',
      'button[data-view]',
      'button[data-target]',
      'button[data-module]',
      'a[data-view]',
      '[data-menu-card]',
      '.menu-grid > button',
      '.menu-grid > a',
      '.home-grid > button',
      '.home-grid > a'
    ].join(', ');

    var cards = document.querySelectorAll(selector);
    cards.forEach(function (card) {
      if (card.getAttribute('data-90g-card-icon-ready') === 'true') return;
      if (card.id === 'btn-open-ai' || card.id === 'btn-open-tips' || card.id === 'btn-go-settings') return;
      if (card.closest('.panel-precios-90g')) return;
      var txt = (card.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!txt || txt.length > 160) return;

      var matchedSpec = null;
      for (var i = 0; i < MENU_CARD_ICONS.length; i++) {
        var spec = MENU_CARD_ICONS[i];
        if (spec.patterns.some(function (p) { return txt.indexOf(p) !== -1; })) {
          matchedSpec = spec;
          break;
        }
      }
      if (!matchedSpec) return;

      var existingSvg = card.querySelector('svg');
      var existingImg = card.querySelector('img');

      if (existingSvg) {
        var sizeAttr = parseInt(existingSvg.getAttribute('width') || '', 10);
        var size = sizeAttr && sizeAttr >= 20 && sizeAttr <= 96 ? sizeAttr : 44;
        var img = document.createElement('img');
        img.src = matchedSpec.src;
        img.alt = matchedSpec.label;
        img.className = 'icon-90g-card';
        img.width = size;
        img.height = size;
        img.style.width = size + 'px';
        img.style.height = size + 'px';
        img.style.objectFit = 'contain';
        img.style.display = 'block';
        existingSvg.parentNode.replaceChild(img, existingSvg);
        card.setAttribute('data-90g-card-icon-ready', 'true');
      } else if (existingImg) {
        var curSrc = existingImg.getAttribute('src') || '';
        if (curSrc.indexOf('assets/icons/') !== 0) {
          existingImg.src = matchedSpec.src;
        }
        existingImg.alt = existingImg.alt || matchedSpec.label;
        existingImg.style.objectFit = 'contain';
        card.setAttribute('data-90g-card-icon-ready', 'true');
      }
    });
  }

  function bindThemeSelectors() {
    var controls = document.querySelectorAll('[data-theme], [data-90g-set-theme]');
    controls.forEach(function (ctrl) {
      if (ctrl.getAttribute('data-90g-theme-bound') === 'true') return;
      ctrl.setAttribute('data-90g-theme-bound', 'true');
      ctrl.addEventListener('click', function () {
        var key = ctrl.getAttribute('data-90g-set-theme') || ctrl.getAttribute('data-theme');
        if (key && VALID_THEMES.indexOf(key) !== -1) {
          apply90gTheme(key);
        }
      });
    });
  }

  function init() {
    apply90gTheme(read90gTheme());
    styleHeaderButtons();
    styleMenuCardIcons();
    mountEditablePricePanels();
    bindThemeSelectors();

    var rafId = null;
    var observer = new MutationObserver(function () {
      if (rafId) return;
      rafId = window.requestAnimationFrame(function () {
        rafId = null;
        styleHeaderButtons();
        styleMenuCardIcons();
        mountEditablePricePanels();
        bindThemeSelectors();
      });
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  apply90gTheme(read90gTheme());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();