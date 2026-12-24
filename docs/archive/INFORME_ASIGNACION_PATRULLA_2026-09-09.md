# Informe de comprobación de despacho — C3 Chaclacayo

Fecha: 9 septiembre 2026. Corte remoto: 18:49:45, America/Lima. Entorno: Firebase `c3-chaclacayo`, desarrollo/staging. Código web/backend local: commit `c90de4c`.

## Dictamen

**No se puede garantizar que el sistema actual asigne la patrulla físicamente más cercana ni la que llegue antes.** Sí existe un algoritmo que selecciona la menor distancia geográfica entre los registros Firestore elegibles, pero utiliza una fuente distinta del GPS actual y omite controles necesarios. No recomiendo dar por certificada la asignación automática antes de corregir y repetir la prueba de campo.

Esta revisión prioriza el despacho solicitado; no constituye certificación integral de todas las pantallas, teléfonos, redes y flujos operativos. No se ejecutaron incidentes reales, notificaciones de prueba hacia policías, cambios de disponibilidad, despliegues, commits/pushes ni respaldos Android durante esta auditoría.

## Qué hace hoy

1. El backend recibe un nuevo documento de emergencia y prepara su seguimiento.
2. Busca documentos en `patrulleros` con estado `DISPONIBLE` y el mismo servicio del incidente: Policía para Policía, etc.
3. Descarta registros sin latitud/longitud numéricas y calcula distancia geográfica con Haversine usando **coordenadas de Firestore**.
4. Ordena por esa distancia y escoge la primera candidata.
5. Relee emergencia y candidata dentro de una transacción, comprueba disponibilidad/servicio y asigna; la unidad pasa a `EN_SERVICIO` y el incidente a `DESPACHADA`.
6. Envía FCM si hay token y registra auditoría. El cálculo de ruta/ETA ocurre después; no determina qué unidad gana.

Referencias: `functions/index.js:39`, `:650`, `:670`, `:681`, `:698`, `:741`, `:763`.

## Hallazgos que impiden la garantía

### 1. Fuente de ubicación incorrecta para el despacho — crítico

Patrullaje publica las posiciones en `tracking/patrulleros/{uid}` de Realtime Database. El asignador consulta `patrulleros/{uid}.latitud/longitud` de Firestore y no lee ese GPS. El sincronizador de ruta RTDB actualiza el seguimiento del incidente, no las coordenadas del documento de unidad utilizado para seleccionar.

Por ello el mapa puede mostrar un punto distinto del usado por el despacho. Además, el alta de unidades inicializa coordenadas municipales fijas; estas coordenadas administrativas pueden seguir siendo elegibles al pasar la unidad a disponible, aunque no correspondan a una captura GPS real.

Referencias: `LocationTelemetryService.kt:181` en Patrullaje; `functions/index.js:681`, `:879`, `:990`.

### 2. No exige GPS fresco ni calidad válida — crítico

El filtro de asignación no verifica antigüedad, hora de captura, precisión, presencia online ni rangos de coordenadas de la unidad; tampoco excluye explícitamente `0,0`. Una posición muy antigua sigue participando si es numérica. `ultimaActualizacion` de Firestore también cambia al actualizar disponibilidad, por lo que no demuestra por sí sola la fecha de captura del GPS.

### 3. No selecciona por calles ni tiempo de llegada — limitación funcional

La distancia comparada es geográfica directa. No incorpora sentidos de circulación, puentes, barreras, accesos o tráfico. Una patrulla más cercana en línea recta puede tardar más en llegar. El ETA mostrado después de asignar no corrige esta elección.

### 4. Carrera con la primera candidata — alto

Si otra operación ocupa la primera candidata entre la consulta y la transacción, el sistema deja el caso `PENDIENTE_SIN_UNIDAD` con `UNIDAD_YA_NO_DISPONIBLE`. No intenta inmediatamente con la segunda candidata disponible. Existe reintento al cambiar una unidad de no disponible a disponible, pero no se dispara solamente porque otra unidad ya esté libre ni por una nueva posición GPS.

Referencia: `functions/index.js:694`, `:730`, `:778`.

### 5. Asignación no equivale a recepción — alto

No se exige token FCM para asignar. Tampoco se consulta la habilitación de Firebase Auth ni se filtra `activo=false` dentro de este selector. La presencia de un token no demuestra entrega al teléfono. Si falla el envío después de la transacción, el caso ya puede estar despachado mientras se registra `ERROR_DESPACHO`; hace falta distinguir asignación, notificación y acuse.

