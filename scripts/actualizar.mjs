// Uso: node scripts/actualizar.mjs darwin.csv carpeta_salida
import fs from 'node:fs';
import path from 'node:path';
import { transformar } from './transformar.mjs';

const [entrada, salida] = process.argv.slice(2);
const MIN_LEADS = Number(process.env.MIN_LEADS || 60000);   // si llegan menos, se asume descarga incompleta
const ahora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Lima' }).slice(0, 16).replace(' ', 'T');

const { raw, avisos } = transformar(fs.readFileSync(entrada, 'utf8'), { ahora, nombres: process.env.INCLUIR_NOMBRES === '1' });
if (raw.LEADS.length < MIN_LEADS) {
  throw new Error(`Solo llegaron ${raw.LEADS.length} leads (mínimo ${MIN_LEADS}). No se publica; queda la versión anterior.`);
}
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, 'leads.js'), 'window.__RAW=' + JSON.stringify(raw).replace(/</g, '\\u003c') + ';');
fs.writeFileSync(path.join(salida, 'version.js'), 'window.__VERSION=' + JSON.stringify(raw.snapshot) + ';');
console.log(`Corte ${raw.snapshot}: ${avisos.filas} conversaciones, ${raw.LEADS.length} leads, del ${raw.fecha_min} al ${raw.fecha_max}`);
console.log('Etapas sin clasificar:', avisos.etapasNuevas);
console.log('Pipelines sin región:', avisos.pipelinesNuevos);
