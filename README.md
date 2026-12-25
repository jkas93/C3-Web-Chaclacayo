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

- Node.js 22.x y `pnpm` (gestor único del monorepo; no usar `npm`)
- Java 21 (Firebase Emulator Suite y Android Gradle)
- Android SDK 35 (compilación/lint local de apps móviles)

## Desarrollo y validación local

1. Copiar `.env.example` como `.env` en la raíz del repositorio y completar las variables requeridas (incluyendo `VITE_FIREBASE_APP_CHECK_SITE_KEY` cuando se active ReCAPTCHA en Web). `.env` es el archivo único y autoritativo para Vite en `dev`, `build` y `preview`; no usar `.env.local` en producción.
2. Instalar y ejecutar las suites desde la raíz:

```powershell
pnpm install
pnpm run test:contracts
pnpm run lint
pnpm run test:web
pnpm run build
pnpm run test:functions
pnpm run test:rules
pnpm run test:tracking
pnpm run test:retention
pnpm run test:sla
pnpm run test:dispatch
```

Para desarrollo web en vivo:

```powershell
pnpm run dev
```

Para Android (`apps/android/`):

```powershell
cd apps/android
.\gradlew.bat :core-c3:testDebugUnitTest :patrullaje-app:testDebugUnitTest :vecino-app:testDebugUnitTest :patrullaje-app:lintDebug :vecino-app:lintDebug
```

Las credenciales de firma (`RELEASE_STORE_FILE`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD`) y `MAPS_API_KEY` deben pasarse por variables de entorno o secretos de CI, nunca en `local.properties`.

## Despliegue

- **Web (Vercel):** `vercel.json` compila con `pnpm run build` y publica `apps/web-c3/dist` con cabeceras CSP, `X-Frame-Options`, `Permissions-Policy` y `X-Robots-Tag`.
- **Variables de staging en Vercel:** `node ops/deploy/configure-staging-web.cjs` sincroniza las variables desde `.env` (requiere `.env` poblado y `C3_VERCEL_PROJECT_ID` definido cuando se valide el proyecto destino; no se ejecuta en CI automático sin secretos).
- **Firebase:** desplegar reglas, índices y Functions apuntando a `backend/firebase.json`:

```powershell
npx firebase deploy --config backend/firebase.json
```

Nunca subir `.env`, `serviceAccountKey.json`, `google-services.json`, keystores ni reportes de migración al repositorio.
