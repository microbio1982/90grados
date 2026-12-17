/* ============================================================================
   90 Grados — estudio.js | Imagina tu Espacio (Sección Única · Offline $0)
   - Homografía proyectiva de 4 esquinas (malla triangular 12×12)
   - Oclusión ambiental, adaptación de luz del cuarto y rescate soft-light
   - Pincel Protector con borde difuminado (lámparas, muebles, cortinas)
   - Modo Foto Rápida (1 área) y Cuarto Completo (multicapa + Imantar al Piso)
   - Catálogo completo procedural: 12 plafones, 10 muros, 10 barras, 10 TV,
     10 clósets, 30 pisos (10 interior / 10 exterior / 10 baños) y 16 pinturas
   - Exportación PNG membretada con icon-512.png y guardado en historial
   ============================================================================ */
(() => {
  'use strict';

  const LAYER_ORDER = ['pintura', 'muros_dec', 'pisos', 'plafones', 'closets', 'tv', 'barras'];

  const LAYER_LABELS = {
    plafones: 'Plafón',
    muros_dec: 'Muro Decor.',
    barras: 'Barra / Isla',
    tv: 'Centro TV',
    closets: 'Clóset',
    pisos: 'Piso',
    pintura: 'Pintura'
  };

  const CAT_TITLES = {
    plafones: 'Catálogo de Plafones Decorativos (12)',
    muros_dec: 'Muros Decorativos (10)',
    barras: 'Barras e Islas de Cocina (10)',
    tv: 'Centros de Entretenimiento TV (10)',
    closets: 'Clósets y Vestidores (10)',
    pintura: 'Paleta de Pintura (16)'
  };

  const CATALOG = {
    plafones: [
      { id: 'pl-01', name: 'Cajillo Perimetral LED', desc: 'Luz indirecta cálida', type: 'plafon', style: 'cajillo', color: '#ECEBE6', base: '#D6D3CB' },
      { id: 'pl-02', name: 'Isla Flotante Central', desc: 'Doble nivel foseado', type: 'plafon', style: 'isla', color: '#F2F0EB', base: '#CFCAC0' },
      { id: 'pl-03', name: 'Retícula Casetonada', desc: 'Cuadrícula arquitectónica', type: 'plafon', style: 'reticula', color: '#EAE8E2', base: '#C7C3B9' },
      { id: 'pl-04', name: 'Bóveda / Cañón Curvo', desc: 'Curva central iluminada', type: 'plafon', style: 'boveda', color: '#F3F1EC', base: '#C8C5BC' },
      { id: 'pl-05', name: 'Listones Nogal', desc: 'Plafón lineal cálido', type: 'plafon', style: 'listones', color: '#7D5435', base: '#1E2023' },
      { id: 'pl-06', name: 'Listones Roble Claro', desc: 'Acústico contemporáneo', type: 'plafon', style: 'listones', color: '#B08A60', base: '#252629' },
      { id: 'pl-07', name: 'Foseado en L', desc: 'Acento perimetral', type: 'plafon', style: 'cajillo_l', color: '#E9EBEE', base: '#CFD3D8' },
      { id: 'pl-08', name: 'Líneas LED Empotradas', desc: 'Canales de luz recta', type: 'plafon', style: 'lineas', color: '#F4F3F0', base: '#E0DDD6' },
      { id: 'pl-09', name: 'Doble Escalón Clásico', desc: 'Moldura de nivel', type: 'plafon', style: 'doble', color: '#F0EDE7', base: '#C9C4B9' },
      { id: 'pl-10', name: 'Cielo Grafito Spots', desc: 'Moderno contraste', type: 'plafon', style: 'spots', color: '#394048', base: '#282D34' },
      { id: 'pl-11', name: 'Casetón 61×61 Blanco', desc: 'Retícula modular limpia', type: 'plafon', style: 'modular', color: '#F1F2F4', base: '#CBD0D6' },
      { id: 'pl-12', name: 'Vigas Aparentes', desc: 'Estilo industrial cálido', type: 'plafon', style: 'vigas', color: '#6E472C', base: '#E6E3DC' }
    ],
    muros_dec: [
      { id: 'mu-01', name: 'Lambrín Nogal', desc: 'Listón vertical sombra', type: 'muro', style: 'lambrin', color: '#6B452C', gap: '#181716' },
      { id: 'mu-02', name: 'Lambrín Roble Claro', desc: 'Escandinavo cálido', type: 'muro', style: 'lambrin', color: '#B68F62', gap: '#2A2520' },
      { id: 'mu-03', name: 'Lambrín Antracita', desc: 'Panel carbón moderno', type: 'muro', style: 'lambrin', color: '#393E46', gap: '#15181C' },
      { id: 'mu-04', name: 'Fachaleta Piedra Gris', desc: 'Relieve rústico', type: 'muro', style: 'piedra', color: '#7D8288', gap: '#474A4E' },
      { id: 'mu-05', name: 'Fachaleta Arena', desc: 'Piedra cálida patio/sala', type: 'muro', style: 'piedra', color: '#C2B199', gap: '#8A7B67' },
      { id: 'mu-06', name: 'Mármol Calacatta', desc: 'Veta gris elegante', type: 'muro', style: 'marmol', color: '#EFECE6', vein: '#94948F' },
      { id: 'mu-07', name: 'Mármol Negro Gold', desc: 'Veta dorada sutil', type: 'muro', style: 'marmol', color: '#24272B', vein: '#C8A554' },
      { id: 'mu-08', name: 'Concreto Aparente', desc: 'Cimbra arquitectónica', type: 'muro', style: 'concreto', color: '#8A9096', gap: '#62676C' },
      { id: 'mu-09', name: 'Ladrillo Terracota', desc: 'Cuatrapeado clásico', type: 'muro', style: 'ladrillo', color: '#9D4F39', gap: '#625D56' },
      { id: 'mu-10', name: 'Ladrillo Blanco', desc: 'Loft contemporáneo', type: 'muro', style: 'ladrillo', color: '#DFDDD7', gap: '#B5B2AB' }
    ],
    barras: [
      { id: 'ba-01', name: 'Cuarzo Blanco + Listón', desc: 'Frente nogal + LED', type: 'mueble', style: 'barra', color: '#ECEAE4', accent: '#6B462D' },
      { id: 'ba-02', name: 'Isla Mármol Negro', desc: 'Veta dorada elegante', type: 'mueble', style: 'barra', color: '#262A2F', accent: '#C8A554', dark: true },
      { id: 'ba-03', name: 'Roble Natural', desc: 'Base carbón mate', type: 'mueble', style: 'barra', color: '#A87E55', accent: '#2D3238' },
      { id: 'ba-04', name: 'Granito Gris Oxford', desc: 'Cubierta robusta', type: 'mueble', style: 'barra', color: '#5A6169', accent: '#D8D4CC' },
      { id: 'ba-05', name: 'Concreto Pulido', desc: 'Estilo industrial', type: 'mueble', style: 'barra', color: '#8B9095', accent: '#2C2F33' },
      { id: 'ba-06', name: 'Terrazo Veneciano', desc: 'Acento retro moderno', type: 'mueble', style: 'barra', color: '#E3E0D8', accent: '#485952' },
      { id: 'ba-07', name: 'Blanco Minimal Mate', desc: 'Frente liso ranurado', type: 'mueble', style: 'barra', color: '#F0EEE9', accent: '#B8AFA1' },
      { id: 'ba-08', name: 'Nogal + Cubierta Gris', desc: 'Contraste cálido', type: 'mueble', style: 'barra', color: '#7D8287', accent: '#5D3D27' },
      { id: 'ba-09', name: 'Verde Salvia + Cuarzo', desc: 'Cocina contemporánea', type: 'mueble', style: 'barra', color: '#ECEAE4', accent: '#6C8478' },
      { id: 'ba-10', name: 'Azul Petróleo + Latón', desc: 'Isla protagonista', type: 'mueble', style: 'barra', color: '#E7E4DC', accent: '#254457' }
    ],
    tv: [
      { id: 'tv-01', name: 'Panel TV Lambrín Nogal', desc: 'Mueble flotante + LED', type: 'mueble', style: 'tv', color: '#6C472E', accent: '#D9D5CD' },
      { id: 'tv-02', name: 'Muro TV Mármol Blanco', desc: 'Repisa nogal cálida', type: 'mueble', style: 'tv', color: '#E9E7E1', accent: '#5A3D28', light: true },
      { id: 'tv-03', name: 'Panel Grafito Mate', desc: 'Contraste roble + LED', type: 'mueble', style: 'tv', color: '#333840', accent: '#B98F62' },
      { id: 'tv-04', name: 'TV Roble Escandinavo', desc: 'Líneas limpias claras', type: 'mueble', style: 'tv', color: '#B48E65', accent: '#ECEAE4' },
      { id: 'tv-05', name: 'TV Mármol Negro Gold', desc: 'Acabado lujo oscuro', type: 'mueble', style: 'tv', color: '#22252A', accent: '#C6A355' },
      { id: 'tv-06', name: 'TV Concreto Aparente', desc: 'Minimalismo urbano', type: 'mueble', style: 'tv', color: '#7E848A', accent: '#363A40' },
      { id: 'tv-07', name: 'TV Arena + Listones', desc: 'Base suspendida clara', type: 'mueble', style: 'tv', color: '#CFC2B0', accent: '#755033', light: true },
      { id: 'tv-08', name: 'TV Verde Olivo Mate', desc: 'Estante madera oscura', type: 'mueble', style: 'tv', color: '#58644D', accent: '#5B3E28' },
      { id: 'tv-09', name: 'TV Azul Humo', desc: 'Acabado satinado', type: 'mueble', style: 'tv', color: '#455A6B', accent: '#DDD8CE' },
      { id: 'tv-10', name: 'TV Piedra Clara LED', desc: 'Textura con foseado', type: 'mueble', style: 'tv', color: '#B9B3A8', accent: '#3F3A34', light: true }
    ],
    closets: [
      { id: 'cl-01', name: 'Nogal Minimal Piso-Techo', desc: 'Jaladeras negras', type: 'mueble', style: 'closet', color: '#6E4B32', accent: '#1F2328' },
      { id: 'cl-02', name: 'Arena Mate Aluminio', desc: 'Perfil negro fino', type: 'mueble', style: 'closet', color: '#C6BAA9', accent: '#23272D' },
      { id: 'cl-03', name: 'Blanco Satinado', desc: 'Limpio con acento latón', type: 'mueble', style: 'closet', color: '#ECEAE4', accent: '#C49A5B' },
      { id: 'cl-04', name: 'Roble Natural', desc: 'Puertas corredizas', type: 'mueble', style: 'closet', color: '#AE865B', accent: '#2C3036' },
      { id: 'cl-05', name: 'Grafito Mate', desc: 'Recámara contemporánea', type: 'mueble', style: 'closet', color: '#393E45', accent: '#9BA3AD' },
      { id: 'cl-06', name: 'Espejo Bronce + Marco', desc: 'Amplía el espacio', type: 'mueble', style: 'closet', color: '#8A837C', accent: '#22201E', mirror: true },
      { id: 'cl-07', name: 'Gris Taupe', desc: 'Suave y atemporal', type: 'mueble', style: 'closet', color: '#9D968E', accent: '#2B2D30' },
      { id: 'cl-08', name: 'Verde Salvia', desc: 'Tendencia residencial', type: 'mueble', style: 'closet', color: '#7D9287', accent: '#C29B61' },
      { id: 'cl-09', name: 'Fresno Oscuro', desc: 'Veta vertical elegante', type: 'mueble', style: 'closet', color: '#4B3C32', accent: '#B8945D' },
      { id: 'cl-10', name: 'Vestidor Abierto LED', desc: 'Entrepaños iluminados', type: 'mueble', style: 'closet_open', color: '#68472F', accent: '#FDE68A' }
    ],
    pisos: {
      interior: [
        { id: 'pi-01', name: 'Calacatta 60×60', desc: 'Porcelanato brillo', type: 'piso', color: '#ECEAE5', vein: '#9E9C97', gloss: 0.36, cols: 6, rows: 6 },
        { id: 'pi-02', name: 'Cemento Gris 60×60', desc: 'Acabado mate urbano', type: 'piso', color: '#9BA0A6', vein: '#797E84', gloss: 0.12, cols: 6, rows: 6 },
        { id: 'pi-03', name: 'Duela Roble 20×120', desc: 'Veta natural cálida', type: 'piso', color: '#A87E54', vein: '#6D4B2D', gloss: 0.18, cols: 3, rows: 10, plank: true },
        { id: 'pi-04', name: 'Duela Nogal 20×120', desc: 'Tono oscuro elegante', type: 'piso', color: '#6A4730', vein: '#3D2618', gloss: 0.22, cols: 3, rows: 10, plank: true },
        { id: 'pi-05', name: 'Travertino Arena 60×60', desc: 'Cálido residencial', type: 'piso', color: '#D7CBB8', vein: '#AF9C80', gloss: 0.24, cols: 6, rows: 6 },
        { id: 'pi-06', name: 'Mármol Crema Marfil', desc: 'Satinado clásico', type: 'piso', color: '#E3D7C3', vein: '#BDAE97', gloss: 0.30, cols: 6, rows: 6 },
        { id: 'pi-07', name: 'Grafito 60×120', desc: 'Gran formato moderno', type: 'piso', color: '#4B5056', vein: '#31353A', gloss: 0.20, cols: 4, rows: 6 },
        { id: 'pi-08', name: 'Duela Fresno Gris', desc: 'Madera fría nórdica', type: 'piso', color: '#A7A39C', vein: '#7A7670', gloss: 0.15, cols: 3, rows: 10, plank: true },
        { id: 'pi-09', name: 'Ivory Rectificado', desc: 'Limpio y luminoso', type: 'piso', color: '#F0EDE6', vein: '#CFC9BE', gloss: 0.28, cols: 5, rows: 5 },
        { id: 'pi-10', name: 'Espiga Roble Miel', desc: 'Parquet contemporáneo', type: 'piso', color: '#B48858', vein: '#7B5631', gloss: 0.20, cols: 4, rows: 8, plank: true }
      ],
      exterior: [
        { id: 'pe-01', name: 'Cantera Gris Antiderrap.', desc: 'Patio / cochera', type: 'piso', color: '#7D8083', vein: '#5B5E61', gloss: 0.05, cols: 7, rows: 7, rough: true },
        { id: 'pe-02', name: 'Barro Terracota 40×40', desc: 'Terraza / jardín', type: 'piso', color: '#B36746', vein: '#85462B', gloss: 0.06, cols: 8, rows: 8, rough: true },
        { id: 'pe-03', name: 'Basalto Antracita', desc: 'Exterior moderno', type: 'piso', color: '#4B5055', vein: '#32363A', gloss: 0.08, cols: 6, rows: 6, rough: true },
        { id: 'pe-04', name: 'Piedra Laja Arena', desc: 'Andador / fachada', type: 'piso', color: '#B8A890', vein: '#8C7C66', gloss: 0.04, cols: 6, rows: 7, rough: true },
        { id: 'pe-05', name: 'Adoquín Gris', desc: 'Cochera tráfico pesado', type: 'piso', color: '#6E7378', vein: '#4D5156', gloss: 0.04, cols: 8, rows: 8, rough: true, plank: true },
        { id: 'pe-06', name: 'Deck Madera Teca', desc: 'Alberca / pérgola', type: 'piso', color: '#8A5D3B', vein: '#593A22', gloss: 0.10, cols: 2, rows: 12, plank: true },
        { id: 'pe-07', name: 'Recinto Volcánico', desc: 'Textura porosa negra', type: 'piso', color: '#3F4347', vein: '#292C2F', gloss: 0.04, cols: 6, rows: 6, rough: true },
        { id: 'pe-08', name: 'Pizarra Óxido', desc: 'Tonos cobrizos mate', type: 'piso', color: '#7A5E52', vein: '#543F36', gloss: 0.07, cols: 6, rows: 6, rough: true },
        { id: 'pe-09', name: 'Concreto Estampado', desc: 'Sello piedra gris', type: 'piso', color: '#8C8F92', vein: '#676A6D', gloss: 0.08, cols: 5, rows: 5, rough: true },
        { id: 'pe-10', name: 'Cantera Crema', desc: 'Terraza cálida', type: 'piso', color: '#D2C4AC', vein: '#A99980', gloss: 0.06, cols: 6, rows: 6, rough: true }
      ],
      banos: [
        { id: 'pb-01', name: 'Terrazo Claro 60×60', desc: 'Regadera / lavabo', type: 'piso', color: '#DEDCD6', vein: '#8D8C87', gloss: 0.28, cols: 6, rows: 6, speckled: true },
        { id: 'pb-02', name: 'Mármol Gris Veteado', desc: 'Baño estilo spa', type: 'piso', color: '#BCC0C4', vein: '#7C8288', gloss: 0.32, cols: 6, rows: 6 },
        { id: 'pb-03', name: 'Mosaico Verde Agua', desc: 'Área húmeda', type: 'piso', color: '#86AFA5', vein: '#557E74', gloss: 0.30, cols: 9, rows: 9 },
        { id: 'pb-04', name: 'Porcelanato Arena Mate', desc: 'Antiderrapante suave', type: 'piso', color: '#CEC2B0', vein: '#A69884', gloss: 0.12, cols: 6, rows: 6 },
        { id: 'pb-05', name: 'Carrara Satinado', desc: 'Luminoso clásico', type: 'piso', color: '#EEF0F2', vein: '#A7AEB5', gloss: 0.30, cols: 6, rows: 6 },
        { id: 'pb-06', name: 'Azul Niebla Mosaico', desc: 'Fresco y limpio', type: 'piso', color: '#8FA9B8', vein: '#637C8C', gloss: 0.30, cols: 9, rows: 9 },
        { id: 'pb-07', name: 'Piedra Río Gris', desc: 'Piso regadera natural', type: 'piso', color: '#8A8E90', vein: '#595D60', gloss: 0.14, cols: 8, rows: 8, speckled: true },
        { id: 'pb-08', name: 'Duela Teca Humedad', desc: 'Cerámica tipo madera', type: 'piso', color: '#9D734F', vein: '#6B4C32', gloss: 0.14, cols: 3, rows: 10, plank: true },
        { id: 'pb-09', name: 'Negro Mate Hex/Cuad.', desc: 'Baño moderno industrial', type: 'piso', color: '#393E43', vein: '#222629', gloss: 0.10, cols: 8, rows: 8 },
        { id: 'pb-10', name: 'Blanco Metro Satin', desc: 'Fácil limpieza', type: 'piso', color: '#ECEEF0', vein: '#CBD0D6', gloss: 0.34, cols: 5, rows: 9, plank: true }
      ]
    },
    pintura: [
      { id: 'pt-01', name: 'Blanco Cálido', desc: 'Luminoso suave', type: 'pintura', color: '#F2EEE6' },
      { id: 'pt-02', name: 'Blanco Ostión', desc: 'Neutro limpio', type: 'pintura', color: '#EAE5DB' },
      { id: 'pt-03', name: 'Arena Suave', desc: 'Cálido sala', type: 'pintura', color: '#D7C8B5' },
      { id: 'pt-04', name: 'Taupe Piedra', desc: 'Elegante neutro', type: 'pintura', color: '#B4A79A' },
      { id: 'pt-05', name: 'Gris Perla', desc: 'Moderno claro', type: 'pintura', color: '#CFD3D6' },
      { id: 'pt-06', name: 'Gris Nube', desc: 'Equilibrado mate', type: 'pintura', color: '#B1B7BC' },
      { id: 'pt-07', name: 'Gris Oxford', desc: 'Muro acento', type: 'pintura', color: '#586068' },
      { id: 'pt-08', name: 'Grafito Mate', desc: 'Contraste firme', type: 'pintura', color: '#3E454D' },
      { id: 'pt-09', name: 'Verde Salvia', desc: 'Relajante natural', type: 'pintura', color: '#8FA89B' },
      { id: 'pt-10', name: 'Verde Olivo', desc: 'Sofisticado cálido', type: 'pintura', color: '#6A7658' },
      { id: 'pt-11', name: 'Azul Humo', desc: 'Recámara / estudio', type: 'pintura', color: '#6E8596' },
      { id: 'pt-12', name: 'Azul Petróleo', desc: 'Acento profundo', type: 'pintura', color: '#2F4F61' },
      { id: 'pt-13', name: 'Terracota', desc: 'Tierra artesanal', type: 'pintura', color: '#B86E52' },
      { id: 'pt-14', name: 'Mostaza Suave', desc: 'Energía cálida', type: 'pintura', color: '#C99B4E' },
      { id: 'pt-15', name: 'Rosa Arcilla', desc: 'Acogedor sutil', type: 'pintura', color: '#C69D93' },
      { id: 'pt-16', name: 'Carbón Suave', desc: 'TV / estudio cine', type: 'pintura', color: '#2D3136' }
    ]
  };

  const DEFAULT_QUADS = {
    pisos: [{ x: 0.08, y: 0.64 }, { x: 0.92, y: 0.64 }, { x: 0.99, y: 0.98 }, { x: 0.01, y: 0.98 }],
    plafones: [{ x: 0.03, y: 0.02 }, { x: 0.97, y: 0.02 }, { x: 0.85, y: 0.30 }, { x: 0.15, y: 0.30 }],
    muros_dec: [{ x: 0.16, y: 0.24 }, { x: 0.84, y: 0.24 }, { x: 0.85, y: 0.66 }, { x: 0.15, y: 0.66 }],
    pintura: [{ x: 0.16, y: 0.24 }, { x: 0.84, y: 0.24 }, { x: 0.85, y: 0.66 }, { x: 0.15, y: 0.66 }],
    barras: [{ x: 0.28, y: 0.56 }, { x: 0.72, y: 0.56 }, { x: 0.75, y: 0.84 }, { x: 0.25, y: 0.84 }],
    tv: [{ x: 0.26, y: 0.28 }, { x: 0.74, y: 0.28 }, { x: 0.74, y: 0.66 }, { x: 0.26, y: 0.66 }],
    closets: [{ x: 0.22, y: 0.22 }, { x: 0.78, y: 0.22 }, { x: 0.78, y: 0.68 }, { x: 0.22, y: 0.68 }]
  };

  const st = {
    inited: false,
    mode: 'single',
    cat: 'plafones',
    pisoSub: 'interior',
    activeLayer: 'plafones',
    bgImg: null,
    logoImg: null,
    customTileImg: null,
    compareOn: false,
    compareX: 0.5,
    brushOn: false,
    brushSize: 28,
    brushMode: 'protect',
    layers: {},
    drag: null,
    maskCanvas: document.createElement('canvas'),
    fxCanvas: document.createElement('canvas'),
    texCache: new Map(),
    thumbCache: new Map(),
    roomAvgLum: 0.62
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cloneQuad = (q) => q.map((p) => ({ x: p.x, y: p.y }));
  const esc = (s) => (window.App90G && window.App90G.esc ? window.App90G.esc(s) : String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const toast = (m) => { if (window.App90G && window.App90G.toast) window.App90G.toast(m); };

  function loadImg(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
  }

  function makeDemoRoom() {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 820;
    const x = c.getContext('2d');

    // Muro fondo
    const wg = x.createLinearGradient(0, 180, 0, 560);
    wg.addColorStop(0, '#D7D2C8');
    wg.addColorStop(1, '#BEB7AA');
    x.fillStyle = wg;
    x.fillRect(0, 0, 1200, 820);

    // Techo
    const cg = x.createLinearGradient(0, 0, 0, 230);
    cg.addColorStop(0, '#EAE6DE');
    cg.addColorStop(1, '#CFC9BF');
    x.fillStyle = cg;
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(1200, 0); x.lineTo(1010, 218); x.lineTo(190, 218);
    x.closePath();
    x.fill();

    // Muro izquierdo
    x.fillStyle = '#CAC3B6';
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(190, 218); x.lineTo(190, 558); x.lineTo(0, 820);
    x.closePath();
    x.fill();

    // Muro derecho
    x.fillStyle = '#B8B0A2';
    x.beginPath();
    x.moveTo(1200, 0); x.lineTo(1010, 218); x.lineTo(1010, 558); x.lineTo(1200, 820);
    x.closePath();
    x.fill();

    // Piso base
    const fg = x.createLinearGradient(0, 558, 0, 820);
    fg.addColorStop(0, '#A19A8E');
    fg.addColorStop(1, '#797266');
    x.fillStyle = fg;
    x.beginPath();
    x.moveTo(190, 558); x.lineTo(1010, 558); x.lineTo(1200, 820); x.lineTo(0, 820);
    x.closePath();
    x.fill();

    // Zoclo discreto
    x.strokeStyle = 'rgba(0,0,0,0.22)';
    x.lineWidth = 4;
    x.beginPath(); x.moveTo(190, 558); x.lineTo(1010, 558); x.stroke();

    // Ventana lateral con luz natural
    x.fillStyle = '#DCEBF4';
    x.beginPath();
    x.moveTo(28, 224); x.lineTo(155, 278); x.lineTo(155, 502); x.lineTo(28, 566);
    x.closePath();
    x.fill();
    x.strokeStyle = '#6B655B';
    x.lineWidth = 6;
    x.stroke();

    const sun = x.createRadialGradient(210, 625, 35, 390, 660, 490);
    sun.addColorStop(0, 'rgba(255,248,230,0.44)');
    sun.addColorStop(1, 'rgba(255,248,230,0)');
    x.fillStyle = sun;
    x.fillRect(0, 210, 920, 610);

    // Lámpara colgante para probar el Pincel Protector
    x.strokeStyle = '#2F3338';
    x.lineWidth = 4;
    x.beginPath(); x.moveTo(600, 0); x.lineTo(600, 128); x.stroke();
    x.fillStyle = '#E4BE74';
    x.beginPath(); x.ellipse(600, 138, 48, 18, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#FFF5D6';
    x.beginPath(); x.ellipse(600, 146, 32, 8, 0, 0, Math.PI * 2); x.fill();

    // Sillón de prueba
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.beginPath(); x.ellipse(600, 615, 240, 22, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4B5563';
    x.fillRect(390, 514, 420, 96);
    x.fillStyle = '#374151';
    x.fillRect(370, 540, 460, 74);

    return loadImg(c.toDataURL('image/jpeg', 0.92));
  }

  function computeAvgLum(img) {
    const t = document.createElement('canvas');
    t.width = 48; t.height = 48;
    const x = t.getContext('2d');
    x.drawImage(img, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    }
    st.roomAvgLum = clamp(sum / (48 * 48), 0.25, 0.92);
  }

  function resetMask(w, h) {
    st.maskCanvas.width = w || 1100;
    st.maskCanvas.height = h || 750;
    st.maskCanvas.getContext('2d').clearRect(0, 0, st.maskCanvas.width, st.maskCanvas.height);
  }

  function ensureLayer(key) {
    if (!st.layers[key]) {
      st.layers[key] = {
        item: null,
        quad: cloneQuad(DEFAULT_QUADS[key] || DEFAULT_QUADS.muros_dec),
        opacity: key === 'pintura' ? 0.72 : 0.95,
        scale: 1.0,
        shadow: 0.45,
        ledGlow: 0.55,
        ledColor: '#FDE68A',
        groutColor: '#3B4148'
      };
    }
    return st.layers[key];
  }

  function solveHomography(src, dst) {
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i++) {
      const sx = src[i].x, sy = src[i].y, dx = dst[i].x, dy = dst[i].y;
      A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]); b.push(dx);
      A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]); b.push(dy);
    }
    const n = 8;
    for (let i = 0; i < n; i++) {
      let max = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[max][i])) max = r;
      [A[i], A[max]] = [A[max], A[i]];
      [b[i], b[max]] = [b[max], b[i]];
      const piv = A[i][i] || 1e-12;
      for (let c = i; c < n; c++) A[i][c] /= piv;
      b[i] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === i) continue;
        const f = A[r][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    return (u, v) => {
      const w = b[6] * u + b[7] * v + 1;
      return { x: (b[0] * u + b[1] * v + b[2]) / w, y: (b[3] * u + b[4] * v + b[5]) / w };
    };
  }

  function drawTri(ctx, img, s0, s1, s2, d0, d1, d2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(d0.x, d0.y); ctx.lineTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y);
    ctx.closePath();
    ctx.clip();
    const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
    if (Math.abs(denom) > 1e-5) {
      const m11 = (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) / denom;
      const m12 = (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) / denom;
      const m21 = (d0.x * (s2.x - s1.x) + d1.x * (s0.x - s2.x) + d2.x * (s1.x - s0.x)) / denom;
      const m22 = (d0.y * (s2.x - s1.x) + d1.y * (s0.x - s2.x) + d2.y * (s1.x - s0.x)) / denom;
      const dx = (d0.x * (s1.x * s2.y - s2.x * s1.y) + d1.x * (s2.x * s0.y - s0.x * s2.y) + d2.x * (s0.x * s1.y - s1.x * s0.y)) / denom;
      const dy = (d0.y * (s1.x * s2.y - s2.x * s1.y) + d1.y * (s2.x * s0.y - s0.x * s2.y) + d2.y * (s0.x * s1.y - s1.x * s0.y)) / denom;
      ctx.transform(m11, m12, m21, m22, dx, dy);
      ctx.drawImage(img, 0, 0);
    }
    ctx.restore();
  }

  function warpTexture(ctx, tex, quadPx, segs = 12) {
    const W = tex.width, H = tex.height;
    const map = solveHomography([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], quadPx);
    for (let j = 0; j < segs; j++) {
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs, u1 = (i + 1) / segs, v0 = j / segs, v1 = (j + 1) / segs;
        const p00 = map(u0, v0), p10 = map(u1, v0), p11 = map(u1, v1), p01 = map(u0, v1);
        const s00 = { x: u0 * W, y: v0 * H }, s10 = { x: u1 * W, y: v0 * H }, s11 = { x: u1 * W, y: v1 * H }, s01 = { x: u0 * W, y: v1 * H };
        drawTri(ctx, tex, s00, s10, s11, p00, p10, p11);
        drawTri(ctx, tex, s00, s11, s01, p00, p11, p01);
      }
    }
  }

  function buildProceduralTexture(item, layer, W = 720, H = 540) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const sc = layer ? layer.scale : 1;
    const ledColor = layer ? layer.ledColor : '#FDE68A';
    const ledGlow = layer ? layer.ledGlow : 0.55;
    const groutColor = layer ? layer.groutColor : '#3B4148';

    // Pintura
    if (item.type === 'pintura') {
      x.fillStyle = item.color;
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < Math.min(3500, Math.round(W * H * 0.008)); i++) {
        x.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
        x.fillRect(Math.random() * W, Math.random() * H, 2, 2);
      }
      return c;
    }

    // Pisos
    if (item.type === 'piso') {
      if (st.customTileImg && item.id === 'custom-tile') {
        const cols = Math.max(2, Math.round(5 * sc));
        const rows = Math.max(2, Math.round(4 * sc));
        const tw = W / cols, th = H / rows;
        x.fillStyle = groutColor;
        x.fillRect(0, 0, W, H);
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            x.drawImage(st.customTileImg, col * tw + 2, r * th + 2, tw - 4, th - 4);
          }
        }
        return c;
      }

      const cols = Math.max(2, Math.round((item.cols || 6) * sc));
      const rows = Math.max(2, Math.round((item.rows || 6) * sc));
      const tw = W / cols, th = H / rows;
      x.fillStyle = groutColor;
      x.fillRect(0, 0, W, H);
      const gap = item.rough ? 3 : 2;

      for (let r = 0; r < rows; r++) {
        const off = item.plank ? (r % 2) * (tw * 0.48) : 0;
        for (let col = -1; col <= cols; col++) {
          const px = col * tw + off + gap, py = r * th + gap, pw = tw - gap * 2, ph = th - gap * 2;
          x.fillStyle = item.color;
          x.fillRect(px, py, pw, ph);
          x.fillStyle = `rgba(0,0,0,${((r * 7 + (col + 3) * 13) % 5) * 0.018})`;
          x.fillRect(px, py, pw, ph);

          if (item.speckled) {
            for (let s = 0; s < 14; s++) {
              const sx = px + (((r * 31 + col * 17 + s * 29) % 100) / 100) * pw;
              const sy = py + (((r * 19 + col * 23 + s * 13) % 100) / 100) * ph;
              x.fillStyle = s % 2 ? (item.vein || '#666') : 'rgba(255,255,255,0.45)';
              x.fillRect(sx, sy, 3, 3);
            }
          } else {
            x.strokeStyle = item.vein || 'rgba(0,0,0,0.14)';
            x.globalAlpha = item.plank ? 0.30 : 0.24;
            x.lineWidth = item.plank ? 1.4 : 1.8;
            for (let v = 0; v < 4; v++) {
              x.beginPath();
              if (item.plank) {
                const yy = py + (ph / 5) * (v + 1);
                x.moveTo(px, yy);
                x.bezierCurveTo(px + pw * 0.35, yy + 3, px + pw * 0.65, yy - 3, px + pw, yy);
              } else {
                const sx = px + ((v + 0.5) * pw) / 4;
                x.moveTo(sx, py);
                x.bezierCurveTo(px + pw * 0.4, py + ph * 0.35, px + pw * 0.6, py + ph * 0.7, px + pw - (v * pw) / 5, py + ph);
              }
              x.stroke();
            }
            x.globalAlpha = 1;
          }

          if (item.gloss > 0.1) {
            const gl = x.createLinearGradient(px, py, px + pw, py + ph);
            gl.addColorStop(0, `rgba(255,255,255,${item.gloss * 0.24})`);
            gl.addColorStop(0.5, 'rgba(255,255,255,0)');
            gl.addColorStop(1, `rgba(0,0,0,${item.gloss * 0.14})`);
            x.fillStyle = gl;
            x.fillRect(px, py, pw, ph);
          }
        }
      }
      return c;
    }

    // Plafones
    if (item.type === 'plafon') {
      x.fillStyle = item.base || '#D6D3CB';
      x.fillRect(0, 0, W, H);
      if (item.style === 'cajillo' || item.style === 'isla' || item.style === 'doble') {
        const m = item.style === 'isla' ? W * 0.12 : W * 0.08;
        const my = item.style === 'isla' ? H * 0.14 : H * 0.10;
        x.shadowColor = ledColor; x.shadowBlur = 30 * ledGlow + 6;
        x.fillStyle = item.color;
        x.fillRect(m, my, W - m * 2, H - my * 2);
        x.shadowBlur = 0;
        x.strokeStyle = ledColor; x.lineWidth = Math.max(2, W * 0.008);
        x.strokeRect(m - 2, my - 2, W - m * 2 + 4, H - my * 2 + 4);
        if (item.style === 'doble') {
          const m2 = m * 1.9, my2 = my * 1.9;
          x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 3;
          x.strokeRect(m2, my2, W - m2 * 2, H - my2 * 2);
        }
      } else if (item.style === 'cajillo_l') {
        x.fillStyle = item.color;
        x.fillRect(W * 0.08, H * 0.08, W * 0.92, H * 0.92);
        x.strokeStyle = ledColor; x.lineWidth = Math.max(2, W * 0.01);
        x.beginPath(); x.moveTo(W * 0.08, H); x.lineTo(W * 0.08, H * 0.08); x.lineTo(W, H * 0.08); x.stroke();
      } else if (item.style === 'reticula' || item.style === 'modular') {
        const cols = item.style === 'modular' ? 6 : 4;
        const rows = item.style === 'modular' ? 4 : 3;
        const cw = W / cols, ch = H / rows;
        const pad = item.style === 'modular' ? 3 : 12;
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            x.fillStyle = item.color;
            x.fillRect(col * cw + pad, r * ch + pad, cw - pad * 2, ch - pad * 2);
            x.strokeStyle = 'rgba(0,0,0,0.2)'; x.lineWidth = 2;
            x.strokeRect(col * cw + pad, r * ch + pad, cw - pad * 2, ch - pad * 2);
          }
        }
      } else if (item.style === 'listones' || item.style === 'vigas') {
        const n = item.style === 'vigas' ? 6 : 18;
        const bw = W / n;
        for (let i = 0; i < n; i++) {
          const rw = item.style === 'vigas' ? bw * 0.34 : bw * 0.62;
          x.fillStyle = item.color;
          x.fillRect(i * bw + (bw - rw) * 0.5, 0, rw, H);
          x.fillStyle = 'rgba(255,255,255,0.09)';
          x.fillRect(i * bw + (bw - rw) * 0.5, 0, 4, H);
        }
      } else if (item.style === 'lineas') {
        x.fillStyle = item.color; x.fillRect(0, 0, W, H);
        x.shadowColor = ledColor; x.shadowBlur = 16 * ledGlow + 4;
        x.fillStyle = '#FFFDF5';
        [0.24, 0.5, 0.76].forEach((f) => x.fillRect(W * f - 4, H * 0.08, 8, H * 0.84));
        x.shadowBlur = 0;
      } else if (item.style === 'spots') {
        x.fillStyle = item.color; x.fillRect(0, 0, W, H);
        [0.22, 0.5, 0.78].forEach((fx) => [0.28, 0.72].forEach((fy) => {
          const g = x.createRadialGradient(W * fx, H * fy, 2, W * fx, H * fy, W * 0.08);
          g.addColorStop(0, '#FFFBEB');
          g.addColorStop(0.25, ledColor);
          g.addColorStop(1, 'rgba(253,230,138,0)');
          x.fillStyle = g;
          x.beginPath(); x.arc(W * fx, H * fy, W * 0.08, 0, Math.PI * 2); x.fill();
        }));
      } else {
        const bg = x.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, item.base || '#C8C5BC');
        bg.addColorStop(0.5, item.color);
        bg.addColorStop(1, '#BDB9AF');
        x.fillStyle = bg; x.fillRect(0, 0, W, H);
        x.strokeStyle = ledColor; x.lineWidth = Math.max(2, W * 0.008);
        x.beginPath(); x.moveTo(W * 0.06, H * 0.08); x.lineTo(W * 0.94, H * 0.08);
        x.moveTo(W * 0.06, H * 0.92); x.lineTo(W * 0.94, H * 0.92); x.stroke();
      }
      return c;
    }

    // Muros decorativos
    if (item.type === 'muro') {
      x.fillStyle = item.color; x.fillRect(0, 0, W, H);
      if (item.style === 'lambrin') {
        const n = 22, sw = W / n;
        for (let i = 0; i < n; i++) {
          x.fillStyle = item.gap || '#191817';
          x.fillRect(i * sw, 0, Math.max(2, sw * 0.18), H);
          const lg = x.createLinearGradient(i * sw + sw * 0.18, 0, (i + 1) * sw, 0);
          lg.addColorStop(0, 'rgba(255,255,255,0.14)');
          lg.addColorStop(1, 'rgba(0,0,0,0.24)');
          x.fillStyle = lg;
          x.fillRect(i * sw + sw * 0.18, 0, sw * 0.82, H);
        }
      } else if (item.style === 'ladrillo' || item.style === 'piedra') {
        const rows = item.style === 'ladrillo' ? 12 : 9;
        const cols = 6;
        const bh = H / rows, bw = W / cols;
        x.fillStyle = item.gap || '#4B4843'; x.fillRect(0, 0, W, H);
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let col = -1; col <= cols; col++) {
            x.fillStyle = item.color;
            x.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
            x.fillStyle = `rgba(0,0,0,${((r * 3 + (col + 2) * 5) % 6) * 0.036})`;
            x.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
      } else if (item.style === 'marmol') {
        for (let i = 0; i < 12; i++) {
          x.strokeStyle = item.vein || 'rgba(110,110,110,0.3)';
          x.globalAlpha = 0.34;
          x.lineWidth = i % 3 === 0 ? 3 : 1.5;
          const sx = ((i * 73) % 100) / 100 * W;
          x.beginPath();
          x.moveTo(sx, 0);
          x.bezierCurveTo(W * 0.3, H * 0.35, W * 0.7, H * 0.65, W - sx * 0.6, H);
          x.stroke();
        }
        x.globalAlpha = 1;
      } else {
        // Concreto aparente con círculos de moño
        x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2;
        x.strokeRect(0, 0, W * 0.5, H * 0.5); x.strokeRect(W * 0.5, 0, W * 0.5, H * 0.5);
        x.strokeRect(0, H * 0.5, W * 0.5, H * 0.5); x.strokeRect(W * 0.5, H * 0.5, W * 0.5, H * 0.5);
        [0.12, 0.38, 0.62, 0.88].forEach((fx) => [0.2, 0.8].forEach((fy) => {
          x.fillStyle = 'rgba(0,0,0,0.28)';
          x.beginPath(); x.arc(W * fx, H * fy, 4, 0, Math.PI * 2); x.fill();
        }));
      }
      return c;
    }

    // Muebles: barra, tv, closet
    x.fillStyle = item.color; x.fillRect(0, 0, W, H);
    if (item.style === 'tv') {
      for (let i = 0; i < 20; i++) {
        x.fillStyle = item.light ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.22)';
        x.fillRect(i * (W / 20), 0, Math.max(2, W * 0.006), H);
      }
      x.fillStyle = '#10141A';
      x.fillRect(W * 0.16, H * 0.15, W * 0.68, H * 0.44);
      x.strokeStyle = '#3B424B'; x.lineWidth = Math.max(2, W * 0.009);
      x.strokeRect(W * 0.16, H * 0.15, W * 0.68, H * 0.44);
      x.fillStyle = item.accent || '#D8D4CC';
      x.fillRect(W * 0.09, H * 0.68, W * 0.82, H * 0.18);
      x.shadowColor = ledColor; x.shadowBlur = 16 * ledGlow;
      x.fillStyle = ledColor;
      x.fillRect(W * 0.09, H * 0.86, W * 0.82, Math.max(2, H * 0.01));
      x.shadowBlur = 0;
    } else if (item.style === 'barra') {
      x.fillStyle = item.accent || '#5C402C';
      x.fillRect(0, H * 0.24, W, H * 0.76);
      for (let i = 0; i < 22; i++) {
        x.fillStyle = 'rgba(0,0,0,0.18)';
        x.fillRect(i * (W / 22), H * 0.24, Math.max(2, W * 0.006), H * 0.76);
      }
      x.fillStyle = item.color;
      x.fillRect(0, 0, W, H * 0.24);
      x.fillStyle = ledColor;
      x.fillRect(0, H * 0.24, W, Math.max(2, H * 0.01));
    } else if (item.style === 'closet_open') {
      x.fillStyle = '#241B14'; x.fillRect(0, 0, W, H);
      x.strokeStyle = item.color; x.lineWidth = Math.max(3, W * 0.015);
      for (let i = 0; i < 3; i++) x.strokeRect(i * (W / 3) + 4, 4, W / 3 - 8, H - 8);
      [0.25, 0.5, 0.75].forEach((fy) => {
        x.fillStyle = item.color; x.fillRect(0, H * fy, W, 6);
        x.fillStyle = item.accent || '#FDE68A'; x.fillRect(8, H * fy + 6, W - 16, 3);
      });
    } else {
      x.strokeStyle = item.accent || '#222';
      x.lineWidth = Math.max(2, W * 0.009);
      for (let i = 0; i < 4; i++) {
        x.strokeRect(i * (W / 4) + 3, 3, W / 4 - 6, H - 6);
        if (item.mirror) {
          const mg = x.createLinearGradient(i * (W / 4), 0, (i + 1) * (W / 4), H);
          mg.addColorStop(0, 'rgba(255,255,255,0.28)');
          mg.addColorStop(0.5, 'rgba(255,255,255,0.04)');
          mg.addColorStop(1, 'rgba(0,0,0,0.2)');
          x.fillStyle = mg; x.fillRect(i * (W / 4) + 4, 4, W / 4 - 8, H - 8);
        }
        x.fillStyle = item.accent || '#222';
        x.fillRect(i * (W / 4) + W / 8 - 3, H * 0.36, 5, H * 0.26);
      }
    }
    return c;
  }

  function getLayerTexture(key, layer) {
    const item = layer.item;
    const cacheKey = `${item.id}_${layer.scale}_${layer.ledGlow}_${layer.ledColor}_${layer.groutColor}_${st.customTileImg ? 'c' : 'd'}`;
    if (st.texCache.has(cacheKey)) return st.texCache.get(cacheKey);
    const tex = buildProceduralTexture(item, layer, 720, 540);
    if (st.texCache.size > 24) st.texCache.clear();
    st.texCache.set(cacheKey, tex);
    return tex;
  }

  function getThumbDataUrl(item) {
    if (st.thumbCache.has(item.id)) return st.thumbCache.get(item.id);
    const url = buildProceduralTexture(item, null, 180, 120).toDataURL('image/jpeg', 0.85);
    st.thumbCache.set(item.id, url);
    return url;
  }

  function renderLayerOnCanvas(ctx, W, H, key, layer) {
    if (!layer.item) return;
    const fx = st.fxCanvas;
    fx.width = W; fx.height = H;
    const fxCtx = fx.getContext('2d');
    fxCtx.clearRect(0, 0, W, H);

    const tex = getLayerTexture(key, layer);
    const qp = layer.quad.map((p) => ({ x: p.x * W, y: p.y * H }));
    warpTexture(fxCtx, tex, qp, 12);

    // Oclusión ambiental + adaptación a luminosidad de la foto original
    if (layer.shadow > 0) {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'source-atop';
      const minY = Math.min(...qp.map((p) => p.y));
      const maxY = Math.max(...qp.map((p) => p.y));
      const ao = fxCtx.createLinearGradient(0, minY, 0, maxY);
      ao.addColorStop(0, `rgba(0,0,0,${layer.shadow * 0.42})`);
      ao.addColorStop(0.24, 'rgba(0,0,0,0)');
      ao.addColorStop(0.84, 'rgba(0,0,0,0)');
      ao.addColorStop(1, `rgba(0,0,0,${layer.shadow * 0.28})`);
      fxCtx.fillStyle = ao;
      fxCtx.fillRect(0, 0, W, H);

      const lumDiff = st.roomAvgLum - 0.62;
      if (lumDiff < -0.05) {
        fxCtx.fillStyle = `rgba(0,0,0,${Math.min(0.4, -lumDiff)})`;
        fxCtx.fillRect(0, 0, W, H);
      } else if (lumDiff > 0.08) {
        fxCtx.fillStyle = `rgba(255,250,235,${Math.min(0.22, lumDiff * 0.6)})`;
        fxCtx.fillRect(0, 0, W, H);
      }
      fxCtx.restore();
    }

    // Recorte suave del Pincel Protector
    fxCtx.save();
    fxCtx.globalCompositeOperation = 'destination-out';
    fxCtx.drawImage(st.maskCanvas, 0, 0, W, H);
    fxCtx.restore();

    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.globalCompositeOperation = layer.item.type === 'pintura' ? 'multiply' : 'source-over';
    ctx.drawImage(fx, 0, 0);

    // Rescate soft-light de sombras/grano reales del cuarto
    if (layer.item.type !== 'pintura') {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = Math.min(0.55, layer.shadow * 0.85);
      ctx.drawImage(st.bgImg, 0, 0, W, H);
    }
    ctx.restore();
  }

  function render(withHandles = true) {
    const cv = $('est-canvas');
    if (!cv || !st.bgImg) return;
    const W = cv.width, H = cv.height;
    const ctx = cv.getContext('2d');

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(st.bgImg, 0, 0, W, H);

    const drawAfter = () => {
      const order = st.mode === 'room' ? LAYER_ORDER : [st.activeLayer];
      order.forEach((k) => { if (st.layers[k]?.item) renderLayerOnCanvas(ctx, W, H, k, st.layers[k]); });
    };

    const lblAntes = $('est-lbl-antes');
    const lblDespues = $('est-lbl-despues');
    if (lblAntes) lblAntes.classList.toggle('hidden', !st.compareOn);
    if (lblDespues) lblDespues.classList.toggle('hidden', !st.layers[st.activeLayer]?.item && st.mode !== 'room');

    if (st.compareOn) {
      const splitX = W * st.compareX;
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, W - splitX, H);
      ctx.clip();
      drawAfter();
      ctx.restore();

      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, H); ctx.stroke();
      ctx.fillStyle = '#10B981';
      ctx.beginPath(); ctx.arc(splitX, H * 0.5, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0B101B';
      ctx.font = 'bold 16px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('‹›', splitX, H * 0.5);
    } else {
      drawAfter();
    }

    if (withHandles && !st.brushOn && !st.compareOn) {
      const q = ensureLayer(st.activeLayer).quad;
      ctx.save();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.92)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      q.forEach((p, idx) => (idx ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H)));
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      q.forEach((p, idx) => {
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0B101B'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#0B101B';
        ctx.font = '900 14px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), p.x * W, p.y * H);
      });
      ctx.restore();
    }

    updateLayerBar();
    updateSummary();
  }

  function updateLayerBar() {
    const bar = $('est-layer-bar');
    if (!bar) return;
    bar.classList.toggle('hidden', st.mode !== 'room');
    if (st.mode !== 'room') return;

    bar.innerHTML = LAYER_ORDER.map((k) => {
      const has = !!st.layers[k]?.item;
      const act = st.activeLayer === k;
      return `<button type="button" class="est-layer-pill ${act ? 'active' : ''} ${has ? 'has-data' : ''}" data-layer="${k}">
        <span class="est-layer-dot"></span>${esc(LAYER_LABELS[k])}
      </button>`;
    }).join('');

    bar.querySelectorAll('.est-layer-pill').forEach((btn) => {
      btn.onclick = () => {
        st.activeLayer = btn.dataset.layer;
        st.cat = st.activeLayer;
        syncCategoryTabs();
        buildCatalog();
        buildControls();
        render();
      };
    });
  }

  function updateSummary() {
    const el = $('est-applied-summary');
    if (!el) return;
    const active = LAYER_ORDER.filter((k) => st.layers[k]?.item).map((k) => `${LAYER_LABELS[k]}: ${st.layers[k].item.name}`);
    el.textContent = active.length ? `Capas activas — ${active.join(' · ')}` : 'Elige un diseño del catálogo para previsualizarlo sobre la foto.';
    const clr = $('est-btn-clear-layer');
    if (clr) clr.classList.toggle('hidden', !st.layers[st.activeLayer]?.item);
  }

  function syncCategoryTabs() {
    document.querySelectorAll('#est-cat-tabs .est-cat-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.estCat === st.cat);
    });
    $('est-piso-subbar')?.classList.toggle('hidden', st.cat !== 'pisos');
    $('est-paint-custom-bar')?.classList.toggle('hidden', st.cat !== 'pintura');
  }

  function buildCatalog() {
    const grid = $('est-cat-grid'), title = $('est-cat-title');
    if (!grid) return;
    const list = st.cat === 'pisos' ? CATALOG.pisos[st.pisoSub] : CATALOG[st.cat];
    if (title) {
      title.textContent = st.cat === 'pisos'
        ? `Pisos — ${st.pisoSub === 'banos' ? 'Baños' : st.pisoSub.charAt(0).toUpperCase() + st.pisoSub.slice(1)} (${list.length})`
        : (CAT_TITLES[st.cat] || 'Catálogo');
    }
    const layer = ensureLayer(st.cat);

    grid.innerHTML = list.map((it) => {
      const sel = layer.item?.id === it.id ? 'active' : '';
      const thumb = getThumbDataUrl(it);
      return `<button type="button" class="est-item-card ${sel}" data-id="${esc(it.id)}">
        <div class="est-item-thumb"><img src="${thumb}" alt="${esc(it.name)}"></div>
        <strong>${esc(it.name)}</strong>
        <small>${esc(it.desc || it.color)}</small>
      </button>`;
    }).join('');

    grid.querySelectorAll('.est-item-card').forEach((btn) => {
      btn.onclick = () => {
        const it = list.find((item) => item.id === btn.dataset.id);
        if (!it) return;
        st.activeLayer = st.cat;
        ensureLayer(st.cat).item = it;
        buildCatalog();
        buildControls();
        render();
      };
    });
  }

  function buildControls() {
    const body = $('est-ctrl-body'), title = $('est-ctrl-title');
    if (!body) return;
    const layer = ensureLayer(st.activeLayer);
    if (title) title.textContent = `Ajustes de Realismo — ${LAYER_LABELS[st.activeLayer] || 'Capa'}`;

    body.innerHTML = `
      <div class="grid-2">
        <label class="field"><span>Opacidad (<span id="est-v-op">${Math.round(layer.opacity * 100)}</span>%)</span>
          <input type="range" id="est-c-op" min="0.2" max="1" step="0.02" value="${layer.opacity}">
        </label>
        <label class="field"><span>Sombra / Luz real (<span id="est-v-sh">${Math.round(layer.shadow * 100)}</span>%)</span>
          <input type="range" id="est-c-sh" min="0" max="1" step="0.05" value="${layer.shadow}">
        </label>
        <label class="field"><span>Escala textura (<span id="est-v-sc">${layer.scale.toFixed(1)}</span>×)</span>
          <input type="range" id="est-c-sc" min="0.5" max="2" step="0.1" value="${layer.scale}">
        </label>
        <label class="field"><span>Brillo LED (<span id="est-v-led">${Math.round(layer.ledGlow * 100)}</span>%)</span>
          <input type="range" id="est-c-led" min="0" max="1" step="0.05" value="${layer.ledGlow}">
        </label>
      </div>
      <div class="grid-2 mt-sm">
        <label class="field"><span>Tono LED</span>
          <select id="est-c-led-color">
            <option value="#FDE68A" ${layer.ledColor === '#FDE68A' ? 'selected' : ''}>Cálido 3000K</option>
            <option value="#FFFBEB" ${layer.ledColor === '#FFFBEB' ? 'selected' : ''}>Neutro 4000K</option>
            <option value="#BAE6FD" ${layer.ledColor === '#BAE6FD' ? 'selected' : ''}>Frío 6000K</option>
          </select>
        </label>
        <label class="field"><span>Boquilla (pisos)</span>
          <input type="color" id="est-c-grout" value="${layer.groutColor}">
        </label>
      </div>`;

    $('est-c-op').oninput = (e) => { layer.opacity = +e.target.value; $('est-v-op').textContent = Math.round(layer.opacity * 100); render(); };
    $('est-c-sh').oninput = (e) => { layer.shadow = +e.target.value; $('est-v-sh').textContent = Math.round(layer.shadow * 100); render(); };
    $('est-c-sc').oninput = (e) => { layer.scale = +e.target.value; $('est-v-sc').textContent = layer.scale.toFixed(1); render(); };
    $('est-c-led').oninput = (e) => { layer.ledGlow = +e.target.value; $('est-v-led').textContent = Math.round(layer.ledGlow * 100); render(); };
    $('est-c-led-color').onchange = (e) => { layer.ledColor = e.target.value; render(); };
    $('est-c-grout').oninput = (e) => { layer.groutColor = e.target.value; render(); };
  }

  function paintMask(p) {
    const mx = st.maskCanvas.getContext('2d');
    const px = p.x * st.maskCanvas.width;
    const py = p.y * st.maskCanvas.height;
    const rad = st.brushSize * 1.65;
    mx.save();
    mx.globalCompositeOperation = st.brushMode === 'protect' ? 'source-over' : 'destination-out';
    const g = mx.createRadialGradient(px, py, rad * 0.25, px, py, rad);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mx.fillStyle = g;
    mx.beginPath();
    mx.arc(px, py, rad, 0, Math.PI * 2);
    mx.fill();
    mx.restore();
    render(false);
  }

  function pointerNorm(ev) {
    const cv = $('est-canvas');
    const r = cv.getBoundingClientRect();
    return {
      x: clamp((ev.clientX - r.left) / r.width, 0, 1),
      y: clamp((ev.clientY - r.top) / r.height, 0, 1)
    };
  }

  function initPointer() {
    const cv = $('est-canvas');
    if (!cv) return;
    cv.addEventListener('pointerdown', (e) => {
      const p = pointerNorm(e);
      if (st.compareOn) { st.drag = { type: 'compare' }; st.compareX = p.x; render(); cv.setPointerCapture(e.pointerId); return; }
      if (st.brushOn) { st.drag = { type: 'brush' }; paintMask(p); cv.setPointerCapture(e.pointerId); return; }
      const q = ensureLayer(st.activeLayer).quad;
      let hit = -1, best = 0.065;
      q.forEach((pt, idx) => { const d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < best) { best = d; hit = idx; } });
      if (hit >= 0) { st.drag = { type: 'corner', idx: hit }; cv.setPointerCapture(e.pointerId); }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!st.drag) return;
      const p = pointerNorm(e);
      if (st.drag.type === 'compare') { st.compareX = clamp(p.x, 0.05, 0.95); render(); }
      else if (st.drag.type === 'brush') paintMask(p);
      else if (st.drag.type === 'corner') { ensureLayer(st.activeLayer).quad[st.drag.idx] = p; render(); }
    });
    cv.addEventListener('pointerup', () => { st.drag = null; });
    cv.addEventListener('pointercancel', () => { st.drag = null; });
  }

  async function setRoomImage(img, label) {
    st.bgImg = img;
    const cv = $('est-canvas');
    const maxW = 1120;
    const scale = Math.min(1, maxW / img.width);
    cv.width = Math.round(img.width * scale);
    cv.height = Math.round(img.height * scale);
    computeAvgLum(img);
    resetMask(cv.width, cv.height);
    if ($('est-foto-status')) $('est-foto-status').textContent = label;
    render();
  }

  async function exportMembretado() {
    if (!st.bgImg) return toast('Carga una foto primero.');
    render(false);
    const cv = $('est-canvas');
    const footH = 112;
    const out = document.createElement('canvas');
    out.width = cv.width;
    out.height = cv.height + footH;
    const x = out.getContext('2d');
    x.drawImage(cv, 0, 0);

    x.fillStyle = '#0B101B';
    x.fillRect(0, cv.height, out.width, footH);
    x.fillStyle = '#10B981';
    x.fillRect(0, cv.height, out.width, 4);

    if (!st.logoImg) {
      try { st.logoImg = await loadImg('./icon-512.png'); }
      catch { try { st.logoImg = await loadImg('./icon-192.png'); } catch {} }
    }
    if (st.logoImg) x.drawImage(st.logoImg, 22, cv.height + 16, 80, 80);

    const prof = (window.App90G && window.App90G.getProfile) ? window.App90G.getProfile() : {};
    const title = prof.empresa || '90 Grados — Precisión en Obra';
    const sub = [prof.nombre, prof.tel || prof.telEmpresa].filter(Boolean).join(' · ') || 'Imagina tu Espacio · Simulación visual';

    x.fillStyle = '#10B981';
    x.font = 'bold 26px system-ui, Arial, sans-serif';
    x.fillText(title, st.logoImg ? 118 : 24, cv.height + 48);
    x.fillStyle = '#F59E0B';
    x.font = '600 18px system-ui, Arial, sans-serif';
    x.fillText(sub, st.logoImg ? 118 : 24, cv.height + 80);

    const url = out.toDataURL('image/png');
    const fname = `90grados-fotomontaje-${Date.now()}.png`;
    if (window.App90G && window.App90G.downloadDataUrl) window.App90G.downloadDataUrl(url, fname);
    else {
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
    }
    render(true);
  }

  function wire() {
    if (st.inited || !$('view-estudio')) return;
    st.inited = true;

    document.querySelectorAll('.est-mode-btn').forEach((b) => {
      b.onclick = () => {
        st.mode = b.dataset.estMode;
        document.querySelectorAll('.est-mode-btn').forEach((btn) => btn.classList.toggle('active', btn === b));
        $('est-btn-snap-walls')?.classList.toggle('hidden', st.mode !== 'room');
        render();
      };
    });

    $('est-btn-demo')?.addEventListener('click', async () => {
      setRoomImage(await makeDemoRoom(), 'Sala Demo cargada. Elige un diseño y ajusta las 4 esquinas.');
    });

    $('est-foto-input')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (window.App90G && window.App90G.loadFileImg) {
        window.App90G.loadFileImg(f, (img) => setRoomImage(img, `Foto cargada: ${f.name}`));
      } else {
        loadImg(URL.createObjectURL(f)).then((img) => setRoomImage(img, `Foto cargada: ${f.name}`));
      }
    });

    $('est-tile-upload')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      loadImg(URL.createObjectURL(f)).then((img) => {
        st.customTileImg = img;
        st.cat = 'pisos';
        st.activeLayer = 'pisos';
        st.texCache.clear();
        ensureLayer('pisos').item = { id: 'custom-tile', name: 'Loseta Propia', desc: 'Foto cargada', type: 'piso', gloss: 0.2 };
        syncCategoryTabs();
        buildControls();
        render();
        toast('Loseta propia aplicada al piso');
      });
    });

    document.querySelectorAll('#est-cat-tabs .est-cat-tab').forEach((tab) => {
      tab.onclick = () => {
        st.cat = tab.dataset.estCat;
        st.activeLayer = st.cat;
        syncCategoryTabs();
        buildCatalog();
        buildControls();
        render();
      };
    });

    document.querySelectorAll('[data-piso-sub]').forEach((b) => {
      b.onclick = () => {
        st.pisoSub = b.dataset.pisoSub;
        document.querySelectorAll('[data-piso-sub]').forEach((btn) => btn.classList.toggle('active', btn === b));
        buildCatalog();
      };
    });

    $('est-paint-custom-color')?.addEventListener('input', (e) => {
      st.activeLayer = 'pintura';
      ensureLayer('pintura').item = { id: `custom-${e.target.value}`, name: `Pintura ${e.target.value.toUpperCase()}`, desc: 'Tono propio', type: 'pintura', color: e.target.value };
      buildControls();
      render();
    });

    $('est-btn-compare')?.addEventListener('click', (e) => {
      st.compareOn = !st.compareOn;
      if (st.compareOn) st.brushOn = false;
      e.currentTarget.classList.toggle('est-toggle-on', st.compareOn);
      $('est-btn-brush')?.classList.remove('est-toggle-on');
      $('est-brush-panel')?.classList.add('hidden');
      render();
    });

    $('est-btn-brush')?.addEventListener('click', (e) => {
      st.brushOn = !st.brushOn;
      if (st.brushOn) st.compareOn = false;
      e.currentTarget.classList.toggle('est-toggle-on', st.brushOn);
      $('est-btn-compare')?.classList.remove('est-toggle-on');
      $('est-brush-panel')?.classList.toggle('hidden', !st.brushOn);
      render();
    });

    $('est-brush-done')?.addEventListener('click', () => {
      st.brushOn = false;
      $('est-brush-panel')?.classList.add('hidden');
      $('est-btn-brush')?.classList.remove('est-toggle-on');
      render();
    });

    $('est-brush-size')?.addEventListener('input', (e) => {
      st.brushSize = +e.target.value;
      if ($('est-brush-size-val')) $('est-brush-size-val').textContent = e.target.value;
    });

    $('est-brush-mode')?.addEventListener('change', (e) => { st.brushMode = e.target.value; });
    $('est-btn-clear-mask')?.addEventListener('click', () => { resetMask(st.maskCanvas.width, st.maskCanvas.height); render(); });

    $('est-btn-reset-quad')?.addEventListener('click', () => {
      ensureLayer(st.activeLayer).quad = cloneQuad(DEFAULT_QUADS[st.activeLayer] || DEFAULT_QUADS.muros_dec);
      render();
    });

    $('est-btn-clear-layer')?.addEventListener('click', () => {
      if (st.layers[st.activeLayer]) st.layers[st.activeLayer].item = null;
      buildCatalog();
      render();
    });

    $('est-btn-snap-walls')?.addEventListener('click', () => {
      const p = ensureLayer('pisos').quad;
      ['muros_dec', 'pintura'].forEach((k) => {
        const m = ensureLayer(k).quad;
        m[3] = { x: p[0].x, y: p[0].y };
        m[2] = { x: p[1].x, y: p[1].y };
      });
      toast('Base de muros imantada al piso');
      render();
    });

    $('est-btn-export')?.addEventListener('click', exportMembretado);

    $('est-btn-save-hist')?.addEventListener('click', () => {
      const active = LAYER_ORDER.filter((k) => st.layers[k]?.item).map((k) => `${LAYER_LABELS[k]}: ${st.layers[k].item.name}`);
      if (!active.length) return toast('Aplica al menos un diseño antes de guardar.');
      const entry = {
        id: Date.now(),
        tipo: 'Imagina tu Espacio',
        titulo: 'Fotomontaje Realista',
        fecha: new Date().toLocaleString('es-MX'),
        resumen: active.join(' · ')
      };
      if (window.App90G && window.App90G.pushHistory) window.App90G.pushHistory(entry);
      toast('Fotomontaje guardado en Historial');
    });

    initPointer();
    syncCategoryTabs();
    buildCatalog();
    buildControls();
    makeDemoRoom().then((img) => setRoomImage(img, 'Sala Demo lista. Sube tu foto o elige cualquier catálogo.'));
  }

  window.Estudio90G = {
    onOpen: () => {
      if (!st.inited) wire();
      else render();
    }
  };

  document.addEventListener('DOMContentLoaded', wire);
})();
