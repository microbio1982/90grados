(function () {
  try {
    var allowed = ['ingenieria', 'albanileria', 'tablaroca', 'piso'];
    var saved = localStorage.getItem('90g_theme') || 'ingenieria';
    if (allowed.indexOf(saved) === -1) saved = 'ingenieria';
    document.documentElement.setAttribute('data-theme', saved);
    window.set90gTheme = function (theme) {
      if (allowed.indexOf(theme) === -1) theme = 'ingenieria';
      localStorage.setItem('90g_theme', theme);
      document.documentElement.setAttribute('data-theme', theme);
      document.querySelectorAll('[data-theme-btn]').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-theme-btn') === theme);
      });
    };
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'ingenieria');
  }
})();
