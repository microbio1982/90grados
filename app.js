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

/* 90G_PATCH_PISO_START */
function __90gHeron(a, b, c) {
  const s = (a + b + c) / 2;
  const v = s * (s - a) * (s - b) * (s - c);
  return v > 0 && isFinite(v) ? Math.sqrt(v) : 0;
}

function __90gCalcPisoPreciso(L1, L2, A1, A2, d1, d2, formato) {
  const areaD1 = __90gHeron(L1, A1, d1) + __90gHeron(L2, A2, d1);
  const areaD2 = __90gHeron(L1, A2, d2) + __90gHeron(L2, A1, d2);
  const areaPromedio = areaD1 > 0 && areaD2 > 0
    ? (areaD1 + areaD2) / 2
    : (areaD1 || areaD2 || ((L1 + L2) / 2) * ((A1 + A2) / 2));
  const diffCm = Math.abs(d1 - d2) * 100;
  const mermaPct = diffCm <= 1.5 ? 8 : diffCm <= 4 ? 10 : diffCm <= 8 ? 13 : 16;
  const areaConMerma = areaPromedio * (1 + mermaPct / 100);
  const rendMap = { '33x33': 4.5, '45x45': 3.5, '60x60': 2.7, 'duela': 2.7 };
  const rendimiento = rendMap[formato] || 3.5;
  const bultos = Math.ceil(areaConMerma / rendimiento);
  const ladoL = (L1 + L2) / 2;
  const ladoA = (A1 + A2) / 2;
  const cosA = Math.max(-1, Math.min(1, (ladoL * ladoL + ladoA * ladoA - d1 * d1) / (2 * ladoL * ladoA)));
  const angRad = Math.acos(cosA);
  const desfaseCmPorMetro = Math.abs(Math.sin(angRad - Math.PI / 2) * 100);
  const direccion = diffCm <= 0.5 ? 'A escuadra' : (angRad * 180 / Math.PI) > 90 ? 'Abre' : 'Cierra';
  return { areaD1, areaD2, areaPromedio, diffCm, mermaPct, areaConMerma, rendimiento, bultos, desfaseCmPorMetro, direccion };
}
/* 90G_PATCH_PISO_END */

/* 90G_PATCH_TABLAROCA_START */
function __90gCalcTablarocaPreciso(sistema, largo, anchoOAltura, spots, lamparas) {
  const area = Math.max(0, Number(largo) || 0) * Math.max(0, Number(anchoOAltura) || 0);
  const nSpots = Math.max(0, parseInt(spots, 10) || 0);
  const nLamparas = Math.max(0, parseInt(lamparas, 10) || 0);
  const totalLum = nSpots + nLamparas;
  const sys = String(sistema || '').toLowerCase();
  if (sys.includes('retic') || sys.includes('61')) {
    const placas = Math.ceil((area * 1.08) / 0.372);
    const perimetro = 2 * ((Number(largo) || 0) + (Number(anchoOAltura) || 0));
    const anguloPerimetralMl = Math.ceil(perimetro * 1.05);
    const teePrincipal = Math.ceil((area * 0.85) / 3.66);
    const teeSecundaria = Math.ceil((area * 1.45) / 1.22);
    return { tipo: 'reticular', area, placas, anguloPerimetralMl, teePrincipal, teeSecundaria, spots: nSpots, lamparas: nLamparas, totalLum };
  }
  const esMuro = sys.includes('muro');
  const caras = esMuro ? 2 : 1;
  const hojas = Math.ceil((area * caras * 1.10) / (1.22 * 2.44));
  const redimix = Math.max(area > 0 ? 1 : 0, Math.ceil((area * caras) / (esMuro ? 60 : 55)));
  const cinta = Math.max(area > 0 ? 1 : 0, Math.ceil((area * caras * 1.5) / 76));
  const tornillos = Math.ceil(hojas * 38);
  return { tipo: esMuro ? 'placa_muro' : 'placa_plafon', area, hojas, redimix, cinta, tornillos, spots: nSpots, lamparas: nLamparas, totalLum };
}
/* 90G_PATCH_TABLAROCA_END */

/* 90G_PATCH_MUROS_START */
function __90gCalcMurosPreciso(areaBruta, descuentoVanos, manos, tipoMaterial) {
  const areaNeta = Math.max(0, (Number(areaBruta) || 0) - Math.max(0, Number(descuentoVanos) || 0));
  const nManos = Math.max(1, parseInt(manos, 10) || 1);
  if (tipoMaterial === 'yeso') return { areaNeta, cantidad: Math.ceil(areaNeta / 10), unidad: 'bultos' };
  if (tipoMaterial === 'mortero') return { areaNeta, cantidad: Math.ceil(areaNeta / 6.5), unidad: 'bultos' };
  if (tipoMaterial === 'estuco') return { areaNeta, cantidad: Math.ceil(areaNeta / 8), unidad: 'sacos' };
  if (tipoMaterial === 'pintura') return { areaNeta, cantidad: Number(((areaNeta * nManos) / 9).toFixed(2)), unidad: 'L' };
  if (String(tipoMaterial).startsWith('imperm')) {
    const litros = Number(((areaNeta * nManos) / 6).toFixed(2));
    const cubetas19L = Math.ceil(litros / 19);
    if (tipoMaterial === 'imperm_malla') {
      const mallaM2 = Number((areaNeta * 1.10).toFixed(2));
      const rollos100 = Math.ceil(mallaM2 / 100);
      return { areaNeta, cantidad: litros, unidad: 'L', cubetas19L, mallaM2, rollos100 };
    }
    return { areaNeta, cantidad: litros, unidad: 'L', cubetas19L };
  }
  return { areaNeta, cantidad: areaNeta, unidad: 'm²' };
}
/* 90G_PATCH_MUROS_END */
