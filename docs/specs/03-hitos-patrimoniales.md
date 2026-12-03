# Spec 03: Catálogo de Hitos Patrimoniales y Georreferenciación Tridimensional

- **Estado:** Completada
- **Rama Gitflow:** `feature/03-hitos-patrimoniales` *(nace de `develop`, con `feature/02-territorio-y-entes` (`eb156a7`) y `feature/diego-seguridad-triggers` (`dfe6f68`) ya integradas)*
- **Requisitos cubiertos:** `REQ-02`, `REQ-03`, ampliaciones de `D-18` (categorías en detalle de hito y localizador de hitos), regla de competencia `D-20` (`competencia=mia`), parte de hitos de `VA-03`, reglas relacionales `RR-02`, `RR-03`, `RR-04`, `RR-05`, `RR-06`, `RR-07` e interacción con `RR-12` (`VA-02`)
- **Mockups / Diseño:** Mitad inferior de `[M-05]` (*Explorador Territorial Jerárquico y Catálogo de Hitos*, `docs/design/pantallas/M-05-territorio-y-horarios.md`), `[M-06]` (*Registro y Georreferenciación Tridimensional de Hito*, `docs/design/pantallas/M-06-hitos-patrimoniales.md`), y localizador `/hitos` (`docs/design/pantallas/M-08-cronogramas.md`, §3)
- **Responsable(s):** Gabriel Bracho *(integrando con `TerritorioModule` / `HorariosService` de Diego Mirabal y trigger `RR-12` de Freddy Fernández)*

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para:
1. **Catalogación y ficha técnica de hitos patrimoniales (`[REQ-02]`, `D-18`, `D-20`):** gestión CRUD sobre `hito`, asignación de una o múltiples categorías temáticas (`hito_categoria`, `[RR-06]`), gestión de horarios regulares y días especiales (`cuenta_con`, `[RR-05]`, `[RR-07]`) reutilizando `HorariosService.obtenerOCrear` de Spec 02, borrado lógico obligatorio (`estado_operativo = 'cerrado permanentemente'`), consulta paginada con filtros avanzados en servidor y filtro `competencia=mia` para el rol `ente_publico`.
2. **Georreferenciación tridimensional (`[REQ-03]`, `[RR-02]`):** gestión de `ubicacion_geografica` mediante cuatro valores numéricos decimales primitivos (`latitud`, `longitud`, `elevacion_sobre_nivel_mar`, `altura_dentro_estructura`), soporte explícito de co-ubicación vertical para múltiples hitos en la misma coordenada horizontal diferenciados por `altura_dentro_estructura` (Regla #2 del ER y `[M-06]`), reutilización idempotente `obtener-o-crear` (exportada en `UbicacionesService` para futuros módulos de `Comercios` y `Paradas`), recalibración topográfica (`PATCH`) y depuración física (`DELETE` permitido únicamente sin dependencias activas).
3. **Transición de estado operativo por autoridad competente (`[RR-04]`, `[RR-12]`, `gabriel_bracho_seguridad.sql`):** endpoint dedicado `PATCH /api/hitos/:id/estado` accesible para `administrador` y `ente_publico` (limitado a los municipios registrados en su `competencia`), reflejando la cancelación automática de actividades activas en `VA-02` (`trg_hito_cancelar_actividades`).
4. **Pantallas e integración UI (`[M-05]` inferior, `[M-06]`, `/hitos` y `/hitos/:id`):** habilitar `/hitos` para todos los roles autenticados (adaptado a `administrador`, `ente_publico` y lectura para `visitante`, `guia` y `comercio`), implementar `/hitos/nuevo` y `/hitos/:id/editar` (`[M-06]`), `/hitos/:id` (ficha técnica), y reemplazar el contenedor `data-slot="hitos-parroquia"` de `/territorio` (`[M-05]` inferior) junto con los botones `+ Registrar hito` y `+ Registrar hito aquí`.

### Explícitamente fuera de alcance
- **Puntos de anclaje de Realidad Aumentada (`punto_geoespacial`, `[REQ-05]`…`[REQ-07]`):** pertenece a `feature/06-realidad-aumentada`.
- **Cronogramas y actividades culturales (`cronograma`, `actividad`, `[REQ-04]`, `[REQ-32]`, `[M-08]`):** pertenece a `feature/04-cronogramas-culturales`. *(En esta spec solo se leen conteos de actividades activas y cronogramas para mostrar la advertencia preventiva de `[RR-12]` y exponer `admiteActividades` + `categorias[]` requeridos por `D-18`.)*
- **Cruce de cobertura en rutas (`[REQ-26]`), sellos presenciales (`paso`, `[REQ-20]`), credenciales digitales (`[REQ-16]`/`[REQ-17]`) y reportes (`[REP-03]`, `[REP-04]`, `[REP-05]`):** pertenecen a las features `08`, `12`, `13` y `14`.
- **Botón `Exportar` visible en el mockup `[M-05]`:** descartado en `D-24` por no corresponder a ningún `REQ` ni `REP`.

### Decisiones aprobadas (registradas como `D-25` en `docs/decisiones.md`)
1. **Sincronización SQL de `paso.validado` y cadena completa en `docker-compose.yml`:** `sql/gabriel_bracho.sql:240` y `sql/gabriel_bracho_triggers.sql:731` referencian la columna `paso.validado BOOLEAN NOT NULL DEFAULT TRUE` (exigida por `[REQ-20]` y `[M-10]`), que faltaba en `sql/create.sql:713-721`. Se aprueba:
   - Añadir `validado BOOLEAN NOT NULL DEFAULT TRUE` a la tabla `paso` en `sql/create.sql` *(compatible sin cambios con `sql/insert.sql:1446`, que nombra las columnas explícitamente)*;
   - Ejecutar `ALTER TABLE paso ADD COLUMN IF NOT EXISTS validado BOOLEAN NOT NULL DEFAULT TRUE;` en la instancia de Supabase;
   - Montar en `rutas-venezuela-backend/docker-compose.yml` la cadena SQL completa `01`–`09` en el orden oficial (`01_create`, `02_alter`, `03_insert`, `04_freddy_fernandez_triggers`, `05_gabriel_bracho_triggers`, `06_diego_mirabal_triggers`, `07_freddy_fernandez_seguridad`, `08_gabriel_bracho_seguridad`, `09_diego_mirabal_seguridad`).
2. **Alcance de escritura de `ente_publico` sobre `hito`:** `administrador` posee CRUD completo sobre hitos y ubicaciones (`[VA-03]`); `ente_publico` únicamente puede invocar `PATCH /api/hitos/:id/estado` sobre hitos ubicados en municipios registrados en su `competencia` (`D-20`), en coherencia con `GRANT UPDATE ON TABLE hito TO rv_ente_publico` en `sql/gabriel_bracho_seguridad.sql:130`.
3. **Limpieza de categorías en `hito_categoria.categoria` (sin entidades nuevas) y derivación de día en `cuenta_con`:**
   - Sin crear tablas ni entidades nuevas: la columna existente `hito_categoria.categoria` se limpia con `.trim().toLowerCase()` (conservando tildes, p. ej. `'histórico'`, `'recreación'`) para evitar diferencias entre mayúsculas y minúsculas y garantizar coincidencia exacta con `sql/insert.sql` y con `fn_recalcular_pasaporte_visitante()` (`hc.categoria = i.categoria_requerida`, comparación sensible a mayúsculas/minúsculas). La UI capitaliza las etiquetas para su presentación.
   - En `cuenta_con` con `diaEspecial = true`, el backend deriva automáticamente `diaSemana` a partir de `fecha` (en UTC) para resolver `horario` mediante `HorariosService.obtenerOCrear` y valida que no existan horarios repetidos en el mismo hito (`uq_cuenta_con_clave`).
4. **Pestaña secundaria `"Ubicaciones 3D"` en `/hitos` (`[REQ-03]`):** además de la gestión de coordenadas 3D integrada en `[M-06]` (`/hitos/nuevo`, `/hitos/:id/editar`) y `/hitos/:id`, la pantalla `/hitos` incluye para el rol `administrador` una pestaña secundaria `"Ubicaciones 3D"` para consultar usos, recalibrar (`PATCH /api/ubicaciones/:id`) y depurar físicamente (`DELETE /api/ubicaciones/:id`) ubicaciones huérfanas sin referencias.

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas (`sql/create.sql`, `sql/alter.sql` y `sql/gabriel_bracho.sql`)
- **`ubicacion_geografica`** (`id_ubicacion_geografica NUMERIC(10,0) PK` por `seq_ubicacion_geografica`, `latitud NUMERIC(8,6) NOT NULL`, `longitud NUMERIC(9,6) NOT NULL`, `elevacion_sobre_nivel_mar NUMERIC(7,2) NOT NULL`, `altura_dentro_estructura NUMERIC(6,2) NOT NULL`):
  - `uq_ubicacion_geografica_clave (latitud, longitud, elevacion_sobre_nivel_mar, altura_dentro_estructura)`.
  - `[RR-02]` `chk_ubicacion_latitud`: `latitud BETWEEN -90 AND 90`.
  - `[RR-02]` `chk_ubicacion_longitud`: `longitud BETWEEN -180 AND 180`.
  - `[RR-02]` `chk_ubicacion_altura`: `altura_dentro_estructura >= 0`.
- **`hito`** (`id_hito NUMERIC(10,0) PK` por `seq_hito`, `id_parroquia NUMERIC(10,0) NOT NULL FK -> parroquia`, `nombre_hito VARCHAR(150) NOT NULL`, `descripcion TEXT`, `estado_operativo VARCHAR(25) NOT NULL DEFAULT 'disponible'`, `libre_acceso BOOLEAN NOT NULL`, `id_ubicacion_geografica NUMERIC(10,0) NOT NULL FK -> ubicacion_geografica`):
  - `uq_hito_clave (id_parroquia, nombre_hito)`.
  - `[RR-04]` `chk_hito_estado_operativo`: `estado_operativo IN ('disponible', 'en restauración', 'clausurado temporalmente', 'cerrado permanentemente')`.
  - *Nota documental:* aunque en la prosa del documento de requisitos (`[REQ-02] D`, pág. 12 de `docs/RutasVenezuela_Grupo6.pdf`) figura `'cerrado_permanente'`, el valor canónico en PostgreSQL (`sql/create.sql:150`), `[RR-04]`, `[RR-12]`, `[M-06]` y `docs/design/sistema-de-diseno.md` es `'cerrado permanentemente'`.
- **`hito_categoria`** (`id_hito_categoria NUMERIC(10,0) PK` por `seq_hito_categoria`, `id_hito NUMERIC(10,0) NOT NULL FK -> hito ON DELETE CASCADE`, `categoria VARCHAR(50) NOT NULL`):
  - `uq_hito_categoria_clave (id_hito, categoria)`.
- **`cuenta_con`** (`id_cuenta_con NUMERIC(10,0) PK` por `seq_cuenta_con`, `id_hito NUMERIC(10,0) NOT NULL FK -> hito ON DELETE CASCADE`, `id_horario NUMERIC(10,0) NOT NULL FK -> horario`, `dia_especial BOOLEAN NOT NULL DEFAULT FALSE`, `fecha TIMESTAMP`):
  - `uq_cuenta_con_clave (id_hito, id_horario)`.
  - `[RR-07]` `chk_cuenta_con_dia_especial`: `dia_especial = (fecha IS NOT NULL)`.

### Tablas relacionadas (lectura y reutilización de servicios)
- **`estado`**, **`municipio`**, **`parroquia`**, **`horario`**: consultadas por `TerritorioModule` (Spec 02); la resolución/inserción en `horario` se delega a `HorariosService.obtenerOCrear(dto, manager)` (`TIME(0)` y `[RR-03]`).
- **`competencia`**: verificación de municipios bajo jurisdicción de `ente_publico` (`D-20`).
- **`cronograma`**, **`actividad`**: conteos de cronogramas y actividades activas para advertencia previa de `[RR-12]`.
- **`conforma`**, **`punto_geoespacial`**: conteos de rutas y puntos RA en el detalle del hito.
- **`comercio`**, **`parada_transporte`**: verificación de usos activos sobre `ubicacion_geografica` antes de permitir su borrado físico (`[REQ-03] D`).

### Restricciones, triggers y funciones (`sql/gabriel_bracho_triggers.sql`, `sql/freddy_fernandez_triggers.sql` y `sql/diego_mirabal_triggers.sql`)
- **`sql/gabriel_bracho_triggers.sql` (Bloque 2.1):**
  - `[RR-05]` `fn_validar_hito_horario_obligatorio()` + constraint triggers diferidos `trg_hito_horario_obligatorio` (`AFTER INSERT OR UPDATE OF libre_acceso ON hito DEFERRABLE INITIALLY DEFERRED`) y `trg_cuenta_con_horario_obligatorio` (`AFTER UPDATE OF id_hito OR DELETE ON cuenta_con DEFERRABLE INITIALLY DEFERRED`): todo hito con `libre_acceso = FALSE` debe tener al menos un registro en `cuenta_con` al cierre de la transacción.
  - `[RR-06]` `fn_validar_hito_categoria_obligatoria()` + constraint triggers diferidos `trg_hito_categoria_obligatoria` (`AFTER INSERT ON hito DEFERRABLE INITIALLY DEFERRED`) y `trg_hito_categoria_minimo` (`AFTER UPDATE OF id_hito OR DELETE ON hito_categoria DEFERRABLE INITIALLY DEFERRED`): todo hito debe tener al menos una categoría en `hito_categoria` al cierre de la transacción.
- **`sql/freddy_fernandez_triggers.sql`:**
  - `[RR-12]` `fn_hito_cancelar_actividades()` + trigger `trg_hito_cancelar_actividades` (`AFTER UPDATE OF estado_operativo ON hito`): cuando `estado_operativo` cambia a `'clausurado temporalmente'` o `'cerrado permanentemente'`, actualiza automáticamente a `'Cancelada'` todas las filas de `actividad` del hito cuyo `estado_actividad = 'Activa'`.
- **`sql/diego_mirabal_triggers.sql` (ya integrado en `develop`, commit `dfe6f68`):**
  - `[VA-03]` `fn_validar_territorio_sin_hitos()` + triggers `trg_parroquia_sin_hitos`, `trg_municipio_sin_hitos` y `trg_estado_sin_hitos` (`BEFORE DELETE` sobre `parroquia`, `municipio` y `estado`): impiden eliminar divisiones territoriales con hitos asociados, con mensaje claro `ERRCODE 'P0001'`.

### Seguridad lógica (`sql/gabriel_bracho_seguridad.sql` y `sql/diego_mirabal_seguridad.sql`)
- `REVOKE ALL ON TABLE ubicacion_geografica, hito, hito_categoria, cuenta_con FROM PUBLIC;` y `REVOKE ALL ON SEQUENCE seq_ubicacion_geografica, seq_hito, seq_hito_categoria, seq_cuenta_con FROM PUBLIC;`.
- `GRANT SELECT` sobre las 4 tablas a los 6 roles: `rv_administrador`, `rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio`, `rv_app`.
- `GRANT INSERT, UPDATE, DELETE` sobre las 4 tablas y `GRANT USAGE` sobre sus 4 secuencias a `rv_administrador` y `rv_app`.
- `GRANT UPDATE ON TABLE hito TO rv_ente_publico` para permitir el cambio de `estado_operativo` *(en combinación con `GRANT UPDATE ON TABLE actividad TO rv_ente_publico` en `sql/freddy_fernandez_seguridad.sql`, necesario para que dispare `fn_hito_cancelar_actividades()`)*.
- `REVOKE ALL ON FUNCTION ... FROM PUBLIC` para `fn_validar_hito_horario_obligatorio()` y `fn_validar_hito_categoria_obligatoria()`.
- Complementado en `sql/diego_mirabal_seguridad.sql` con permisos `SELECT` sobre `estado`, `municipio`, `parroquia`, `horario`, `ente_publico` y `competencia` (y `SELECT (id_perfil)` sobre `perfil`) para todos los roles, más `SELECT, INSERT, UPDATE, DELETE` para `rv_app` y revocación a `anon`/`authenticated` en Supabase.

### Hallazgo SQL resuelto en `D-25` (sincronización `paso.validado` y `docker-compose.yml`)
Al cruzar `sql/create.sql` con `sql/gabriel_bracho.sql` y `sql/gabriel_bracho_triggers.sql` se detectó que `sql/create.sql:713-721` definía `paso` sin la columna `validado`, mientras `sql/gabriel_bracho.sql:240` y `sql/gabriel_bracho_triggers.sql:731` (`trg_paso_actualizar_pasaporte`) dependen de `validado BOOLEAN NOT NULL DEFAULT TRUE`.
- **Resolución aprobada (`D-25`):** añadida `validado BOOLEAN NOT NULL DEFAULT TRUE` a `paso` en `sql/create.sql` y montada la cadena SQL completa (`01`–`09`, incluyendo triggers y seguridad de Freddy, Gabriel y Diego) en `rutas-venezuela-backend/docker-compose.yml`.
- **Pendiente operativo en nube:** ejecutar `ALTER TABLE paso ADD COLUMN IF NOT EXISTS validado BOOLEAN NOT NULL DEFAULT TRUE;` en la instancia viva de Supabase.

### Reglas de negocio y estrategia de acceso a datos en NestJS
1. **Transaccionalidad obligatoria:** `POST /api/hitos` y `PATCH /api/hitos/:id` deben ejecutarse íntegramente dentro de `dataSource.transaction(async (manager) => ...)` para que los constraint triggers diferidos (`[RR-05]`, `[RR-06]`) evalúen el estado completo al `COMMIT`.
2. **Validación preventiva en servicio/DTO:** antes de persistir, el backend valida `[RR-02]`, `[RR-03]`, `[RR-04]`, `[RR-05]`, `[RR-06]`, `[RR-07]` y duplicados de horario en `cuenta_con` (`uq_cuenta_con_clave`), devolviendo `400 Bad Request` o `409 Conflict` con mensajes claros en español que conserven el código `RR-xx`.
3. **Ubicaciones compartidas en `PATCH /api/hitos/:id`:** si se envían nuevas coordenadas, el servicio resuelve o inserta la nueva fila mediante `UbicacionesService.obtenerOCrear(dto, manager)` y reasigna `hito.id_ubicacion_geografica`, **sin modificar** la fila previa de `ubicacion_geografica` que pudiera estar referenciada por otro hito, comercio o parada.
4. **Conversión numérica y booleanos:** todas las columnas `NUMERIC` (`id_*`, `latitud`, `longitud`, `elevacion_sobre_nivel_mar`, `altura_dentro_estructura`, `COUNT(*)`) devueltas como `string` por `pg` se convierten explícitamente con `Number(...)`. Para query params booleanos (`libreAcceso`, `soloSinUso`), el DTO usa `@Transform` explícito sobre `'true'`/`'false'` en lugar de `@Type(() => Boolean)`.

---

## 3. Contrato de API (Backend NestJS)

Se implementa el módulo **`HitosModule`** (`src/modules/hitos/`) siguiendo la arquitectura **MSC** (`controllers/`, `services/`, `dto/`, `models/`), **ESM** (imports relativos terminados en `.js`) y registrado en `AppModule`:
- Importa `TerritorioModule` para reutilizar `HorariosService` (y consultar `parroquia`/`municipio`/`estado`).
- Contiene `HitosController`, `UbicacionesController`, `HitosService` y `UbicacionesService`.
- Exporta `HitosService` y `UbicacionesService` para reutilización futura por `CronogramasModule` (`04`), `RaModule` (`06`), `Comercios` (`07`), `RutasModule` (`08`), `Paradas` (`09`) y reportes (`13`–`15`).

Todos los endpoints requieren autenticación (`@UseGuards(AuthBasicaGuard, RolesGuard)`). Los listados tabulares aceptan `PaginacionDto` (`page` default `1`, `limit` default `10` y máx. `100`, `sortBy`, `order` `ASC|DESC`, `q`), validan `sortBy` contra una lista blanca explícita y devuelven `{ data, meta }`.

> [!NOTE]
> En `HitosController`, las rutas estáticas `@Get('categorias')`, `@Get('verificar-nombre')` y `@Get('misma-coordenada')` **deben declararse antes** de `@Get(':id')` para que NestJS no intente parsear esos segmentos como `:id` numérico. De igual forma, en `UbicacionesController`, `@Post('obtener-o-crear')` debe declararse en un path distinto de parámetros dinámicos.

---

### 3.1 Hitos Patrimoniales (`/api/hitos`)

#### `GET /api/hitos`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarHitosDto` extends `PaginacionDto`):**
  - `q?` (`string`, máx. 150; busca por `nombre_hito`, `descripcion`, `nombre_parroquia`, `nombre_municipio`, `nombre_estado` o `categoria` con `ILIKE`)
  - `idEstado?` (entero positivo)
  - `idMunicipio?` (entero positivo)
  - `idParroquia?` (entero positivo)
  - `estadoOperativo?`: `'disponible' | 'en restauración' | 'clausurado temporalmente' | 'cerrado permanentemente'`
  - `categoria?` (`string`, normalizada `.trim().toLowerCase()`)
  - `libreAcceso?`: `boolean` (`@Transform` explícito para `'true'`/`'false'`)
  - `competencia?`: `'mia'` (`D-20`: solo válido para rol `ente_publico`; filtra hitos cuyo municipio pertenezca a `competencia` de `request.usuario.id`. Si un rol distinto a `ente_publico` envía `competencia=mia`, responde `400 Bad Request`)
  - `sortBy?`: `'nombre'` (default) | `'parroquia'` | `'municipio'` | `'estado'` | `'estadoOperativo'` | `'elevacion'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?`, `limit?`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 8,
        "nombre": "Catedral Basílica Menor de Mérida",
        "descripcion": "Catedral frente a la Plaza Bolívar de Mérida.",
        "estadoOperativo": "disponible",
        "libreAcceso": true,
        "admiteActividades": true,
        "categorias": ["religioso", "histórico"],
        "parroquia": { "id": 24, "nombre": "El Sagrario" },
        "municipio": { "id": 17, "nombre": "Libertador" },
        "estado": { "id": 15, "nombre": "Mérida" },
        "ubicacion": {
          "id": 8,
          "latitud": 8.5979,
          "longitud": -71.1435,
          "elevacionSobreNivelMar": 1600,
          "alturaDentroEstructura": 0
        },
        "enMiCompetencia": false
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 20,
      "totalPages": 2,
      "sortBy": "nombre",
      "order": "ASC"
    }
  }
  ```
  *(Nota: `admiteActividades` es `true` cuando `estadoOperativo` es `'disponible'` o `'en restauración'`, y `false` cuando es `'clausurado temporalmente'` o `'cerrado permanentemente'`, según `[RR-12]` y `[M-08]`. `enMiCompetencia` es `true` solo si `request.usuario.rol === 'ente_publico'` y el municipio del hito figura en `competencia`.)*
- **Errores esperados:** `400`, `401`.

#### `GET /api/hitos/categorias`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarCategoriasHitoDto`):** `idEstado?`, `idMunicipio?`, `idParroquia?` (todos opcionales, enteros positivos).
- **Comportamiento:** retorna las categorías distintas presentes en `hito_categoria` con el conteo de hitos que las poseen (útil para poblar el filtro `Categoría` en `/hitos` y sugerencias en `[M-06]`), ordenadas alfabéticamente.
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      { "categoria": "arquitectura", "totalHitos": 1 },
      { "categoria": "histórico", "totalHitos": 9 }
    ]
  }
  ```

#### `GET /api/hitos/verificar-nombre`
- **Roles permitidos:** `administrador`
- **Query Params (`VerificarNombreHitoDto`):**
  - `idParroquia` (`@IsInt()`, `@Min(1)`, obligatorio)
  - `nombre` (`@IsString()`, `@IsNotEmpty()`, `@MaxLength(150)`, obligatorio)
  - `excluirIdHito?` (`@IsInt()`, `@Min(1)`, opcional; usado en modo edición)
- **Comportamiento:** comprueba `uq_hito_clave` en la parroquia indicada (comparación exacta recortada e insensible a mayúsculas para anticipar conflictos en `[M-06]`).
- **Respuesta `200 OK`:**
  ```json
  {
    "disponible": true,
    "hitoExistente": null
  }
  ```
  *(Si ya existe: `{ "disponible": false, "hitoExistente": { "id": 8, "nombre": "Catedral Basílica Menor de Mérida" } }`.)*

#### `GET /api/hitos/misma-coordenada`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarMismaCoordenadaDto`):**
  - `latitud` (obligatorio, `@IsNumber()`, `@Min(-90)`, `@Max(90)`)
  - `longitud` (obligatorio, `@IsNumber()`, `@Min(-180)`, `@Max(180)`)
  - `excluirIdHito?` (opcional, entero positivo)
