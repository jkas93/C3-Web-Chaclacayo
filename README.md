# Ecosistema C3 Chaclacayo

Monorepo integral del Centro de Comando y Control de la Municipalidad de Chaclacayo:

- `apps/web-c3/` — Consola web React 19 + TypeScript strict + Vite 8.
- `apps/android/` — Multiproject Gradle unificado con `:core-c3`, `:patrullaje-app` y `:vecino-app` (incluye Play Integrity App Check en `release`).
- `packages/c3-contracts/` — Contratos compartidos de enums, rutas RTDB/Firestore/Storage y paleta de marca.
- `backend/firebase/` y `backend/functions/` — Reglas endurecidas de Firestore/RTDB/Storage, índices y Cloud Functions v2 modularizadas.
- `backend/tests/` — Pruebas de reglas e integración en Firebase Emulator Suite.
- `ops/` — Scripts operativos y diagnósticos con Application Default Credentials (sin credenciales hardcodeadas).
- `docs/architecture/ECOSYSTEM_OVERVIEW.md` — Arquitectura e intercomunicación del ecosistema.

## Requisitos

- Node.js 22.x y npm
- Java 21 (Firebase Emulator Suite y Android Gradle)
- Android SDK 35 (compilación/lint local de apps móviles)

## Desarrollo y validación local

1. Copiar `.env.example` como `.env` en la raíz del repositorio y completar las variables requeridas (incluyendo `VITE_FIREBASE_APP_CHECK_SITE_KEY` cuando se active ReCAPTCHA v3 en Web).
2. Instalar y ejecutar las suites desde la raíz:

```powershell
npm ci
npm run test:contracts
npm run lint
npm run test:web
npm run build
npm run test:functions
npm run test:rules
npm run test:tracking
npm run test:retention
npm run test:sla
npm run test:dispatch
```

Para desarrollo web en vivo:

```powershell
npm run dev
```

Para Android (`apps/android/`):

```powershell
cd apps/android
.\gradlew.bat :core-c3:testDebugUnitTest :patrullaje-app:testDebugUnitTest :vecino-app:testDebugUnitTest :patrullaje-app:lintDebug :vecino-app:lintDebug
```

## Despliegue

- **Web (Vercel):** `vercel.json` compila con `npm run build` y publica `apps/web-c3/dist` con cabeceras CSP, `X-Frame-Options`, `Permissions-Policy` y `X-Robots-Tag`.
- **Firebase:** desplegar reglas, índices y Functions apuntando a `backend/firebase/firebase.json`:

```powershell
npx firebase deploy --config backend/firebase/firebase.json
```

Nunca subir `.env`, `serviceAccountKey.json`, `google-services.json`, keystores ni reportes de migración al repositorio.
