# Spec 02: División Político-Territorial, Catálogo de Horarios y Entes Públicos Patrimoniales

- **Estado:** Completada
- **Rama Gitflow:** `feature/02-territorio-y-entes` *(nace de `develop`, con `feature/01-auth` ya integrada en `15b6bce`)*
- **Requisitos cubiertos:** `REQ-01`, `REQ-25`, parte territorial de `VA-03` (gestión exclusiva de datos maestros por administrador e integridad territorial), catálogos territoriales de `D-18`, regla de competencia `D-20`, reglas relacionales `RR-01`, `RR-03`, `RR-52`, `RR-59`, `RR-60`
- **Mockups / Diseño:** Mitad superior de `[M-05]` (*Explorador Territorial Jerárquico y Catálogo de Hitos*), ítem `INSTITUCIÓN → Datos del ente` de `[M-08]` / `[M-10]`; pendiente generar `docs/design/pantallas/M-05-territorio-y-horarios.md` y `docs/design/pantallas/entes-publicos.md` por `uiux-designer` antes de implementar Angular
- **Responsable(s):** Diego Mirabal

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para:
1. **División político-territorial jerárquica (`[REQ-01]`, `D-18`, parte territorial de `[VA-03]`):** gestión CRUD de la jerarquía `Estado → Municipio → Parroquia`, con soporte explícito de homonimia entre municipios de distintos estados o parroquias de distintos municipios, conteos agregados y exposición tanto para el explorador `[M-05]` como para `<select>` en cascada de módulos consumidores (`M-08`, `03-hitos-patrimoniales`, `07-guias-y-comercios`, `08-rutas-turisticas` y reportes).
2. **Catálogo maestro de horarios (`[RR-03]`):** gestión CRUD y reutilización idempotente (`obtener-o-crear`) de franjas `diaSemana + horaApertura + horaCierre` en `horario`, consumidas por Hitos (`cuenta_con`), Comercios (`disponible`) y Paradas de transporte (`funciona`).
3. **Entes públicos patrimoniales y competencias (`[REQ-25]`, `D-20`, `[RR-59]`, `[RR-60]`):** gestión CRUD de `ente_publico` con creación, actualización de contraseña y eliminación transaccional de su `perfil` (`D-21`), y administración de sus competencias municipales (`competencia`).
4. **Ficha institucional de solo lectura (`/mi-ente`):** pantalla `"Datos del ente"` para el rol `ente_publico`, alineada con los mockups `[M-08]` y `[M-10]`.

### Explícitamente fuera de alcance
- **`[VA-03]` / `[REQ-33]` Gestión de Cuentas de Administradores (`administrador`, `[M-01]`…`[M-04]`):** queda separado explícitamente en `feature/01b-administradores` para mantener esta feature enfocada.
- **Mitad inferior de `[M-05]` (CRUD y tabla paginada de `hito` + `+ Registrar hito`):** pertenece a `feature/03-hitos-patrimoniales` (Gabriel Bracho). En esta spec solo se exponen conteos agregados (`resumenHitos`) de la parroquia seleccionada y el contenedor/slot en `/territorio` listo para integrar la tabla de hitos.
- **Botón `Exportar` visible en `[M-05]`:** no corresponde a ningún `REQ` ni `REP` del sistema.
- **Modificación o creación de archivos en `sql/`:** esta feature no requiere nuevos cambios DDL ni crear aún `sql/diego_mirabal_triggers.sql` o `sql/diego_mirabal_seguridad.sql` (documentados como deuda SQL pendiente). *(Nota: la migración previa a `TIME(0)` en las columnas de hora pura ya quedó aplicada sobre el esquema base.)*

### Decisiones aprobadas (registradas como `D-24` en `docs/decisiones.md`)
1. **Sin cambios SQL en `feature/02-territorio-y-entes`:** se trabaja sobre el esquema y datos semilla actuales; los scripts `sql/diego_mirabal_triggers.sql` y `sql/diego_mirabal_seguridad.sql` se entregan aparte.
2. **Separación de `[VA-03]` / `[REQ-33]`:** la gestión de cuentas de `administrador` (`[M-01]`…`[M-04]`) pasa a `feature/01b-administradores`.
3. **Alcance UI de `02`:** `/territorio` (pestañas *División territorial* `[M-05]` + *Catálogo de horarios*), `/entes` (CRUD admin) y `/mi-ente` (solo lectura *Datos del ente* para `ente_publico`).
4. **`[RR-01]` estricto y ciclo de vida de `ente_publico`:** crear un Estado exige al menos 1 municipio inicial en la misma transacción; `ente_publico` se crea con `perfil` (contraseña), competencias opcionales y `rif` inmutable tras creación.

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas (`sql/create.sql` y `sql/alter.sql`)
- **`estado`** (`id_estado NUMERIC(10,0) PK`, `nombre_estado VARCHAR(50) NOT NULL`): clave alterna `uq_estado_clave (nombre_estado)`.
- **`municipio`** (`id_municipio NUMERIC(10,0) PK`, `id_estado NUMERIC(10,0) NOT NULL FK -> estado`, `nombre_municipio VARCHAR(80) NOT NULL`): clave alterna `uq_municipio_clave (id_estado, nombre_municipio)` que permite homonimia entre estados distintos (`[REQ-01]`).
- **`parroquia`** (`id_parroquia NUMERIC(10,0) PK`, `id_municipio NUMERIC(10,0) NOT NULL FK -> municipio`, `nombre_parroquia VARCHAR(80) NOT NULL`): clave alterna `uq_parroquia_clave (id_municipio, nombre_parroquia)` que permite homonimia entre municipios distintos (`[REQ-01]`).
- **`horario`** (`id_horario NUMERIC(10,0) PK`, `dia_semana VARCHAR(10) NOT NULL`, `hora_apertura TIME(0) NOT NULL`, `hora_cierre TIME(0) NOT NULL`):
  - `uq_horario_clave (dia_semana, hora_apertura, hora_cierre)`.
  - `[RR-03]` `chk_horario_dia_semana`: `dia_semana IN ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')` *(con tildes en `miércoles` y `sábado`)*.
  - `[RR-03]` `chk_horario_apertura_cierre`: `hora_apertura < hora_cierre`.