- **Comportamiento:** busca hitos cuya `ubicacion_geografica` tenga la misma `(latitud, longitud)` (comparación exacta a 6 decimales), ordenados por `altura_dentro_estructura DESC`, para alimentar la alerta y la tarjeta lateral *"Hitos en la misma coordenada"* de `[M-06]`.
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 8,
        "nombre": "Catedral Basílica Menor de Mérida",
        "estadoOperativo": "disponible",
        "parroquia": "El Sagrario",
        "elevacionSobreNivelMar": 1600,
        "alturaDentroEstructura": 0
      }
    ],
    "total": 1
  }
  ```

#### `GET /api/hitos/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK` (`HitoDetalle`):**
  ```json
  {
    "id": 2,
    "nombre": "Panteón Nacional",
    "descripcion": "Mausoleo donde reposan los restos del Libertador y próceres de la patria.",
    "estadoOperativo": "disponible",
    "libreAcceso": false,
    "admiteActividades": true,
    "categorias": ["monumento", "histórico"],
    "parroquia": { "id": 15, "nombre": "Altagracia" },
    "municipio": { "id": 12, "nombre": "Libertador" },
    "estado": { "id": 10, "nombre": "Distrito Capital" },
    "ubicacion": {
      "id": 2,
      "latitud": 10.5127,
      "longitud": -66.9123,
      "elevacionSobreNivelMar": 920,
      "alturaDentroEstructura": 0
    },
    "enMiCompetencia": true,
    "horarios": [
      {
        "idCuentaCon": 1,
        "idHorario": 6,
        "diaSemana": "martes",
        "horaApertura": "09:00",
        "horaCierre": "17:00",
        "diaEspecial": false,
        "fecha": null
      }
    ],
    "hitosMismaCoordenada": [],
    "resumenOperativo": {
      "actividadesActivas": 8,
      "totalCronogramas": 3,
      "totalRutas": 2,
      "totalPuntosRa": 1
    }
  }
  ```
- **Errores esperados:** `400`, `401`, `404` (`"No se encontró el hito patrimonial especificado."`).

#### `POST /api/hitos`
- **Roles permitidos:** `administrador`
- **Body (`CrearHitoDto`):**
  ```ts
  export class UbicacionHitoDto {
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 6 })
    @Min(-90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
    @Max(90, { message: 'RR-02: La latitud debe estar entre -90 y 90 grados.' })
    latitud!: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 6 })
    @Min(-180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
    @Max(180, { message: 'RR-02: La longitud debe estar entre -180 y 180 grados.' })
    longitud!: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(-500)
    @Max(9000)
    elevacionSobreNivelMar!: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0, { message: 'RR-02: La altura dentro de la estructura no puede ser negativa.' })
    @Max(9999.99)
    alturaDentroEstructura!: number;
  }

  export class HorarioHitoDto {
    @IsBoolean()
    diaEspecial!: boolean;

    @ValidateIf((o: HorarioHitoDto) => !o.diaEspecial)
    @IsIn(['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'])
    diaSemana?: DiaSemana;

    @ValidateIf((o: HorarioHitoDto) => o.diaEspecial)
    @Matches(/^\d{4}-\d{2}-\d{2}$/, {
      message: 'RR-07: Los horarios de día especial requieren fecha en formato YYYY-MM-DD.',
    })
    fecha?: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
      message: 'La hora de apertura debe tener formato HH:mm (24h).',
    })
    horaApertura!: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
      message: 'La hora de cierre debe tener formato HH:mm (24h).',
    })
    horaCierre!: string;
  }

  export class CrearHitoDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    idParroquia!: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    nombre!: string;

    @IsOptional()
    @IsString()
    descripcion?: string | null;

    @IsOptional()
    @IsIn([
      'disponible',
      'en restauración',
      'clausurado temporalmente',
      'cerrado permanentemente',
    ])
    estadoOperativo?: EstadoOperativoHito;

    @IsBoolean()
    libreAcceso!: boolean;

    @IsArray()
    @ArrayMinSize(1, {
      message: 'RR-06: Todo hito debe tener al menos una categoría temática.',
    })
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(50, { each: true })
    categorias!: string[];

    @ValidateNested()
    @Type(() => UbicacionHitoDto)
    ubicacion!: UbicacionHitoDto;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => HorarioHitoDto)
    horarios?: HorarioHitoDto[];
  }
  ```
- **Comportamiento transaccional:**
  1. Valida existencia de `idParroquia` (`404` si no existe).
  2. Normaliza `nombre` (`.trim()`), `descripcion` (`.trim() || null`) y `categorias` (`.trim().toLowerCase()`, sin vacíos ni duplicados; exige ≥ 1 `[RR-06]`).
  3. Valida consistencia de acceso/horarios:
     - Si `libreAcceso === false`, exige `horarios` con al menos 1 elemento (`400`, código `RR-05`).
     - Si `libreAcceso === true` y `horarios` contiene elementos, responde `400 Bad Request` (`"Un hito de libre acceso no debe incluir horarios en cuenta_con."`) o exige array vacío.
     - En cada horario, valida `[RR-03]` (`horaApertura < horaCierre`) y `[RR-07]` (`diaEspecial === true` exige `fecha` sin `diaSemana` contradictorio y deriva `diaSemana` de `fecha` en UTC; `diaEspecial === false` exige `diaSemana` sin `fecha`).
     - Verifica que no haya franjas repetidas `(diaSemana, horaApertura, horaCierre)` para el mismo hito (`409` por `uq_cuenta_con_clave`).
  4. Dentro de `dataSource.transaction(async (manager) => ...)`:
     - Invoca `ubicacionesService.obtenerOCrear(dto.ubicacion, manager)`.
     - Inserta `hito`.
     - Inserta filas en `hito_categoria`.
     - Por cada horario, invoca `horariosService.obtenerOCrear({ diaSemana, horaApertura, horaCierre }, manager)` e inserta en `cuenta_con`.
- **Respuesta `201 Created`:** objeto `HitoDetalle`.
- **Errores esperados:** `400` (validación DTO / `RR-02` / `RR-03` / `RR-04` / `RR-05` / `RR-06` / `RR-07`), `401`, `403`, `404` (parroquia inexistente), `409` (`uq_hito_clave` nombre duplicado en la parroquia, o `uq_cuenta_con_clave`).

#### `PATCH /api/hitos/:id`
- **Roles permitidos:** `administrador`
- **Path Params:** `id` (`ParseIntPipe`)
- **Body (`ActualizarHitoDto`):** `PartialType(CrearHitoDto)` (todos los campos opcionales: `idParroquia?`, `nombre?`, `descripcion?`, `estadoOperativo?`, `libreAcceso?`, `categorias?`, `ubicacion?`, `horarios?`).
- **Comportamiento transaccional:**
  1. Obtiene el hito actual (`404` si no existe) y contabiliza `actividadesActivas` previas.
  2. Si cambia `idParroquia`, valida que la nueva parroquia exista (`404`).
  3. Si se envía `ubicacion`, obtiene o crea la nueva fila vía `UbicacionesService.obtenerOCrear(dto.ubicacion, manager)` y actualiza `hito.id_ubicacion_geografica`.
  4. Si cambia `libreAcceso` o `horarios`:
     - Si el estado final tiene `libreAcceso === true`, elimina sus registros de `cuenta_con` si los hubiera (o exige `horarios: []`).
     - Si el estado final tiene `libreAcceso === false`, reemplaza `cuenta_con` con el nuevo conjunto (exigiendo ≥ 1 horario, `[RR-05]`); los constraint triggers diferidos validan al cierre de la transacción.
  5. Si se envía `categorias`, reemplaza atómicamente `hito_categoria` exigiendo ≥ 1 categoría (`[RR-06]`).
  6. Actualiza `hito`. Si `estadoOperativo` transiciona a `'clausurado temporalmente'` o `'cerrado permanentemente'`, `trg_hito_cancelar_actividades` (`[RR-12]`) cancela las actividades activas; el servicio calcula `actividadesCanceladas`.
- **Respuesta `200 OK`:**
  ```json
  {
    "hito": { "...": "HitoDetalle" },
    "actividadesCanceladas": 0
  }
  ```
- **Errores esperados:** `400`, `401`, `403`, `404`, `409`.

#### `PATCH /api/hitos/:id/estado`
- **Roles permitidos:** `administrador`, `ente_publico`
- **Path Params:** `id` (`ParseIntPipe`)
- **Body (`CambiarEstadoHitoDto`):**
  ```ts
  export class CambiarEstadoHitoDto {
    @IsIn([
      'disponible',
      'en restauración',
      'clausurado temporalmente',
      'cerrado permanentemente',
    ])
    estadoOperativo!: EstadoOperativoHito;
  }
  ```
- **Comportamiento:**
  1. Obtiene el hito (`404` si no existe).
  2. Si `request.usuario.rol === 'ente_publico'`, verifica que el municipio de la parroquia del hito exista en `competencia` para `id_ente_publico = request.usuario.id` (`D-20`); si no pertenece, responde `403 Forbidden` (`"No tienes competencia territorial sobre el municipio de este hito."`).
  3. Actualiza `hito.estado_operativo` y retorna el detalle actualizado junto con `actividadesCanceladas` provocadas por `[RR-12]`.
- **Respuesta `200 OK`:** `{ "hito": HitoDetalle, "actividadesCanceladas": number }`.
- **Errores esperados:** `400`, `401`, `403`, `404`.

#### `DELETE /api/hitos/:id` *(Borrado lógico obligatorio, `[REQ-02] D`)*
- **Roles permitidos:** `administrador`
- **Path Params:** `id` (`ParseIntPipe`)
- **Comportamiento:** ejecuta borrado lógico estableciendo `estado_operativo = 'cerrado permanentemente'` (nunca ejecuta `DELETE FROM hito`), conservando el historial de sellos, credenciales, evaluaciones y rutas. Si ya estaba cerrado permanentemente, es idempotente y reporta `actividadesCanceladas: 0`.
- **Respuesta `200 OK`:**
  ```json
  {
    "mensaje": "Hito cerrado permanentemente (borrado lógico).",
    "id": 12,
    "estadoOperativo": "cerrado permanentemente",
    "actividadesCanceladas": 0
  }
  ```
- **Errores esperados:** `401`, `403`, `404`.

---

### 3.2 Ubicaciones Geográficas 3D (`/api/ubicaciones`, `[REQ-03]`)

#### `GET /api/ubicaciones`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarUbicacionesDto` extends `PaginacionDto`):**
  - `q?` (busca sobre representación textual de `latitud`, `longitud`, `elevacion_sobre_nivel_mar`, `altura_dentro_estructura`)
  - `latitud?` (número opcional, filtro exacto a 6 decimales)
  - `longitud?` (número opcional, filtro exacto a 6 decimales)
  - `soloSinUso?` (boolean opcional via `@Transform` explícito; filtra coordenadas sin referencias en `hito`, `comercio` ni `parada_transporte`)
  - `sortBy?`: `'id'` (default) | `'latitud'` | `'longitud'` | `'elevacion'` | `'altura'`
  - `order?`: `'ASC'` (default) | `'DESC'`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 19,
        "latitud": 10.0639,
        "longitud": -69.3117,
        "elevacionSobreNivelMar": 565,
        "alturaDentroEstructura": 75,
        "usos": {
          "hitos": 1,
          "comercios": 0,
          "paradas": 0,
          "total": 1
        }
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 60,
      "totalPages": 6,
      "sortBy": "id",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/ubicaciones/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Respuesta `200 OK`:** objeto `UbicacionResumen` (con desglose `usos`).
