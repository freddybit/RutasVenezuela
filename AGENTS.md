# RutasVenezuela — Guía de Trabajo (Antigravity + SDD + Gitflow)

Plataforma web y base de datos OLTP (PostgreSQL) de rutas turísticas y culturales de Venezuela. Proyecto universitario del Grupo 6.

## Estructura del repositorio

- `docs/` — Enunciado (`Proyectosep26ene27.pdf`), requisitos del Grupo 6 (`RutasVenezuela_Grupo6.pdf`: REQ/VA/REP, mockups M-01…M-11), ER y traducción relacional, `decisiones.md`, `design/` y `specs/`.
- `sql/` — Esquema (`create.sql`, `alter.sql`, `insert.sql`, `drop.sql`) y scripts por autor (`freddy_fernandez*.sql`, `diego_mirabal.sql`, `gabriel_bracho.sql`). La autoría por integrante es requisito de evaluación.
- `rutas-venezuela-backend/` — API NestJS + TypeORM + PostgreSQL (a construir desde cero bajo SDD).
- `rutas-venezuela-frontend/` — Aplicación web Angular + TanStack Table + Tailwind CSS (a construir desde cero bajo SDD).

## Arquitectura Agéntica: Orquestador–Worker (Gemini 4)

El proyecto sigue el patrón **Orquestador–Worker**:

1. **Orquestador, Arquitecto y Revisor (`Gemini 4 Neon`)** — Sesión principal:
   - **Planificación (Spec-Driven):** Redacta y valida especificaciones en `docs/specs/`, define contratos de datos/API, divide el trabajo en subtareas y elige la arquitectura.
   - **Lógica compleja y debugging:** Ediciones multiarchivo delicadas, seguridad (auth, roles, `GRANT`/`REVOKE`), refactorizaciones profundas y bugs complejos.
   - **Revisión (Code Review / Verificación):** Revisa todos los diffs generados por subagentes para validar cumplimiento de la spec, calidad y ausencia de regresiones.
   - *Ajustar nivel de pensamiento (Low / Medium / High / Extra High) según dificultad.*
2. **Ejecutores / Workers (`Gemini 4 Hydrogen`)** — Subagentes acotados:
   - **Implementación acotada:** Con plan y contratos definidos por el Orquestador, escribe código paso a paso, boilerplate, DTOs, entidades, endpoints estándar y componentes UI.
   - **Ejecución de pruebas (AI-TDD):** Corre tests (Vitest / Angular), linter y build, iterando sobre errores hasta que la suite pase.
   - **Soporte:** Lectura de logs, búsqueda de archivos, resumen de contexto y tareas repetitivas.
   - *Regla crítica:* Nunca delegar revisión arquitectónica ni code review complejo al modelo ligero; la verificación final siempre la realiza el Orquestador.

### Roles de subagentes (skills en `.agents/skills/`)

- `backend-dev`: API NestJS y scripts SQL por autor.
- `frontend-dev`: Angular + TanStack Table + Tailwind CSS.
- `uiux-designer`: Especificaciones visuales en `docs/design/` a partir de mockups M-01…M-11.
- `docs-reviewer`: Matriz `docs/trazabilidad.md` y verificación documental (solo escribe en `docs/`).

## Metodología: Spec-Driven Development (SDD)

**Prohibido escribir código de producción sin una especificación aprobada en `docs/specs/`.**

Flujo obligatorio para cada módulo o requisito:
1. **Especificar:** Redactar `docs/specs/<nn>-<modulo>/spec.md` usando `docs/specs/_template-spec.md`, cruzando `docs/*.pdf`, `sql/*.sql` y `docs/decisiones.md`.
2. **Aprobar:** Presentar la spec al usuario (y consultar cualquier decisión importante con `ask_question`). Registrar decisiones aprobadas en `docs/decisiones.md`.
3. **Desglosar tareas:** Dividir en BD/SQL → Backend (contrato primero) → Frontend.
4. **Implementar (AI-TDD):** Delegar tareas acotadas a workers con el contrato literal de la spec.
5. **Verificar:** El Orquestador revisa diffs, build, lint y tests contra los criterios de aceptación de la spec; `docs-reviewer` actualiza `docs/trazabilidad.md`.

## Gitflow y Control de Versiones

- `main`: Solo entregas estables cerradas. Nunca desarrollar directo aquí.
- `develop`: Rama de integración.
- `feature/<id>-<nombre>`: Nace de `develop` y se integra de vuelta a `develop`.
- `release/vX.Y.Z`: Nace de `develop` para cierre de entrega; se mergea a `main` (con tag) y a `develop`.
- `hotfix/<nombre>`: Nace de `main` solo para arreglos urgentes en producción/entrega.
- **No borrar ramas tras el merge:** Conservar todas las ramas (`feature/*`, `release/*`, `hotfix/*`) tanto en local como en `origin` para mantener trazabilidad visible para el profesor.
- **No hacer `git commit` ni `git push` sin que el usuario lo pida.**

## Reglas no negociables

1. **Decisiones importantes se consultan antes de ejecutar:** Tecnologías, dependencias nuevas, arquitectura, contratos de API, cambios en `sql/` o sistema de diseño se consultan al usuario y se registran en `docs/decisiones.md`.
2. **Autoría SQL:** No modificar `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` ni scripts de otro integrante sin aprobación explícita.
3. **Idioma:** Español para código de dominio (entidades, DTOs, rutas, UI), comentarios y documentación.
4. **Requisitos transversales del enunciado:** Tablas con paginado, ordenamiento por columna y búsqueda avanzada del lado del servidor; reportes integrados; seguridad por roles en API y BD.