- **`perfil`** (`id_perfil NUMERIC(10,0) PK`, `contrasena VARCHAR(50) NOT NULL`): almacena la contraseña en texto plano (`D-21`). Obligatoria para crear, actualizar contraseña o eliminar un `ente_publico`.
- **`ente_publico`** (`id_ente_publico NUMERIC(10,0) PK`, `rif VARCHAR(15) NOT NULL`, `denominacion VARCHAR(150) NOT NULL`, `nivel_territorial VARCHAR(9) NOT NULL`, `funcionario_enlace VARCHAR(100) NOT NULL`, `decreto_adscripcion VARCHAR(150) NOT NULL`, `id_perfil NUMERIC(10,0) NOT NULL FK -> perfil`):
  - `uq_ente_publico_clave (rif)`.
  - `[RR-59]` `uq_ente_publico_id_perfil (id_perfil)` y `uq_ente_publico_denominacion (denominacion)`.
  - `[RR-60]` `chk_ente_nivel_territorial`: `nivel_territorial IN ('nacional', 'estadal', 'municipal')`.
- **`competencia`** (`id_competencia NUMERIC(10,0) PK`, `id_ente_publico NUMERIC(10,0) NOT NULL FK -> ente_publico`, `id_municipio NUMERIC(10,0) NOT NULL FK -> municipio`):
  - `uq_competencia_clave (id_ente_publico, id_municipio)`.

### Tablas consultadas en solo lectura (conteos e integridad referencial)
- **`hito`**: resumen de hitos por parroquia y conteo por municipio (`estado_operativo`).
- **`cuenta_con`**, **`disponible`**, **`funciona`**: verificación de usos de `horario` antes de permitir su borrado.
- **`trabaja`** (`guia`–`municipio`), **`ruta_turistica`** (`id_municipio`): validación de dependencias antes de eliminar `municipio` o `estado`.
- **`reporte_ruta`**: verificación de `id_ente_verifica`, `id_ente_cierra` e `id_perfil_genera` antes de eliminar `ente_publico`.

### Formato de horario (`TIME(0)`)
En PostgreSQL (`sql/create.sql` y `sql/diego_mirabal.sql`), `hora_apertura` y `hora_cierre` son de tipo **`TIME(0)`** (`'08:00:00'`, `'16:30:00'`).
- El API recibe y devuelve cadenas `"HH:mm"` en formato 24 horas (ej. `"08:00"`, `"16:30"`).
- El backend persiste `"HH:mm:00"` al insertar, actualizar o comparar contra `uq_horario_clave`, y al serializar respuestas recorta los segundos (`valor.slice(0, 5)`).

### Reglas de negocio aplicadas en servicio y deuda SQL pendiente (sin modificar `sql/`)
1. **Reglas aplicadas en NestJS hoy (deuda para futuro `sql/diego_mirabal_triggers.sql`):**
   - **`[RR-01]` (Todo Estado se divide en al menos un municipio):**
     - `POST /api/estados` exige `municipiosIniciales` con al menos 1 municipio no vacío e inserta `estado` + municipios dentro de la misma transacción.
     - `DELETE /api/municipios/:id` verifica si es el único municipio del estado; si es el último, responde `409 Conflict` con código `RR-01`.
     - **Resolución del Catch-22 `[RR-01]` vs borrado de Estado:** `DELETE /api/estados/:id` permite eliminar un estado completo (borrando en transacción sus parroquias vacías → municipios → estado) **si y solo si** ningún municipio ni parroquia del estado tiene `hito`, `ruta_turistica`, `competencia` o `trabaja` asociados; en caso contrario responde `409 Conflict`.
   - **`[RR-52]` (Exclusividad de `perfil`):** al crear un `ente_publico`, se inserta su nuevo `perfil` dentro de la misma transacción; nunca se reutiliza un `id_perfil` existente.
   - **Eliminación transaccional de `ente_publico`:** como `fk_competencia_ente_publico` y `fk_ente_publico_perfil` en `sql/alter.sql` usan `NO ACTION`, `DELETE /api/entes/:id` verifica primero que no existan registros asociados en `reporte_ruta` (`409 Conflict` si los hay) y luego elimina en transacción `competencia` → `ente_publico` → `perfil`.
   - **Integridad al eliminar otros maestros:** `DELETE /api/parroquias/:id` bloquea con `409` si existen filas en `hito`; `DELETE /api/municipios/:id` bloquea con `409` si existen filas en `parroquia`, `competencia`, `trabaja` o `ruta_turistica`; `DELETE /api/horarios/:id` bloquea con `409` si existen filas en `cuenta_con`, `disponible` o `funciona`.
