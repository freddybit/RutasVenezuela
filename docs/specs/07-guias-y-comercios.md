# Spec 07: Guías Turísticos, Comercios Aliados y Adscripción a Rutas

- **Estado:** Completada *(implementada y verificada en pruebas unitarias, lint y build; pendiente aplicar y validar `sql/freddy_fernandez_seguridad.sql` en Supabase / PostgreSQL vivo)*
- **Rama Gitflow:** `feature/07-guias-y-comercios` *(nace de `develop`, `1e05799`)*
- **Requisitos cubiertos:** `REQ-23` (Registro y Acreditación de Guías y Baquianos Locales), `REQ-24` (Registro y Habilitación de Comercios y Aliados de Servicio), adscripción de guías a rutas en `REQ-09` (`sirve`), referencia del menú lateral `CUENTA → Datos del comercio` en `[M-11]`, reglas relacionales `RR-52` (activa en `sql/diego_mirabal_triggers.sql`), `RR-55`, `RR-56`, `RR-57`, `RR-58` *(y referencia de alcance a `RR-59`, perteneciente a `ente_publico`)*, además del cierre del pendiente de `01-auth` (`GRANT SELECT` sobre `guia` y `comercio` para `rv_app` en `sql/freddy_fernandez_seguridad.sql`).
- **Mockups / Diseño:** Referencia sidebar `CUENTA → Datos del comercio` de `[M-11]` (`docs/RutasVenezuela_Grupo6.pdf`, pág. 33), `docs/design/pantallas/guias-y-comercios.md` y sistema de diseño base (`docs/design/sistema-de-diseno.md`).
- **Responsable(s):** Freddy Fernández *(reutilizando `HorariosService` de `TerritorioModule` / Diego Mirabal y `UbicacionesService` de `HitosModule` / Gabriel Bracho, e integrando escritura sobre `sirve` consumida por `RutasModule` de Gabriel Bracho)*

> **Nota de numeración:** En `develop` (`1e05799`), la decisión `D-30` quedó asignada a la estandarización de exportación PDF (`jspdf` + `jspdf-autotable` en `feature/14-reportes-pasaporte-y-rutas`). Por ello, las decisiones pendientes de esta especificación se registrarán en `docs/decisiones.md` como **`D-31`**.

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para la gestión integral de guías turísticos y comercios aliados dentro del ecosistema RutasVenezuela:
1. **Gestión de Guías Turísticos (`[REQ-23]`, `[RR-55]`, `[RR-56]`):** CRUD transaccional sobre `guia`, `perfil`, `guia_especialidad`, `guia_idioma` y zonas geográficas `trabaja` (`municipio`), con búsqueda textual y filtros avanzados en servidor (`especialidad`, `idioma`, `idEstado`, `idMunicipio`, `idRuta`, `tarifaMin`/`tarifaMax`, `aniosMin`, `q`).
2. **Adscripción de Guías a Rutas (`[REQ-09]`, tabla `sirve`):** gestión (consulta, alta, baja y sincronización) de los enlaces `guia ↔ ruta_turistica` en `sirve`, que `08-rutas-turisticas` (`RutasService`) ya consume en lectura (`GET /api/rutas?soloAsignadas=true` y `GET /api/rutas/:id` → `guias[]`).
3. **Gestión de Comercios Aliados (`[REQ-24]`, `[RR-57]`, `[RR-58]`):** CRUD transaccional sobre `comercio`, `perfil`, ubicación geográfica 3D (reutilizando `UbicacionesService.obtenerOCrear` de `HitosModule`) y horarios comerciales `disponible` (reutilizando `HorariosService.obtenerOCrear` de `TerritorioModule`, formato `TIME(0)` ↔ `"HH:mm"`), con búsqueda y filtros avanzados en servidor (`categoriaComercial`, `diaSemana`, `aforoMin`, `q`) y resguardo de `cuenta_bancaria` frente a terceros.
4. **Seguridad lógica en PostgreSQL (`sql/freddy_fernandez_seguridad.sql`, `D-07`, `D-12`):** ampliar el script de Freddy Fernández con las 7 tablas (`guia`, `guia_especialidad`, `guia_idioma`, `trabaja`, `sirve`, `comercio`, `disponible`) y sus 7 secuencias, otorgando `SELECT` y DML completo a `rv_app` (cierra el pendiente de `01-auth` sobre `guia` y `comercio`), aplicando mínimo privilegio por actor y revocando permisos por defecto de `anon`/`authenticated` en Supabase.
5. **Interfaz Angular (`features/guias/` y `features/comercios/`):** rutas `/guias`, `/comercios`, `/mi-guia` y `/mi-comercio`, tablas con `@tanstack/angular-table` paginadas y ordenables en servidor (`D-03`) e integración en `ShellComponent` (incluyendo `CUENTA → Datos del comercio` de `[M-11]` y `CUENTA → Datos del guía`).

