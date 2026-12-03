# Spec 00: Arquitectura Base y Setup del Proyecto

- **Estado:** Completada
- **Rama Gitflow:** `feature/00-arquitectura`
- **Requisitos cubiertos:** Transversales del enunciado (`docs/Proyectosep26ene27.pdf`), `D-01`…`D-23` (`docs/decisiones.md`)
- **Mockups / Diseño:** `docs/design/sistema-de-diseno.md`
- **Responsable(s):** Equipo Grupo 6

---

## 1. Objetivo y Alcance

Definir la arquitectura base, estructura de carpetas, contratos transversales de API, estrategia de autenticación/seguridad y criterios de arranque desde cero para:
- `rutas-venezuela-backend/` (API REST en NestJS 12 + TypeORM + PostgreSQL)
- `rutas-venezuela-frontend/` (SPA en Angular 22 + TanStack Table + Tailwind CSS)
- Integración con `sql/` mediante `docker-compose.yml` (o PostgreSQL gestionado como Supabase vía `DB_SSL=true`).

**Fuera de alcance de esta spec:**
- Lógica de negocio de módulos funcionales específicos (`auth`, `hitos`, `cronogramas`, `rutas`, `reportes`, etc.), los cuales tendrán su propia spec (`01-auth`, `02-...`).
- Modificación de `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts de autor existentes.

---

## 2. Stack Tecnológico y Decisiones Aplicables

Según `docs/decisiones.md`:
- **Base de datos (`D-01`, `D-07`, `D-12`):** PostgreSQL 17 (OLTP). Toda regla de integridad implícita y explícita vive en la base de datos (`CHECK`, `UNIQUE`, `FK`, triggers y funciones PL/pgSQL).
- **Backend (`D-01`):** NestJS 12 + TypeORM (`synchronize: false`) + PostgreSQL (`pg`), arquitectura **MSC** (`models/`, `services/`, `controllers/`, `dto/`), **ESM** (imports relativos terminados en `.js`, `import.meta.dirname`), pruebas con **Vitest** (`vi.fn()`), linter `oxlint` + `prettier`.
- **Frontend (`D-02`, `D-03`, `D-08`, `D-09`, `D-11`, `D-14`, `D-15`, `D-16`, `D-19`, `D-21`):**
  - Angular 22 (standalone components, `signals`/`computed`, `@if/@for`, `inject()`), sin monorepo.
  - Tablas de datos con `@tanstack/angular-table` (motor headless) con `manualPagination`, `manualSorting` y `manualFiltering`.
  - Tailwind CSS + componentes propios + Material Symbols + Paleta "Azul Orinoco + Oro" (`docs/design/sistema-de-diseno.md`).
  - Linter `angular-eslint` (`npm run lint`).
- **Reportes (`D-23`, reemplaza `D-10`):** Nativos integrados dentro de la UI de Angular con botón para exportar a PDF (el backend entrega los datos agregados vía API REST).

---

## 3. Base de Datos y SQL Aplicable

- **Entorno principal (Supabase):** Conexión directa desde NestJS al PostgreSQL gestionado de Supabase configurando `.env` con `DB_SSL=true` (sin necesidad de Docker). Los scripts de `sql/` deben ejecutarse previamente en la instancia de Supabase en el orden oficial.
- **Entorno local opcional (`docker-compose.yml` en `rutas-venezuela-backend/`):** Para levantar PostgreSQL 17 en local sin depender de la nube (`DB_SSL=false`), montando automáticamente en orden:
  1. `01_create.sql` (`sql/create.sql`)
  2. `02_alter.sql` (`sql/alter.sql`)
  3. `03_insert.sql` (`sql/insert.sql`)
  4. Scripts de triggers/funciones por autor (ej. `04_freddy_fernandez_triggers.sql`)
  5. Scripts de seguridad lógica por autor (ej. `05_freddy_fernandez_seguridad.sql`)
- **Seguridad lógica (`D-07`, `D-12`):**
  - Roles de grupo (`NOLOGIN`) definidos en PostgreSQL: `rv_administrador`, `rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio` y `rv_app` (rol de la API).
  - Prohibido editar scripts SQL de otro integrante o `create.sql`/`alter.sql` sin aprobación explícita.
- **Conexión desde NestJS (`.env`):**
  - `PORT`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` (`false` local, `true` para PostgreSQL gestionado como Supabase), `DB_LOGGING`.

---

## 4. Estructura de Carpetas