2. **Seguridad lógica pendiente (deuda para futuro `sql/diego_mirabal_seguridad.sql`, `D-07`, `D-12`):**
   - La matriz de privilegios mínima que deberá implementar Diego Mirabal sobre estas 7 tablas y sus secuencias (`seq_estado`, `seq_municipio`, `seq_parroquia`, `seq_horario`, `seq_perfil`, `seq_ente_publico`, `seq_competencia`) es:
     - `rv_app` (rol de la API): `SELECT, INSERT, UPDATE, DELETE` en las 7 tablas y `USAGE` en sus 7 secuencias *(desbloquea también `auth` sobre `perfil` y `ente_publico`)*.
     - `rv_administrador`: `SELECT, INSERT, UPDATE, DELETE` en las 7 tablas y `USAGE` en sus 7 secuencias.
     - `rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio`: `SELECT` en `estado`, `municipio`, `parroquia`, `horario`; para `ente_publico` y `competencia`, `SELECT` para `rv_ente_publico` (y sin acceso de escritura ni lectura de `perfil` para actores externos).
- **Estrategia de acceso a datos en NestJS:** Inyección de `DataSource` (consultas SQL parametrizadas `$1`, `$2` y `dataSource.transaction(...)`). Los valores `NUMERIC(10,0)` y `COUNT(*)` devueltos como `string` por `pg` deben convertirse explícitamente con `Number(...)`.

---

## 3. Contrato de API (Backend NestJS)

Se implementan dos módulos siguiendo la arquitectura **MSC** (`controllers/`, `services/`, `dto/`, `models/`), **ESM** (imports `.js`) y registrados en `AppModule`:
1. **`TerritorioModule`** (`src/modules/territorio/`): `EstadosController`, `MunicipiosController`, `ParroquiasController`, `HorariosController`, `TerritorioService`, `HorariosService`. Exporta `TerritorioService` y `HorariosService` para reutilización interna por módulos futuros.
2. **`EntesModule`** (`src/modules/entes/`): `EntesController`, `EntesService`. Exporta `EntesService`.

Todos los endpoints de esta spec requieren autenticación (`@UseGuards(AuthBasicaGuard, RolesGuard)`). Todos los listados tabulares aceptan los parámetros de `PaginacionDto` (`page` default `1`, `limit` default `10` y máx. `100`, `sortBy`, `order` `ASC|DESC`, `q`), validan `sortBy` contra una lista blanca explícita y devuelven `{ data, meta }`. Los `<select>` en cascada (`D-18` / `M-08`) consumen los listados con `limit=100` (suficiente para los 24 estados y sus municipios/parroquias).

---

### 3.1 Estados (`/api/estados`)

#### `GET /api/estados`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarEstadosDto` extends `PaginacionDto`):**
  - `q?` (busca por `nombre_estado` con `ILIKE`)
  - `sortBy?`: `'nombre'` (default) | `'totalMunicipios'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?`, `limit?`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 14,
        "nombre": "Mérida",
        "totalMunicipios": 23,
        "totalParroquias": 86,
        "totalHitos": 14
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 24,
      "totalPages": 3,
      "sortBy": "nombre",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/estados/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK`:** `{ "id": 14, "nombre": "Mérida", "totalMunicipios": 23, "totalParroquias": 86, "totalHitos": 14 }`
- **Errores:** `400`, `401`, `404` (`"No se encontró el estado especificado."`).

#### `POST /api/estados`
- **Roles permitidos:** `administrador`
- **Body (`CrearEstadoDto`):**
  ```ts
  export class CrearEstadoDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    nombre!: string;

    @IsArray()
    @ArrayMinSize(1, {
      message: 'RR-01: Todo estado debe registrarse con al menos un municipio inicial.',
    })
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(80, { each: true })
    municipiosIniciales!: string[];
  }
  ```
  - Normaliza con `.trim()`, rechaza con `400` nombres duplicados en `municipiosIniciales` (comparación case-insensitive).
- **Respuesta `201 Created`:**
  ```json
  {
    "id": 25,
    "nombre": "Territorio Insular",
    "totalMunicipios": 1,
    "totalParroquias": 0,
    "totalHitos": 0,
    "municipiosCreados": [{ "id": 336, "idEstado": 25, "nombre": "Gran Roque" }]
  }
  ```
- **Errores:** `400` (DTO inválido / `[RR-01]` sin municipio / nombres duplicados en payload), `401`, `403`, `409` (`uq_estado_clave`: ya existe un estado con ese nombre).

#### `PATCH /api/estados/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarEstadoDto`):** `{ nombre: string }` (`@IsString()`, `@IsNotEmpty()`, `@MaxLength(50)`).
- **Respuesta `200 OK`:** objeto `EstadoResumen`.
- **Errores:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/estados/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** verifica en BD que ningún municipio o parroquia del estado tenga registros en `hito`, `ruta_turistica`, `competencia` o `trabaja`. Si existen dependencias, responde `409 Conflict` detallando qué bloquea el borrado. Si no hay dependencias, elimina en transacción `parroquia` → `municipio` → `estado`.
- **Respuesta `200 OK`:** `{ "mensaje": "Estado eliminado correctamente.", "id": 25 }`
- **Errores:** `401`, `403`, `404`, `409`.

---

### 3.2 Municipios (`/api/municipios` y `/api/estados/:idEstado/municipios`)

#### `GET /api/municipios`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarMunicipiosDto` extends `PaginacionDto`):**
  - `idEstado?` (entero positivo)
  - `q?` (busca por `nombre_municipio` o `nombre_estado` con `ILIKE`)
  - `sortBy?`: `'nombre'` (default) | `'estado'` | `'totalParroquias'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 145,
        "idEstado": 14,
        "nombreEstado": "Mérida",
        "nombre": "Libertador",
        "totalParroquias": 15,
        "totalHitos": 9,
        "ocurrenciasNombre": 4
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 23,
      "totalPages": 3,
      "sortBy": "nombre",
      "order": "ASC"
    }
  }
  ```
  *(El campo calculado `ocurrenciasNombre` permite renderizar en `[M-05]` el badge de homonimia `"en 4 estados"` cuando `ocurrenciasNombre > 1`.)*