- **Errores esperados:** `400`, `401`, `404`.

#### `POST /api/ubicaciones/obtener-o-crear`
- **Roles permitidos:** `administrador`
- **Body:** `UbicacionHitoDto` (`latitud`, `longitud`, `elevacionSobreNivelMar`, `alturaDentroEstructura`).
- **Comportamiento:** consulta si existe la cuádrupla exacta en `ubicacion_geografica`; si existe retorna `200 OK` con `{ ubicacion, creada: false }`, y si no existe la inserta y retorna `201 Created` con `{ ubicacion, creada: true }`. *(Además `UbicacionesService.obtenerOCrear(dto, manager?)` queda exportado para uso interno en `HitosService`, y en futuras features para `Comercio` y `Parada_Transporte`.)*
- **Errores esperados:** `400` (`[RR-02]`), `401`, `403`.

#### `PATCH /api/ubicaciones/:id` *(Recalibración topográfica, `[REQ-03] U`)*
- **Roles permitidos:** `administrador`
- **Body (`ActualizarUbicacionDto`):** campos opcionales de `UbicacionHitoDto`. Valida `[RR-02]` sobre los valores resultantes.
- **Respuesta `200 OK`:** objeto `UbicacionResumen`.
- **Errores esperados:** `400` (`[RR-02]`), `401`, `403`, `404`, `409` (`uq_ubicacion_geografica_clave`).

