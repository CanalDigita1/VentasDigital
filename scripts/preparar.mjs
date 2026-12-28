// Uso: node scripts/preparar.mjs entrada.html salida.html
// Deja el dashboard leyendo datos/leads.js. Si el HTML trae los leads incrustados, los quita y conecta el cargador.
// Si ya está conectado, lo copia igual.
import fs from 'node:fs';
const [entrada, salida] = process.argv.slice(2);
let t = fs.readFileSync(entrada, 'utf8');
if (!t.includes('window.__RAW')) {
  const cargador = fs.readFileSync(new URL('./cargador.html', import.meta.url), 'utf8');
  const L = t.split('\n'), i = L.findIndex(x => x.startsWith('const RAW = {'));
  if (i < 1 || L[i - 1].trim() !== '<script>') throw new Error('No encontré "const RAW = {...}" al inicio del script principal de index.html');
  L[i] = 'const RAW = window.__RAW;   // viene de datos/leads.js, que GitHub Actions regenera desde Darwin';
  L[i - 1] = '<script type="text/plain" id="appCode">';
  const html = L.slice(0, i - 1).join('\n').replace(/(snapshot (?:al )?)\d\d\/\d\d\/\d{4} \d\d:\d\d/g, '$1<span class="js-snapshot">—</span>');
  t = html + '\n' + L.slice(i - 1).join('\n');
  const fin = t.lastIndexOf('</body>');
  if (fin < 0) throw new Error('index.html no tiene </body>');
  t = t.slice(0, fin) + cargador + t.slice(fin);
}
fs.writeFileSync(salida, t);
