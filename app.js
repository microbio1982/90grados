if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}

function heron(a, b, c) {
  var s = (a + b + c) / 2;
  var t = s * (s - a) * (s - b) * (s - c);
  return t > 0 ? Math.sqrt(t) : 0;
}

function showView(id) {
  document.querySelectorAll('[data-view]').forEach(function (el) {
    el.classList.toggle('hidden', el.getAttribute('data-view') !== id);
  });
}

function calcPisoUI() {
  var f = Number(document.getElementById('p-frente').value) || 4;
  var fo = Number(document.getElementById('p-fondo').value) || f;
  var iz = Number(document.getElementById('p-izq').value) || 4;
  var de = Number(document.getElementById('p-der').value) || iz;
  var d1 = Number(document.getElementById('p-d1').value) || Math.hypot((f + fo) / 2, (iz + de) / 2);
  var d2 = Number(document.getElementById('p-d2').value) || d1;
  var area = heron(f, iz, d1) + heron(fo, de, d1) || ((f + fo) / 2) * ((iz + de) / 2);
  var diffCm = Math.abs(d1 - d2) * 100;
  var merma = diffCm <= 1.5 ? 8 : diffCm <= 4 ? 10 : diffCm <= 8 ? 13 : 16;
  var areaM = area * (1 + merma / 100);
  var m2Caja = Number(document.getElementById('p-m2caja').value) || 1.44;
  var cajas = Math.ceil(areaM / m2Caja);
  var adhe = Math.max(1, Math.ceil(areaM / 3.5));
  var boq = Math.max(1, Math.ceil(area / 12));
  var out = document.getElementById('p-result');
  out.innerHTML = '<strong>Área Herón:</strong> ' + area.toFixed(2) + ' m² · <strong>Δ Diagonal:</strong> ' +
    diffCm.toFixed(1) + ' cm · <strong>Merma:</strong> ' + merma + '%<br>' +
    '<strong>Total con merma:</strong> ' + areaM.toFixed(2) + ' m² · <strong>Cajas:</strong> ' + cajas +
    ' · <strong>Adhesivo:</strong> ' + adhe + ' bultos · <strong>Boquilla:</strong> ' + boq + ' bolsas';
}

function calcTablarocaUI() {
  var sys = document.getElementById('plaf-sistema').value;
  var l = Number(document.getElementById('t-largo').value) || 4;
  var a = Number(document.getElementById('t-ancho').value) || 3;
  var area = l * a;
  var hojas = Math.ceil((area * 1.1) / 2.98);
  var redimixPlaf = Math.max(1, Math.ceil(area / 55));
  var redimixMuro = Math.max(1, Math.ceil((area * 2) / 60));
  document.getElementById('t-result').innerHTML =
    '<strong>Sistema:</strong> ' + sys + ' · <strong>Área:</strong> ' + area.toFixed(2) + ' m²<br>' +
    '<strong>Hojas 1.22×2.44 (+10%):</strong> ' + hojas +
    ' · <strong>Redimix Plafón:</strong> ' + redimixPlaf + ' cubeta(s)' +
    ' · <strong>Redimix Muro 2 caras:</strong> ' + redimixMuro + ' cubeta(s)';
}

function onMatChange() {
  var val = document.getElementById('m-material').value;
  if (val.indexOf('imperm') === 0) {
    document.getElementById('m-area-mode').value = 'techo';
  }
  calcMurosUI();
}

function calcMurosUI() {
  var mode = document.getElementById('m-area-mode').value;
  var mat = document.getElementById('m-material').value;
  var l = Number(document.getElementById('m-largo').value) || 4;
  var a = Number(document.getElementById('m-ancho').value) || 3.5;
  var h = Number(document.getElementById('m-alto').value) || 2.6;
  var m2 = mode === 'muro' ? l * h : mode === 'cuarto' ? 2 * (l + a) * h + l * a : l * a;
  var res = '';
  if (mat === 'yeso') res = Math.ceil(m2 / 10) + ' bultos yeso 40 kg';
  else if (mat === 'mortero') res = Math.ceil(m2 / 6.5) + ' bultos mortero 50 kg';
  else if (mat === 'estuco') res = Math.ceil(m2 / 8) + ' sacos estuco 25 kg';
  else if (mat === 'pintura1') res = Math.ceil(m2 / 9) + ' L pintura (1 mano)';
  else if (mat === 'pintura2') res = Math.ceil((m2 * 2) / 9) + ' L pintura (2 manos)';
  else if (mat === 'imperm1') res = Math.ceil(m2 / 6) + ' L imperm. (1 mano)';
  else if (mat === 'imperm2') res = Math.ceil((m2 * 2) / 6) + ' L imperm. (2 manos)';
  else if (mat === 'imperm_malla') res = Math.ceil((m2 * 2) / 6) + ' L imperm. + ' + Math.ceil(m2 * 1.1) + ' m² malla';
  else res = Math.max(1, Math.ceil(m2 / 12)) + ' L cemento plástico';
  document.getElementById('m-result').innerHTML =
    '<strong>Superficie:</strong> ' + m2.toFixed(2) + ' m² · <strong>Material:</strong> ' + res;
}

window.addEventListener('DOMContentLoaded', function () {
  var t = localStorage.getItem('90g_theme') || 'ingenieria';
  if (window.set90gTheme) window.set90gTheme(t);
  calcPisoUI();
  calcTablarocaUI();
  calcMurosUI();
});
