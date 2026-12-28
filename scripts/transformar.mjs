// Convierte el CSV "Autoplan - Master" (Metabase de Darwin) al formato RAW que usa el dashboard.

export const COLUMNAS = ['ID_SESION','TELEFONO_CLIENTE','SOURCE','PIPELINE','ETAPA_ACTUAL','ULTIMO_ASIGNADO_POR_IA',
  'SMART_REGION','SMART_NOMBRE','SMART_APELLIDO','SMART_MARCA','SMART_DISTRITO','SMART_DISTRITO_METRO',
  'FECHA_PRIMER_MSG_CHAT','FECHA_DERIVACION_A_HUMANO','FECHA_PRIMERA_RESPUESTA_HUMANA','FECHA_ULTIMO_MSG_IA','FECHA_CIERRE_CHAT'];

// Pipelines que no son leads comerciales
const EXCLUIDOS = new Set(['', 'Atención al cliente', 'NO USAR', 'Formulario Estandar', 'Orquestrador',
  'Inbound Redes Sociales', 'Reasignación Canal Digital']);

const ETAPAS = {
  '1. Saludo y captura de datos': 'e1', '1. Saludo y captura de datos 2': 'e1', '2. Intencion de compra': 'e2', '3. Ticket del vehiculo': 'e3',
  '4. Presentacion del plan': 'e4', 'Escalated': 'esc', 'Escalation': 'esc', '5. Calificados': 'e5', '6. Seguimiento': 'e6',
  '7. Visita': 'e7', '8. Cita cierre': 'e8'
};

const REGIONES = {
  'Norte': ['Piura','Trujillo','Cajamarca','Chimbote','Chiclayo','Huaraz','Norte Chico'],
  'Sur': ['Cusco','Arequipa 1','Arequipa 2','Tacna','Juliaca','Jualiaca','Moquegua','Hub Arequipa'],
  'Centro': ['Pucallpa','Huanuco','Huancayo','Iquitos','Tarapoto'],
  'Sur Chico': ['Ica','ICA'],
  'Lima': ['Alese Norte','Alese Sur']
};
const ZONA_REGION = {};
for (const [r, zs] of Object.entries(REGIONES)) zs.forEach(z => { ZONA_REGION[z] = r; });

function pipeline(p) {
  if (/^Link Tower \d+$/i.test(p)) return 'Lima LinkTower';
  if (p === 'Hub Arequipa (Nuevo)') return 'Hub Arequipa';
  if (p === 'Iquitos PC') return 'Iquitos';
  return p;
}
function region(c) {
  const b = c.replace(/\s+PC$/, '');
  return ZONA_REGION[b] || (/^Lima /.test(b) ? 'Lima' : 'Otros');
}

export function leerCSV(s) {
  const filas = []; let fila = [], q = false, c = '', st = s.charCodeAt(0) === 0xFEFF ? 1 : 0;
  for (let i = st; i < s.length; i++) {
    const h = s[i];
    if (q) {
      if (h === '"') {
        if (s[i + 1] === '"') { c += s.slice(st, i) + '"'; i++; st = i + 1; }
        else { c += s.slice(st, i); q = false; st = i + 1; }
      }
    } else if (h === '"') { q = true; st = i + 1; }
    else if (h === ',') { fila.push(c + s.slice(st, i)); c = ''; st = i + 1; }
    else if (h === '\n') { fila.push((c + s.slice(st, i)).replace(/\r$/, '')); filas.push(fila); fila = []; c = ''; st = i + 1; }
  }
  if (st < s.length || fila.length) { fila.push(c + s.slice(st)); filas.push(fila); }
  return filas;
}

const ms = t => t ? Date.parse(t.slice(0, 23) + 'Z') : null;      // Darwin entrega hora de Lima; se compara Lima con Lima
const dia = t => t ? t.slice(0, 10) : null;
const red = (v, d) => { const k = 10 ** d; return Math.round(v * k) / k; };