#### `GET /api/estados/:idEstado/municipios`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Comportamiento:** alias jerárquico (`D-18` y `[M-05]`) equivalente a `GET /api/municipios?idEstado=:idEstado`. Valida primero que exista el `estado` (`404` si no existe).

#### `GET /api/municipios/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Errores:** `400`, `401`, `404`.

#### `POST /api/municipios`
- **Roles permitidos:** `administrador`
- **Body (`CrearMunicipioDto`):** `{ idEstado: number, nombre: string }` (`@IsInt()`, `@Min(1)`, `@IsString()`, `@IsNotEmpty()`, `@MaxLength(80)`).
- **Respuesta `201 Created`:** objeto `MunicipioResumen`.
- **Errores:** `400` (estado inexistente `404`/`400`), `401`, `403`, `409` (`uq_municipio_clave`: ya existe ese municipio en el estado).

#### `PATCH /api/municipios/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarMunicipioDto`):** `{ nombre?: string, idEstado?: number }`. Si cambia `idEstado`, valida que el estado origen no quede con `0` municipios (`409 Conflict`, código `RR-01`).
- **Errores:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/municipios/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:**
  1. Si el municipio es el único del estado al que pertenece, rechaza con `409 Conflict`: `"RR-01: No se puede eliminar el único municipio del estado; todo estado debe tener al menos un municipio."`
  2. Si posee `parroquia`, `competencia`, `trabaja` o `ruta_turistica`, rechaza con `409 Conflict` detallando las dependencias activas.
- **Respuesta `200 OK`:** `{ "mensaje": "Municipio eliminado correctamente.", "id": 336 }`.

---

### 3.3 Parroquias (`/api/parroquias` y `/api/municipios/:idMunicipio/parroquias`)

#### `GET /api/parroquias`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarParroquiasDto` extends `PaginacionDto`):**
  - `idMunicipio?` (entero positivo)
  - `idEstado?` (entero positivo)
  - `q?` (busca por `nombre_parroquia`, `nombre_municipio` o `nombre_estado` con `ILIKE`)
  - `sortBy?`: `'nombre'` (default) | `'municipio'` | `'estado'` | `'totalHitos'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 512,
        "idMunicipio": 145,
        "nombreMunicipio": "Libertador",
        "idEstado": 14,
        "nombreEstado": "Mérida",
        "nombre": "El Sagrario",
        "totalHitos": 9,
        "resumenHitos": {
          "total": 9,
          "disponibles": 7,
          "enRestauracion": 1,
          "clausurados": 1,
          "cerrados": 0
        },
        "ocurrenciasNombre": 1
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 15,
      "totalPages": 2,
      "sortBy": "nombre",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/municipios/:idMunicipio/parroquias`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Comportamiento:** alias jerárquico (`D-18` y `[M-05]`) equivalente a `GET /api/parroquias?idMunicipio=:idMunicipio`. Valida que exista el `municipio` (`404` si no existe).

#### `GET /api/parroquias/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Respuesta `200 OK`:** objeto `ParroquiaResumen` (incluye `resumenHitos` para la tarjeta inferior de `[M-05]`).

#### `POST /api/parroquias`
- **Roles permitidos:** `administrador`
- **Body (`CrearParroquiaDto`):** `{ idMunicipio: number, nombre: string }` (`@MaxLength(80)`).
- **Respuesta `201 Created`:** objeto `ParroquiaResumen`.
- **Errores:** `400`, `401`, `403`, `404` (municipio inexistente), `409` (`uq_parroquia_clave`).

#### `PATCH /api/parroquias/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarParroquiaDto`):** `{ nombre?: string, idMunicipio?: number }`.

#### `DELETE /api/parroquias/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** si existen filas en `hito` con `id_parroquia = :id`, rechaza con `409 Conflict` (`"No se puede eliminar la parroquia porque tiene hitos patrimoniales asociados."`, integridad territorial de `[VA-03]`).

---

### 3.4 Catálogo de Horarios (`/api/horarios`)

#### `GET /api/horarios`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarHorariosDto` extends `PaginacionDto`):**
  - `diaSemana?`: `'lunes' | 'martes' | 'miércoles' | 'jueves' | 'viernes' | 'sábado' | 'domingo'`
  - `q?`: busca por día u hora (`"08:00"`, `"martes"`)
  - `sortBy?`: `'diaSemana'` (default; orden lógico lunes→domingo mediante `CASE` + `hora_apertura ASC`) | `'horaApertura'` | `'horaCierre'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 1,
        "diaSemana": "lunes",
        "horaApertura": "08:00",
        "horaCierre": "16:00",
        "usos": {
          "hitos": 3,
          "comercios": 2,
          "paradas": 1,
          "total": 6
        }
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 32,
      "totalPages": 4,
      "sortBy": "diaSemana",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/horarios/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`

#### `POST /api/horarios`
- **Roles permitidos:** `administrador`
- **Body (`CrearHorarioDto`):**
  ```ts
  export class CrearHorarioDto {
    @IsIn(['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'])
    diaSemana!: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
      message: 'La hora de apertura debe tener formato HH:mm (24h).',
    })
    horaApertura!: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
      message: 'La hora de cierre debe tener formato HH:mm (24h).',
    })
    horaCierre!: string;
  }
  ```
- **Validaciones:** `[RR-03]` (`horaApertura < horaCierre` → `400 Bad Request`); persiste en `TIME(0)` como `HH:mm:00`; si ya existe la terna en `horario`, `409 Conflict`.
- **Respuesta `201 Created`:** objeto `HorarioResumen`.

