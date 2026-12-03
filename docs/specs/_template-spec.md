# Spec <NN>: <Nombre del Módulo o Requisito>

- **Estado:** Borrador | Aprobada | En progreso | Completada
- **Rama Gitflow:** `feature/<nn>-<nombre>`
- **Requisitos cubiertos:** `REQ-xx`, `VA-xx`, `REP-xx`
- **Mockups / Diseño:** `M-xx` (`docs/design/pantallas/M-xx-...md`)
- **Responsable(s):** `<integrante>`

---

## 1. Objetivo y Alcance

Descripción breve del problema que resuelve esta especificación y qué queda explícitamente fuera de alcance.

---

## 2. Base de Datos y SQL Aplicable

- **Tablas involucradas (`sql/create.sql`):**
- **Restricciones / Triggers / Funciones (`sql/<autor>*.sql`):**
- **Seguridad lógica (`GRANT`/`REVOKE` por rol):**
- **Cambios requeridos (si aplica):** *(requiere aprobación previa antes de tocar `sql/`)*

---

## 3. Contrato de API (Backend NestJS)

### `METODO /api/...`
- **Roles permitidos:**
- **Query Params / Path Params:**
- **Body (DTO):**
- **Respuesta `200` / `201`:**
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
- **Errores esperados:** `400`, `401`, `403`, `404`, `409`.

---

## 4. Especificación de Frontend (Angular + TanStack Table)

- **Ruta(s) Angular:**
- **Componentes:**
- **Tabla (si aplica):** Columnas, ordenables (`sortBy`), filtros avanzados, acciones por fila.
- **Formularios y validaciones:**
- **Estados:** Carga, vacío, error, sin permisos.

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [ ] **CA-01:** Dado `<contexto>`, cuando `<acción>`, entonces `<resultado esperado>`.
- [ ] **CA-02:** ...
- [ ] `npm run build`, `npm run lint` y `npm test` pasan sin errores en backend y frontend.

---

## 6. Desglose de Tareas (Orquestador → Workers)

1. [ ] **BD/SQL:** ...
2. [ ] **Backend (Hydrogen):** ...
3. [ ] **Frontend (Hydrogen):** ...
4. [ ] **Revisión (Neon + `docs-reviewer`):** ...
