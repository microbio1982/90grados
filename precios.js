/* =========================================================================
 * precios.js — Módulo de precios de referencia por estado (México),
 * verificación ligera condicional de actualizaciones y modal "Revisar Costos"
 * 100% offline-first (localStorage). Compatible con los 4 temas de 90 Grados.
 * Sin íconos PNG nuevos.
 * ========================================================================= */
(function (global) {
  'use strict';

  var STORAGE_DATA_KEY = '90g_precios_data_v1';
  var STORAGE_STATE_KEY = '90g_precios_estado_v1';
  var STORAGE_URL_KEY = '90g_precios_remote_url_v1';
  var STORAGE_META_KEY = '90g_precios_sync_meta_v1';

  // URL remota configurable para verificar actualizaciones JSON.
  // Si está vacía o no hay conexión, opera 100% con el respaldo local en localStorage.
  var DEFAULT_REMOTE_URL = "";
  var DEFAULT_STATE_ID = "CMX";

  var UNIDADES_PERMITIDAS = ["m²","pieza","caja","saco","bulto","litro","cubeta","rollo","metro lineal"];
  var CATALOGO_MATERIALES = [{"key":"loseta_piso","label":"Loseta / piso","unit":"m²","basePriceMXN":265,"detail":"Cerámico o porcelánico estándar"},{"key":"adhesivo","label":"Adhesivo","unit":"bulto","basePriceMXN":185,"detail":"Bulto 20 kg"},{"key":"zoclo","label":"Zoclo","unit":"metro lineal","basePriceMXN":95,"detail":"Cerámico / porcelánico"},{"key":"entortado","label":"Entortado","unit":"m²","basePriceMXN":145,"detail":"Mortero de nivelación"},{"key":"plafon_reticular","label":"Plafón reticular","unit":"m²","basePriceMXN":240,"detail":"Sistema modular y suspensión"},{"key":"hoja_tablaroca","label":"Hoja de tablaroca","unit":"pieza","basePriceMXN":215,"detail":"1.22 × 2.44 m (1/2\")"},{"key":"canal","label":"Canal","unit":"pieza","basePriceMXN":88,"detail":"Perfil metálico 3.05 m"},{"key":"poste","label":"Poste","unit":"pieza","basePriceMXN":105,"detail":"Perfil metálico 3.05 m"},{"key":"cinta","label":"Cinta","unit":"rollo","basePriceMXN":72,"detail":"Cinta de papel / refuerzo 75 m"},{"key":"pasta_redimix","label":"Pasta Redimix","unit":"cubeta","basePriceMXN":590,"detail":"Cubeta 28 kg"},{"key":"tornilleria","label":"Tornillería","unit":"caja","basePriceMXN":195,"detail":"Caja 1,000 pzas"},{"key":"yeso","label":"Yeso","unit":"bulto","basePriceMXN":138,"detail":"Bulto 40 kg"},{"key":"mortero_repello","label":"Mortero / repello","unit":"bulto","basePriceMXN":172,"detail":"Bulto 50 kg"},{"key":"estuco","label":"Estuco","unit":"bulto","basePriceMXN":210,"detail":"Bulto 40 kg"},{"key":"pintura_vinilica","label":"Pintura vinílica","unit":"cubeta","basePriceMXN":1180,"detail":"Cubeta 19 L"},{"key":"impermeabilizante","label":"Impermeabilizante","unit":"cubeta","basePriceMXN":1650,"detail":"Cubeta 19 L"},{"key":"esquineros","label":"Esquineros","unit":"pieza","basePriceMXN":64,"detail":"Perfil metálico 3.05 m"}];
  var ESTADOS_MX = [{"id":"AGU","name":"Aguascalientes","region":"Bajío","factor":0.96},{"id":"BCN","name":"Baja California","region":"Noroeste","factor":1.14},{"id":"BCS","name":"Baja California Sur","region":"Noroeste","factor":1.21},{"id":"CAM","name":"Campeche","region":"Sureste","factor":1.03},{"id":"CHP","name":"Chiapas","region":"Sur","factor":0.92},{"id":"CHH","name":"Chihuahua","region":"Norte","factor":1.07},{"id":"CMX","name":"Ciudad de México","region":"Centro","factor":1.08},{"id":"COA","name":"Coahuila","region":"Norte","factor":1.04},{"id":"COL","name":"Colima","region":"Occidente","factor":0.99},{"id":"DUR","name":"Durango","region":"Norte","factor":0.98},{"id":"MEX","name":"Estado de México","region":"Centro","factor":1.01},{"id":"GUA","name":"Guanajuato","region":"Bajío","factor":0.95},{"id":"GRO","name":"Guerrero","region":"Sur","factor":0.97},{"id":"HID","name":"Hidalgo","region":"Centro","factor":0.93},{"id":"JAL","name":"Jalisco","region":"Occidente","factor":1.03},{"id":"MIC","name":"Michoacán","region":"Occidente","factor":0.94},{"id":"MOR","name":"Morelos","region":"Centro","factor":0.98},{"id":"NAY","name":"Nayarit","region":"Occidente","factor":1.02},{"id":"NLE","name":"Nuevo León","region":"Noreste","factor":1.11},{"id":"OAX","name":"Oaxaca","region":"Sur","factor":0.93},{"id":"PUE","name":"Puebla","region":"Centro","factor":0.94},{"id":"QUE","name":"Querétaro","region":"Bajío","factor":1.02},{"id":"ROO","name":"Quintana Roo","region":"Sureste","factor":1.16},{"id":"SLP","name":"San Luis Potosí","region":"Bajío","factor":0.97},{"id":"SIN","name":"Sinaloa","region":"Noroeste","factor":1.04},{"id":"SON","name":"Sonora","region":"Noroeste","factor":1.09},{"id":"TAB","name":"Tabasco","region":"Sureste","factor":1.02},{"id":"TAM","name":"Tamaulipas","region":"Noreste","factor":1.01},{"id":"TLA","name":"Tlaxcala","region":"Centro","factor":0.91},{"id":"VER","name":"Veracruz","region":"Golfo","factor":0.96},{"id":"YUC","name":"Yucatán","region":"Sureste","factor":1.05},{"id":"ZAC","name":"Zacatecas","region":"Norte","factor":0.95}];
  var RESPALDO_LOCAL = {"version":"2026.12.1","updatedAt":"2026-12-20","currency":"MXN","note":"Precios de referencia locales aproximados por estado en México (MXN). Ajustables manualmente en Revisar Costos.","materials":{"loseta_piso":{"label":"Loseta / piso","unit":"m²","detail":"Cerámico o porcelánico estándar"},"adhesivo":{"label":"Adhesivo","unit":"bulto","detail":"Bulto 20 kg"},"zoclo":{"label":"Zoclo","unit":"metro lineal","detail":"Cerámico / porcelánico"},"entortado":{"label":"Entortado","unit":"m²","detail":"Mortero de nivelación"},"plafon_reticular":{"label":"Plafón reticular","unit":"m²","detail":"Sistema modular y suspensión"},"hoja_tablaroca":{"label":"Hoja de tablaroca","unit":"pieza","detail":"1.22 × 2.44 m (1/2\")"},"canal":{"label":"Canal","unit":"pieza","detail":"Perfil metálico 3.05 m"},"poste":{"label":"Poste","unit":"pieza","detail":"Perfil metálico 3.05 m"},"cinta":{"label":"Cinta","unit":"rollo","detail":"Cinta de papel / refuerzo 75 m"},"pasta_redimix":{"label":"Pasta Redimix","unit":"cubeta","detail":"Cubeta 28 kg"},"tornilleria":{"label":"Tornillería","unit":"caja","detail":"Caja 1,000 pzas"},"yeso":{"label":"Yeso","unit":"bulto","detail":"Bulto 40 kg"},"mortero_repello":{"label":"Mortero / repello","unit":"bulto","detail":"Bulto 50 kg"},"estuco":{"label":"Estuco","unit":"bulto","detail":"Bulto 40 kg"},"pintura_vinilica":{"label":"Pintura vinílica","unit":"cubeta","detail":"Cubeta 19 L"},"impermeabilizante":{"label":"Impermeabilizante","unit":"cubeta","detail":"Cubeta 19 L"},"esquineros":{"label":"Esquineros","unit":"pieza","detail":"Perfil metálico 3.05 m"}},"states":{"AGU":{"name":"Aguascalientes","region":"Bajío","prices":{"loseta_piso":254,"adhesivo":178,"zoclo":91,"entortado":139,"plafon_reticular":230,"hoja_tablaroca":206,"canal":84,"poste":101,"cinta":69,"pasta_redimix":570,"tornilleria":187,"yeso":132,"mortero_repello":165,"estuco":202,"pintura_vinilica":1130,"impermeabilizante":1580,"esquineros":61}},"BCN":{"name":"Baja California","region":"Noroeste","prices":{"loseta_piso":302,"adhesivo":211,"zoclo":108,"entortado":165,"plafon_reticular":274,"hoja_tablaroca":245,"canal":100,"poste":120,"cinta":82,"pasta_redimix":670,"tornilleria":222,"yeso":157,"mortero_repello":196,"estuco":239,"pintura_vinilica":1350,"impermeabilizante":1880,"esquineros":73}},"BCS":{"name":"Baja California Sur","region":"Noroeste","prices":{"loseta_piso":321,"adhesivo":224,"zoclo":115,"entortado":175,"plafon_reticular":290,"hoja_tablaroca":260,"canal":106,"poste":127,"cinta":87,"pasta_redimix":710,"tornilleria":236,"yeso":167,"mortero_repello":208,"estuco":254,"pintura_vinilica":1430,"impermeabilizante":2000,"esquineros":77}},"CAM":{"name":"Campeche","region":"Sureste","prices":{"loseta_piso":273,"adhesivo":191,"zoclo":98,"entortado":149,"plafon_reticular":247,"hoja_tablaroca":221,"canal":91,"poste":108,"cinta":74,"pasta_redimix":610,"tornilleria":201,"yeso":142,"mortero_repello":177,"estuco":216,"pintura_vinilica":1220,"impermeabilizante":1700,"esquineros":66}},"CHP":{"name":"Chiapas","region":"Sur","prices":{"loseta_piso":244,"adhesivo":170,"zoclo":87,"entortado":133,"plafon_reticular":221,"hoja_tablaroca":198,"canal":81,"poste":97,"cinta":66,"pasta_redimix":540,"tornilleria":179,"yeso":127,"mortero_repello":158,"estuco":193,"pintura_vinilica":1090,"impermeabilizante":1520,"esquineros":59}},"CHH":{"name":"Chihuahua","region":"Norte","prices":{"loseta_piso":284,"adhesivo":198,"zoclo":102,"entortado":155,"plafon_reticular":257,"hoja_tablaroca":230,"canal":94,"poste":112,"cinta":77,"pasta_redimix":630,"tornilleria":209,"yeso":148,"mortero_repello":184,"estuco":225,"pintura_vinilica":1260,"impermeabilizante":1770,"esquineros":68}},"CMX":{"name":"Ciudad de México","region":"Centro","prices":{"loseta_piso":286,"adhesivo":200,"zoclo":103,"entortado":157,"plafon_reticular":259,"hoja_tablaroca":232,"canal":95,"poste":113,"cinta":78,"pasta_redimix":640,"tornilleria":211,"yeso":149,"mortero_repello":186,"estuco":227,"pintura_vinilica":1270,"impermeabilizante":1780,"esquineros":69}},"COA":{"name":"Coahuila","region":"Norte","prices":{"loseta_piso":276,"adhesivo":192,"zoclo":99,"entortado":151,"plafon_reticular":250,"hoja_tablaroca":224,"canal":92,"poste":109,"cinta":75,"pasta_redimix":610,"tornilleria":203,"yeso":144,"mortero_repello":179,"estuco":218,"pintura_vinilica":1230,"impermeabilizante":1720,"esquineros":67}},"COL":{"name":"Colima","region":"Occidente","prices":{"loseta_piso":262,"adhesivo":183,"zoclo":94,"entortado":144,"plafon_reticular":238,"hoja_tablaroca":213,"canal":87,"poste":104,"cinta":71,"pasta_redimix":580,"tornilleria":193,"yeso":137,"mortero_repello":170,"estuco":208,"pintura_vinilica":1170,"impermeabilizante":1630,"esquineros":63}},"DUR":{"name":"Durango","region":"Norte","prices":{"loseta_piso":260,"adhesivo":181,"zoclo":93,"entortado":142,"plafon_reticular":235,"hoja_tablaroca":211,"canal":86,"poste":103,"cinta":71,"pasta_redimix":580,"tornilleria":191,"yeso":135,"mortero_repello":169,"estuco":206,"pintura_vinilica":1160,"impermeabilizante":1620,"esquineros":63}},"MEX":{"name":"Estado de México","region":"Centro","prices":{"loseta_piso":268,"adhesivo":187,"zoclo":96,"entortado":146,"plafon_reticular":242,"hoja_tablaroca":217,"canal":89,"poste":106,"cinta":73,"pasta_redimix":600,"tornilleria":197,"yeso":139,"mortero_repello":174,"estuco":212,"pintura_vinilica":1190,"impermeabilizante":1670,"esquineros":65}},"GUA":{"name":"Guanajuato","region":"Bajío","prices":{"loseta_piso":252,"adhesivo":176,"zoclo":90,"entortado":138,"plafon_reticular":228,"hoja_tablaroca":204,"canal":84,"poste":100,"cinta":68,"pasta_redimix":560,"tornilleria":185,"yeso":131,"mortero_repello":163,"estuco":200,"pintura_vinilica":1120,"impermeabilizante":1570,"esquineros":61}},"GRO":{"name":"Guerrero","region":"Sur","prices":{"loseta_piso":257,"adhesivo":179,"zoclo":92,"entortado":141,"plafon_reticular":233,"hoja_tablaroca":209,"canal":85,"poste":102,"cinta":70,"pasta_redimix":570,"tornilleria":189,"yeso":134,"mortero_repello":167,"estuco":204,"pintura_vinilica":1140,"impermeabilizante":1600,"esquineros":62}},"HID":{"name":"Hidalgo","region":"Centro","prices":{"loseta_piso":246,"adhesivo":172,"zoclo":88,"entortado":135,"plafon_reticular":223,"hoja_tablaroca":200,"canal":82,"poste":98,"cinta":67,"pasta_redimix":550,"tornilleria":181,"yeso":128,"mortero_repello":160,"estuco":195,"pintura_vinilica":1100,"impermeabilizante":1530,"esquineros":60}},"JAL":{"name":"Jalisco","region":"Occidente","prices":{"loseta_piso":273,"adhesivo":191,"zoclo":98,"entortado":149,"plafon_reticular":247,"hoja_tablaroca":221,"canal":91,"poste":108,"cinta":74,"pasta_redimix":610,"tornilleria":201,"yeso":142,"mortero_repello":177,"estuco":216,"pintura_vinilica":1220,"impermeabilizante":1700,"esquineros":66}},"MIC":{"name":"Michoacán","region":"Occidente","prices":{"loseta_piso":249,"adhesivo":174,"zoclo":89,"entortado":136,"plafon_reticular":226,"hoja_tablaroca":202,"canal":83,"poste":99,"cinta":68,"pasta_redimix":550,"tornilleria":183,"yeso":130,"mortero_repello":162,"estuco":197,"pintura_vinilica":1110,"impermeabilizante":1550,"esquineros":60}},"MOR":{"name":"Morelos","region":"Centro","prices":{"loseta_piso":260,"adhesivo":181,"zoclo":93,"entortado":142,"plafon_reticular":235,"hoja_tablaroca":211,"canal":86,"poste":103,"cinta":71,"pasta_redimix":580,"tornilleria":191,"yeso":135,"mortero_repello":169,"estuco":206,"pintura_vinilica":1160,"impermeabilizante":1620,"esquineros":63}},"NAY":{"name":"Nayarit","region":"Occidente","prices":{"loseta_piso":270,"adhesivo":189,"zoclo":97,"entortado":148,"plafon_reticular":245,"hoja_tablaroca":219,"canal":90,"poste":107,"cinta":73,"pasta_redimix":600,"tornilleria":199,"yeso":141,"mortero_repello":175,"estuco":214,"pintura_vinilica":1200,"impermeabilizante":1680,"esquineros":65}},"NLE":{"name":"Nuevo León","region":"Noreste","prices":{"loseta_piso":294,"adhesivo":205,"zoclo":105,"entortado":161,"plafon_reticular":266,"hoja_tablaroca":239,"canal":98,"poste":117,"cinta":80,"pasta_redimix":650,"tornilleria":216,"yeso":153,"mortero_repello":191,"estuco":233,"pintura_vinilica":1310,"impermeabilizante":1830,"esquineros":71}},"OAX":{"name":"Oaxaca","region":"Sur","prices":{"loseta_piso":246,"adhesivo":172,"zoclo":88,"entortado":135,"plafon_reticular":223,"hoja_tablaroca":200,"canal":82,"poste":98,"cinta":67,"pasta_redimix":550,"tornilleria":181,"yeso":128,"mortero_repello":160,"estuco":195,"pintura_vinilica":1100,"impermeabilizante":1530,"esquineros":60}},"PUE":{"name":"Puebla","region":"Centro","prices":{"loseta_piso":249,"adhesivo":174,"zoclo":89,"entortado":136,"plafon_reticular":226,"hoja_tablaroca":202,"canal":83,"poste":99,"cinta":68,"pasta_redimix":550,"tornilleria":183,"yeso":130,"mortero_repello":162,"estuco":197,"pintura_vinilica":1110,"impermeabilizante":1550,"esquineros":60}},"QUE":{"name":"Querétaro","region":"Bajío","prices":{"loseta_piso":270,"adhesivo":189,"zoclo":97,"entortado":148,"plafon_reticular":245,"hoja_tablaroca":219,"canal":90,"poste":107,"cinta":73,"pasta_redimix":600,"tornilleria":199,"yeso":141,"mortero_repello":175,"estuco":214,"pintura_vinilica":1200,"impermeabilizante":1680,"esquineros":65}},"ROO":{"name":"Quintana Roo","region":"Sureste","prices":{"loseta_piso":307,"adhesivo":215,"zoclo":110,"entortado":168,"plafon_reticular":278,"hoja_tablaroca":249,"canal":102,"poste":122,"cinta":84,"pasta_redimix":680,"tornilleria":226,"yeso":160,"mortero_repello":200,"estuco":244,"pintura_vinilica":1370,"impermeabilizante":1910,"esquineros":74}},"SLP":{"name":"San Luis Potosí","region":"Bajío","prices":{"loseta_piso":257,"adhesivo":179,"zoclo":92,"entortado":141,"plafon_reticular":233,"hoja_tablaroca":209,"canal":85,"poste":102,"cinta":70,"pasta_redimix":570,"tornilleria":189,"yeso":134,"mortero_repello":167,"estuco":204,"pintura_vinilica":1140,"impermeabilizante":1600,"esquineros":62}},"SIN":{"name":"Sinaloa","region":"Noroeste","prices":{"loseta_piso":276,"adhesivo":192,"zoclo":99,"entortado":151,"plafon_reticular":250,"hoja_tablaroca":224,"canal":92,"poste":109,"cinta":75,"pasta_redimix":610,"tornilleria":203,"yeso":144,"mortero_repello":179,"estuco":218,"pintura_vinilica":1230,"impermeabilizante":1720,"esquineros":67}},"SON":{"name":"Sonora","region":"Noroeste","prices":{"loseta_piso":289,"adhesivo":202,"zoclo":104,"entortado":158,"plafon_reticular":262,"hoja_tablaroca":234,"canal":96,"poste":114,"cinta":78,"pasta_redimix":640,"tornilleria":213,"yeso":150,"mortero_repello":187,"estuco":229,"pintura_vinilica":1290,"impermeabilizante":1800,"esquineros":70}},"TAB":{"name":"Tabasco","region":"Sureste","prices":{"loseta_piso":270,"adhesivo":189,"zoclo":97,"entortado":148,"plafon_reticular":245,"hoja_tablaroca":219,"canal":90,"poste":107,"cinta":73,"pasta_redimix":600,"tornilleria":199,"yeso":141,"mortero_repello":175,"estuco":214,"pintura_vinilica":1200,"impermeabilizante":1680,"esquineros":65}},"TAM":{"name":"Tamaulipas","region":"Noreste","prices":{"loseta_piso":268,"adhesivo":187,"zoclo":96,"entortado":146,"plafon_reticular":242,"hoja_tablaroca":217,"canal":89,"poste":106,"cinta":73,"pasta_redimix":600,"tornilleria":197,"yeso":139,"mortero_repello":174,"estuco":212,"pintura_vinilica":1190,"impermeabilizante":1670,"esquineros":65}},"TLA":{"name":"Tlaxcala","region":"Centro","prices":{"loseta_piso":241,"adhesivo":168,"zoclo":86,"entortado":132,"plafon_reticular":218,"hoja_tablaroca":196,"canal":80,"poste":96,"cinta":66,"pasta_redimix":540,"tornilleria":177,"yeso":126,"mortero_repello":157,"estuco":191,"pintura_vinilica":1070,"impermeabilizante":1500,"esquineros":58}},"VER":{"name":"Veracruz","region":"Golfo","prices":{"loseta_piso":254,"adhesivo":178,"zoclo":91,"entortado":139,"plafon_reticular":230,"hoja_tablaroca":206,"canal":84,"poste":101,"cinta":69,"pasta_redimix":570,"tornilleria":187,"yeso":132,"mortero_repello":165,"estuco":202,"pintura_vinilica":1130,"impermeabilizante":1580,"esquineros":61}},"YUC":{"name":"Yucatán","region":"Sureste","prices":{"loseta_piso":278,"adhesivo":194,"zoclo":100,"entortado":152,"plafon_reticular":252,"hoja_tablaroca":226,"canal":92,"poste":110,"cinta":76,"pasta_redimix":620,"tornilleria":205,"yeso":145,"mortero_repello":181,"estuco":221,"pintura_vinilica":1240,"impermeabilizante":1730,"esquineros":67}},"ZAC":{"name":"Zacatecas","region":"Norte","prices":{"loseta_piso":252,"adhesivo":176,"zoclo":90,"entortado":138,"plafon_reticular":228,"hoja_tablaroca":204,"canal":84,"poste":100,"cinta":68,"pasta_redimix":560,"tornilleria":185,"yeso":131,"mortero_repello":163,"estuco":200,"pintura_vinilica":1120,"impermeabilizante":1570,"esquineros":61}}}};

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function formatMXN(n) {
    var num = Number(n);
    if (!Number.isFinite(num)) num = 0;
    try {
      return num.toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    } catch (_) {
      return '$' + num.toFixed(2) + ' MXN';
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function compareVersions(a, b) {
    var pa = String(a || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var pb = String(b || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var va = pa[i] || 0;
      var vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }

  function detectaSubidaDeCostos(actual, nuevo) {
    if (!nuevo || !nuevo.states) return false;
    var actuales = (actual && actual.states) || {};
    var stateIds = Object.keys(nuevo.states);
    for (var i = 0; i < stateIds.length; i++) {
      var sid = stateIds[i];
      var nuevosPrecios = (nuevo.states[sid] && nuevo.states[sid].prices) || {};
      var viejosPrecios = (actuales[sid] && actuales[sid].prices) || {};
      var matKeys = Object.keys(nuevosPrecios);
      for (var j = 0; j < matKeys.length; j++) {
        var mk = matKeys[j];
        var np = Number(nuevosPrecios[mk]);
        var vp = Number(viejosPrecios[mk]);
        if (Number.isFinite(np) && (!Number.isFinite(vp) || np > vp)) {
          return true;
        }
      }
    }
    return false;
  }

  function guardarPreciosLocal(data) {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
    } catch (_) {
      /* ignore quota errors */
    }
  }

  function cargarPreciosLocal() {
    var stored = safeParse(localStorage.getItem(STORAGE_DATA_KEY), null);
    if (stored && stored.states && Object.keys(stored.states).length >= 32) {
      return stored;
    }
    guardarPreciosLocal(RESPALDO_LOCAL);
    return RESPALDO_LOCAL;
  }

  function obtenerUrlRemota() {
    var saved = localStorage.getItem(STORAGE_URL_KEY);
    return (saved != null && saved.trim() !== '') ? saved.trim() : DEFAULT_REMOTE_URL;
  }

  function configurarUrlRemota(url) {
    var clean = String(url || '').trim();
    try {
      if (clean) {
        localStorage.setItem(STORAGE_URL_KEY, clean);
      } else {
        localStorage.removeItem(STORAGE_URL_KEY);
      }
    } catch (_) {}
    return clean;
  }

  function obtenerEstadoSeleccionado() {
    var saved = localStorage.getItem(STORAGE_STATE_KEY);
    var data = cargarPreciosLocal();
    if (saved && data.states && data.states[saved]) return saved;
    return (data.states && data.states[DEFAULT_STATE_ID]) ? DEFAULT_STATE_ID : 'CMX';
  }

  function obtenerNombreEstado(estadoId) {
    var data = cargarPreciosLocal();
    var id = estadoId || obtenerEstadoSeleccionado();
    return (data.states && data.states[id] && data.states[id].name) || 'Ciudad de México';
  }

  function obtenerPreciosEstado(estadoId) {
    var data = cargarPreciosLocal();
    var id = estadoId || obtenerEstadoSeleccionado();
    var st = (data.states && data.states[id]) || (data.states && data.states.CMX);
    var out = {};
    for (var i = 0; i < CATALOGO_MATERIALES.length; i++) {
      var m = CATALOGO_MATERIALES[i];
      var price = st && st.prices ? Number(st.prices[m.key]) : m.basePriceMXN;
      out[m.key] = {
        key: m.key,
        label: m.label,
        unit: (data.materials && data.materials[m.key] && data.materials[m.key].unit) || m.unit,
        detail: (data.materials && data.materials[m.key] && data.materials[m.key].detail) || m.detail,
        price: Number.isFinite(price) ? price : m.basePriceMXN
      };
    }
    return out;
  }

  function emitirCambio(detalle) {
    try {
      global.dispatchEvent(new CustomEvent('precios90:actualizado', { detail: detalle }));
    } catch (_) {}
  }

  function sincronizarSelectoresUI() {
    var eid = obtenerEstadoSeleccionado();
    var data = cargarPreciosLocal();
    var meta = obtenerMetaSync();
    document.querySelectorAll('.g90-precios-select-sync').forEach(function (sel) {
      if (sel.value !== eid) sel.value = eid;
    });
    document.querySelectorAll('.g90-precios-status-sync').forEach(function (el) {
      el.textContent = 'v' + (data.version || '1.0') + ' · ' + (meta.message || 'Offline');
    });
  }

  function seleccionarEstado(estadoId) {
    var data = cargarPreciosLocal();
    if (!data.states || !data.states[estadoId]) return null;
    try {
      localStorage.setItem(STORAGE_STATE_KEY, estadoId);
    } catch (_) {}
    var precios = obtenerPreciosEstado(estadoId);
    var detalle = {
      estadoId: estadoId,
      estadoNombre: data.states[estadoId].name,
      version: data.version || '',
      precios: precios
    };
    sincronizarSelectoresUI();
    emitirCambio(detalle);
    return detalle;
  }

  function guardarMetaSync(meta) {
    try {
      localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
    } catch (_) {}
  }

  function obtenerMetaSync() {
    return safeParse(localStorage.getItem(STORAGE_META_KEY), {
      lastChecked: null,
      lastResult: 'local',
      message: 'Respaldo local offline'
    });
  }

  function fetchWithTimeout(url, opts, timeoutMs) {
    if (typeof AbortController === 'undefined') {
      return fetch(url, opts);
    }
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 6000);
    var merged = Object.assign({}, opts, { signal: ctrl.signal });
    return fetch(url, merged).finally(function () { clearTimeout(timer); });
  }

  // Verificación ligera:
  // 1) Usa HEAD para checar ETag / Last-Modified sin descargar JSON si nada cambió.
  // 2) Si descarga el JSON, solo sobrescribe localStorage si hay versión más nueva o alza de costos.
  async function verificarActualizacionRemota(urlOpcional) {
    var url = String(urlOpcional != null ? urlOpcional : obtenerUrlRemota()).trim();
    var actual = cargarPreciosLocal();

    if (!url) {
      var noUrlMeta = {
        lastChecked: new Date().toISOString(),
        lastResult: 'local',
        message: 'Sin URL remota · respaldo local activo'
      };
      guardarMetaSync(noUrlMeta);
      sincronizarSelectoresUI();
      return { updated: false, reason: 'no_url', version: actual.version, meta: noUrlMeta };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      var offMeta = {
        lastChecked: new Date().toISOString(),
        lastResult: 'offline',
        message: 'Sin conexión · operando 100% offline'
      };
      guardarMetaSync(offMeta);
      sincronizarSelectoresUI();
      return { updated: false, reason: 'offline', version: actual.version, meta: offMeta };
    }

    try {
      var prevMeta = obtenerMetaSync();
      try {
        var headRes = await fetchWithTimeout(url, { method: 'HEAD', cache: 'no-store' }, 4500);
        if (headRes && headRes.ok) {
          var etag = headRes.headers.get('ETag') || '';
          var lastMod = headRes.headers.get('Last-Modified') || '';
          if (
            (etag && prevMeta.etag && etag === prevMeta.etag) ||
            (!etag && lastMod && prevMeta.lastModified && lastMod === prevMeta.lastModified)
          ) {
            var unchangedHead = {
              lastChecked: new Date().toISOString(),
              lastResult: 'unchanged',
              etag: etag,
              lastModified: lastMod,
              message: 'Sin cambios (v' + actual.version + ')'
            };
            guardarMetaSync(unchangedHead);
            sincronizarSelectoresUI();
            return { updated: false, reason: 'unchanged_headers', version: actual.version, meta: unchangedHead };
          }
        }
      } catch (_) {
        // Si el servidor no permite HEAD por CORS, continuamos con GET ligero.
      }

      var getRes = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' }, 6500);
      if (!getRes || !getRes.ok) {
        throw new Error('HTTP ' + (getRes ? getRes.status : 'error'));
      }
      var nuevo = await getRes.json();
      if (!nuevo || !nuevo.states || typeof nuevo.states !== 'object') {
        throw new Error('JSON inválido');
      }

      var etagNew = getRes.headers.get('ETag') || '';
      var lastModNew = getRes.headers.get('Last-Modified') || '';
      var esVersionMasNueva = compareVersions(nuevo.version, actual.version) > 0;
      var haySubida = detectaSubidaDeCostos(actual, nuevo);

      if (esVersionMasNueva || haySubida) {
        guardarPreciosLocal(nuevo);
        var updatedMeta = {
          lastChecked: new Date().toISOString(),
          lastResult: 'updated',
          etag: etagNew,
          lastModified: lastModNew,
          message: 'Actualizado a v' + (nuevo.version || 'nueva')
        };
        guardarMetaSync(updatedMeta);
        sincronizarSelectoresUI();
        var eid = obtenerEstadoSeleccionado();
        emitirCambio({
          estadoId: eid,
          estadoNombre: obtenerNombreEstado(eid),
          version: nuevo.version,
          precios: obtenerPreciosEstado(eid),
          origen: 'remoto'
        });
        return {
          updated: true,
          reason: esVersionMasNueva ? 'newer_version' : 'price_increase',
          version: nuevo.version,
          meta: updatedMeta
        };
      }

      var sameMeta = {
        lastChecked: new Date().toISOString(),
        lastResult: 'unchanged',
        etag: etagNew,
        lastModified: lastModNew,
        message: 'Sin cambios ni alzas · conservando datos locales'
      };
      guardarMetaSync(sameMeta);
      sincronizarSelectoresUI();
      return { updated: false, reason: 'no_changes', version: actual.version, meta: sameMeta };
    } catch (_) {
      var errMeta = {
        lastChecked: new Date().toISOString(),
        lastResult: 'fallback',
        message: 'Respaldo local activo (offline o sin acceso)'
      };
      guardarMetaSync(errMeta);
      sincronizarSelectoresUI();
      return { updated: false, reason: 'error_fallback', version: actual.version, meta: errMeta };
    }
  }

  function renderizarSelectorEstado(contenedor, opts) {
    if (!contenedor) return;
    var options = opts || {};
    var actualId = obtenerEstadoSeleccionado();
    var data = cargarPreciosLocal();
    var meta = obtenerMetaSync();

    var stateOpts = ESTADOS_MX.map(function (st) {
      var sel = st.id === actualId ? ' selected' : '';
      return '<option value="' + escapeHtml(st.id) + '"' + sel + '>' + escapeHtml(st.name) + '</option>';
    }).join('');

    var selectId = options.selectId || ('g90-estado-select-' + Math.floor(Math.random() * 10000));
    contenedor.innerHTML =
      '<div class="g90-precios-bar">' +
        '<div class="g90-precios-field">' +
          '<label for="' + escapeHtml(selectId) + '">Estado de México (precios locales de referencia MXN)</label>' +
          '<select id="' + escapeHtml(selectId) + '" class="g90-precios-select g90-precios-select-sync">' + stateOpts + '</select>' +
        '</div>' +
        '<div class="g90-precios-actions">' +
          '<span class="g90-precios-status g90-precios-status-sync">v' +
            escapeHtml(data.version || '1.0') + ' · ' + escapeHtml(meta.message || 'Offline') +
          '</span>' +
          '<button type="button" class="btn btn-secondary small-btn g90-precios-sync-btn">Verificar precios</button>' +
        '</div>' +
      '</div>';

    var selEl = contenedor.querySelector('select');
    if (selEl) {
      selEl.addEventListener('change', function () {
        seleccionarEstado(selEl.value);
      });
    }
    var syncBtn = contenedor.querySelector('.g90-precios-sync-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', async function () {
        syncBtn.disabled = true;
        document.querySelectorAll('.g90-precios-status-sync').forEach(function (el) {
          el.textContent = 'Verificando cambios...';
        });
        await verificarActualizacionRemota();
        syncBtn.disabled = false;
      });
    }
  }

  function generarTablaReferenciaHtml(estadoId) {
    var precios = obtenerPreciosEstado(estadoId);
    var rows = CATALOGO_MATERIALES.map(function (m) {
      var p = precios[m.key];
      return '<tr>' +
        '<td>' + escapeHtml(m.label) + '</td>' +
        '<td>' + escapeHtml(p.unit) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;font-weight:700;">' + formatMXN(p.price) + '</td>' +
      '</tr>';
    }).join('');
    return '<table class="g90-ref-table"><thead><tr><th>Material</th><th>Unidad</th><th style="text-align:right;">Ref. MXN</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function generarHtmlHojaMembretada(resultado) {
    if (!resultado) return '';
    var rows = (resultado.materiales || []).map(function (it) {
      return '<tr>' +
        '<td>' + escapeHtml(it.nombre) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;">' + escapeHtml(it.cantidad) + ' ' + escapeHtml(it.unidad) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;">' + formatMXN(it.precioUnitario) + '</td>' +
        '<td style="text-align:right;font-variant-numeric:tabular-nums;font-weight:700;">' + formatMXN(it.subtotal) + '</td>' +
      '</tr>';
    }).join('');

    var moDesc = resultado.manoObra.modo === 'completo'
      ? 'Precio por trabajo completo'
      : (formatMXN(resultado.manoObra.tarifa) + ' por ' + resultado.manoObra.modo + ' × ' + resultado.manoObra.cantidad);

    return '<section class="g90-costos-membrete">' +
      '<h3>Desglose de Costos — ' + escapeHtml(resultado.estadoNombre) + '</h3>' +
      '<p class="g90-costos-sub">Modalidad de materiales: ' +
        (resultado.modoPrecios === 'referencia' ? 'Precios de referencia locales (MXN)' : 'Precios editados manualmente por el usuario (MXN)') +
      '</p>' +
      '<table class="g90-costos-table">' +
        '<thead><tr><th>Concepto</th><th style="text-align:right;">Cantidad</th><th style="text-align:right;">Costo unitario</th><th style="text-align:right;">Importe</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
        '<tfoot>' +
          '<tr><td colspan="3" style="text-align:right;">Subtotal de materiales</td><td style="text-align:right;font-variant-numeric:tabular-nums;">' + formatMXN(resultado.subtotalMateriales) + '</td></tr>' +
          '<tr><td colspan="3" style="text-align:right;">Subtotal de mano de obra (' + escapeHtml(moDesc) + ')</td><td style="text-align:right;font-variant-numeric:tabular-nums;">' + formatMXN(resultado.subtotalManoObra) + '</td></tr>' +
          '<tr class="g90-costos-total-row"><td colspan="3" style="text-align:right;"><strong>TOTAL GENERAL (MXN)</strong></td><td style="text-align:right;font-variant-numeric:tabular-nums;"><strong>' + formatMXN(resultado.totalGeneral) + '</strong></td></tr>' +
        '</tfoot>' +
      '</table>' +
    '</section>';
  }

  function generarTextoWhatsApp(resultado, encabezado) {
    if (!resultado) return '';
    var lineas = [];
    if (encabezado) lineas.push(encabezado);
    lineas.push('*DESGLOSE DE COSTOS — ' + (resultado.estadoNombre || 'México') + ' (MXN)*');
    lineas.push('Precios de materiales: ' + (resultado.modoPrecios === 'referencia' ? 'Referencia local' : 'Editados manualmente'));
    (resultado.materiales || []).forEach(function (it) {
      lineas.push('• ' + it.nombre + ': ' + it.cantidad + ' ' + it.unidad + ' × ' + formatMXN(it.precioUnitario) + ' = ' + formatMXN(it.subtotal));
    });
    lineas.push('Subtotal materiales: ' + formatMXN(resultado.subtotalMateriales));
    if (resultado.manoObra.modo === 'completo') {
      lineas.push('Mano de obra (trabajo completo): ' + formatMXN(resultado.subtotalManoObra));
    } else {
      lineas.push(
        'Mano de obra (' + resultado.manoObra.cantidad + ' ' + resultado.manoObra.modo +
        ' × ' + formatMXN(resultado.manoObra.tarifa) + '): ' + formatMXN(resultado.subtotalManoObra)
      );
    }
    lineas.push('*TOTAL GENERAL: ' + formatMXN(resultado.totalGeneral) + '*');
    return lineas.join('\n');
  }

  // Modal obligatorio "Revisar Costos" antes de generar cualquier presupuesto u hoja membretada.
  // Mano de Obra: NO sugiere ni precarga ningún precio; captura 100% manual obligatoria.
  function abrirRevisarCostos(config) {
    var cfg = config || {};
    var estadoId = cfg.estadoId || obtenerEstadoSeleccionado();
    var estadoNombre = obtenerNombreEstado(estadoId);
    var refPrecios = obtenerPreciosEstado(estadoId);

    var itemsBase = (cfg.items && cfg.items.length ? cfg.items : []).map(function (it, idx) {
      var ref = it.key && refPrecios[it.key] ? refPrecios[it.key] : null;
      var cant = Number(it.cantidad);
      if (!Number.isFinite(cant) || cant < 0) cant = 0;
      cant = Math.round(cant * 100) / 100;
      var unit = it.unidad || (ref ? ref.unit : 'pieza');
      var precioRef = ref ? ref.price : (Number(it.precioReferencia) || 0);
      return {
        id: idx,
        key: it.key || '',
        nombre: it.nombre || (ref ? ref.label : 'Material'),
        cantidad: cant,
        unidad: unit,
        precioReferencia: precioRef
      };
    });

    var cantidadMO = Number(cfg.cantidadManoObra || cfg.area || 0);
    if (!Number.isFinite(cantidadMO) || cantidadMO < 0) cantidadMO = 0;
    cantidadMO = Math.round(cantidadMO * 100) / 100;

    return new Promise(function (resolve) {
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-overlay g90-cost-overlay';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-label', 'Revisar Costos');

      var unitOpts = function (selected) {
        return UNIDADES_PERMITIDAS.map(function (u) {
          var s = u === selected ? ' selected' : '';
          return '<option value="' + escapeHtml(u) + '"' + s + '>' + escapeHtml(u) + '</option>';
        }).join('');
      };

      var rowsHtml = itemsBase.map(function (it) {
        return '<tr data-idx="' + it.id + '">' +
          '<td>' + escapeHtml(it.nombre) + '</td>' +
          '<td><input type="number" min="0" step="0.01" class="g90-in-cant" value="' + escapeHtml(it.cantidad) + '"></td>' +
          '<td><select class="g90-in-unit">' + unitOpts(it.unidad) + '</select></td>' +
          '<td><input type="number" min="0" step="0.01" class="g90-in-price" value="' + escapeHtml(it.precioReferencia) + '"></td>' +
          '<td class="g90-row-sub">' + formatMXN(it.cantidad * it.precioReferencia) + '</td>' +
        '</tr>';
      }).join('');

      backdrop.innerHTML =
        '<div class="modal-box modal-lg g90-modal-box">' +
          '<div class="modal-head">' +
            '<h3>Revisar Costos — ' + escapeHtml(cfg.titulo || cfg.modulo || 'Presupuesto') + '</h3>' +
            '<button type="button" class="modal-close-btn g90-cancel" aria-label="Cerrar">&times;</button>' +
          '</div>' +
          '<div class="g90-modal-body">' +
            '<div class="radio-cards">' +
              '<label class="radio-card">' +
                '<input type="radio" name="g90_modo_precios" value="referencia" checked>' +
                '<div><strong>Dejar precios de referencia</strong><small>Estado activo: ' + escapeHtml(estadoNombre) + ' (MXN)</small></div>' +
              '</label>' +
              '<label class="radio-card">' +
                '<input type="radio" name="g90_modo_precios" value="editar">' +
                '<div><strong>Editar costo de cada material</strong><small>Por m², pieza, caja, saco, bulto, litro, cubeta, rollo o metro lineal</small></div>' +
              '</label>' +
            '</div>' +
            '<div class="g90-table-scroll">' +
              '<table class="g90-mat-table">' +
                '<thead><tr><th>Material</th><th>Cant.</th><th>Unidad / porción</th><th>Costo unit. ($)</th><th style="text-align:right;">Subtotal</th></tr></thead>' +
                '<tbody>' + (rowsHtml || '<tr><td colspan="5">Sin materiales registrados en este cálculo.</td></tr>') + '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="g90-mo-box">' +
              '<h4>Mano de Obra (captura manual obligatoria)</h4>' +
              '<p class="small-note">La app no pone ni sugiere ningún precio de mano de obra. Captúralo manualmente para continuar.</p>' +
              '<div class="grid-3 mt-sm">' +
                '<label class="field"><span>Modalidad</span>' +
                  '<select id="g90-mo-modo">' +
                    '<option value="m²">Por m²</option>' +
                    '<option value="metro lineal">Por metro lineal</option>' +
                    '<option value="unidad">Por unidad</option>' +
                    '<option value="completo">Precio por trabajo completo</option>' +
                  '</select>' +
                '</label>' +
                '<label class="field" id="g90-mo-cant-wrap"><span>Cantidad</span>' +
                  '<input id="g90-mo-cant" type="number" min="0" step="0.01" value="' + escapeHtml(cantidadMO > 0 ? cantidadMO : '') + '" placeholder="Ej. 20">' +
                '</label>' +
                '<label class="field"><span id="g90-mo-tarifa-label">Costo manual por m² ($)</span>' +
                  '<input id="g90-mo-tarifa" type="number" min="0" step="0.01" value="" placeholder="Captura obligatoria">' +
                '</label>' +
              '</div>' +
            '</div>' +
            '<div class="g90-totals">' +
              '<div class="g90-totals-row"><span>Subtotal de materiales</span><strong id="g90-sub-mat">' + formatMXN(0) + '</strong></div>' +
              '<div class="g90-totals-row"><span>Subtotal de mano de obra</span><strong id="g90-sub-mo">' + formatMXN(0) + '</strong></div>' +
              '<div class="g90-totals-row g90-totals-final"><span>Total general (MXN)</span><strong id="g90-total-gen">' + formatMXN(0) + '</strong></div>' +
            '</div>' +
            '<div id="g90-modal-error" class="g90-modal-error"></div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-ghost g90-cancel">Cancelar</button>' +
              '<button type="button" class="btn btn-primary g90-confirm">Confirmar y continuar</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      document.body.appendChild(backdrop);

      var modeInputs = backdrop.querySelectorAll('input[name="g90_modo_precios"]');
      var moModo = backdrop.querySelector('#g90-mo-modo');
      var moCantWrap = backdrop.querySelector('#g90-mo-cant-wrap');
      var moCant = backdrop.querySelector('#g90-mo-cant');
      var moTarifa = backdrop.querySelector('#g90-mo-tarifa');
      var moTarifaLabel = backdrop.querySelector('#g90-mo-tarifa-label');
      var subMatEl = backdrop.querySelector('#g90-sub-mat');
      var subMoEl = backdrop.querySelector('#g90-sub-mo');
      var totalEl = backdrop.querySelector('#g90-total-gen');
      var errEl = backdrop.querySelector('#g90-modal-error');

      function getModoPrecios() {
        var checked = backdrop.querySelector('input[name="g90_modo_precios"]:checked');
        return checked ? checked.value : 'referencia';
      }

      function recalcular() {
        var modo = getModoPrecios();
        var subMat = 0;
        backdrop.querySelectorAll('tbody tr[data-idx]').forEach(function (tr) {
          var idx = parseInt(tr.getAttribute('data-idx'), 10);
          var base = itemsBase[idx];
          var cantEl = tr.querySelector('.g90-in-cant');
          var unitEl = tr.querySelector('.g90-in-unit');
          var priceEl = tr.querySelector('.g90-in-price');
          var subEl = tr.querySelector('.g90-row-sub');
          if (modo === 'referencia') {
            priceEl.value = base.precioReferencia;
            priceEl.disabled = true;
            unitEl.disabled = true;
          } else {
            priceEl.disabled = false;
            unitEl.disabled = false;
          }
          var c = parseFloat(cantEl.value);
          var p = parseFloat(priceEl.value);
          if (!Number.isFinite(c) || c < 0) c = 0;
          if (!Number.isFinite(p) || p < 0) p = 0;
          var sub = c * p;
          subMat += sub;
          if (subEl) subEl.textContent = formatMXN(sub);
        });

        var isCompleto = moModo.value === 'completo';
        moCantWrap.style.display = isCompleto ? 'none' : 'flex';
        moTarifaLabel.textContent = isCompleto
          ? 'Precio total mano de obra ($)'
          : ('Costo manual por ' + moModo.value + ' ($)');

        var tarifaRaw = String(moTarifa.value || '').trim();
        var tarifaVal = tarifaRaw === '' ? NaN : parseFloat(tarifaRaw);
        var cantMoVal = isCompleto ? 1 : (parseFloat(moCant.value) || 0);
        var subMo = Number.isFinite(tarifaVal) && tarifaVal >= 0
          ? (isCompleto ? tarifaVal : tarifaVal * cantMoVal)
          : 0;

        subMatEl.textContent = formatMXN(subMat);
        subMoEl.textContent = formatMXN(subMo);
        totalEl.textContent = formatMXN(subMat + subMo);
        return {
          subMat: subMat,
          subMo: subMo,
          isCompleto: isCompleto,
          tarifaRaw: tarifaRaw,
          tarifaVal: tarifaVal,
          cantMoVal: cantMoVal
        };
      }

      modeInputs.forEach(function (inp) { inp.addEventListener('change', recalcular); });
      backdrop.addEventListener('input', recalcular);
      moModo.addEventListener('change', recalcular);
      recalcular();

      function cerrar(val) {
        if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(val);
        if (val && typeof cfg.alConfirmar === 'function') cfg.alConfirmar(val);
      }

      backdrop.querySelectorAll('.g90-cancel').forEach(function (btn) {
        btn.addEventListener('click', function () { cerrar(null); });
      });

      backdrop.querySelector('.g90-confirm').addEventListener('click', function () {
        var calc = recalcular();
        if (calc.tarifaRaw === '' || !Number.isFinite(calc.tarifaVal) || calc.tarifaVal < 0) {
          errEl.textContent = 'Debes capturar manualmente el costo de mano de obra antes de continuar.';
          moTarifa.focus();
          return;
        }
        if (!calc.isCompleto && (!Number.isFinite(calc.cantMoVal) || calc.cantMoVal <= 0)) {
          errEl.textContent = 'Ingresa una cantidad mayor a cero para calcular la mano de obra.';
          moCant.focus();
          return;
        }
        errEl.textContent = '';

        var modo = getModoPrecios();
        var materialesFinal = [];
        backdrop.querySelectorAll('tbody tr[data-idx]').forEach(function (tr) {
          var idx = parseInt(tr.getAttribute('data-idx'), 10);
          var base = itemsBase[idx];
          var c = parseFloat(tr.querySelector('.g90-in-cant').value) || 0;
          var u = tr.querySelector('.g90-in-unit').value;
          var p = parseFloat(tr.querySelector('.g90-in-price').value) || 0;
          materialesFinal.push({
            key: base.key,
            nombre: base.nombre,
            cantidad: c,
            unidad: u,
            precioUnitario: p,
            subtotal: c * p
          });
        });

        var resultado = {
          modulo: cfg.modulo || '',
          titulo: cfg.titulo || '',
          estadoId: estadoId,
          estadoNombre: estadoNombre,
          modoPrecios: modo,
          materiales: materialesFinal,
          manoObra: {
            modo: moModo.value,
            cantidad: calc.isCompleto ? 1 : calc.cantMoVal,
            tarifa: calc.tarifaVal,
            subtotal: calc.subMo
          },
          subtotalMateriales: calc.subMat,
          subtotalManoObra: calc.subMo,
          totalGeneral: calc.subMat + calc.subMo,
          fecha: new Date().toISOString()
        };
        resultado.htmlMembrete = generarHtmlHojaMembretada(resultado);
        resultado.textoWhatsApp = generarTextoWhatsApp(resultado);
        cerrar(resultado);
      });
    });
  }

  global.Precios90 = {
    UNIDADES_PERMITIDAS: UNIDADES_PERMITIDAS,
    CATALOGO_MATERIALES: CATALOGO_MATERIALES,
    ESTADOS_MX: ESTADOS_MX,
    cargarPreciosLocal: cargarPreciosLocal,
    guardarPreciosLocal: guardarPreciosLocal,
    obtenerEstadoSeleccionado: obtenerEstadoSeleccionado,
    obtenerNombreEstado: obtenerNombreEstado,
    obtenerPreciosEstado: obtenerPreciosEstado,
    seleccionarEstado: seleccionarEstado,
    obtenerUrlRemota: obtenerUrlRemota,
    configurarUrlRemota: configurarUrlRemota,
    obtenerMetaSync: obtenerMetaSync,
    verificarActualizacionRemota: verificarActualizacionRemota,
    renderizarSelectorEstado: renderizarSelectorEstado,
    generarTablaReferenciaHtml: generarTablaReferenciaHtml,
    abrirRevisarCostos: abrirRevisarCostos,
    generarHtmlHojaMembretada: generarHtmlHojaMembretada,
    generarTextoWhatsApp: generarTextoWhatsApp,
    formatMXN: formatMXN
  };
})(typeof window !== 'undefined' ? window : globalThis);