#### `DELETE /api/ubicaciones/:id` *(Depuración física de coordenadas sin dependencias, `[REQ-03] D`)*
- **Roles permitidos:** `administrador`
- **Comportamiento:** verifica que la ubicación exista (`404`) y que `usos.total === 0`. Si está referenciada en `hito`, `comercio` o `parada_transporte`, responde `409 Conflict` detallando cuántas entidades la referencian. Si `usos.total === 0`, ejecuta `DELETE FROM ubicacion_geografica`.
- **Respuesta `200 OK`:** `{ "mensaje": "Ubicación geográfica eliminada correctamente.", "id": 61 }`.
- **Errores esperados:** `401`, `403`, `404`, `409`.

---

## 4. Especificación de Frontend (Angular 22 + TanStack Table + Tailwind CSS)

### 4.1 Pre-requisito de Diseño UI/UX
Antes de iniciar la implementación Angular, `uiux-designer` debe:
1. Redactar `docs/design/pantallas/M-06-hitos-patrimoniales.md` (formulario `/hitos/nuevo` y `/hitos/:id/editar`, localizador `/hitos`, ficha `/hitos/:id` y modal de estado operativo).
2. Actualizar `docs/design/pantallas/M-05-territorio-y-horarios.md` reemplazando la descripción del placeholder en §3.4 por el panel real de hitos por parroquia y los botones `+ Registrar hito` y `+ Registrar hito aquí`.

