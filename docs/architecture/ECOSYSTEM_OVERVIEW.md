# Arquitectura del Ecosistema C3 Chaclacayo

## Topología de carpetas (Monorepo)

```text
├── apps/
│   ├── web-c3/          # Consola web C3-Web-Chaclacayo (React 19 + TS Strict + Vite 8)
│   └── android/         # Suite móvil unificada Gradle (:core-c3, :patrullaje-app, :vecino-app)
├── packages/
│   └── c3-contracts/    # Fuente única de enums, rutas Firebase y paleta operativa
├── backend/
│   ├── firebase/        # firestore.rules, database.rules.json, storage.rules e índices
│   ├── firebase.json    # Configuración Firebase unificada (reglas + functions + emulators) y .firebaserc
│   ├── functions/       # Cloud Functions v2 modularizadas en src/{config,domain,services,triggers,callables,scheduled}
│   └── tests/           # Suites de reglas e integración contra Firebase Emulator Suite
├── ops/
│   ├── config/          # Plantillas de configuración por entorno
│   ├── deploy/          # Verificación de variables y helpers de despliegue Web/Vercel
│   └── diagnostics/     # Scripts read-only, preflight RTDB y utilidades de auditoría con ADC
└── docs/
    ├── architecture/    # Documentación viva de arquitectura y contratos
    └── archive/         # Informes históricos de incidentes y despliegues
```

## Flujo de Intercomunicación End-to-End

1. **Vecino (`:vecino-app`)**:
   - Autentica por DNI + clave, vincula su `deviceId` único (`vincularDispositivoVecino`), y dispara emergencias vía callable `crearEmergenciaVecino` con validación de App Check (`PlayIntegrityAppCheckProviderFactory` en release).
   - Transmite GPS en `tracking/emergencias/{emergenciaId}` (solo bajo propiedad del `vecinoId` autenticado) y sube audio AAC/OPUS en `emergencias_audio/{emergenciaId}/` vía WorkManager `@HiltWorker`.
2. **Backend (`backend/functions` + Reglas Firebase)**:
   - `asignarUnidadCercana` prepara permisos en `tracking/despachos/{emergenciaId}` y despacha por distancia geodésica usando GPS RTDB fresco (`<= 30 min`) + FCM de alta prioridad.
   - `sincronizarRutaDespachoPor*` calcula rutas por carretera mediante Google Directions API y actualiza ETA/progreso monótono en RTDB + Firestore.
   - `vigilarSlaOperativo` genera/cierra alertas `alertas_operativas/{codigo}_{id}` cada minuto y `aplicarPoliticaRetencion` purga datos expirados (>180d) y tracking (>24h).
3. **Patrulla (`:patrullaje-app`)**:
   - Recibe despachos por FCM sin abrir UI desde segundo plano (usa notificación de alta prioridad + alarma sin dejar el volumen del teléfono alterado), reporta telemetría con filtro pasa-alto de acelerómetro en `tracking/patrulleros/{uid}` y confirma llegada mediante `confirmarLlegadaUnidad`.
4. **Central (`apps/web-c3`)**:
   - Usa un `C3RealtimeProvider` único que comparte suscripciones Firestore/RTDB filtradas por rol (`ADMIN | POLICIA | SALUD | BOMBEROS`), App Check (`ReCaptchaV3Provider` opcional según `VITE_FIREBASE_APP_CHECK_SITE_KEY`), manejo explícito de errores con `ToastProvider` + `MapsErrorBoundary`, y vistas protegidas/públicas consistentes con `packages/c3-contracts`.