### Explícitamente fuera de alcance
- **CRUD de `experiencia_turistica` e `incluye` (`[REQ-13]`…`[REQ-15]`):** pertenece a `feature/10-experiencias-promocionales`.
- **CRUD y flujo de `reporte_ruta` (`[REQ-18]`…`[REQ-19]`):** pertenece a `feature/11-incidencias-en-ruta`.
- **Canje de credenciales digitales (`[REQ-17]` / `[REQ-29]`):** ya implementado en `feature/12-recorridos-credenciales-y-resenas`.
- **Reporte `[REP-09]` Liquidación de Credenciales y Promociones (`[M-11]`):** pertenece a `feature/15-reportes-infraestructura-y-liquidacion`.
- **Modificación de `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts SQL de otros integrantes** (`diego_mirabal_*.sql`, `gabriel_bracho_*.sql`).

### Decisiones aprobadas (registradas como `D-31` en `docs/decisiones.md`)
1. **Alta exclusiva y auto-edición acotada:** `administrador` registra nuevos guías y comercios; cada `guia` (`/mi-guia`) y `comercio` (`/mi-comercio`) puede editar sus datos operativos/atributos sin alterar los identificadores `rtn`, `codigoLicencia` ni `rif`.
2. **Borrado físico con dependencias (`409`):** `DELETE /api/guias/:id` y `DELETE /api/comercios/:id` bloquean con `409 Conflict` si existen referencias en `experiencia_turistica`, `credencial_digital` (`id_perfil_valida`) o `reporte_ruta` (`id_perfil_genera`); sin historial operativo, limpian en transacción `trabaja`/`sirve` + actor + `perfil` (conservando `ubicacion_geografica`).
3. **Alcance SQL (`sql/freddy_fernandez_seguridad.sql`):** se amplía únicamente el script de seguridad lógica con las 7 tablas/secuencias, `SELECT`/DML para `rv_app` (cierra `01-auth`), privilegio por columna ocultando `comercio.cuenta_bancaria` a terceros y revocación a `anon`/`authenticated` en Supabase, sin duplicar `RR-52` ni `RR-55`…`RR-58`.
4. **Gestión de `sirve` (`[REQ-09]`):** `administrador` gestiona desde `/guias` y el propio `guia` puede auto-adscribirse o retirarse desde `/mi-guia` únicamente a rutas fijas activas cuyo municipio pertenezca a sus zonas de operación en `trabaja` (`sirve ⊆ trabaja`); no se permite retirar un municipio de `trabaja` mientras tenga rutas adscritas en `sirve` (`409 Conflict`).
5. **Visibilidad y rutas UI:** `/guias` y `/comercios` con CRUD para `administrador` y consulta de solo lectura (sin `cuentaBancaria`) para los demás roles autenticados, más `/mi-guia` (`CUENTA → Datos del guía`) y `/mi-comercio` (`CUENTA → Datos del comercio`, `[M-11]`).

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas de Freddy Fernández (`sql/create.sql`, `sql/alter.sql`, `sql/freddy_fernandez.sql`)
- **`guia`** (`sql/create.sql`, `sql/freddy_fernandez.sql:84-99`):
  - `id_guia NUMERIC(10,0) PK DEFAULT nextval('seq_guia')`
  - `rtn VARCHAR(20) NOT NULL`
  - `codigo_licencia VARCHAR(20) NOT NULL`
  - `acreditacion VARCHAR(100) NOT NULL`
  - `anios_trayectoria NUMERIC(3,0) NOT NULL`
  - `tarifa_horaria NUMERIC(10,2) NOT NULL`
  - `id_perfil NUMERIC(10,0) NOT NULL FK -> perfil(id_perfil)` (`fk_guia_perfil`, `NO ACTION`)
  - Restricciones en DDL: `uq_guia_clave UNIQUE (rtn, codigo_licencia)`, `[RR-55]` `uq_guia_id_perfil UNIQUE (id_perfil)`, `[RR-56]` `chk_guia_anios_trayectoria CHECK (anios_trayectoria >= 0)` y `chk_guia_tarifa_horaria CHECK (tarifa_horaria >= 0)`.
- **`guia_especialidad`** (`sql/freddy_fernandez.sql:102-108`):
  - `id_guia_especialidad NUMERIC(10,0) PK DEFAULT nextval('seq_guia_especialidad')`
  - `id_guia NUMERIC(10,0) NOT NULL FK -> guia(id_guia) ON DELETE CASCADE` (`fk_guia_especialidad_guia`)
  - `especialidad VARCHAR(60) NOT NULL`
  - Restricción: `uq_guia_especialidad_clave UNIQUE (id_guia, especialidad)`.
- **`guia_idioma`** (`sql/freddy_fernandez.sql:111-117`):
  - `id_guia_idioma NUMERIC(10,0) PK DEFAULT nextval('seq_guia_idioma')`
  - `id_guia NUMERIC(10,0) NOT NULL FK -> guia(id_guia) ON DELETE CASCADE` (`fk_guia_idioma_guia`)
  - `idioma VARCHAR(40) NOT NULL`
  - Restricción: `uq_guia_idioma_clave UNIQUE (id_guia, idioma)`.
- **`trabaja`** (`sql/freddy_fernandez.sql:120-126`):
  - `id_trabaja NUMERIC(10,0) PK DEFAULT nextval('seq_trabaja')`
  - `id_guia NUMERIC(10,0) NOT NULL FK -> guia(id_guia)` (`fk_trabaja_guia`, `NO ACTION`)
  - `id_municipio NUMERIC(10,0) NOT NULL FK -> municipio(id_municipio)` (`fk_trabaja_municipio`, `NO ACTION`)
  - Restricción: `uq_trabaja_clave UNIQUE (id_guia, id_municipio)`.
- **`sirve`** (`sql/freddy_fernandez.sql:163-169`):
  - `id_sirve NUMERIC(10,0) PK DEFAULT nextval('seq_sirve')`
  - `id_guia NUMERIC(10,0) NOT NULL FK -> guia(id_guia)` (`fk_sirve_guia`, `NO ACTION`)
  - `id_ruta_turistica NUMERIC(10,0) NOT NULL FK -> ruta_turistica(id_ruta_turistica)` (`fk_sirve_ruta`, `NO ACTION`)
  - Restricción: `uq_sirve_clave UNIQUE (id_guia, id_ruta_turistica)`.
- **`comercio`** (`sql/freddy_fernandez.sql:129-146`):
  - `id_comercio NUMERIC(10,0) PK DEFAULT nextval('seq_comercio')`
  - `rif VARCHAR(15) NOT NULL`
  - `razon_social VARCHAR(150) NOT NULL`
  - `categoria_comercial VARCHAR(50) NOT NULL`
  - `aforo NUMERIC(6,0) NOT NULL`
  - `permiso_sanitario VARCHAR(30) NOT NULL`
  - `cuenta_bancaria VARCHAR(20) NOT NULL`
  - `id_ubicacion_geografica NUMERIC(10,0) NOT NULL FK -> ubicacion_geografica(id_ubicacion_geografica)` (`fk_comercio_ubicacion`, `NO ACTION`)
  - `id_perfil NUMERIC(10,0) NOT NULL FK -> perfil(id_perfil)` (`fk_comercio_perfil`, `NO ACTION`)
  - Restricciones en DDL: `uq_comercio_clave UNIQUE (rif)`, `[RR-57]` `uq_comercio_id_perfil UNIQUE (id_perfil)` y `uq_comercio_razon_social UNIQUE (razon_social)`, `[RR-58]` `chk_comercio_aforo CHECK (aforo >= 1)`.
- **`disponible`** (`sql/freddy_fernandez.sql:149-155`):
  - `id_disponible NUMERIC(10,0) PK DEFAULT nextval('seq_disponible')`
  - `id_comercio NUMERIC(10,0) NOT NULL FK -> comercio(id_comercio) ON DELETE CASCADE` (`fk_disponible_comercio`)
  - `id_horario NUMERIC(10,0) NOT NULL FK -> horario(id_horario)` (`fk_disponible_horario`, `NO ACTION`)
  - Restricción: `uq_disponible_clave UNIQUE (id_comercio, id_horario)`.

### Tablas externas consumidas
- **`perfil`** (Diego Mirabal): creación/actualización de contraseña/borrado en transacción con el actor (`[RR-52]`).
- **`municipio`** y **`estado`** (Diego Mirabal): zonas geográficas en `trabaja`, filtros regionales y origen de rutas en `sirve`.
- **`horario`** (Diego Mirabal): gestionado vía `HorariosService.obtenerOCrear` (`TIME(0)` ↔ `"HH:mm"`, `[RR-03]`) para `disponible`.
- **`ubicacion_geografica`** (Gabriel Bracho): gestionada vía `UbicacionesService.obtenerOCrear` (`[RR-02]`) para `comercio`; detección de co-ubicación 3D (comercios, hitos o paradas que comparten latitud/longitud).
- **`ruta_turistica`** (Gabriel Bracho): lectura de rutas activas (fijas y dinámicas) para adscripción en `sirve` (`[REQ-09]`).
- **`experiencia_turistica`** (Freddy Fernández), **`credencial_digital`** (Gabriel Bracho) y **`reporte_ruta`** (Freddy Fernández): conteos informativos y bloqueo de eliminación física con `409 Conflict` cuando existe historial operativo.

### Estado de las reglas relacionales (`RR-52` y `RR-55`…`RR-59`)
- **`[RR-52]` (Exclusividad de `perfil`):** ya implementada en `sql/diego_mirabal_triggers.sql:284-384` mediante `fn_perfil_cantidad_actores()`, `fn_validar_perfil_un_actor()` (`SECURITY DEFINER`) y los `CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED` `trg_guia_perfil_un_actor` y `trg_comercio_perfil_un_actor`. Exige insertar o eliminar `perfil` junto con su `guia` o `comercio` dentro de la misma transacción. **No debe duplicarse** en `sql/freddy_fernandez_triggers.sql`.
- **`[RR-55]`, `[RR-56]`, `[RR-57]`, `[RR-58]`:** ya implementadas en `sql/create.sql` (y `sql/freddy_fernandez.sql`) mediante `UNIQUE` y `CHECK`.
- **`[RR-59]` (`id_perfil` y `denominacion` de `ente_publico`):** pertenece a `ente_publico` (Diego Mirabal, `feature/02-territorio-y-entes`), ya implementada en `sql/create.sql`.

### Seguridad lógica (`sql/freddy_fernandez_seguridad.sql`, cambios requeridos tras aprobación `D-31`)
El script actual de Freddy (`sql/freddy_fernandez_seguridad.sql`) solo cubre `cronograma` y `actividad`. Se ampliará (sin tocar `create.sql`, `alter.sql`, `insert.sql` ni scripts de otros autores) para las 7 tablas y 7 secuencias (`seq_guia`, `seq_guia_especialidad`, `seq_guia_idioma`, `seq_trabaja`, `seq_sirve`, `seq_comercio`, `seq_disponible`):

| Rol PostgreSQL | `guia`, `guia_especialidad`, `guia_idioma`, `trabaja`, `sirve` | `comercio` | `disponible` | Secuencias (`seq_*`) |
| :--- | :--- | :--- | :--- | :--- |
| `rv_app` *(API NestJS, cierra deuda `01-auth`)* | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (las 7) |
| `rv_administrador` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (las 7) |
| `rv_ente_publico` | `SELECT` | `SELECT` sin `cuenta_bancaria` | `SELECT` | — |
| `rv_visitante` | `SELECT` | `SELECT` sin `cuenta_bancaria` | `SELECT` | — |
| `rv_guia` | `SELECT` (+ según `D-31`: `UPDATE (acreditacion, anios_trayectoria, tarifa_horaria)` en `guia`; `INSERT, DELETE` en `guia_especialidad`, `guia_idioma`, `trabaja`, `sirve`) | `SELECT` sin `cuenta_bancaria` | `SELECT` | `USAGE` en `seq_guia_especialidad`, `seq_guia_idioma`, `seq_trabaja`, `seq_sirve` *(según `D-31`)* |
| `rv_comercio` | `SELECT` | `SELECT` (+ según `D-31`: `UPDATE (razon_social, categoria_comercial, aforo, permiso_sanitario, cuenta_bancaria, id_ubicacion_geografica)`) | `SELECT` (+ según `D-31`: `INSERT, DELETE`) | `USAGE` en `seq_disponible` *(según `D-31`)* |

- Incluir bloque idempotente de revocación para `anon` y `authenticated` en Supabase sobre las 7 tablas y 7 secuencias (siguiendo el patrón de `sql/diego_mirabal_seguridad.sql` §8).

---

## 3. Contrato de API (Backend NestJS)

Se implementan dos módulos siguiendo la arquitectura **MSC** (`controllers/`, `services/`, `dto/`, `models/`), **ESM** (imports `.js`) y registrados en `AppModule`:
1. **`GuiasModule`** (`src/modules/guias/`): importa `TerritorioModule` y `RutasModule` *(o consulta directa parametrizada sobre `ruta_turistica` y `municipio` vía `DataSource` para evitar dependencias circulares)*; contiene `GuiasController`, `GuiasService`, `guia.dto.ts` y `guia.model.ts`.
2. **`ComerciosModule`** (`src/modules/comercios/`): importa `TerritorioModule` (`HorariosService`) y `HitosModule` (`UbicacionesService`); contiene `ComerciosController`, `ComerciosService`, `comercio.dto.ts` y `comercio.model.ts`.

Todos los endpoints están protegidos con `@UseGuards(AuthBasicaGuard, RolesGuard)`, usan `DataSource` con consultas SQL parametrizadas (`$1`, `$2`), validan DTOs con `ValidationPipe` (`whitelist: true, transform: true, forbidNonWhitelisted: true`) y `sortBy` contra lista blanca explícita, y devuelven `{ data, meta }` mediante `paginar()`. Los valores `NUMERIC` y `COUNT(*)` devueltos como `string` por `pg` se convierten explícitamente con `Number(...)`.

---

### 3.1 Guías Turísticos (`/api/guias`)

#### `GET /api/guias/mi-perfil`
- **Roles permitidos:** `guia`
- **Comportamiento:** consulta la ficha completa del guía autenticado (`req.usuario.id`) con sus especialidades, idiomas, municipios (`trabaja`), rutas asignadas (`sirve`) y resumen operativo (`totalZonas`, `totalRutasAsignadas`, `totalExperiencias`, `totalCredencialesValidadas`).
- **Errores esperados:** `401`, `403`, `404`.

#### `PATCH /api/guias/mi-perfil` *(sujeto a `D-31`)*
- **Roles permitidos:** `guia`
- **Body (`ActualizarMiGuiaDto`):**
  - `acreditacion?`: string (`@MaxLength(100)`, no vacío)
  - `aniosTrayectoria?`: int (`>= 0`, `<= 999`, `[RR-56]`)
  - `tarifaHoraria?`: number (`>= 0`, `[RR-56]`)
  - `contrasena?`: string (`1..50` chars, si viene actualiza `perfil.contrasena` sin `trim`)
  - `especialidades?`: `string[]` (normalizadas con `.trim().toLowerCase()`, deduplicadas)
  - `idiomas?`: `string[]` (normalizadas con `.trim().toLowerCase()`, deduplicadas)
  - `municipiosIds?`: `number[]` (enteros positivos validados en `municipio`)
  - *(No admite `rtn` ni `codigoLicencia`: `forbidNonWhitelisted` responde `400` si se envían.)*
- **Respuesta `200 OK`:** `GuiaDetalle` actualizado.
- **Errores esperados:** `400`, `401`, `403`, `404`.

#### `PUT /api/guias/mi-perfil/rutas`, `POST /api/guias/mi-perfil/rutas`, `DELETE /api/guias/mi-perfil/rutas/:idRuta` *(sujeto a `D-31`)*
- **Roles permitidos:** `guia`
- **Comportamiento:** permite al guía gestionar sus adscripciones en `sirve` (`[REQ-09]`) sobre rutas fijas (`id_visitante_creador IS NULL`) en estado `'activa'`. Si se intenta adscribir una ruta inactiva o dinámica devuelve `400`/`409` con mensaje claro; en respuesta devuelve `GuiaDetalle` (o `{ mensaje, idGuia, idRuta }` en `DELETE`) junto con advertencia informativa `fueraDeZonaTrabaja` si el municipio origen de la ruta no está en `trabaja`.

#### `GET /api/guias/catalogos`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Respuesta `200 OK`:** `{ "especialidades": string[], "idiomas": string[], "rutasFijasActivas": RutaFijaActivaItem[] }` *(valores distintos normalizados para poblar selects/sugerencias y rutas fijas `'activa'` disponibles para adscripción en `sirve`).*

#### `GET /api/guias`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` *(acotado si `D-31` restringe visibilidad)*
- **Query Params (`ConsultarGuiasDto` extends `PaginacionDto`):**
  - `q?`: busca por `rtn`, `codigo_licencia`, `acreditacion`, `especialidad` o `idioma` (`ILIKE`)
  - `especialidad?`: filtra guías con esa especialidad (case-insensitive)
  - `idioma?`: filtra guías con ese idioma (case-insensitive)
  - `idEstado?`, `idMunicipio?`: filtra por zona en `trabaja`
  - `idRuta?`: filtra por adscripción en `sirve`
  - `tarifaMin?`, `tarifaMax?`: rango numérico sobre `tarifa_horaria`
  - `aniosMin?`: mínimo de `anios_trayectoria`
  - `sortBy?`: `'rtn'` (default) | `'codigoLicencia'` | `'acreditacion'` | `'aniosTrayectoria'` | `'tarifaHoraria'` | `'totalRutas'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?`, `limit?`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 1,
        "idPerfil": 21,
        "rtn": "RTN-10037",
        "codigoLicencia": "LIC-GT-2017-001",
        "acreditacion": "Guía de turismo nacional - INATUR",
        "aniosTrayectoria": 12,
        "tarifaHoraria": 15,
        "especialidades": ["arquitectura colonial", "historia"],
        "idiomas": ["español", "inglés"],
        "municipios": [
          { "id": 12, "nombre": "Libertador", "idEstado": 1, "nombreEstado": "Distrito Capital" },
          { "id": 19, "nombre": "Chacao", "idEstado": 2, "nombreEstado": "Miranda" }
        ],
        "totalRutas": 2
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 20,
      "totalPages": 2,
      "sortBy": "rtn",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/guias/:id`
- **Roles permitidos:** según `D-31` (por defecto todos los autenticados)
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK`:** `GuiaDetalle` (incluye los campos de `GuiaResumen`, `rutasAsignadas[]` con `{ id, nombreRecorrido, idMunicipio, nombreMunicipio, nombreEstado, duracion, nivelDificultad, estadoRuta, coincideConZona }` y `conteos`: `{ totalExperiencias, totalCredencialesValidadas, totalReportes }`).
- **Errores esperados:** `400`, `401`, `403`, `404` (`"No se encontró el guía turístico especificado."`).