### 4.2 Servicios, Modelos, Rutas y Navegación
- **Modelos:** `src/app/features/hitos/models/hito.model.ts` (`EstadoOperativoHito`, `HitoResumen`, `HitoDetalle`, `HorarioHito`, `UbicacionGeografica`, `HitoCoordenadaItem`, `ConsultarHitosQuery`, `CrearHitoPayload`, `ActualizarHitoPayload`).
- **Servicios:** `HitosService` y `UbicacionesService` en `src/app/features/hitos/services/`.
- **Componentes compartidos de dominio:**
  - `HitoEstadoBadgeComponent` (`src/app/features/hitos/components/hito-estado-badge.component.ts`): implementa los 4 estados de `docs/design/sistema-de-diseno.md` §2.4 con color + indicador + texto (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`).
  - `HitosParroquiaPanelComponent` (`src/app/features/hitos/components/hitos-parroquia-panel.component.ts`): componente standalone integrable dentro de `TerritorioPageComponent` para cubrir la mitad inferior de `[M-05]`.
- **Rutas lazy en `app.routes.ts` (hijas de `ShellComponent`):**
  > Importante: declarar `hitos/nuevo` antes de `hitos/:id` para evitar colisión de rutas.
  - `hitos` → `HitosPageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'] }`).
  - `hitos/nuevo` → `HitoFormPageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador'] }`).
  - `hitos/:id/editar` → `HitoFormPageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador'] }`).
  - `hitos/:id` → `HitoDetallePageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'] }`).
