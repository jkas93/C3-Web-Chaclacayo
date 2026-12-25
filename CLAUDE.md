# C3 Chaclacayo — Contexto del Proyecto

## Ecosistema
Monorepo del Centro de Comando y Control de la Municipalidad de Chaclacayo (Perú).

| Ecosistema | Ruta | Tecnología |
|---|---|---|
| Web central | `apps/web-c3/` | React 19 + TS strict + Vite 8 + Tailwind v4 + Radix UI + Vitest |
| App Patrulla | `apps/android/PatrullajeChaclacayo/` | Kotlin + Compose + Gradle |
| App Vecino | `apps/android/VecinoChaclacayoSeguro/` | Kotlin + Compose + Room + Gradle |
| Core compartido | `apps/android/core-c3/` | Biblioteca Android (mapa, tema) |
| Contratos | `packages/c3-contracts/` | JSON: enums, rutas Firebase, paleta |
| Backend | `backend/functions/` | Cloud Functions v2 (Node 22, JS) |
| Reglas Firebase | `backend/firebase/` | Firestore/RTDB/Storage rules + indexes |
| Pruebas | `backend/tests/` | Firebase Emulator Suite + node:test |
| Ops | `ops/` | Deploy, diagnósticos read-only |

## Gestor de paquetes
**pnpm** (no npm). Lockfiles: `pnpm-lock.yaml` (raíz) y `backend/functions/pnpm-lock.yaml`.

## Comandos principales (desde la raíz)
```powershell
pnpm install                 # Instalar dependencias
pnpm run build               # Build web (requiere .env poblado)
pnpm run dev                 # Servidor de desarrollo Vite
pnpm run lint                # ESLint
pnpm run test:contracts      # Validar contratos compartidos
pnpm run test:web            # Tests Vitest (web)
pnpm run test:functions      # Tests Jest (Cloud Functions)
pnpm run test:rules          # Reglas Firebase (emuladores)
pnpm run test:tracking       # Integración tracking (emuladores)
pnpm run test:retention      # Integración retención (emuladores)
pnpm run test:sla            # Integración SLA (emuladores)
pnpm run test:dispatch       # Integración despacho (emuladores)
```

## Variables de entorno (`.env`, archivo autoritativo)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_GOOGLE_MAPS_API_KEY`
- `VITE_FIREBASE_APP_CHECK_SITE_KEY` (opcional, ReCAPTCHA v3)
- `VITE_DEV_MODE=false` (producción)

## Android
- SDK: `local.properties` (`sdk.dir`) — gitignorado
- Secretos: variables de entorno (`MAPS_API_KEY`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_PASSWORD`, `RELEASE_KEY_ALIAS`) — nunca en disco
- Build: `.\gradlew.bat :core-c3:assembleDebug :patrullaje-app:assembleDebug :vecino-app:assembleDebug`
- Release: `.\gradlew.bat :patrullaje-app:assembleRelease :vecino-app:assembleRelease`

## Despliegue
- **Web (Vercel):** `vercel.json`, buildCommand `pnpm run build`, output `apps/web-c3/dist`
- **Firebase:** `npx firebase deploy --config backend/firebase.json`
- **Staging web:** `ops/deploy/configure-staging-web.cjs` (requiere `C3_VERCEL_PROJECT_ID` y `.env`)

## Arquitectura E2E
Vecino (SOS + GPS + audio) → Cloud Functions (despacho automático, SLA, retención) → Patrulla (FCM, telemetría) → Central web (consola de operadores)

## Seguridad
- App Check unificado (`ENFORCE_WEB_APP_CHECK`, `ENFORCE_VECINO_APP_CHECK`)
- IDs de emergencia generados por servidor (`crypto.randomUUID`)
- Validación de entrada con Zod en callables críticos
- Logging estructurado con `requestId`
- Reglas de Firebase endurecidas (lectura/escritura por rol)

## No subir a git
`.env`, `.env.*`, `local.properties` (contraseñas), `google-services.json`, `serviceAccountKey.json`, `*.jks`, `*.keystore`, `*.pkcs12`, `node_modules/`, `dist/`, `build/`, `.gradle/`
