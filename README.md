# Dashboard Canal Digital con datos automáticos de Darwin

GitHub descarga el CSV de Darwin cada 2 horas (7:17 a. m. a 9:17 p. m., Lima), lo transforma y publica el dashboard.

## Puesta en marcha (una sola vez)
1. Sube todo el contenido de esta carpeta a la rama `main`, incluida la carpeta `.github` (en Mac está oculta: Cmd+Shift+punto).
2. Settings > Secrets and variables > Actions > New repository secret. Nombre: `DARWIN_CSV_URL`. Valor: el enlace .csv de Metabase.
3. Settings > Pages > Source: **GitHub Actions**.
4. Actions > "Actualizar dashboard" > Run workflow. Tarda unos 5 minutos.

## Qué se actualiza
- Automático: todo lo que sale de leads (funnel, contactabilidad, desatendidos, tiempos, ranking, detalle).
- Manual: ventas, metas y avance por canal (Power BI). Siguen escritas en `index.html`; al subir un cambio a `main` se vuelve a publicar.

## Cambiar el diseño o las ventas
Edita este `index.html` (el liviano, unos 400 KB) y súbelo. No subas versiones de 19 MB con los leads incrustados:
el sitio funcionaría igual, pero los teléfonos y nombres quedarían en el repositorio.

## Privacidad
No se publican DNI, correos, teléfonos ni nombres de clientes. Para mostrar nombres en "Detalle de leads", agrega al paso
"Transformar" del workflow: `env: { INCLUIR_NOMBRES: '1' }`. Hazlo solo si el sitio no es público.

## Si algo falla
Si Darwin no responde, cambia columnas o llegan menos de 60 000 leads, no se publica nada y queda la versión anterior.
GitHub pausa las tareas programadas de un repositorio público tras 60 días sin cambios; se reactivan desde Actions.