#### `POST /api/guias`
- **Roles permitidos:** `administrador`
- **Body (`CrearGuiaDto`):**
  ```ts
  export class CrearGuiaDto {
    @IsString() @IsNotEmpty() @MaxLength(20)
    rtn!: string;

    @IsString() @IsNotEmpty() @MaxLength(20)
    codigoLicencia!: string;

    @IsString() @IsNotEmpty() @MaxLength(100)
    acreditacion!: string;

    @IsInt() @Min(0) @Max(999)
    aniosTrayectoria!: number;

    @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
    tarifaHoraria!: number;

    @IsString() @IsNotEmpty() @MaxLength(50)
    contrasena!: string;

    @IsOptional() @IsArray() @IsString({ each: true }) @IsNotEmpty({ each: true }) @MaxLength(60, { each: true })
    especialidades?: string[];

    @IsOptional() @IsArray() @IsString({ each: true }) @IsNotEmpty({ each: true }) @MaxLength(40, { each: true })
    idiomas?: string[];

    @IsOptional() @IsArray() @IsInt({ each: true }) @Min(1, { each: true })
    municipiosIds?: number[];

    @IsOptional() @IsArray() @IsInt({ each: true }) @Min(1, { each: true })
    rutasIds?: number[];
  }
  ```
- **Comportamiento transaccional:** inserta `perfil` → `guia` → `guia_especialidad` → `guia_idioma` → `trabaja` → `sirve` (validando existencia de municipios y rutas en estado `'activa'`).
- **Respuesta `201 Created`:** `GuiaDetalle`.
- **Errores esperados:** `400` (`[RR-56]` valores negativos / municipio o ruta inexistente), `401`, `403`, `409` (`uq_guia_clave`: ya existe un guía con ese RTN y código de licencia).

