# GPS obligatorio y respuesta del cambio de disponibilidad

Backend publicado en staging el 09/09/2026. APK entregada en el teléfono; instalación de Patrullaje 1.2 y prueba física pendientes. Android no se respalda ni se publica en Git.

## Patrullaje 1.2 (código 3)

- Después de autenticarse, GPS apagado o permiso preciso ausente impiden acceder a la operación. Cancelar el diálogo no permite saltar el requisito. Se puede volver a Configurar.
- Al iniciar patrullaje se exige GPS y notificaciones habilitadas; se obtiene una lectura de hasta 10 segundos y precisión máxima de 40 m. Se publica ese punto en RTDB antes de pedir disponibilidad al servidor.
- Se escucha el cambio de proveedores de ubicación en actividad y servicio. Apagar GPS bloquea la operación y suspende la transmisión; se solicita retirar el punto de tracking y aparece una notificación persistente para volver a la app. No se cancela automáticamente una emergencia asignada.
- El aviso depende de que Android permita ejecutar el servicio y mostrar notificaciones. No es posible garantizarlo si el usuario fuerza la detención de la app, el sistema mata el proceso o revoca permisos. Sin conexión, la retirada remota no es inmediata; el filtro de GPS fresco del backend es la segunda barrera.
- Se permite salir de servicio aun con GPS apagado. En la pantalla de bloqueo se exige confirmación y se advierte que una emergencia asignada regresa a cola.
- El botón responde visualmente inmediatamente, evita doble envío y muestra errores. Obtención inicial de GPS limitada a 8 s, callable a 10 s y operación de inicio completa a 18 s. El timeout no demuestra que el servidor no haya procesado la solicitud: se debe revisar el estado antes de reintentar.
- El estado visible se actualiza con confirmación del servidor; no se declara disponible anticipadamente. La salida no espera GPS. La pantalla principal mantiene el bloqueo de salida rápida cuando está atendiendo una emergencia.

## Servidor

`actualizarDisponibilidadUnidad` exige GPS RTDB válido para DISPONIBLE. Revalida vigencia y estado de unidad en la transacción para evitar liberarla como disponible si entró en servicio simultáneamente. FUERA_DE_SERVICIO no exige GPS. El servidor no puede leer el interruptor físico del teléfono: valida evidencia GPS reciente, mientras Android controla el ajuste local.

## Evidencia y límites

Once pruebas de integración de despacho/disponibilidad aprobadas en emuladores, sin incidentes ni notificaciones reales. Suite Functions existente: 28 aprobadas. Patrullaje: ocho pruebas aprobadas (tres nuevas de antigüedad y precisión GPS), lint final cero errores y APK release compilada correctamente. Se verificaron firma permanente, versión 1.2 (3) y alineación de la APK final.

APK: `C:\Android\Aplicaciones\ENTREGA_C3_ACTUAL_2026-09-09\C3-Patrullaje-v1.2-release.apk`. SHA-256: `E7B5A874F4499BB7F04A4D8F3D7DFA5D14E553B76D8AF800D39F4659150D9267`. La prueba física sigue pendiente.

Entrega posterior completada el 09/09/2026: ambas APK y LEEME-PRUEBAS.txt copiados a `/sdcard/Download/C3-Pruebas-2026-09-09` del teléfono conectado. SHA-256 de ambas copias verificados contra los originales. Patrullaje 1.2 (3) y Vecino 1.1 (2) son las versiones actuales. El teléfono aún tiene instaladas ambas aplicaciones en 1.1 (2): copiar los instaladores no actualiza las aplicaciones. Patrullaje 1.1 no incluye este bloqueo obligatorio.

Despliegue Firebase completado correctamente para `asignarUnidadCercana`, `reintentarDespachoAlLiberarUnidad`, `sincronizarRutaDespachoPorUnidad` y `actualizarDisponibilidadUnidad`, en `c3-chaclacayo` (staging). Web publicada en https://c3-chaclacayo.vercel.app con deployment `dpl_CTn2Q7j9B5PE8vwtjiKeF1VQpKAM`; respuesta HTTP 200 y referencia al bundle actual `index-DuwJlPIn.js` verificadas. Esto no sustituye la prueba funcional autenticada ni la prueba de campo.