- **Actualización de `ShellComponent` (`src/app/core/layout/shell.component.ts`):**
  - Habilitar (`deshabilitado: false`) **`TERRITORIO → Catálogo de hitos`** (`/hitos`) para `administrador`.
  - Habilitar (`deshabilitado: false`) **`PATRIMONIO → Hitos de mi competencia`** (`/hitos`) para `ente_publico`.
  - Habilitar (`deshabilitado: false`) **`EXPLORAR → Hitos patrimoniales`** (`/hitos`) para `visitante`.

### 4.3 Pantallas e Integraciones

#### Pantalla 1: `/hitos` (`HitosPageComponent`)
Cumple tanto el catálogo administrativo de hitos como el localizador previo definido en `docs/design/pantallas/M-08-cronogramas.md` (§3) para todos los actores:
- **Pestañas para `administrador` (`role="tablist"`):**
  - **Pestaña 1 — Catálogo de hitos:** listado principal de hitos patrimoniales (descrito abajo).
  - **Pestaña 2 — Ubicaciones 3D (`[REQ-03]`):** tabla `DataTableComponent` (TanStack Table) conectada a `GET /api/ubicaciones`, con buscador `q` y filtro/casilla `Solo sin uso` (`soloSinUso=true`). Columnas: `Latitud` (`--font-mono`, ordenable), `Longitud` (`--font-mono`, ordenable), `Elevación s. n. m. (m)` (`--font-mono`, ordenable), `Altura interna (m)` (`--font-mono`, ordenable), `Usos` (`"N hitos · N comercios · N paradas"` / `"Sin uso"`) y `Acciones` (**Recalibrar** `edit` → modal `480 px` con validación `[RR-02]` que invoca `PATCH /api/ubicaciones/:id`, y **Eliminar** `delete` → deshabilitado con motivo accesible si `usos.total > 0`, o modal de confirmación `480 px` que invoca `DELETE /api/ubicaciones/:id`).
  - Los demás roles (`ente_publico`, `visitante`, `guia`, `comercio`) no ven el selector de pestañas y acceden directamente al listado de hitos.
- **Cabecera adaptada por rol:**
  - `administrador`: título `"Catálogo de hitos patrimoniales"` + botón primario `+ Registrar hito` (navega a `/hitos/nuevo`).
  - `ente_publico`: título `"Hitos patrimoniales"` + conmutador/chip destacado **"Solo mi competencia"** (`competencia=mia`, activado por defecto en la ruta para `ente_publico`).
  - `visitante` / `guia` / `comercio`: título `"Hitos patrimoniales"` en modo solo lectura.
- **Tabla (`DataTableComponent` + TanStack Table):**
  - Paginado (20 por defecto), ordenamiento y filtros en servidor; estado sincronizado en query params de la URL.
  - **Filtros:** buscador `q`, selects en cascada `Estado → Municipio → Parroquia` (`CatalogoTerritorialService`), select `Categoría` (`GET /api/hitos/categorias`), select `Estado operativo` (`Todos`, `Disponible`, `En restauración`, `Clausurado temporalmente`, `Cerrado permanentemente`), select `Acceso` (`Todos`, `Libre acceso`, `Con horario`), y checkbox/toggle `Solo mi competencia` (visible para `ente_publico`).
  - **Columnas:**
    - `Hito` (`nombre`, ordenable, enlace a `/hitos/:id`)
    - `Categorías` (badges de categorías)
    - `Parroquia` (`parroquia.nombre`, ordenable)
    - `Municipio` (`municipio.nombre`, ordenable)
    - `Estado` (`estado.nombre`, ordenable)
    - `Estado operativo` (`HitoEstadoBadgeComponent`, ordenable; si `!admiteActividades`, muestra nota accesible `"No admite actividades"`)
    - `Acceso` (`"Libre acceso"` / `"Con horario"`)
    - `Elevación (m s. n. m.)` (`ubicacion.elevacionSobreNivelMar`, `--font-mono`, alineado a la derecha, ordenable por `elevacion`)
    - `Acciones`:
      - Todos: **Ver ficha** (`visibility` → `/hitos/:id`)
      - `administrador`: **Editar** (`edit` → `/hitos/:id/editar`), **Cambiar estado** (`published_with_changes`), **Cerrar permanentemente** (`delete` lógico, deshabilitado si ya está `'cerrado permanentemente'`)
      - `ente_publico`: **Cambiar estado** (habilitado únicamente si `hito.enMiCompetencia === true`)
- **Modales operativos desde `/hitos`:**
  - **Modal Cambiar estado operativo (`480 px`):** radio/select con los 4 estados de `[RR-04]`. Si el hito tiene `actividadesActivas > 0` y el nuevo estado es `'clausurado temporalmente'` o `'cerrado permanentemente'`, muestra una alerta explícita de impacto `[RR-12]` (*"Este cambio cancelará automáticamente N actividades activas de los cronogramas de este hito."*).
  - **Modal Confirmar cierre permanente (`480 px`):** confirma `DELETE /api/hitos/:id` aclarando que es un borrado lógico (`estado_operativo = 'cerrado permanentemente'`) para preservar sellos, credenciales y reseñas históricas, e informa si cancelará actividades activas (`[RR-12]`).