#### `PATCH /api/guias/:id`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarGuiaDto`):** mismos campos editables que `ActualizarMiGuiaDto` (sin `rtn` ni `codigoLicencia`, que son inmutables tras el registro).
- **Respuesta `200 OK`:** `GuiaDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`.

#### `DELETE /api/guias/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** verifica dependencias en `experiencia_turistica` (`id_guia`), `credencial_digital` (`id_perfil_valida = guia.id_perfil`) y `reporte_ruta` (`id_perfil_genera = guia.id_perfil`). Si hay dependencias responde `409 Conflict` con detalle exacto. Si no hay historial operativo, elimina en transacción `trabaja` → `sirve` → `guia` (`ON DELETE CASCADE` limpia `guia_especialidad` y `guia_idioma`) → `perfil`.
- **Respuesta `200 OK`:** `{ "mensaje": "Guía turístico eliminado correctamente.", "id": 1 }`
- **Errores esperados:** `401`, `403`, `404`, `409`.

#### `GET /api/guias/:id/rutas`, `PUT /api/guias/:id/rutas`, `POST /api/guias/:id/rutas`, `DELETE /api/guias/:id/rutas/:idRuta`
- **Roles permitidos:** `GET` (todos los roles según `D-31`); `PUT`/`POST`/`DELETE` (`administrador`)
- **Comportamiento (`[REQ-09]`):** gestiona la adscripción en `sirve`. Al asignar (`POST` / `PUT`) verifica que cada `idRuta` exista en `ruta_turistica` y esté `'activa'` (`400`/`409` si está `'inactiva'`). Devuelve `GuiaDetalle` (o `{ mensaje, idGuia, idRuta }` en `DELETE`).