### Backend (`rutas-venezuela-backend/`)
```text
rutas-venezuela-backend/
├── docker-compose.yml
├── .env.example
├── package.json
├── vitest.config.ts
├── vitest.config.e2e.ts
└── src/
    ├── main.ts
    ├── app.module.ts
    ├── app.controller.ts           # Healthcheck GET /api/health
    ├── config/                     # Configuración TypeORM / env
    ├── common/
    │   ├── dto/paginacion.dto.ts   # PaginacionDto + helper paginar()
    │   ├── filters/                # database-exception.filter.ts
    │   ├── guards/                 # AuthBasicaGuard, RolesGuard
    │   ├── decorators/             # @Roles(...)
    │   └── enums/                  # Roles de plataforma
    └── modules/                    # Un folder por módulo de dominio (MSC)
        └── <modulo>/
            ├── <modulo>.module.ts
            ├── controllers/
            ├── services/
            ├── models/
            └── dto/
```

### Frontend (`rutas-venezuela-frontend/`)
```text
rutas-venezuela-frontend/
├── proxy.conf.json                 # Proxy /api -> http://localhost:3000
├── package.json
└── src/
    ├── styles/tokens.css           # Tokens de docs/design/sistema-de-diseno.md
    ├── environments/
    └── app/
        ├── app.config.ts
        ├── app.routes.ts
        ├── core/                   # auth service, interceptor headers sesión, guards, layout
        ├── shared/                 # data-table (TanStack), paginador, modales, inputs
        └── features/               # Rutas lazy por dominio
```

---

## 5. Contratos Transversales de API

### Prefijo y Healthcheck
- Todos los endpoints llevan prefijo global `/api`.
- **`GET /api/health`** (público): retorna `200` con `{ "status": "ok" }` (y verificación de conexión a PostgreSQL si aplica).

### Paginación, Ordenamiento y Búsqueda en Servidor (`D-03`, `D-05`)
Todo endpoint de listado tabular acepta:
- `page` (number, default `1`, min `1`)
- `limit` (number, default `10`, max `100`)
- `sortBy` (string, validado contra lista blanca de columnas permitidas por endpoint)
- `order` (`ASC` | `DESC`, default `ASC`)
- `q` (string, búsqueda textual opcional) + filtros específicos del recurso.

Respuesta estándar:
```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0,
    "sortBy": "campo",
    "order": "ASC"
  }
}
```

### Seguridad y Manejo de Errores
- **Auth básica para demo (`D-21`):** Sin JWT ni encriptación. `POST /api/auth/login` valida usuario en BD en texto plano y devuelve `{ id, rol, nombre }`. El frontend guarda la sesión en `sessionStorage` y un interceptor adjunta los headers `X-Usuario-Id` y `X-Rol` en cada petición; ante `401` limpia la sesión y redirige a login. En backend, `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)` validan los headers por ruta.
- **Errores PostgreSQL:** `database-exception.filter.ts` traduce códigos de Postgres (`23505` → `409 Conflict`, `23503`/`23514`/`23502`/`P0001` de triggers → `400 Bad Request`) con mensajes claros en español.

---

## 6. Criterios de Aceptación del Setup Inicial (AI-TDD)

- [x] **CA-01:** `docker-compose.yml` configurado en `rutas-venezuela-backend/` con PostgreSQL 17 y los 5 scripts SQL en orden (opcional local; Supabase es el entorno principal vía `DB_SSL=true`).
- [x] **CA-02:** `rutas-venezuela-backend/` compila (`npm run build`), pasa `npm run lint` y `npm test` (Vitest, 18/18 tests), y expone `GET /api/health` devolviendo `200 { "status": "ok" }`.
- [x] **CA-03:** `rutas-venezuela-backend/` incluye `PaginacionDto` + `paginar()`, `DatabaseExceptionFilter`, `AuthBasicaGuard` y `RolesGuard` con pruebas unitarias pasando.
- [x] **CA-04:** `rutas-venezuela-frontend/` (Angular 22 + Tailwind CSS + `@tanstack/angular-table`) compila (`npm run build`), pasa `npm run lint` (`angular-eslint`) y `npm test` (1/1) con tokens de `docs/design/sistema-de-diseno.md`, `core/` (interceptor de headers `X-Usuario-Id`/`X-Rol` + layout), `shared/` (componente reutilizable de tabla TanStack) y proxy `/api`.
- [x] **CA-05:** No se modificó ningún archivo existente de `sql/`.

---

## 7. Desglose de Tareas (Orquestador → Workers)

Una vez aprobada esta spec:
1. **Backend Scaffolding (Worker `backend-dev` / Hydrogen):** Inicializar proyecto NestJS 12 ESM + TypeORM + Vitest + `docker-compose.yml` + `.env.example` + `GET /api/health` + `PaginacionDto` + `DatabaseExceptionFilter` + tests.
2. **Frontend Scaffolding (Worker `frontend-dev` / Hydrogen):** Inicializar proyecto Angular 22 + Tailwind CSS + `@tanstack/angular-table` + `angular-eslint` + `tokens.css` + `core/` + `shared/data-table` + `proxy.conf.json`.
3. **Verificación (Orquestador Neon + `docs-reviewer`):** Revisar diffs, correr `docker compose`, `build`/`lint`/`test` en ambos proyectos y actualizar `docs/trazabilidad.md`.
