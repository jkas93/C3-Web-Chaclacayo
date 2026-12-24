# Despliegue C3 a staging — 9 septiembre 2026

## Resultado confirmado

- Firebase `c3-chaclacayo`, exclusivamente staging: seis Functions Gen2 Node 22 actualizadas correctamente: `asignarUnidadCercana`, `crearEmergenciaVecino`, `confirmarLlegadaUnidad`, `sincronizarRutaDespachoPorUnidad`, `sincronizarRutaDespachoPorVecino`, `sincronizarRutaDespachoPorEmergencia`.
- Reglas RTDB publicadas correctamente después de verificar un caso activo con autorización de seguimiento preparada por servidor; cero autorizaciones faltantes. No se modificó ni cerró ese caso.
- Web publicada en https://c3-chaclacayo.vercel.app/; HTTP 200 y referencia al bundle actual `index-FEkJOUwW.js` confirmados. Despliegue Vercel `dpl_H9Q2NesrKg5CubaQcMUdx1i6XqCC`, estado READY. Se utilizó el artefacto local precompilado, sin push Git. El destino «production» de Vercel corresponde a esta web de staging, no a una plataforma municipal productiva.
- Se corrigieron ocho variables de configuración del frontend en Vercel con la configuración local validada de staging. No se publicaron archivos de credenciales. La herramienta anterior no podía subir artefactos; la publicación se completó con Vercel CLI 59.14.0 sin reemplazar globalmente la anterior.
- Patrullaje y Vecino: APK release 1.1, código 2, compiladas desde limpio el 8 de septiembre, firmadas con el certificado permanente y verificadas. Ambas instalaciones USB finalizaron con Success; versión instalada 1.1 (2) confirmada para los dos paquetes.
- Ambas actividades abrieron correctamente; procesos vivos y cero referencias a crashes C3 en las últimas 200 líneas del buffer de crash consultado. Patrullaje presentó la solicitud de permisos Android; la aceptación corresponde al usuario.

## Validaciones

- Repetidas el 9 de septiembre: web 7/7, Functions 28/28, reglas RTDB 10/10.
- Informes del build limpio Android: Patrullaje 5/5 y Vecino 8/8; lint sin errores en ambas.
- Integración Firestore/RTDB: 4/4 aprobadas durante la validación del 8 de septiembre; no se atribuyen a una prueba física nueva.

## Entrega y limpieza

Carpeta: `C:\Android\Aplicaciones\ENTREGA_C3_ACTUAL_2026-09-08`.

Contiene las dos APK actuales firmadas y `LEEME.md` con verificaciones de campo y hashes SHA-256. Se eliminaron 15 archivos antiguos de entrega y se limpiaron las salidas anteriores mediante Gradle antes de compilar. Son artefactos regenerables; no se conservó respaldo de esos paquetes. No se eliminaron fuentes, llaves, proyectos ajenos ni datos del teléfono. No se hicieron respaldos Android.

No se ejecutaron migraciones, purgas, rotaciones, reset de cuentas/vínculos, cambios de facturación ni publicación en Google Play. Play Integrity permanece como proveedor release; instalar y abrir no certifica por sí solo su intercambio autenticado ni el flujo SOS completo.

## Pendiente de campo

Comprobación posterior: el usuario reportó pantalla en blanco en Chrome. Un navegador independiente mostró correctamente el login sin errores de consola, pero el panel con la sesión del usuario no quedó validado. La publicación HTTP y el estado READY no certifican ese flujo; la causa sigue pendiente de diagnóstico.

Aceptar permisos y validar con cuentas de prueba y dos teléfonos: GPS apagado/encendido, giro en esquinas, demora real del seguimiento, señal atrasada, recuperación de red y «Llegué al sitio» con doble toque. Medir tiempos. No se generaron emergencias ni confirmaciones de llegada automáticamente durante este despliegue. La UAT presencial y los requisitos previos a producción municipal siguen separados de esta entrega de staging.
