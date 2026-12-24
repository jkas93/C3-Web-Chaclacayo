# Corrección de Google Maps web — 9 septiembre 2026

La consola del usuario mostró `RefererNotAllowedMapError`. La inspección de Google Cloud confirmó que el `.env` local contenía una clave restringida a Android y a sus APIs. Copiarla a Vercel durante la entrega anterior produjo el error web.

Se restauró la clave existente «C3 Web Maps Production», cuya restricción de navegador ya autoriza `https://c3-chaclacayo.vercel.app/*`. No se modificaron las restricciones de ninguna clave ni los proyectos Android.

La herramienta `configure-staging-web.cjs` ya no copia Maps desde `.env`. `restore-web-maps.cjs` verifica el proyecto Vercel y el dominio autorizado antes de restaurar exclusivamente la variable Maps web. No muestra claves ni tokens. La configuración productiva local se descarga en `.env.production.local`, ignorado por Git; el `.env` heredado no debe usarse como fuente de Maps web.

La compilación corregida generó `index-CezdMofq.js`. El usuario debe recargar su sesión y verificar el mapa: las pruebas sin sesión de operador no certifican el renderizado del panel autenticado ni la desaparición de todos los errores secundarios.
