# Spec 08: Rutas Turísticas Fijas y Dinámicas, Cobertura, Favoritas y Cálculo de ETA

- **Estado:** Completada
- **Rama Gitflow:** `feature/08-rutas-turisticas` *(nace de `develop`, `40d611d`)*
- **Requisitos cubiertos:** `REQ-08` (rutas fijas y dinámicas CRUD + borrado lógico), `REQ-09` (itinerarios asignados a guías y experiencias en ruta), `REQ-26` (cobertura de hitos y presencia inversa de un hito en rutas), `REQ-27` (filtrado regional/temático y rutas favoritas), `REQ-30` (cálculo dinámico de ETA por paso del circuito con alertas viales/incidencias), reglas relacionales `RR-15`, `RR-16`, `RR-17`, `RR-18`, `RR-19`
- **Mockups / Diseño:** `docs/design/pantallas/rutas-turisticas.md` y sistema de diseño base (`docs/design/sistema-de-diseno.md`)
- **Responsable(s):** Gabriel Bracho

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de API NestJS y pantallas Angular sobre las tablas ya desplegadas y blindadas en Supabase (`gabriel_bracho_triggers.sql` y `gabriel_bracho_seguridad.sql`):
1. **Catálogo y filtrado paramétrico en servidor (`[REQ-08]`, `[REQ-09]`, `[REQ-27]`):**
   - `GET /api/rutas` accesible a todos los roles autenticados, con paginación, ordenamiento por lista blanca y filtros por `idEstado`, `idMunicipio`, `categoria` (categoría temática de sus hitos en `conforma`), `dificultad`, `tipo` (`fija` / `dinamica`), `estadoRuta` (`activa` / `inactiva`), `soloFavoritas` (visitante), `soloMias` (visitante), `soloAsignadas` (guía en `sirve`) y búsqueda textual `q`.
2. **CRUD transaccional de rutas fijas y dinámicas (`[REQ-08]`, `[RR-15]`, `[RR-16]`, `[RR-17]`, `[RR-19]`):**
   - `administrador` crea/edita/desactiva rutas fijas (`id_visitante_creador IS NULL`).
   - `visitante` crea/edita/desactiva únicamente sus propias rutas dinámicas (`id_visitante_creador = req.usuario.id`).
   - Creación y edición ejecutan en una sola transacción `ruta_turistica` + `conforma` (`>= 2` hitos) + `se_despliega` (`>= 1` vía). Al editar `conforma` en rutas que ya tienen paradas en `usa`, se preservan las posiciones de `usa.orden_parada` ubicando los hitos en los slots libres consecutivos `1..(H + P)` (y compactando `usa` a `1..P` si quedaran posiciones fuera de rango) para cumplir la secuencia unificada `[RR-17]`/`[RR-19]`.
   - Eliminación mediante borrado lógico (`estado_ruta = 'inactiva'`).
3. **Rutas favoritas (`[REQ-27]`):**
   - `POST /api/rutas/:id/favorita` y `DELETE /api/rutas/:id/favorita` exclusivos para `visitante` (borrado físico en `ruta_favorita`).
4. **Cobertura de hitos e itinerarios por hito (`[REQ-26]`):**
   - En `GET /api/rutas/:id`, cálculo de cobertura para `visitante` cruzando `conforma` contra `paso` (`validado = TRUE`): `totalHitos`, `hitosSellados`, `porcentajeAvance`, `hitosFaltantes[]` y `recorridoCompletado`.
   - `GET /api/rutas/por-hito/:idHito`: lista las rutas activas donde participa un hito con su posición `orden`.
5. **Cálculo dinámico de ETA y detalle multimodal (`[REQ-09]`, `[REQ-30]`):**
   - Secuencia unificada `1..N` (`conforma` ∪ `usa`) con cálculo dinámico de ETA (`horaSalida`, factor según modo de transporte, espera por frecuencia de paradas activas, recargo por vías en `'cierre parcial'`, y alertas por `'cierre total'` o incidencias activas en `reporte_ruta`), más listado de vías (`se_despliega`), guías adscritos (`sirve`) y experiencias (`experiencia_turistica`).

### Explícitamente fuera de alcance
- **Reporte `[REP-02]` Auditoría de Rutas y exportación PDF (`D-23`):** pertenece a `feature/14-reportes-pasaporte-y-rutas`.
- **CRUD de red vial (`infraestructura_fisica`) y paradas (`parada_transporte`):** pertenece a `feature/09-red-vial-y-transporte`.
- **Estampado de sellos (`paso`), cierre de `recorrido` y reseñas (`evaluacion_experiencia`):** pertenecen a `feature/12-recorridos-credenciales-y-resenas`.

---

## 2. Base de Datos y SQL Aplicable

