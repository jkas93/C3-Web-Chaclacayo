# Estado del ecosistema C3 y mejoras de seguimiento — 8 septiembre 2026

## Alcance y estado de entrega

El análisis y la validación local se realizaron el 8 de septiembre. El 9 de septiembre, con autorización expresa, se completaron la publicación en staging y la instalación de ambas apps release 1.1 en el teléfono conectado. Véase `DESPLIEGUE_STAGING_2026-09-09.md` para la evidencia final. No se cambió Google Play ni se hicieron respaldos Android. Se preservaron los cambios preexistentes.

Firebase `c3-chaclacayo` sigue siendo staging. La firma de las aplicaciones y los proveedores de App Check existentes no se modificaron: Debug en compilaciones de desarrollo y Play Integrity en release. Estas pruebas no certifican una instalación desde Google Play.

## Hallazgos y correcciones

### Avance y giro de la patrulla

Antes, Patrullaje solicitaba GPS aproximadamente cada 5 segundos y enviaba posiciones cada 5–10 segundos en movimiento, con un umbral de desplazamiento de 10 metros. Un filtro de coordenadas añadía retraso y recortaba los giros. Vecino recibía la posición dentro del resultado del cálculo de ruta: el intervalo de recálculo y la respuesta de Directions se sumaban a la espera. Los marcadores Android cambiaban de posición sin animación ni orientación.

Ahora:

- Solicitud GPS de alta precisión cada 2 segundos, envío hasta cada 2 segundos al moverse y latido cada 10 segundos detenido. Son objetivos de muestreo, no una garantía de latencia de extremo a extremo.
- Se descartan lecturas con antigüedad mayor a 10 segundos, precisión peor a 40 metros o fuera de orden. Se conservan coordenadas reales; el suavizado pasa al dibujo del mapa.
- Se transmiten rumbo, precisión y hora de captura ajustada al reloj del servidor. Una cola conflada conserva únicamente el último punto pendiente durante cortes de conexión; la hora de captura evita presentar un dato antiguo como recién capturado.
- El servidor publica `tracking/despachos/{id}/posicion` antes de consultar Directions. Conserva los campos planos anteriores para compatibilidad con la web y aplicaciones anteriores.
- La animación Android recorre los vértices intermedios de una ruta próxima y compatible con el rumbo. Gira por el ángulo corto, conserva el centro del vehículo y corrige la orientación invertida del dibujo policial.
- Se utiliza el detalle de las maniobras de Directions en vez de depender únicamente de su trazado simplificado.
- No se extrapolan posiciones inexistentes. Ante saltos grandes, señal antigua o discrepancias con la ruta, se evita inventar un recorrido. Esto no equivale a un servicio completo de map matching ni al navegador de Uber/inDrive.
- La cámara deja de encuadrarse en cada lectura; el usuario puede explorar el mapa y volver a centrarlo.

### Experiencia de Vecino

Muestra la edad del último punto, desconexión, espera de GPS o señal atrasada. Considera reciente una posición de hasta 20 segundos, con conexión y perteneciente a la unidad asignada. Atenúa el vehículo y retira ETA/progreso cuando la información no está fresca. Los reintentos de suscripción continúan con espera acotada mientras la emergencia siga activa; se detienen al cerrar/cancelar.

Las respuestas atrasadas de rutas no pueden retroceder el GPS ni reactivar un seguimiento cerrado. Al cambiar o retirar la unidad, se eliminan sus coordenadas y la ruta anteriores.

### “Llegué al sitio”

Antes, el botón no mostraba espera ni impedía toques repetidos y dependía del siguiente evento de Firestore para reflejar el resultado. La operación del servidor no depende del GPS.

Ahora muestra “Confirmando llegada…” inmediatamente, bloquea duplicados y refleja la llegada al recibir la respuesta del servidor. La llamada tiene un límite de 12 segundos y la espera de pantalla de 15 segundos. Si no llega confirmación, el mensaje indica cómo reintentar sin prometer que la operación fracasó: puede haberse confirmado en el servidor. No se marca llegada anticipadamente.

La operación continúa siendo idempotente, verifica unidad/asignación/tipo de servicio y registra una sola auditoría. Las lecturas transaccionales se agrupan. La central conserva el cierre de la emergencia.

