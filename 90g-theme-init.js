/* 90 Grados — Inicializador de tema, orden de menú e íconos (no intrusivo)
 * Guarda y restaura el tema activo bajo localStorage["90g_theme"].
 * No altera fórmulas, cálculos, lógica, historial, presupuestos, PDF ni botones ocultos.
 */
(function () {
  'use strict';

  var STORAGE_KEY = '90g_theme';
  var VALID_THEMES = ['piso', 'tablaroca', 'albanileria', 'ingenieria'];
  var TOP_ICONS = [
  {
    "label": "Consejo",
    "src": "assets/icons/1797819148850.png",
    "patterns": [
      "consejo"
    ],
    "size": 32,
    "cls": "icon-90g icon-90g-top"
  },
  {
    "label": "Configuración",
    "src": "assets/icons/1797818066644_2.png",
    "patterns": [
      "configuración",
      "configuracion"
    ],
    "size": 32,
    "cls": "icon-90g icon-90g-top"
  }
];
  var MODULE_ICONS = [
  {
    "order": 1,
    "label": "Descuadre de Piso",
    "src": "assets/icons/1797816965377.png",
    "patterns": [
      "descuadre de piso",
      "descuadre"
    ],
    "size": 56,
    "cls": "icon-90g icon-90g-module"
  },
  {
    "order": 2,
    "label": "Plafón y Tablaroca",
    "src": "assets/icons/1797816973587.png",
    "patterns": [
      "plafón y tablaroca",
      "plafon y tablaroca",
      "tablaroca"
    ],
    "size": 56,
    "cls": "icon-90g icon-90g-module"
  },
  {
    "order": 3,
    "label": "M² Muros, Techos, Columnas y Boquillas",
    "src": "assets/icons/1797816978772.png",
    "patterns": [
      "muros, techos",
      "columnas y boquillas",
      "boquillas"
    ],
    "size": 56,
    "cls": "icon-90g icon-90g-module"
  },
  {
    "order": 4,
    "label": "Trabajos Especializados",
    "src": "assets/icons/1797816999504.png",
    "patterns": [
      "trabajos especializados",
      "especializados"
    ],
    "size": 56,
    "cls": "icon-90g icon-90g-module"
  },
  {
    "order": 5,
    "label": "Historial de Obra",
    "src": "assets/icons/1797816989801.png",
    "patterns": [
      "historial de obra",
      "historial"
    ],
    "size": 56,
    "cls": "icon-90g icon-90g-module"
  },
  {
    "order": 6,
    "label": "Chat de obra",
    "src": "assets/icons/1797818175892.png",
    "patterns": [
      "chat de obra"
    ],
    "size": 40,
    "cls": "icon-90g icon-90g-chat"
  }
];

  function apply90gTheme(theme) {
    var next = VALID_THEMES.indexOf(theme) !== -1 ? theme : 'piso';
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
    return 'piso';
  }

  window.set90gTheme = apply90gTheme;
  window.get90gTheme = read90gTheme;

  function normText(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function isProtectedLogo(el) {
    var img = el.tagName === 'IMG' ? el : null;
    if (!img) return false;
    var src = (img.getAttribute('src') || '').toLowerCase();
    return src.indexOf('icon-192.png') !== -1 || src.indexOf('icon-512.png') !== -1 || src.indexOf('logo') !== -1;
  }

  function replaceIconInside(el, spec) {
    if (el.getAttribute('data-90g-icon') === spec.src) return;
    el.setAttribute('data-90g-icon', spec.src);

    var iconNode = el.querySelector('[class*="icon"], [class*="emoji"], svg, img');
    if (iconNode && isProtectedLogo(iconNode)) return;

    var img = document.createElement('img');
    img.src = spec.src;
    img.alt = spec.label;
    img.width = spec.size;
    img.height = spec.size;
    img.className = spec.cls;
    img.style.objectFit = 'contain';

    if (iconNode && iconNode.parentNode) {
      iconNode.parentNode.replaceChild(img, iconNode);
    } else {
      // Quitar emojis iniciales en nodos de texto sin alterar etiquetas ni eventos
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      var firstText = walker.nextNode();
      if (firstText && firstText.nodeValue) {
        firstText.nodeValue = firstText.nodeValue.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\s]+/u, '');
      }
      el.insertBefore(img, el.firstChild);
    }
  }

  function findInteractiveCandidates() {
    return Array.prototype.slice.call(
      document.querySelectorAll('button, a, [role="button"], .menu-card, .module-card, .menu-item, .card')
    );
  }

  function applyIconsAndOrder() {
    var candidates = findInteractiveCandidates();
    var matchedModules = [];

    // 1. Botones superiores: Consejo y Configuración
    candidates.forEach(function (el) {
      var text = normText(el);
      if (!text || text.length > 40) return;
      TOP_ICONS.forEach(function (spec) {
        if (spec.patterns.some(function (p) { return text === p || text.indexOf(p) !== -1; })) {
          el.setAttribute('data-90g-top-btn', 'true');
          replaceIconInside(el, spec);
        }
      });
    });

    // 2. Módulos principales en orden exacto (Trabajos Especializados ANTES de Historial; Chat al último)
    candidates.forEach(function (el) {
      var text = normText(el);
      if (!text || text.length > 140) return;
      // Ocultar si existiera botón futuro reservado
      if (text.indexOf('cómo se vería') !== -1 || text.indexOf('como se veria') !== -1) {
        el.setAttribute('data-90g-reserved', 'como-se-veria');
        return;
      }
      for (var i = 0; i < MODULE_ICONS.length; i++) {
        var spec = MODULE_ICONS[i];
        var matched = spec.patterns.some(function (p) { return text.indexOf(p) !== -1; });
        if (matched) {
          el.setAttribute('data-90g-card', 'true');
          el.setAttribute('data-90g-order', String(spec.order));
          replaceIconInside(el, spec);
          matchedModules.push({ el: el, order: spec.order });
          break;
        }
      }
    });

    // Reordenamiento seguro solo entre hermanos del mismo contenedor padre (sin clonar nodos)
    var groups = new Map();
    matchedModules.forEach(function (item) {
      var parent = item.el.parentElement;
      if (!parent) return;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push(item);
    });

    groups.forEach(function (items, parent) {
      if (items.length < 2) return;
      var style = window.getComputedStyle(parent);
      var isFlexOrGrid = style.display.indexOf('flex') !== -1 || style.display.indexOf('grid') !== -1;
      items.sort(function (a, b) { return a.order - b.order; });
      if (isFlexOrGrid) {
        items.forEach(function (item) {
          item.el.style.order = String(item.order);
        });
      } else {
        items.forEach(function (item) {
          parent.appendChild(item.el);
        });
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

    var rafId = null;
    var observer = new MutationObserver(function () {
      if (rafId) return;
      rafId = window.requestAnimationFrame(function () {
        rafId = null;
        applyIconsAndOrder();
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
