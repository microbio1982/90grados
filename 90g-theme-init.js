/* 90 Grados — Inicializador de tema, orden de menú e íconos PNG exactos */
(function () {
  'use strict';

  var STORAGE_KEY = '90g_theme';
  var VALID_THEMES = ['ingenieria', 'albanileria', 'tablaroca', 'piso'];

  var TOP_ICONS = [
    {
      selector: '#btn-open-ai',
      label: 'Chat en obra',
      src: 'assets/icons/1797818175892.png',
      size: 32,
      cls: 'icon-90g icon-90g-top'
    },
    {
      selector: '#btn-open-tips',
      label: 'Consejo',
      src: 'assets/icons/1797819148850.png',
      size: 32,
      cls: 'icon-90g icon-90g-top'
    },
    {
      selector: '#btn-go-settings',
      label: 'Configuración',
      src: 'assets/icons/1797818066644_2.png',
      size: 32,
      cls: 'icon-90g icon-90g-top'
    }
  ];

  var MODULE_ICONS = [
    {
      order: 1,
      selector: '.home-card[data-nav="view-piso"]',
      label: 'Descuadre y Colocación de Piso',
      src: 'assets/icons/1797816965377.png',
      size: 48,
      cls: 'icon-90g icon-90g-module'
    },
    {
      order: 2,
      selector: '.home-card[data-nav="view-plafon"]',
      label: 'Falso Plafón y Tablaroca',
      src: 'assets/icons/1797816973587.png',
      size: 48,
      cls: 'icon-90g icon-90g-module'
    },
    {
      order: 3,
      selector: '.home-card[data-nav="view-muros"]',
      label: 'm² de Muros, Boquillas y Columnas',
      src: 'assets/icons/1797816978772.png',
      size: 48,
      cls: 'icon-90g icon-90g-module'
    },
    {
      order: 4,
      selector: '.home-card[data-nav="view-especiales"]',
      label: 'Trabajos Especiales',
      src: 'assets/icons/1797816999504.png',
      size: 48,
      cls: 'icon-90g icon-90g-module'
    },
    {
      order: 5,
      selector: '.home-card[data-nav="view-historial"]',
      label: 'Historial y Reportes Membretados',
      src: 'assets/icons/1797816989801.png',
      size: 48,
      cls: 'icon-90g icon-90g-module'
    }
  ];

  function apply90gTheme(theme) {
    var next = VALID_THEMES.indexOf(theme) !== -1 ? theme : 'ingenieria';
    document.documentElement.setAttribute('data-90g-theme', next);
    if (document.body) {
      VALID_THEMES.forEach(function (t) {
        document.body.classList.remove('theme-' + t);
      });
      document.body.classList.add('theme-' + next);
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
    return 'ingenieria';
  }

  window.set90gTheme = apply90gTheme;
  window.get90gTheme = read90gTheme;

  function setButtonIcon(el, spec) {
    if (!el || el.getAttribute('data-90g-icon') === spec.src) return;
    el.setAttribute('data-90g-icon', spec.src);

    var img = document.createElement('img');
    img.src = spec.src;
    img.alt = spec.label;
    img.width = spec.size;
    img.height = spec.size;
    img.className = spec.cls;

    var iconWrap = el.querySelector('.home-icon');
    if (iconWrap) {
      iconWrap.innerHTML = '';
      iconWrap.appendChild(img);
      return;
    }

    var oldSvg = el.querySelector('svg');
    if (oldSvg && oldSvg.parentNode) {
      oldSvg.parentNode.replaceChild(img, oldSvg);
    } else {
      el.innerHTML = '';
      el.appendChild(img);
    }
  }

  function applyIconsAndOrder() {
    TOP_ICONS.forEach(function (spec) {
      var btn = document.querySelector(spec.selector);
      if (btn) {
        btn.setAttribute('data-90g-top-btn', 'true');
        setButtonIcon(btn, spec);
      }
    });

    MODULE_ICONS.forEach(function (spec) {
      var card = document.querySelector(spec.selector);
      if (card) {
        card.setAttribute('data-90g-card', 'true');
        card.setAttribute('data-90g-order', String(spec.order));
        setButtonIcon(card, spec);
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
    applyIconsAndOrder();
    bindThemeSelectors();
  }

  apply90gTheme(read90gTheme());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