No hay evidencia suficiente para atribuir la demora observada en campo exclusivamente a una causa: hay que medir red, obtención de credenciales/App Check y arranque del servidor en el teléfono real. No se cambiaron instancias mínimas ni parámetros que impliquen nuevos costos fijos.

### GPS y permisos de Patrullaje

Al abrir o volver a la aplicación se comprueban permisos de ubicación precisa y ajustes de ubicación. Si falta activar la ubicación, se ofrece la resolución nativa de Google Play Services; si ya está activa, no se insiste innecesariamente. Si el usuario rechaza, queda una opción visible para configurarla.

Se evita superponer solicitudes de GPS, alertas de pantalla completa y batería. Estas últimas siguen accesibles mediante configuración explícita. La telemetría se limita a unidades disponibles/en servicio y no registra repetidamente el mismo receptor GPS con cada actualización del mapa.

### Seguridad y web

- La propiedad de una emergencia para tracking procede de un nodo preparado por el servidor desde Firestore. Un vecino ya no puede apropiarse de un nodo de seguimiento cambiando su `vecinoId`, ni usarlo para obtener acceso al despacho de otro vecino.
- Al finalizar se retienen únicamente estado/revisión/hora, sin propietario ni ubicación, para rechazar ejecuciones atrasadas. Ese registro mínimo puede ser eliminado por la retención existente.
- La web rechaza operadores desactivados, roles desconocidos y rutas restringidas con rol ausente; descarta respuestas de autenticación de una sesión anterior.
- Corrección del frente del ícono policial y giro por el ángulo corto en la web.
- Actualización de `qs` en dependencias de Functions. La auditoría de dependencias de producción reportó cero vulnerabilidades al comprobarla; no implica ausencia de todos los riesgos de seguridad.

## Validación local

- Web: lint y build aprobados; 7 pruebas aprobadas.
- Functions: 28 pruebas aprobadas.
- Reglas RTDB: 10 pruebas aprobadas en proyecto demo/emulador, incluidas apropiación, primera escritura y cierre.
- Integración Firestore + RTDB: 4 pruebas aprobadas. Cubren avance durante una ruta lenta, cierre durante respuesta pendiente, retiro de unidad y doble confirmación de llegada con una única auditoría.
- Patrullaje: 5 pruebas aprobadas; revisión estática sin errores y APK debug compilada con caché independiente.
- Vecino: 8 pruebas aprobadas y APK debug compilada; revisión estática sin errores.

La validación Java se habilitó utilizando un directorio corto para sockets locales (`-Djdk.net.unixdomain.tmpdir=C:\Android\java-socket-temp`). La caché original de Gradle tiene entradas de transformación dañadas. No se eliminaron: se creó una caché independiente de dependencias en `C:\Android\c3-build-validation-20260908`, sin copiar los proyectos Android.

Las comprobaciones JavaScript se ejecutaron inicialmente con Node 24.18.0 y se repitieron satisfactoriamente con Node 22.23.2 (web, Functions, reglas RTDB e integración). No se sustituyó la instalación global de Node. Functions mantiene Node 22 como runtime declarado. Android utiliza el JDK 21 declarado por los proyectos actuales.

## Plan original de despliegue y validación de campo

El despliegue coordinado de los puntos 1–3 se autorizó y completó el 9 de septiembre. Los recorridos de campo y una eventual distribución desde Google Play siguen pendientes. El orden documentado fue:

1. Verificar Node 22, compilar release y revisar las configuraciones existentes de firma/App Check sin exponer credenciales.
2. Publicar las funciones modificadas y verificar que todas las emergencias activas tengan autorización de seguimiento preparada por servidor. No endurecer reglas sobre casos activos sin esa comprobación.
3. Publicar reglas RTDB y la web; distribuir las aplicaciones actualizadas por el canal de pruebas acordado.
4. Validar en dos teléfonos: inicio con GPS apagado, permiso aproximado/denegado, ruta con esquinas de 90 grados, detención, desvío, red intermitente, cambio de unidad y llegada con uno/dos toques. Medir diferencia entre hora de captura y visualización, y tiempo de confirmación de llegada.
5. Repetir la prueba desde una instalación release distribuida por Google Play. Debug no valida Play Integrity de release.

No se ejecutaron migraciones, purgas, cambios de facturación ni Cloud Monitoring.
