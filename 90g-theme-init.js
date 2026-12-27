/* 90 Grados — Temas, fondos, botones superiores e íconos del menú principal */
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
      size: 34
    },
    {
      id: 'btn-open-tips',
      label: 'Consejos',
      src: 'assets/icons/1797819148850.png',
      size: 34
    },
    {
      id: 'btn-go-settings',
      label: 'Configuración',
      src: 'assets/icons/1797818066644_2.png',
      size: 34
    }
  ];
  var MENU_CARD_ICONS = [
    {
      id: 'piso',
      nav: 'view-piso',
      label: 'Descuadre y Colocación de Piso',
      src: 'assets/icons/1797816965377.png',
      patterns: ['descuadre', 'colocación de piso', 'colocacion de piso']
    },
    {
      id: 'plafon',
      nav: 'view-plafon',
      label: 'Falso Plafón y Tablaroca',
      src: 'assets/icons/1797816973587.png',
      patterns: ['falso plafón', 'falso plafon']
    },
    {
      id: 'especiales',
      nav: 'view-especiales',
      label: 'Trabajos Especiales',
      src: 'assets/icons/1797816999504.png',
      patterns: ['trabajos especiales', 'trabajos especializados']
    },
    {
      id: 'muros',
      nav: 'view-muros',
      label: 'm² de Muros, Boquillas y Columnas',
      src: 'assets/icons/1797816978772.png',
      patterns: ['m² de muros', 'm2 de muros', 'boquillas']
    },
    {
      id: 'historial',
      nav: 'view-historial',
      label: 'Historial y Reportes Membretados',
      src: 'assets/icons/1797816989801.png',
      patterns: ['historial', 'reportes membretados']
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

  // Compatibilidad con llamadas antiguas hacia precios-90g.js
  window.get90gPrecios = function (seccionId) {
    if (window.Precios90G && typeof window.Precios90G.get === 'function') {
      return window.Precios90G.get(seccionId);
    }
    return { material: 0, manoObra: 0 };
  };

  window.calcularTotal90g = function (seccionId, cantidad) {
    if (window.Precios90G && typeof window.Precios90G.calcularTotal === 'function') {
      return window.Precios90G.calcularTotal(seccionId, cantidad);
    }
    return { cantidad: Number(cantidad) || 0, material: 0, manoObra: 0, total: 0 };
  };

  function styleHeaderButtons() {
    HEADER_BUTTONS.forEach(function (spec) {
      var btn = document.getElementById(spec.id);
      if (!btn) return;
      if (btn.getAttribute('data-90g-header-ready') === 'true') return;
      btn.setAttribute('data-90g-header-ready', 'true');

      var img = btn.querySelector('img') || document.createElement('img');
      img.src = spec.src;
      img.alt = spec.label;
      img.className = 'header-icon-img';
      img.style.objectFit = 'contain';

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

  function styleMenuCardIcons() {
    var selector = [
      '.menu-card',
      '.home-card',
      '.tool-card',
      '.nav-card',
      'button[data-nav]',
      'button[data-view]',
      'button[data-target]',
      'button[data-module]'
    ].join(', ');

    var cards = document.querySelectorAll(selector);
    cards.forEach(function (card) {
      if (card.id === 'btn-open-ai' || card.id === 'btn-open-tips' || card.id === 'btn-go-settings') return;
      if (card.closest('.precios-seccion-90g')) return;
      var txt = (card.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!txt || txt.length > 180) return;

      var matchedSpec = null;
      var navTarget = card.getAttribute('data-nav') || card.getAttribute('data-view') || '';
      if (navTarget) {
        for (var j = 0; j < MENU_CARD_ICONS.length; j++) {
          if (MENU_CARD_ICONS[j].nav === navTarget) {
            matchedSpec = MENU_CARD_ICONS[j];
            break;
          }
        }
      }
      if (!matchedSpec) {
        for (var i = 0; i < MENU_CARD_ICONS.length; i++) {
          var spec = MENU_CARD_ICONS[i];
          if (spec.patterns.some(function (p) { return txt.indexOf(p) !== -1; })) {
            matchedSpec = spec;
            break;
          }
        }
      }
      if (!matchedSpec) return;

      var existingImg = card.querySelector('img');
      if (existingImg && existingImg.getAttribute('src') !== matchedSpec.src) {
        existingImg.src = matchedSpec.src;
        existingImg.alt = matchedSpec.label;
        existingImg.style.objectFit = 'contain';
      }
      card.setAttribute('data-90g-card-icon-ready', 'true');
    });
  }

  function removeLegacyPricePanels() {
    var olds = document.querySelectorAll('.panel-precios-90g');
    olds.forEach(function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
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
    removeLegacyPricePanels();
    styleHeaderButtons();
    styleMenuCardIcons();
    bindThemeSelectors();

    var rafId = null;
    var observer = new MutationObserver(function () {
      if (rafId) return;
      rafId = window.requestAnimationFrame(function () {
        rafId = null;
        removeLegacyPricePanels();
        styleHeaderButtons();
        styleMenuCardIcons();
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

/* 90G-BG-LAYER-GUARD */
(function(){
  function lockBgLayer(){
    var layers = document.querySelectorAll('.theme-bg-layer, .theme-bg-watermark, .bg-watermark');
    layers.forEach(function(el){
      el.style.position = 'fixed';
      el.style.inset = '0';
      el.style.width = '100%';
      el.style.height = '100%';
      el.style.zIndex = '0';
      el.style.pointerEvents = 'none';
      el.style.opacity = '0.11';
      el.style.overflow = 'hidden';
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', lockBgLayer);
  } else {
    lockBgLayer();
  }
})();