#### `POST /api/horarios/obtener-o-crear`
- **Roles permitidos:** `administrador`
- **Body:** `CrearHorarioDto`
- **Comportamiento:** consulta si existe `(dia_semana, hora_apertura, hora_cierre)` en formato `TIME(0)` (`HH:mm:00`); si existe responde `200 OK` con `{ horario, creado: false }`, y si no existe lo crea y responde `201 Created` con `{ horario, creado: true }`. *(Además `HorariosService.obtenerOCrear(dto, manager?)` queda exportado para uso interno en NestJS por Hitos, Comercios y Paradas).*

#### `PATCH /api/horarios/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarHorarioDto`):** campos parciales de `CrearHorarioDto`; valida `[RR-03]` comparando la combinación resultante (`horaApertura < horaCierre`) antes de persistir.

#### `DELETE /api/horarios/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** si el horario está referenciado en `cuenta_con`, `disponible` o `funciona`, rechaza con `409 Conflict` detallando cuántas relaciones lo usan.

---

### 3.5 Entes Públicos Patrimoniales y Competencias (`/api/entes`)

> [!NOTE]
> En `EntesController`, `@Get('mi-ente')` **debe declararse antes** de `@Get(':id')` para que NestJS no intente parsear `'mi-ente'` como `:id` numérico. Ningún endpoint de `/api/entes` devuelve el campo `contrasena`.

#### `GET /api/entes/mi-ente`
- **Roles permitidos:** `ente_publico`
- **Comportamiento:** toma `request.usuario.id` (que según `D-22` es `id_ente_publico`), consulta su ficha institucional y sus municipios registrados en `competencia` (`D-20`) con el total de hitos por municipio.
- **Respuesta `200 OK`:**
  ```json
  {
    "id": 1,
    "idPerfil": 61,
    "rif": "G-20004111-3",
    "denominacion": "Ministerio del Poder Popular para el Turismo",
    "nivelTerritorial": "nacional",
    "funcionarioEnlace": "Ana Beatriz Lozada",
    "decretoAdscripcion": "Decreto N° 4013 - Gaceta Oficial N° 42021",
    "competencias": [
      {
        "idMunicipio": 12,
        "nombreMunicipio": "Libertador",
        "idEstado": 24,
        "nombreEstado": "Distrito Capital",
        "totalHitos": 8
      }
    ],
    "resumen": {
      "totalMunicipios": 5,
      "totalHitosCompetencia": 24
    }
  }
  ```
- **Errores:** `401`, `403` (si el rol no es `ente_publico`), `404`.

#### `GET /api/entes`
- **Roles permitidos:** `administrador`
- **Query Params (`ConsultarEntesDto` extends `PaginacionDto`):**
  - `q?`: busca por `rif`, `denominacion`, `funcionario_enlace` o `decreto_adscripcion` con `ILIKE`
  - `nivelTerritorial?`: `'nacional' | 'estadal' | 'municipal'`
  - `idEstado?`: filtra entes que tengan al menos una competencia en un municipio de ese estado
  - `idMunicipio?`: filtra entes con competencia en ese municipio
  - `sortBy?`: `'denominacion'` (default) | `'rif'` | `'nivelTerritorial'` | `'funcionarioEnlace'` | `'totalCompetencias'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
- **Respuesta `200 OK`:** `{ data: EnteResumen[], meta }`, donde cada ítem incluye `id`, `idPerfil`, `rif`, `denominacion`, `nivelTerritorial`, `funcionarioEnlace`, `decretoAdscripcion`, `totalCompetencias`.

#### `GET /api/entes/:id`
- **Roles permitidos:** `administrador`
- **Respuesta `200 OK`:** detalle completo del ente (sin contraseña) + `competencias[]`.

#### `POST /api/entes`
- **Roles permitidos:** `administrador`
- **Body (`CrearEntePublicoDto`):**
  ```ts
  export class CrearEntePublicoDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(15)
    @Matches(/^[GJVECP]-\d{7,9}-\d$/i, {
      message: 'El RIF debe seguir el formato institucional (ej. G-20004111-3).',
    })
    rif!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    denominacion!: string;

    @IsIn(['nacional', 'estadal', 'municipal'])
    nivelTerritorial!: 'nacional' | 'estadal' | 'municipal';

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    funcionarioEnlace!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    decretoAdscripcion!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    contrasena!: string;

    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @Type(() => Number)
    @IsInt({ each: true })
    @Min(1, { each: true })
    municipiosIds?: number[];
  }
  ```
- **Comportamiento:** en una transacción:
  1. Valida que todos los `municipiosIds` existan (`400` si alguno no existe).
  2. Inserta en `perfil` (`contrasena` exacta, sin `trim()`).
  3. Inserta en `ente_publico` (`rif` normalizado a mayúsculas y trim).
  4. Inserta las filas correspondientes en `competencia` si `municipiosIds` no está vacío.
- **Respuesta `201 Created`:** detalle completo del ente creado (sin `contrasena`).
- **Errores:** `400`, `401`, `403`, `409` (`uq_ente_publico_clave` RIF duplicado o `uq_ente_publico_denominacion` denominación duplicada).

#### `PATCH /api/entes/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarEntePublicoDto`):** `denominacion?`, `nivelTerritorial?`, `funcionarioEnlace?`, `decretoAdscripcion?`, `contrasena?` (opcional; solo si se envía actualiza `perfil.contrasena`), `municipiosIds?` (si se envía, sincroniza atómicamente `competencia`). **El campo `rif` es inmutable y no se acepta en este DTO.**
- **Respuesta `200 OK`:** detalle completo actualizado del ente (sin `contrasena`).

#### `DELETE /api/entes/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** si el ente tiene referencias en `reporte_ruta` (`id_ente_verifica`, `id_ente_cierra` o `id_perfil_genera = ente.id_perfil`), rechaza con `409 Conflict`. Si no tiene referencias, elimina en transacción `competencia` → `ente_publico` → `perfil`.
- **Respuesta `200 OK`:** `{ "mensaje": "Ente público eliminado correctamente.", "id": 21 }`.