- **Escritura/lectura:** `ruta_turistica`, `conforma`, `ruta_favorita` (Gabriel Bracho) y `se_despliega` (enlace obligatorio `[RR-15]` + ajuste eventual de `usa.orden_parada` al reordenar).
- **Lectura:** `hito`, `hito_categoria`, `ubicacion_geografica`, `parroquia`, `municipio`, `estado`, `infraestructura_fisica`, `infraestructura_modo`, `usa`, `parada_transporte`, `sirve`, `guia`, `experiencia_turistica`, `comercio`, `reporte_ruta`, `paso`, `recorrido`, `visitante`.
- **Triggers activos en Supabase (`sql/gabriel_bracho_triggers.sql`):** `trg_ruta_composicion_minima`, `trg_conforma_composicion_minima`, `trg_se_despliega_composicion_minima` (`[RR-15]`), `trg_conforma_orden_consecutivo` (`[RR-17]`/`[RR-19]`) y `trg_validar_ruta_creador_visitante`.

---

## 3. Contrato de API (`src/modules/rutas/`)

Prefijo `/api`, protegido con `AuthBasicaGuard` + `RolesGuard`.

1. `GET /api/rutas` (todos los roles) → `{ data: RutaResumen[], meta }`.
2. `GET /api/rutas/catalogos/filtros` (todos los roles) → `{ estados, municipios, categorias, hitos, vias }`.
3. `GET /api/rutas/por-hito/:idHito` (todos los roles) → `RutaPorHitoItem[]`.
4. `GET /api/rutas/:id` (todos los roles, query optional `horaSalida`, `modoTransporte`) → `RutaDetalle` (incluye `secuencia[]`, `vias[]`, `guias[]`, `experiencias[]`, `incidencias[]`, `cobertura` y `eta`).
5. `POST /api/rutas` (`administrador`, `visitante`, `201 Created`) → `RutaDetalle`.
6. `PATCH /api/rutas/:id` (`administrador` o `visitante` dueño) → `RutaDetalle`.
7. `PATCH /api/rutas/:id/estado` (`administrador` o `visitante` dueño, `{ estadoRuta }`) → `RutaDetalle`.
8. `POST /api/rutas/:id/favorita` (`visitante`) → `{ esFavorita: true, idRuta }`.
9. `DELETE /api/rutas/:id/favorita` (`visitante`) → `{ esFavorita: false, idRuta }`.

---

## 4. Pantallas Angular (`features/rutas/`)

- `/rutas` (todos los roles autenticados) → `RutasPageComponent` (`DataTableComponent`, filtros regionales/temáticos, toggles por rol, modal constructor de rutas fijas/dinámicas y modal de estado lógico).
- `/rutas/:id` (todos los roles autenticados) → `RutaDetallePageComponent` (secuencia unificada `1..N`, simulador ETA `[REQ-30]`, cobertura `[REQ-26]`, guías/experiencias `[REQ-09]`, vías e incidencias).
- Habilitado `/rutas` en `ShellComponent` para `administrador`, `visitante`, `guia` y `ente_publico`.

---

## 5. Criterios de Aceptación (AI-TDD)

- [x] **CA-01:** `GET /api/rutas` filtra por estado, municipio, categoría, dificultad, tipo, estadoRuta, favoritas, propias y asignadas a guía, paginando y ordenando en servidor (`{ data, meta }`).
- [x] **CA-02:** `POST /api/rutas` crea rutas fijas (admin → `id_visitante_creador = NULL`) y dinámicas (visitante → `id_visitante_creador = req.usuario.id`) en una sola transacción con `>= 2` hitos y `>= 1` vía (`[RR-15]`).
- [x] **CA-03:** `PATCH /api/rutas/:id` permite editar metadatos y hitos preservando la secuencia unificada `conforma ∪ usa` (`[RR-17]`/`[RR-19]`); un visitante recibe `403` si intenta editar o cambiar estado de una ruta fija o de otro visitante.
- [x] **CA-04:** `PATCH /api/rutas/:id/estado` aplica borrado/reactivación lógica (`'activa'` / `'inactiva'`, `[RR-16]`).
- [x] **CA-05:** `POST` y `DELETE /api/rutas/:id/favorita` permiten a un `visitante` gestionar `ruta_favorita` (`[REQ-27]`).
- [x] **CA-06:** `GET /api/rutas/:id` calcula cobertura real del visitante (`[REQ-26]`) y ETA paso a paso (`[REQ-30]`) con recargos por paradas/cierre parcial y alertas de cierre total o incidencias activas.
- [x] **CA-07:** `GET /api/rutas/por-hito/:idHito` devuelve las rutas activas donde participa el hito y su orden (`[REQ-26]`).
- [x] **CA-08:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en backend y frontend.