---

### 3.2 Comercios Aliados (`/api/comercios`)

#### `GET /api/comercios/mi-comercio`
- **Roles permitidos:** `comercio`
- **Comportamiento:** devuelve `ComercioDetalle` del comercio autenticado (`req.usuario.id`), **incluyendo** `cuentaBancaria`, `ubicacion`, `horarios[]`, `coUbicados[]` y `resumen` (`totalHorarios`, `totalExperiencias`, `totalCredencialesValidadas`).
- **Errores esperados:** `401`, `403`, `404`.

#### `PATCH /api/comercios/mi-comercio` y `PUT /api/comercios/mi-comercio/horarios` *(sujeto a `D-31`)*
- **Roles permitidos:** `comercio`
- **Comportamiento:** actualiza `razonSocial`, `categoriaComercial`, `aforo` (`>= 1`), `permisoSanitario`, `cuentaBancaria`, `ubicacion` (vía `UbicacionesService.obtenerOCrear`), `horarios` (vía `HorariosService.obtenerOCrear`) y `contrasena?` en `perfil`. El `rif` es inmutable (`400` si se envía).

#### `GET /api/comercios/catalogos`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Respuesta `200 OK`:** `{ "categoriasComerciales": string[] }`.

#### `GET /api/comercios`
- **Roles permitidos:** según `D-31` (por defecto todos los autenticados)
- **Query Params (`ConsultarComerciosDto` extends `PaginacionDto`):**
  - `q?`: busca por `rif`, `razon_social`, `categoria_comercial` o `permiso_sanitario` (`ILIKE`)
  - `categoriaComercial?`: filtra por categoría exacta (case-insensitive)
  - `diaSemana?`: filtra comercios con atención en ese día (`lunes`…`domingo`, vía `disponible` + `horario`)
  - `aforoMin?`: entero `>= 1`
  - `sortBy?`: `'razonSocial'` (default) | `'rif'` | `'categoriaComercial'` | `'aforo'` | `'totalHorarios'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?`, `limit?`