#### Subrecursos de competencias (`/api/entes/:id/competencias`)
- **`GET /api/entes/:id/competencias`** (`administrador`): listado paginado de competencias del ente con filtros `q?` e `idEstado?`, `sortBy?` (`'municipio' | 'estado' | 'id'`).
- **`PUT /api/entes/:id/competencias`** (`administrador`): body `{ municipiosIds: number[] }` (`@IsArray()`, `@ArrayUnique()`); reemplaza atómicamente en transacción el conjunto de municipios del ente (`[]` permitido).
- **`POST /api/entes/:id/competencias`** (`administrador`): body `{ idMunicipio: number }`; agrega una competencia (`409` si ya existía, `404` si ente o municipio no existen).
- **`DELETE /api/entes/:id/competencias/:idMunicipio`** (`administrador`): elimina esa competencia (`404` si el par ente/municipio no estaba registrado).

---

## 4. Especificación de Frontend (Angular 22 + TanStack Table + Tailwind CSS)

### 4.1 Pre-requisito de Diseño UI/UX
Antes de iniciar la implementación Angular, `uiux-designer` debe generar:
- `docs/design/pantallas/M-05-territorio-y-horarios.md` (explorador de 3 columnas `[M-05]` + modales CRUD + KPIs de parroquia + pestaña Catálogo de horarios).
- `docs/design/pantallas/entes-publicos.md` (listado `/entes`, modales/formularios de creación/edición, gestión de competencias y ficha `/mi-ente`).

### 4.2 Servicios y Rutas
- **`CatalogoTerritorialService`** (`src/app/shared/services/catalogo-territorial.service.ts`): servicio compartido reutilizable en toda la app para selects en cascada (`listarEstados()`, `listarMunicipiosPorEstado(idEstado)`, `listarParroquiasPorMunicipio(idMunicipio)`, `listarHorarios()`, consumiendo con `limit=100`).
- **Servicios de dominio:**
  - `TerritorioAdminService` y `HorariosAdminService` en `src/app/features/territorio/services/`.
  - `EntesService` en `src/app/features/entes/services/`.
- **Rutas lazy en `app.routes.ts` (hijas de `ShellComponent`):**
  - `/territorio` → `TerritorioPageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador'] }`).
  - `/entes` → `EntesPageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['administrador'] }`).
  - `/mi-ente` → `MiEntePageComponent` (`canActivate: [authGuard, rolGuard]`, `data: { roles: ['ente_publico'] }`).
- **Actualización de `ShellComponent`:**
  - Habilitar (`deshabilitado: false`) **`TERRITORIO → División territorial`** (`/territorio`) e **`INSTITUCIONES → Entes públicos`** (`/entes`) para `administrador`.
  - Agregar y habilitar la sección **`INSTITUCIÓN → Datos del ente`** (`/mi-ente`, icono `account_balance` o `domain`) para `ente_publico`, cumpliendo con la barra lateral de `[M-08]` y `[M-10]`.

### 4.3 Pantallas

#### Pantalla 1: `/territorio` (`TerritorioPageComponent`)
Organizada con dos pestañas accesibles (`role="tablist"`):
1. **Pestaña "División territorial" (`[M-05]`):**
   - **Migas dinámicas:** `Venezuela › {Estado} › {Municipio} › {Parroquia}` (clicables para retroceder de nivel).
   - **Explorador de 3 columnas en cascada** (en escritorio `grid-cols-3`; en móvil `1` columna con selector/acordeón progresivo):
     - **Columna 1 — Estados (`{total}`):** buscador `q`, ordenamiento `nombre` / `totalMunicipios`, paginación en servidor, botón `+` (crear estado), fila seleccionable con nombre + conteo (`N municipios`) + acciones editar/eliminar. Modal de crear Estado exige al menos 1 municipio inicial (`[RR-01]`) mediante lista dinámica de inputs.
     - **Columna 2 — Municipios de `{Estado}` (`{total}`):** buscador `q`, ordenamiento `nombre` / `totalParroquias`, paginación en servidor, botón `+`, fila con nombre + **badge de homonimia** (`en N estados` cuando `ocurrenciasNombre > 1`, `[REQ-01]`) + conteo (`N parroquias`) + acciones editar/eliminar (deshabilitada o con alerta clara ante `409 RR-01` si es el último municipio).
     - **Columna 3 — Parroquias de `{Municipio}` (`{total}`):** buscador `q`, ordenamiento `nombre` / `totalHitos`, paginación en servidor, botón `+`, fila con nombre + conteo (`N hitos`) + acciones editar/eliminar.
   - **Tarjeta resumen inferior de la Parroquia seleccionada (frontera con `03-hitos-patrimoniales`):**
     - Cabecera con nombre de la parroquia, ruta `{Parroquia} · {Municipio} · {Estado}` y botón rápido `Editar parroquia`.
     - **4 tarjetas KPI:** `Hitos registrados`, `Disponibles`, `En restauración`, `Clausurados` (alimentadas desde `resumenHitos`).
     - **Slot de integración:** contenedor reservado con aviso discreto `"El catálogo detallado de hitos de esta parroquia se integrará con el módulo de Hitos Patrimoniales"` hasta que se integre `feature/03-hitos-patrimoniales`.
