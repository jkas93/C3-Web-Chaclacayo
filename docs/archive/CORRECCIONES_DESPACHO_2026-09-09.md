# Correcciones locales de despacho

Estado: implementadas y probadas localmente; pendientes de autorización expresa para publicar. No modifican Android ni sus APK. No se realizaron respaldos, commits ni pushes en esta intervención.

## Criterio aplicado

El despacho automático selecciona la menor distancia geográfica directa entre las candidatas elegibles del conjunto consultado. Usa GPS RTDB, no coordenadas administrativas Firestore. No equivale a menor tiempo por calles ni garantiza la ubicación física exacta entre muestras GPS.

Elegibilidad: mismo servicio, estado disponible, no marcada inactiva, token FCM presente, cuenta Auth habilitada y claims de patrullero/servicio correctos. Coordenadas en rango, distintas de cero; precisión 0–40 m; captura y recepción no mayores de 30 segundos ni adelantadas más de 5 segundos. Captura y precisión ausentes se rechazan: todos los participantes deben usar la APK actual que envía esos campos.

La transacción vuelve a validar disponibilidad, servicio, token y frescura; si falla una candidata se prueba la siguiente. La lista se calcula desde una lectura de GPS: no constituye una instantánea atómica de todos los teléfonos y Auth/RTDB/Firestore al mismo tiempo. Ante ausencia de candidatas válidas, el incidente queda en cola en lugar de usar coordenadas antiguas.

El trigger de GPS reevalúa hasta diez casos en cola por prioridad/antigüedad cuando la unidad está disponible. Esto permite recuperar el despacho si la disponibilidad se activó antes del GPS. Agrega lecturas al flujo de telemetría y debe medirse en la prueba de carga. Los reintentos sin cambios no repiten la auditoría de cola ni reinician su antigüedad.

## Notificaciones y auditoría

La asignación y su auditoría se guardan en la misma transacción con criterio, distancia y hora GPS utilizada. Los estados de envío son PENDIENTE_ENVIO, ENVIADA_A_FCM y ERROR_ENVIO. Una falla FCM conserva la asignación y registra un error de notificación separado; la tabla de Incidentes advierte a la central que contacte a la unidad. No se implementó un acuse de recepción del dispositivo: enviado a FCM no significa recibido ni aceptado por el policía.

## Validación

- Nueve pruebas de integración Firestore/RTDB emulados: menor distancia RTDB, posición antigua, ausencia de GPS, exclusiones, segunda candidata, error FCM, concurrencia, GPS inválido y recuperación de cola. Nueve aprobadas. Auth y envío FCM se sustituyen por respuestas controladas; no certifica entrega física.
- Suite existente Functions: 28 aprobadas.
- Web: lint y compilación aprobados.
- No se sembraron incidentes ni cambiaron unidades en staging. No se consultó Maps real en estas pruebas.

## Publicación coordinada pendiente

Tras autorización, desplegar las cuatro Functions que consumen la selección: asignarUnidadCercana, reintentarDespachoAlLiberarUnidad, actualizarDisponibilidadUnidad y sincronizarRutaDespachoPorUnidad. Publicar también la web para el aviso de notificaciones. Comprobar antes los índices de cola, permisos de lectura Auth y que las unidades de prueba emitan GPS completo.

Después, ensayo supervisado con dos unidades y teléfonos distintos: invertir cercanía, desconectar GPS/red, ocupar la primera candidata y comprobar la segunda, recuperación de cola, notificación física y llegada. No iniciar operación municipal real basándose solo en pruebas automatizadas.