## Estado remoto observado

Se consultaron registros operativos, no solo cuentas de usuario. Alias anónimos; no se incluyen nombres, placas, UID, posiciones ni tokens.

| Registro | Servicio | Disponibilidad | GPS RTDB | Elegible por el filtro actual |
| --- | --- | --- | --- | --- |
| Unidad 1 | Policía | Fuera de servicio | Sin nodo de posición | No |
| Unidad 2 | Policía | Disponible | Última actualización hace aproximadamente 8 h 35 min | Sí |

Las dos cuentas asociadas existen, están habilitadas y tienen claim `PATRULLERO`; ambas conservan token FCM, cuya entrega no se probó. Solo se encontraron dos documentos de unidades operativas en este proyecto. Tener más usuarios creados no demuestra tener más unidades elegibles y transmitiendo GPS.

La unidad disponible presentaba una diferencia aproximada de 58 metros entre las coordenadas Firestore y RTDB. Ambas referencias estaban antiguas; esa diferencia no permite inferir su ubicación física actual. Cero emergencias activas al corte. Los valores son una fotografía puntual, no monitoreo continuo.

Metadatos remotos: `asignarUnidadCercana` y `sincronizarRutaDespachoPorUnidad` ACTIVE, Node 22, actualización 9 septiembre; `reintentarDespachoAlLiberarUnidad` ACTIVE, Node 22, actualización 28 agosto. Esto comprueba presencia/estado de despliegue, no constituye una comparación byte a byte de fuentes remotas ni una nueva UAT real.

## Pruebas reproducibles ejecutadas

Se invocó el handler real del código local con Firestore y RTDB emulados, proyecto aislado `demo-c3-dispatch-audit`. No se utilizó Firebase real para sembrar casos y no se enviaron FCM.

| Escenario | Resultado comprobado |
| --- | --- |
| Dos candidatas disponibles, otra ocupada y otra de Salud | Elige la menor distancia Firestore de Policía disponible. |
| Candidata cercana con coordenada de hace 30 días | La asigna: reproduce ausencia de filtro de frescura. |
| Firestore y GPS RTDB invierten cuál es la cercana | Elige según Firestore e ignora la más cercana según RTDB. |
| Única candidata sin token FCM y con `activo=false` | La asigna igualmente. |
| La primera candidata se ocupa antes de la transacción, otra sigue libre | Deja el incidente en cola sin intentar la segunda. |

**5/5 pruebas completadas. Cuatro reproducen riesgos; no significa cinco criterios de calidad aprobados.** En la prueba de carrera se simuló determinísticamente el cambio de disponibilidad justo antes de la transacción. Archivo: `tests/dispatch-audit.integration.test.mjs`.

## Condiciones para certificar antes de campo

1. Unificar el selector con GPS real RTDB, con hora de captura, frescura y precisión verificadas. No usar coordenadas municipales iniciales como posición real.
2. Definir «más cercana»: menor distancia directa o menor tiempo por ruta. Si se exige la más rápida por calles, comparar rutas/tiempos antes de asignar y definir qué hacer cuando Maps no responda.
3. Reintentar con las siguientes candidatas cuando la primera deje de estar disponible, conservando protección transaccional.
4. Separar estado disponible, ubicación válida, notificación enviada y acuse recibido. No presentar una asignación como atención confirmada.
5. Ensayar con al menos dos unidades policiales realmente disponibles, teléfonos distintos y GPS fresco: invertir posiciones, desconectar la más cercana, ocuparla simultáneamente y comprobar cola/alternativa.
6. Registrar por decisión las candidatas elegibles/excluidas, razón, edad GPS y distancia/tiempo comparado, con acceso restringido y retención apropiada. La auditoría actual del ganador no basta para reconstruir todos los candidatos históricos.

## Alcance restante de la comprobación completa

Siguen pendientes la UAT física actual de SOS, recepción/alarma, seguimiento en ambos clientes, llegada con red variable y cierre desde central, así como la validación autenticada del mapa web después de la corrección de su clave. Los resultados de compilaciones y pruebas anteriores son antecedentes, no sustituyen estos recorridos con el personal presente.

No se implementaron correcciones funcionales en esta auditoría: la solicitud fue comprobar y emitir informe. Los scripts de consulta solo leen y muestran datos sanitizados; no se publicó el informe ni sus resultados en Git.