2. **Pestaña "Catálogo de horarios":**
   - Tabla `DataTableComponent` (TanStack Table) paginada, ordenable y filtrable en servidor por `diaSemana` y `q`.
   - Columnas: `Día` (capitalizado, ordenable), `Apertura` (`--font-mono`, ordenable), `Cierre` (`--font-mono`, ordenable), `Usos` (desglose `Hitos / Comercios / Paradas`), `Acciones` (editar, eliminar; botón eliminar deshabilitado con motivo accesible si `usos.total > 0`).
   - Modal de crear/editar horario con select de `diaSemana` y dos inputs `time` 24h con validación `[RR-03]` (`horaApertura < horaCierre`).

#### Pantalla 2: `/entes` (`EntesPageComponent`)
- **Tabla (`DataTableComponent` + TanStack Table):**
  - Filtros en servidor: buscador `q`, select `Nivel territorial` (`Todos`, `Nacional`, `Estadal`, `Municipal`), selects en cascada `Estado` → `Municipio` (`CatalogoTerritorialService`).
  - Columnas: `RIF` (`--font-mono`, ordenable), `Denominación` (ordenable), `Nivel territorial` (badge, ordenable), `Funcionario enlace` (ordenable), `Decreto de adscripción`, `Competencias` (`N municipios`, ordenable, botón para abrir gestión de competencias), `Acciones` (competencias, editar, eliminar).
- **Modal/Formulario de Crear / Editar Ente Público:**
  - `RIF` (`--font-mono`, obligatorio y editable solo al crear; de solo lectura al editar).
  - `Denominación`, `Nivel territorial` (radio/select `nacional`, `estadal`, `municipal`), `Funcionario enlace`, `Decreto de adscripción`.
  - `Contraseña` (obligatoria al crear; en edición, sección opcional `"Dejar en blanco para mantener la contraseña actual"`).
  - **Selector multi-municipio de competencias (opcional):** filtro por estado + lista de checkboxes de municipios para asignar competencias desde el mismo flujo o desde el modal dedicado de **Gestionar competencias** (`PUT /api/entes/:id/competencias`).
- **Confirmación de baja:** modal `480px` que advierte el borrado permanente del ente, sus competencias y su perfil; si el backend devuelve `409` por reportes de ruta asociados, muestra el error en `role="alert"`.

#### Pantalla 3: `/mi-ente` (`MiEntePageComponent`)
- Vista de solo lectura para `ente_publico` consumiendo `GET /api/entes/mi-ente`.
- **Ficha institucional:** muestra `Denominación`, `RIF` (`--font-mono`), badge de `Nivel territorial`, `Funcionario enlace`, `Decreto de adscripción` y KPIs (`Municipios bajo competencia`, `Hitos bajo competencia`).
- **Tabla / Listado de competencias (`D-20`):** columnas `Estado`, `Municipio`, `Hitos registrados`, con buscador local o filtro por estado si tiene múltiples municipios, y estado vacío claro si aún no tiene municipios asignados.