#### Pantalla 2: `/hitos/nuevo` y `/hitos/:id/editar` (`HitoFormPageComponent`, `[M-06]`)
- **Layout:** migas `Territorio / Catálogo de hitos / {Registrar hito | Editar hito}` + enlace `← Volver`; rejilla de 2 columnas en escritorio (`lg:grid-cols-[1fr_320px]`), columna única en móvil/tablet.
- **Columna principal (5 tarjetas):**
  1. **Identificación:** `Nombre del hito` (obligatorio, máx. 150, validación en vivo debounced contra `GET /api/hitos/verificar-nombre` mostrando indicador `"✓ Nombre disponible en {Parroquia}"` o error de duplicado), `Descripción` (opcional, textarea), `Categorías` (`[RR-06]`, checkboxes con categorías existentes + campo para añadir categoría personalizada normalizada a minúsculas, mínimo 1), `Estado operativo` (4 radios con descripción visual).
  2. **Ubicación territorial:** selects en cascada `Estado * → Municipio * → Parroquia *` (`CatalogoTerritorialService`), preseleccionables mediante query params (`?idEstado=&idMunicipio=&idParroquia=`) cuando se accede desde `[M-05]`.
  3. **Ubicación geográfica 3D (`[REQ-03]`, `[RR-02]`):** 4 inputs numéricos (`--font-mono`) en fila: `Latitud *` (`[-90, 90]`, 6 decimales), `Longitud *` (`[-180, 180]`, 6 decimales), `Elevación s. n. m. (m) *` (2 decimales), `Altura interna (m) *` (`≥ 0`, 2 decimales, default `0.00`). Al completar `Latitud` y `Longitud`, consulta `GET /api/hitos/misma-coordenada` y muestra un aviso informativo cuando existen otros hitos en la misma coordenada horizontal.
  4. **Acceso y horario (`[RR-05]`, `[RR-07]`):** selector de dos tarjetas radio (`Libre acceso` vs. `Con horario de visita`). Cuando `Con horario de visita` está activo:
     - Matriz semanal **Lunes a Domingo** con toggle/checkbox por día y dos `<input type="time">` (`Apertura`, `Cierre`, validando `horaApertura < horaCierre` `[RR-03]`).
     - Subsección **Días especiales (`[RR-07]`)**: lista de chips `DD/MM/AAAA · HH:mm–HH:mm ×` + botón `+ Agregar día especial` que abre un sub-formulario/fila inline con datepicker `fecha` + `horaApertura` + `horaCierre`.
     - Validación `[RR-05]`: al menos 1 franja (regular o día especial) antes de enviar.
- **Panel lateral derecho (`sticky` en escritorio):**
  - **Tarjeta Resumen:** muestra en vivo Parroquia, Municipio, Estado, Categorías, Altura (`{elevación} + {alturaInterna} m`) y resumen de Horario.
  - **Tarjeta Hitos en la misma coordenada:** lista el nuevo/editado hito con su `alturaDentroEstructura` y los hitos devueltos por `GET /api/hitos/misma-coordenada` ordenados verticalmente.
- **Barra inferior fija/de cierre:** estado del borrador, botón `Cancelar`, botón secundario `Guardar y registrar otro` (en creación, conserva la ubicación territorial y limpia el formulario) y botón primario `Registrar hito` / `Guardar cambios`.

#### Pantalla 3: `/hitos/:id` (`HitoDetallePageComponent`)
- Ficha técnica de solo lectura accesible para todos los roles:
  - Cabecera con nombre, `HitoEstadoBadgeComponent`, contexto `Parroquia · Municipio · Estado`, categorías y tipo de acceso (`Libre acceso` / `Con horario`).
  - Datos geográficos 3D (`Latitud`, `Longitud`, `Elevación s. n. m.`, `Altura dentro de estructura`) y bloque de hitos co-ubicados en la misma coordenada horizontal.
  - Tabla de horarios regulares y días especiales (si `libreAcceso === false`).
  - Tarjetas de resumen operativo (`Cronogramas`, `Actividades activas`, `Rutas asociadas`, `Puntos RA`) y accesos directos según rol (`Editar` para `administrador`, `Cambiar estado` para `administrador`/`ente_publico` en competencia).

#### Integración 4: Mitad inferior de `/territorio` (`HitosParroquiaPanelComponent`, `[M-05]`)
- En `rutas-venezuela-frontend/src/app/features/territorio/territorio.page.html`:
  - Se añade el botón primario `+ Registrar hito` en la cabecera de `/territorio` (navega a `/hitos/nuevo` pasando los query params del territorio seleccionado si existe).
  - En la tarjeta inferior de la parroquia seleccionada:
    - Se agrega el botón `+ Registrar hito aquí` junto a `Editar parroquia` (navega a `/hitos/nuevo?idEstado=...&idMunicipio=...&idParroquia=...`).
    - Se reemplaza el placeholder `<div data-slot="hitos-parroquia">...</div>` por `<app-hitos-parroquia-panel [parroquia]="parroquia" (hitosModificados)="recargarParroquiaSeleccionada()" />`.
  - `HitosParroquiaPanelComponent` renderiza la tabla paginada (`DataTableComponent`) de `GET /api/hitos?idParroquia=...` con las columnas del mockup `[M-05]`: `Hito` (ordenable), `Categorías`, `Estado operativo` (ordenable), `Acceso`, `Elevación (m s. n. m.)` (ordenable), y `Acciones` (`Ver`, `Editar` → `/hitos/:id/editar`, `Cambiar estado` / `Cerrar`). Cuando se modifica o cierra un hito desde el panel, emite `(hitosModificados)` para que `TerritorioPageComponent` refresque los 4 KPIs (`resumenHitos`) y el contador de la columna Parroquias.