- **Protección de dato sensible:** `cuentaBancaria` solo se incluye en `data[]` si `req.usuario.rol === 'administrador'`; para otros roles se omite (`undefined`).
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 1,
        "idPerfil": 41,
        "rif": "J-40101371-1",
        "razonSocial": "Restaurant El Techo de la Plaza C.A.",
        "categoriaComercial": "restaurante",
        "aforo": 80,
        "permisoSanitario": "PS-2026-0001",
        "ubicacion": {
          "id": 21,
          "latitud": 10.5062,
          "longitud": -66.9145,
          "elevacionSobreNivelMar": 925.5,
          "alturaDentroEstructura": 0
        },
        "horarios": [
          { "idHorario": 3, "diaSemana": "lunes", "horaApertura": "09:00", "horaCierre": "17:00" }
        ],
        "totalHorarios": 4
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 20,
      "totalPages": 2,
      "sortBy": "razonSocial",
      "order": "ASC"
    }
  }
  ```

#### `GET /api/comercios/:id`
- **Roles permitidos:** según `D-31` (por defecto todos los autenticados)
- **Respuesta `200 OK`:** `ComercioDetalle` (incluye `coUbicados[]` — otros comercios o hitos en la misma latitud/longitud — y `conteos`: `{ totalExperiencias, totalCredencialesValidadas, totalReportes }`; `cuentaBancaria` solo visible si `req.usuario.rol === 'administrador'` o `req.usuario.rol === 'comercio' && req.usuario.id === id`).
- **Errores esperados:** `400`, `401`, `403`, `404` (`"No se encontró el comercio aliado especificado."`).

#### `POST /api/comercios`
- **Roles permitidos:** `administrador`
- **Body (`CrearComercioDto`):**
  - `rif`: string (`@MaxLength(15)`, no vacío)
  - `razonSocial`: string (`@MaxLength(150)`, no vacío)
  - `categoriaComercial`: string (`@MaxLength(50)`, no vacío)
  - `aforo`: int (`>= 1`, `[RR-58]`)
  - `permisoSanitario`: string (`@MaxLength(30)`, no vacío)
  - `cuentaBancaria`: string (`@MaxLength(20)`, no vacío; ej. 20 dígitos bancarios)
  - `contrasena`: string (`1..50` chars)
  - `ubicacion`: `UbicacionHitoDto` (`latitud [-90..90]`, `longitud [-180..180]`, `elevacionSobreNivelMar`, `alturaDentroEstructura >= 0`, `[RR-02]`)
  - `horarios?`: array de `CrearHorarioDto` (`diaSemana`, `horaApertura "HH:mm"`, `horaCierre "HH:mm"`, `[RR-03]`)
- **Comportamiento transaccional:** dentro de `dataSource.transaction`, obtiene o crea `ubicacion_geografica` (`UbicacionesService.obtenerOCrear`), crea `perfil`, inserta `comercio`, y por cada horario llama a `HorariosService.obtenerOCrear` e inserta en `disponible` (deduplicando).
- **Respuesta `201 Created`:** `ComercioDetalle`.
- **Errores esperados:** `400` (`[RR-02]`, `[RR-03]`, `[RR-58]`), `401`, `403`, `409` (`uq_comercio_clave` por RIF o `uq_comercio_razon_social` `[RR-57]`).

#### `PATCH /api/comercios/:id` y `PUT /api/comercios/:id/horarios`
- **Roles permitidos:** `administrador`
- **Body (`ActualizarComercioDto`):** mismos campos editables (`rif` inmutable).
- **Respuesta `200 OK`:** `ComercioDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`, `409` (`uq_comercio_razon_social`).

#### `DELETE /api/comercios/:id`
- **Roles permitidos:** `administrador`
- **Comportamiento:** verifica dependencias en `experiencia_turistica` (`id_comercio`), `credencial_digital` (`id_perfil_valida = comercio.id_perfil`) y `reporte_ruta` (`id_perfil_genera = comercio.id_perfil`). Si hay dependencias responde `409 Conflict` detallando qué bloquea el borrado. Si no hay dependencias, elimina en transacción `comercio` (`ON DELETE CASCADE` limpia `disponible`) → `perfil`, conservando `ubicacion_geografica`.
- **Respuesta `200 OK`:** `{ "mensaje": "Comercio aliado eliminado correctamente.", "id": 1 }`
- **Errores esperados:** `401`, `403`, `404`, `409`.

---

## 4. Especificación de Frontend (Angular + TanStack Table)

### Integración en `ShellComponent` y `app.routes.ts`
*(Respetando las secciones ya existentes en `1e05799`, incluyendo `MIS REPORTES` y `REPORTES` de `14-reportes-pasaporte-y-rutas`)*:
- **Sección `INSTITUCIONES` (`administrador`):** agregar `Guías turísticos` (`/guias`, icono `tour`) y `Comercios aliados` (`/comercios`, icono `storefront`).
- **Sección `EXPLORAR` / `PATRIMONIO` / `OPERACIÓN` (si `D-31` aprueba directorio de solo lectura para otros roles):** agregar accesos a `/guias` y `/comercios` según corresponda.
- **Sección `CUENTA` (`guia`):** agregar `Datos del guía` (`/mi-guia`, icono `badge`).
- **Sección `CUENTA` (`comercio`):** agregar `Datos del comercio` (`/mi-comercio`, icono `storefront`), materializando el ítem `CUENTA → Datos del comercio` del mockup `[M-11]` (`docs/RutasVenezuela_Grupo6.pdf`, pág. 33).
- **Rutas en `app.routes.ts` (lazy-loaded bajo `ShellComponent`):**
  - `guias` → `GuiasPageComponent` (`rolGuard`, roles según `D-31`)
  - `comercios` → `ComerciosPageComponent` (`rolGuard`, roles según `D-31`)
  - `mi-guia` → `MiGuiaPageComponent` (`rolGuard`, `roles: ['guia']`)
  - `mi-comercio` → `MiComercioPageComponent` (`rolGuard`, `roles: ['comercio']`)

### Vistas y componentes (`features/guias/` y `features/comercios/`)
1. **Directorio y Gestión de Guías (`/guias`):**
   - Tabla compacta con `DataTableComponent` (`@tanstack/angular-table`, `D-03`) paginada/ordenable en servidor (6 columnas): `RTN`, `Acreditación`, `Trayectoria`, `Tarifa / h`, `Rutas`, `Acciones` *(el resto de los datos —licencia, especialidades, idiomas, zonas `trabaja` y detalle de rutas— vive en el modal **Ver detalle**)*.
   - Filtros avanzados en servidor: búsqueda `q`, selects de `especialidad`, `idioma`, cascada `Estado → Municipio` (`CatalogoTerritorialService`), filtro por ruta, y rangos `tarifaMin`/`tarifaMax` y `aniosMin`.
   - Modales/paneles (solo `administrador` para escritura):
     - **Crear / Editar Guía:** campos RTN, código de licencia (bloqueados en edición), acreditación, años de trayectoria (`>= 0`), tarifa horaria (`>= 0`), contraseña (obligatoria al crear, opcional al editar), chips dinámicos de especialidades/idiomas (con sugerencias de `/api/guias/catalogos`) y selector múltiple de municipios (`trabaja`).
     - **Gestionar rutas asignadas (`sirve`, `[REQ-09]`):** selector filtrado únicamente a rutas fijas activas dentro de las zonas `trabaja` del guía.
     - **Detalle del guía** y **Confirmación de baja** (muestra error claro `409` si tiene experiencias, credenciales validadas o reportes asociados).
2. **Ficha Propia del Guía (`/mi-guia`):**
   - Resumen superior con tarjetas KPI (`Zonas asignadas`, `Rutas en servicio`, `Experiencias`, `Credenciales validadas`) e identidad inmutable (`RTN`, `Código de licencia`).
   - Formulario/edición acotada de perfil (`acreditacion`, `aniosTrayectoria`, `tarifaHoraria`, `especialidades`, `idiomas`, `municipios`, `contrasena?`) y panel de **Itinerarios asignados (`sirve`)** con acceso directo a `/rutas/:id` y auto-adscripción restringida a rutas fijas activas dentro de `trabaja`.
3. **Directorio y Gestión de Comercios (`/comercios`):**
   - Tabla compacta con `DataTableComponent` (`D-03`) paginada/ordenable en servidor (6 columnas): `Razón social`, `RIF`, `Categoría`, `Aforo`, `Horarios` (conteo `"N franja(s)"`), `Acciones` *(permiso sanitario, ubicación 3D, detalle de horarios y `cuentaBancaria` para `administrador` viven en el modal **Ver detalle**)*.
   - Filtros avanzados en servidor: búsqueda `q`, `categoriaComercial`, `diaSemana`, `aforoMin`.
   - Modales/paneles (solo `administrador` para escritura):
     - **Crear / Editar Comercio:** RIF (inmutable en edición), razón social (`uq_comercio_razon_social`), categoría comercial, aforo (`>= 1`), permiso sanitario, cuenta bancaria, contraseña, bloque de coordenadas 3D (`latitud`, `longitud`, `elevación`, `altura interna`, `[RR-02]`) y selector repetible de horarios semanales (`diaSemana`, `horaApertura`, `horaCierre`, `[RR-03]`).
     - **Detalle del comercio** (muestra ubicación 3D, elementos co-ubicados en la misma coordenada horizontal, horarios y conteos) y **Confirmación de baja** (`409` ante dependencias).
4. **Ficha Propia del Comercio (`/mi-comercio`, referencia `[M-11]`):**
   - Tarjetas KPI (`Horarios activos`, `Experiencias promocionales`, `Credenciales validadas`), ficha con RIF inmutable + datos editables incluyendo `cuentaBancaria` (enmascarable con toggle mostrar/ocultar), ubicación 3D y horarios comerciales `disponible` (con vista rápida de edición según `D-31`).
5. **Estados obligatorios:** carga (skeleton/spinner en tabla y fichas), vacío con acción sugerida, error de red/validación (`400`/`409` propagados desde `DatabaseExceptionFilter`) y sin permisos (`403`).

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01:** `GET /api/guias` y `GET /api/comercios` ejecutan paginación, búsqueda `q`, filtros avanzados y ordenamiento `sortBy`/`order` en PostgreSQL devolviendo `{ data, meta }`.
- [x] **CA-02:** `POST /api/guias` y `POST /api/comercios` crean `perfil` + actor + relaciones hijas en una sola transacción cumpliendo `[RR-52]`, `[RR-55]`…`[RR-58]`; duplicados de `(rtn, codigoLicencia)`, `rif` o `razonSocial` devuelven `409 Conflict`.
- [x] **CA-03:** `PATCH /api/guias/:id` y `PATCH /api/comercios/:id` rechazan modificar `rtn`, `codigoLicencia` o `rif` (inmutables) y actualizan correctamente atributos multivaluados, zonas `trabaja`, ubicación 3D (`UbicacionesService.obtenerOCrear`) y horarios `disponible` (`HorariosService.obtenerOCrear` con formato `TIME(0)` ↔ `"HH:mm"`).
- [x] **CA-04:** La gestión de `sirve` (`[REQ-09]`) permite asignar/retirar rutas activas a un guía y queda reflejada inmediatamente en `GET /api/rutas/:id` (`guias[]`) y `GET /api/rutas?soloAsignadas=true` de `08-rutas-turisticas`.
- [x] **CA-05:** `DELETE /api/guias/:id` y `DELETE /api/comercios/:id` devuelven `409 Conflict` si el actor tiene `experiencia_turistica`, `credencial_digital` validada o `reporte_ruta` asociado; en ausencia de dependencias operativas eliminan en transacción actor + `perfil` sin violar `[RR-52]`.
- [x] **CA-06:** `cuentaBancaria` nunca se expone en `GET /api/comercios` ni `GET /api/comercios/:id` a roles distintos de `administrador` o el propio `comercio`.
- [x] **CA-07:** `/mi-guia` (`GET/PATCH /api/guias/mi-perfil`) y `/mi-comercio` (`GET/PATCH /api/comercios/mi-comercio`) permiten al actor autenticado consultar y (según `D-31`) actualizar su propia ficha; otros roles reciben `403`.
- [x] **CA-08:** `sql/freddy_fernandez_seguridad.sql` otorga `SELECT` (y DML completo) a `rv_app` sobre `guia` y `comercio` (desbloqueando `01-auth` bajo rol restringido), define privilegios mínimos por actor para las 7 tablas y 7 secuencias, y revoca permisos a `anon`/`authenticated` en Supabase.
- [x] **CA-09:** `ShellComponent` muestra `Guías turísticos` (`/guias`), `Comercios aliados` (`/comercios`), `Datos del guía` (`/mi-guia`) y `Datos del comercio` (`/mi-comercio`, `[M-11]`) según rol sin romper las secciones existentes.
- [ ] **CA-10:** `npm run build`, `npm run lint` y `npm test` (Vitest en backend y frontend: 178 BE / 74 FE) pasan sin errores; **pendiente:** aplicar y validar `sql/freddy_fernandez_seguridad.sql` contra PostgreSQL / Supabase vivo.

---

## 6. Desglose de Tareas (Orquestador → Workers)

0. [x] **Aprobación de spec y registro de `D-31`:** spec aprobada y `D-31` registrada en `docs/decisiones.md`.
1. [x] **Diseño UI/UX (`uiux-designer`):** redactado `docs/design/pantallas/guias-y-comercios.md`.
2. [x] **BD/SQL (`backend-dev` + revisión Neon):** ampliado `sql/freddy_fernandez_seguridad.sql` manteniendo intactos `create.sql`, `alter.sql`, `insert.sql`, `freddy_fernandez_triggers.sql` y scripts de otros integrantes.
3. [x] **Backend (`backend-dev`):** implementados `GuiasModule` y `ComerciosModule`, registrados en `AppModule` con pruebas unitarias Vitest.
4. [x] **Frontend (`frontend-dev`):** implementados `features/guias/` (`/guias`, `/mi-guia`), `features/comercios/` (`/comercios`, `/mi-comercio`), `app.routes.ts`, `ShellComponent` y pruebas unitarias Vitest.
5. [x] **Verificación (`Orquestador` + `docs-reviewer`):** `build`, `lint` y `test` verificados en backend y frontend, y actualizados `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`.