### 4.4 Estados obligatorios en todas las pantallas
- **Carga:** esqueletos visuales + `aria-busy="true"`.
- **Vacío:** diferenciando `"Aún no hay registros"` de `"Ningún resultado coincide con los filtros"` + botón `"Limpiar filtros"`.
- **Error:** alerta `role="alert"` con botón `"Reintentar"`; traducción clara de códigos `400`, `403`, `404` y `409` (conservando prefijos `RR-01` / `RR-03` cuando apliquen).
- **Sin permisos:** bloqueado preventivamente por `rolGuard` y manejado ante `403` del servidor.

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01 (Territorio CRUD y homonimia `[REQ-01]`):** Dado un `administrador`, cuando crea dos municipios o dos parroquias con el mismo nombre bajo padres distintos, entonces el sistema permite ambos registros, bloquea con `409` un duplicado bajo el mismo padre, y `GET /api/municipios` devuelve `ocurrenciasNombre > 1` para los municipios homónimos. *(Verificado por unit tests en `TerritorioService` y `TerritorioController`.)*
- [x] **CA-02 (`[RR-01]` estricto en Estado):** Dado un `administrador`, cuando intenta `POST /api/estados` con `municipiosIniciales` vacío, entonces recibe `400 Bad Request`; cuando envía al menos 1 municipio válido, crea el estado y sus municipios iniciales en la misma transacción (`201 Created`). *(Verificado en DTO + unit tests de `TerritorioService`.)*
- [x] **CA-03 (`[RR-01]` e integridad territorial en borrado):** Dado un estado con 1 único municipio, cuando se intenta `DELETE /api/municipios/:id`, entonces responde `409 Conflict` con código `RR-01`; cuando se intenta eliminar una parroquia con hitos o un estado con dependencias externas, responde `409 Conflict`; cuando un estado no tiene dependencias externas, `DELETE /api/estados/:id` lo elimina en cascada controlada (`200 OK`). *(Verificado por unit tests de `TerritorioService`.)*
- [x] **CA-04 (Catálogos en cascada `D-18`):** Dado cualquier actor autenticado (`visitante`, `guia`, `comercio`, `ente_publico`, `administrador`), cuando consulta `GET /api/estados`, `GET /api/estados/:id/municipios` y `GET /api/municipios/:id/parroquias` con `limit=100`, entonces recibe `200 OK` con `{ data, meta }`; si intenta `POST`/`PATCH`/`DELETE`, recibe `403 Forbidden`. *(Verificado en guards/roles de controladores y `CatalogoTerritorialService`.)*
- [x] **CA-05 (Catálogo de horarios y `[RR-03]`):** Dado un `administrador`, cuando registra un horario con `diaSemana` válido (incluyendo `miércoles` y `sábado`) y `horaApertura < horaCierre`, entonces se guarda como `TIME(0)` (`HH:mm:00`) y se lista ordenado de lunes a domingo con formato `"HH:mm"`; si `horaApertura >= horaCierre` responde `400`, y si está en uso en `cuenta_con`/`disponible`/`funciona`, `DELETE /api/horarios/:id` responde `409 Conflict`. *(Verificado por unit tests de `HorariosService`.)*
- [x] **CA-06 (Idempotencia de horarios):** Dado un horario ya existente en `horario`, cuando se llama `POST /api/horarios/obtener-o-crear` con la misma terna, entonces retorna el registro existente con `200 OK` (`creado: false`) sin duplicar filas. *(Verificado por unit tests de `HorariosService` y `HorariosController`.)*
- [x] **CA-07 (Ente público + Perfil transaccional `[REQ-25]`):** Dado un `administrador`, cuando crea un `ente_publico` con contraseña y `municipiosIds`, entonces se crean en una sola transacción `perfil`, `ente_publico` y las filas de `competencia`, la respuesta omite `contrasena`, y el ente recién creado puede iniciar sesión en `POST /api/auth/login`. *(Verificado por unit tests de `EntesService`; prueba E2E contra PostgreSQL pendiente.)*
- [x] **CA-08 (Inmutabilidad de RIF y actualización de contraseña):** Dado un `ente_publico` existente, cuando un `administrador` envía `PATCH /api/entes/:id`, entonces el `rif` no puede modificarse, los datos institucionales y competencias se actualizan atómicamente, y si se envía `contrasena`, `perfil.contrasena` refleja el cambio en el login. *(Verificado por DTO + unit tests de `EntesService`.)*
- [x] **CA-09 (Baja de ente público):** Dado un `ente_publico` sin referencias en `reporte_ruta`, cuando el `administrador` ejecuta `DELETE /api/entes/:id`, entonces elimina sus `competencia`, `ente_publico` y `perfil` en transacción (`200 OK`); si tiene referencias en `reporte_ruta`, responde `409 Conflict`. *(Verificado por unit tests de `EntesService`.)*
- [x] **CA-10 (Ficha de ente autenticado):** Dado un usuario con rol `ente_publico`, cuando consulta `GET /api/entes/mi-ente`, entonces recibe su ficha sin contraseña y sus municipios de competencia con conteo de hitos; si un `administrador` o `visitante` consulta esa ruta, recibe `403 Forbidden`. *(Verificado en roles de `EntesController` y unit tests de `EntesService`.)*
- [x] **CA-11 (Frontend `[M-05]` y Horarios):** Dado un `administrador` en `/territorio`, cuando navega la cascada `Estado → Municipio → Parroquia`, entonces ve las 3 columnas con buscador/paginador, badge `en N estados` en homónimos, los 4 KPIs de hitos de la parroquia seleccionada y el slot para `03-hitos`, además de la pestaña *Catálogo de horarios* con tabla TanStack y CRUD completo. *(Verificado en `territorio.page.spec.ts` + `ng build`/`ng lint`.)*
- [x] **CA-12 (Frontend `/entes` y `/mi-ente`):** Dado un `administrador` en `/entes`, entonces puede filtrar por nivel/estado/municipio, crear/editar entes y gestionar sus municipios de competencia; dado un `ente_publico`, entonces ve `INSTITUCIÓN → Datos del ente` habilitado en el menú lateral y consulta su ficha y competencias en `/mi-ente` en modo solo lectura. *(Verificado en `entes.page.spec.ts`, `mi-ente.page.spec.ts` y `shell.component.spec.ts`.)*
- [x] **CA-13:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend/` y `rutas-venezuela-frontend/`.
- [x] **CA-14:** No se realizan cambios adicionales en `sql/` durante la implementación de esta feature (más allá de la migración base a `TIME(0)` ya aplicada).

---

## 6. Desglose de Tareas (Orquestador → Workers)

1. [x] **Prerequisito Gitflow y Decisiones (Orquestador):**
   - [x] Integrar `feature/01-auth` en `develop` (`15b6bce`).
   - [x] Asentar `D-24` en `docs/decisiones.md` tras la aprobación de esta spec.
   - [x] Crear la rama `feature/02-territorio-y-entes` desde `develop`.
2. [x] **Diseño UI/UX (`uiux-designer`):**
   - [x] Redactar `docs/design/pantallas/M-05-territorio-y-horarios.md` y `docs/design/pantallas/entes-publicos.md`.
3. [x] **Backend (`backend-dev` / Hydrogen):**
   - [x] Implementar `TerritorioModule` (`estado`, `municipio`, `parroquia`, `horario`) y `EntesModule` (`ente_publico`, `perfil`, `competencia`), registrarlos en `AppModule` y escribir pruebas unitarias en Vitest para servicios y controladores.
4. [x] **Frontend (`frontend-dev` / Hydrogen):**
   - [x] Implementar `CatalogoTerritorialService` en `shared/services/`, las páginas/componentes de `features/territorio/` y `features/entes/`, actualizar `app.routes.ts` y `ShellComponent` (incluyendo `INSTITUCIÓN → Datos del ente`), y escribir pruebas unitarias en Vitest.
5. [x] **Revisión y Cierre (Orquestador Neon + `docs-reviewer`):**
   - [x] Revisar código, verificar `npm run build`, `npm run lint` y `npm test` en ambos proyectos, actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`, y marcar esta spec como `Completada` *(prueba E2E contra PostgreSQL real queda pendiente de ejecución integrada)*.
6. [ ] **Seguimiento de deuda fuera de alcance (otras features/entregables):**
   - `feature/01b-administradores` (`[VA-03]` / `[REQ-33]` y `[M-01]`…`[M-04]`).
   - Entrega SQL de Diego Mirabal (`sql/diego_mirabal_triggers.sql` y `sql/diego_mirabal_seguridad.sql`).