### 4.4 Estados obligatorios y accesibilidad (WCAG AA)
- **Carga:** esqueletos visuales + `aria-busy="true"`.
- **Vacío:** diferenciando `"Aún no hay hitos registrados"` de `"Ningún hito coincide con los filtros"` + botón `"Limpiar filtros"`.
- **Error:** alerta `role="alert"` con botón `"Reintentar"` y traducción clara de `400`, `403`, `404` y `409` conservando los prefijos `RR-02`…`RR-12`.
- **Sin permisos:** bloqueado preventivamente por `rolGuard` y manejado ante `403` del servidor.
- **Accesibilidad:** contraste AA (≥ 4.5:1), estados comunicados con forma + color + texto, `<label>` asociado con `(obligatorio)` y `aria-describedby`, foco visible `--color-focus` y objetivos táctiles ≥ 44 × 44 px en móvil.

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01 (Alta transaccional de hito de libre acceso `[REQ-02]`, `[RR-06]`):** Dado un `administrador`, cuando envía `POST /api/hitos` con `libreAcceso: true`, coordenadas válidas y al menos 1 categoría, entonces se crean en una sola transacción la `ubicacion_geografica` (o se reutiliza si existe), el `hito` y las filas de `hito_categoria` (`201 Created`); si `categorias` está vacío, responde `400 Bad Request` (`RR-06`). *(Verificado en `CrearHitoDto` + unit tests de `HitosService` y `HitosController`.)*
- [x] **CA-02 (Alta de hito con horarios y días especiales `[RR-03]`, `[RR-05]`, `[RR-07]`):** Dado un `administrador`, cuando registra un hito con `libreAcceso: false`, entonces debe incluir ≥ 1 horario (`400 RR-05` si falta), resuelve/crea cada fila de `horario` vía `HorariosService.obtenerOCrear`, deriva `diaSemana` desde `fecha` cuando `diaEspecial: true` (`400 RR-07` si falta fecha), rechaza horarios con `horaApertura >= horaCierre` (`400 RR-03`) y rechaza horarios duplicados en el mismo hito (`409 Conflict`). *(Verificado por unit tests de `HitosService`.)*
- [x] **CA-03 (Unicidad de nombre por parroquia `[REQ-02]`):** Dado un `administrador`, cuando crea dos hitos con el mismo nombre en parroquias distintas, entonces ambos se registran; cuando intenta repetir nombre dentro de la misma parroquia, recibe `409 Conflict` (`uq_hito_clave`) y `GET /api/hitos/verificar-nombre` retorna `disponible: false`. *(Verificado por unit tests de `HitosService`.)*
- [x] **CA-04 (Co-ubicación tridimensional `[REQ-03]`, `[RR-02]`):** Dado un `administrador`, cuando registra dos hitos con la misma `(latitud, longitud)` y distinta `alturaDentroEstructura`, entonces ambos coexisten, `GET /api/hitos/misma-coordenada` los lista ordenados por `alturaDentroEstructura DESC`, y valores fuera de `[-90, 90]`, `[-180, 180]` o altura `< 0` responden `400` (`RR-02`). *(Verificado por unit tests de `HitosService` y `UbicacionesService`.)*
- [x] **CA-05 (Recalibración y depuración física de `ubicacion_geografica`):** Dado un `administrador`, cuando invoca `POST /api/ubicaciones/obtener-o-crear` con una cuádrupla existente, retorna `200 OK` (`creada: false`); cuando invoca `PATCH /api/ubicaciones/:id`, valida `[RR-02]` y `uq_ubicacion_geografica_clave`; cuando invoca `DELETE /api/ubicaciones/:id` sin usos activos, elimina físicamente la fila (`200 OK`), y si está referenciada por `hito`, `comercio` o `parada_transporte`, responde `409 Conflict`. *(Verificado por unit tests de `UbicacionesService` y `UbicacionesController`.)*
- [x] **CA-06 (Edición atómica y normalización de categorías):** Dado un `administrador`, cuando ejecuta `PATCH /api/hitos/:id` cambiando coordenadas, categorías o horarios, entonces la actualización ocurre en transacción sin mutar ubicaciones compartidas por otros registros, normaliza las categorías a minúsculas conservando tildes y mantiene la integridad diferida `[RR-05]`/`[RR-06]`. *(Verificado por implementación y unit tests de `HitosService`.)*
- [x] **CA-07 (Borrado lógico obligatorio y `[RR-12]`):** Dado un `administrador`, cuando ejecuta `DELETE /api/hitos/:id`, entonces el registro permanece en `hito` con `estado_operativo = 'cerrado permanentemente'` (sin `DELETE FROM hito`) y el servicio reporta la cantidad de actividades activas canceladas por `trg_hito_cancelar_actividades`. *(Verificado por unit tests de `HitosService`.)*
- [x] **CA-08 (Control de acceso por rol y competencia `D-18`, `D-20`):** Dado un `ente_publico`, cuando consulta `GET /api/hitos?competencia=mia`, entonces recibe únicamente los hitos ubicados en los municipios registrados en su `competencia`; cuando ejecuta `PATCH /api/hitos/:id/estado` sobre un hito de su competencia, actualiza el estado (`200 OK`), y sobre un hito fuera de su competencia recibe `403 Forbidden`. Un `visitante`, `guia` o `comercio` recibe `403 Forbidden` en todo endpoint de escritura. *(Verificado en `@Roles` de `HitosController` y unit tests de `HitosService`.)*
- [x] **CA-09 (Contrato requerido por `[M-08]` y `D-18`):** Dado cualquier actor autenticado, cuando consulta `GET /api/hitos` con filtros (`q`, `idEstado`, `idMunicipio`, `idParroquia`, `estadoOperativo`, `categoria`, `libreAcceso`, `competencia`) y `GET /api/hitos/:id`, entonces recibe los datos paginados y el detalle completo con `categorias[]`, `admiteActividades`, `horarios[]`, `hitosMismaCoordenada[]` y `resumenOperativo`. *(Verificado en `HitosService` y `HitosController`.)*
- [x] **CA-10 (Integración UI `[M-05]` inferior en `/territorio`):** Dado un `administrador` en `/territorio`, cuando selecciona una parroquia, entonces visualiza `HitosParroquiaPanelComponent` en lugar del placeholder, puede paginar/ordenar los hitos de esa parroquia, abrir `/hitos/nuevo` prellenado con `+ Registrar hito aquí`, y los 4 KPIs se actualizan al dar de baja lógica un hito. *(Verificado en `territorio.page.spec.ts` + `ng build`.)*
- [x] **CA-11 (Frontend `[M-06]` `/hitos/nuevo` y `/hitos/:id/editar`):** Dado un `administrador`, cuando completa el formulario de hito, entonces ve validación en vivo de nombre único y alerta de misma coordenada en el panel lateral, puede alternar entre `Libre acceso` y `Con horario de visita` (matriz L–D + días especiales) y usar `Guardar y registrar otro`. *(Verificado en `hito-form.page.spec.ts`.)*
- [x] **CA-12 (Frontend `/hitos` y `/hitos/:id` multi-rol):** Dado un usuario autenticado según su rol, entonces ve el enlace habilitado en `ShellComponent`, `administrador` y `ente_publico` ven sus acciones autorizadas (con filtro `Solo mi competencia` y advertencia `[RR-12]` al cambiar estado), y `visitante`/`guia`/`comercio` consultan `/hitos` y `/hitos/:id` en solo lectura. *(Verificado en `hitos.page.spec.ts`, `hito-detalle.page.spec.ts` y `shell.component.spec.ts`.)*
- [x] **CA-13:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend/` (88/88 tests) y `rutas-venezuela-frontend/` (35/35 tests).
- [ ] **CA-14 (Integración BD real):** Con `paso.validado` sincronizado y `gabriel_bracho_triggers.sql` + `gabriel_bracho_seguridad.sql` ejecutados en PostgreSQL, las pruebas de integración verifican que los triggers `[RR-05]`, `[RR-06]` y `[RR-12]` y los privilegios `GRANT`/`REVOKE` operan correctamente. *(Pendiente de ejecución E2E contra PostgreSQL/Supabase vivo.)*
- [x] **CA-15 (Pestaña `"Ubicaciones 3D"` para administrador en `/hitos`):** Dado un `administrador` en `/hitos`, cuando cambia a la pestaña *Ubicaciones 3D*, entonces puede filtrar ubicaciones sin uso (`soloSinUso=true`), recalibrar una ubicación validando `[RR-02]` (`PATCH /api/ubicaciones/:id`) y eliminar físicamente una ubicación con `usos.total === 0` (`DELETE /api/ubicaciones/:id`), permaneciendo el botón eliminar deshabilitado cuando la ubicación está en uso. *(Verificado en `hitos.page.spec.ts` y `UbicacionesService`.)*

---

## 6. Desglose de Tareas (Orquestador → Workers)

1. [x] **Aprobación, Decisiones y Gitflow (Orquestador):**
   - [x] Aprobar esta spec y registrar `D-25` en `docs/decisiones.md`.
   - [x] Integrar `feature/02-territorio-y-entes` (`eb156a7`) y `feature/diego-seguridad-triggers` (`dfe6f68`) en `develop` y crear la rama `feature/03-hitos-patrimoniales` desde `develop`.
2. [x] **Diseño UI/UX (`uiux-designer`):**
   - [x] Redactar `docs/design/pantallas/M-06-hitos-patrimoniales.md` y actualizar `docs/design/pantallas/M-05-territorio-y-horarios.md` con el panel real de hitos por parroquia.
3. [x] **BD/SQL y Docker (aprobado en `D-25`):**
   - [x] Añadir `validado BOOLEAN NOT NULL DEFAULT TRUE` a `paso` en `sql/create.sql` *(y aplicado en Supabase por el usuario)*.
   - [x] Montar la cadena SQL completa `01`–`09` (Freddy, Gabriel y Diego) en `rutas-venezuela-backend/docker-compose.yml`.
4. [x] **Backend (`backend-dev` / Hydrogen):**
   - [x] Implementar `HitosModule` (`HitosController`, `UbicacionesController`, `HitosService`, `UbicacionesService`, DTOs y modelos), registrarlo en `AppModule` y escribir pruebas unitarias en Vitest para controladores y servicios.
5. [x] **Frontend (`frontend-dev` / Hydrogen):**
   - [x] Implementar `features/hitos/` (`HitosPageComponent`, `HitoFormPageComponent`, `HitoDetallePageComponent`, `HitosParroquiaPanelComponent`, `HitoEstadoBadgeComponent`, `HitosService`, `UbicacionesService`), integrar `HitosParroquiaPanelComponent` y los botones de registro en `TerritorioPageComponent`, actualizar `app.routes.ts` y `ShellComponent`, y escribir pruebas unitarias en Vitest.
6. [x] **Revisión y Cierre (Orquestador Neon + `docs-reviewer`):**
   - [x] Revisar diffs, verificar `npm run build`, `npm run lint` y `npm test` en ambos proyectos, actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`, y marcar esta spec como `Completada` *(prueba E2E contra PostgreSQL real queda pendiente de ejecución integrada)*.
