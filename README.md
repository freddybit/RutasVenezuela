# RutasVenezuela

Plataforma web y base de datos OLTP (PostgreSQL) para la gestión, geolocalización tridimensional, realidad aumentada e itinerarios turísticos y culturales de Venezuela. Proyecto universitario — **Grupo 6**.

> **Documentación adicional:** [Carpeta en Google Drive](https://drive.google.com/drive/folders/1kYGgrsXJRbfS9kT-Iuu_qwI3DOUiXfY5?usp=sharing)

---

## Integrantes del proyecto

- **Freddy Fernández**
- **Diego Mirabal**
- **Gabriel Bracho**

---

## Estructura del directorio raíz

```text
RutasVenezuela/
├── docs/                       # Enunciado, requisitos del Grupo 6 (REQ/VA/REP y mockups M-01…M-11),
│                               # modelo ER, traducción relacional, decisiones.md, design/ y specs/
├── sql/                        # Scripts PostgreSQL: esquema general (create, alter, insert, drop)
│                               # y scripts de tablas, triggers y seguridad lógica por integrante
├── rutas-venezuela-backend/    # API REST en NestJS + TypeORM + PostgreSQL (incluye docker-compose.yml)
├── rutas-venezuela-frontend/   # Aplicación web en Angular + TanStack Table + Tailwind CSS
├── .agents/                    # Skills y configuración de agentes de desarrollo
├── .claude/                    # Configuración auxiliar de agentes
├── AGENTS.md                   # Guía de trabajo del repositorio (SDD + Gitflow)
├── CLAUDE.md                   # Guía de contexto para asistentes
├── .gitignore                  # Archivos y carpetas excluidos de Git
└── README.md                   # Documentación principal del repositorio
```

---

## Cómo clonar el repositorio

```bash
git clone https://github.com/freddybit/RutasVenezuela.git
cd RutasVenezuela
```

Para ubicarte en la rama de integración (`develop`):

```bash
git checkout develop
```

---

## Cómo instalarlo y correrlo

### Requisitos previos

- **Node.js** 22 o superior y **npm**
- **Docker** y **Docker Compose** (recomendado para levantar PostgreSQL 17 localmente) o acceso a una instancia de **PostgreSQL 17 / Supabase**

### 1. Base de datos (PostgreSQL)

#### Opción A — Desarrollo local con Docker (recomendado)

Desde `rutas-venezuela-backend/`, levanta el contenedor de PostgreSQL. Al iniciarse por primera vez, ejecutará automáticamente los scripts de `sql/` (`create.sql`, `alter.sql`, `insert.sql`, triggers y seguridad):

```bash
cd rutas-venezuela-backend
docker compose up -d
```

#### Opción B — Instancia externa (Supabase / PostgreSQL remoto)

Si utilizas una instancia externa, ejecuta los scripts de `sql/` en orden (`create.sql`, `alter.sql`, `insert.sql`, `*_triggers.sql` y `*_seguridad.sql`) y configura las credenciales correspondientes en el archivo `.env` del backend con `DB_SSL=true`.

### 2. Backend (`rutas-venezuela-backend`)

1. Ingresa al directorio del backend y crea el archivo de variables de entorno a partir de la plantilla:

   ```bash
   cd rutas-venezuela-backend
   cp .env.example .env
   ```

   > En PowerShell puedes usar `Copy-Item .env.example .env`. Si usas el contenedor de Docker local, ajusta `DB_SSL=false` en `.env`.

2. Instala las dependencias y compila el proyecto:

   ```bash
   npm install
   npm run build
   ```

3. Inicia el servidor:

   ```bash
   # Modo desarrollo (observa cambios en dist/)
   npm run start:dev

   # O ejecución estándar
   npm start
   ```

   La API quedará disponible en `http://localhost:3000`.

### 3. Frontend (`rutas-venezuela-frontend`)

1. En otra terminal, ingresa al directorio del frontend e instala las dependencias:

   ```bash
   cd rutas-venezuela-frontend
   npm install
   ```

2. Inicia el servidor de desarrollo:

   ```bash
   npm start
   ```

   La aplicación estará disponible en `http://localhost:4200` (el archivo `proxy.conf.json` redirige automáticamente las peticiones `/api` hacia `http://localhost:3000`).

### Comandos útiles de verificación

```bash
# Backend (desde rutas-venezuela-backend/)
npm test          # Pruebas unitarias (Vitest)
npm run test:e2e  # Pruebas end-to-end
npm run lint      # Linter (Oxlint)

# Frontend (desde rutas-venezuela-frontend/)
npm test          # Pruebas unitarias (Vitest)
npm run lint      # Linter (Angular ESLint)
npm run build     # Build de producción
```

---

## Tecnologías principales utilizadas

| Capa | Tecnologías |
| :--- | :--- |
| **Base de datos** | PostgreSQL 17 (OLTP, PL/pgSQL, triggers, seguridad lógica por roles con `GRANT`/`REVOKE`), Docker Compose, Supabase |
| **Backend** | Node.js 22, TypeScript 5.9, NestJS 12, TypeORM, `class-validator`, `class-transformer`, Express |
| **Frontend** | Angular 22 (standalone components, signals), TypeScript 6, TanStack Table (`@tanstack/angular-table` v9), Tailwind CSS v4 |
| **Calidad y pruebas** | Vitest 5, Oxlint, Angular ESLint, Prettier |
| **Metodología** | Spec-Driven Development (SDD) y Gitflow |

---