// ahora: 'YYYY-MM-DDTHH:MM' en hora de Lima
export function transformar(csv, { ahora, nombres = false }) {
  const filas = leerCSV(csv), cab = filas[0] || [], I = {};
  cab.forEach((h, i) => { I[h.trim()] = i; });
  const faltan = COLUMNAS.filter(c => !(c in I));
  if (faltan.length) throw new Error('El CSV no trae las columnas esperadas: ' + faltan.join(', '));
  const datos = filas.slice(1).filter(f => f.length === cab.length);
  const v = (f, c) => f[I[c]].trim();
  const T = ms(ahora + ':00.000');

  // Primer contacto de cada teléfono, contando también los pipelines excluidos.
  // El teléfono se reemplaza por un número correlativo: sirve para unir conversaciones y no expone el dato.
  const primero = new Map(), clave = new Map();
  for (const f of datos) {
    const p = v(f, 'TELEFONO_CLIENTE'), d = dia(v(f, 'FECHA_PRIMER_MSG_CHAT'));
    if (!p || !d) continue;
    if (!clave.has(p)) clave.set(p, clave.size + 1);
    if (!primero.has(p) || d < primero.get(p)) primero.set(p, d);
  }

  const LEADS = [], etapasNuevas = {}, pipelinesNuevos = {};
  for (const f of datos) {
    const pip = v(f, 'PIPELINE'), msg = v(f, 'FECHA_PRIMER_MSG_CHAT');
    if (EXCLUIDOS.has(pip) || !msg) continue;
    const c = pipeline(pip), z = region(c), tel = v(f, 'TELEFONO_CLIENTE'), etapa = v(f, 'ETAPA_ACTUAL');
    const der = v(f, 'FECHA_DERIVACION_A_HUMANO'), hum = v(f, 'FECHA_PRIMERA_RESPUESTA_HUMANA'), cie = v(f, 'FECHA_CIERRE_CHAT');
    const tM = ms(msg), tD = ms(der), tH = ms(hum), tC = ms(cie);
    if (!ETAPAS[etapa]) etapasNuevas[etapa] = (etapasNuevas[etapa] || 0) + 1;
    if (z === 'Otros') pipelinesNuevos[c] = (pipelinesNuevos[c] || 0) + 1;
    const l = {
      id: +v(f, 'ID_SESION'), c, z, g: v(f, 'ULTIMO_ASIGNADO_POR_IA') || '(Sin asignar)',
      r: v(f, 'SMART_REGION') || null, d: v(f, 'SMART_DISTRITO_METRO') || v(f, 'SMART_DISTRITO') || null,
      m: v(f, 'SMART_MARCA') || null, s: ETAPAS[etapa] || null, f: dia(msg),
      ri: tH && tD ? red((tH - tD) / 6e4, 1) : null,          // minutos de derivación a respuesta humana
      cp: tH && tC ? red((tC - tH) / 6e4, 1) : null,          // minutos de respuesta humana a cierre
      dm: tH ? red((tH - tM) / 864e5, 2) : null,              // días de primer mensaje a respuesta humana
      mh: hum ? hum.slice(0, 7) : null, cl: cie ? 1 : 0, ua: dia(v(f, 'FECHA_ULTIMO_MSG_IA')),
      so: v(f, 'SOURCE') || null, p: clave.get(tel) || null, pf: primero.get(tel) || dia(msg)
    };
    if (der) { l.dd = dia(der); l.dv = Math.max(0, red((T - tD) / 864e5, 2)); }   // días desde la derivación
    if (hum) l.hc = dia(hum);
    if (nombres) { const n = (v(f, 'SMART_NOMBRE') + ' ' + v(f, 'SMART_APELLIDO')).trim(); if (n) l.n = n; }
    LEADS.push(l);
  }
  LEADS.sort((a, b) => b.id - a.id);
  const uni = k => [...new Set(LEADS.map(l => l[k]).filter(Boolean))].sort();
  const fechas = uni('f');
  return {
    raw: {
      LEADS, meses: [...new Set(fechas.map(x => x.slice(0, 7)))], gestores: uni('g'), ciudades: uni('c'), regiones: uni('r'),
      regions_with_hub: ['Ancash','Arequipa','Cajamarca','Callao','Cusco','Huanuco','Ica','Junin','La Libertad','Lambayeque','Lima','Loreto','Moquegua','Piura','Puno','San Martin','Tacna','Ucayali'],
      fecha_min: fechas[0], fecha_max: fechas[fechas.length - 1], snapshot: ahora.replace('T', ' ')
    },
    avisos: { filas: datos.length, etapasNuevas, pipelinesNuevos }
  };
}
