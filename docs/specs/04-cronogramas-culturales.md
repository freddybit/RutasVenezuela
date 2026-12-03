# Spec 04: Cronogramas y Actividades Culturales en Hitos

- **Estado:** Completada *(implementada y verificada en pruebas unitarias, lint y build; pendiente prueba E2E contra PostgreSQL vivo `CA-14`)*
- **Rama Gitflow:** `feature/04-cronogramas-culturales` *(nace de `develop`, con `00-arquitectura`, `01-auth`, `02-territorio-y-entes` y `03-hitos-patrimoniales` ya integradas)*
- **Requisitos cubiertos:** `VA-02`, `REQ-04`, `REQ-32`, decisiones `D-05`, `D-06`, `D-07`, `D-12`, `D-17`, `D-18`, `D-20`, `D-29`, y reglas relacionales `RR-08`, `RR-09`, `RR-10`, `RR-11`, `RR-12`, `RR-13`
- **Mockups / Diseño:** `[M-08]` (*Gestión de Cronogramas y Agenda Cultural en Hito*, `docs/design/pantallas/M-08-cronogramas.md`)
- **Responsable(s):** Freddy Fernández *(integrando con `HitosModule` de Gabriel Bracho y `TerritorioModule` de Diego Mirabal)*

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para el subsistema de valor agregado `[VA-02]` (*Cronogramas y Actividades Culturales en Hitos*):
1. **Gestión CRUD de cronogramas y actividades culturales (`[REQ-04]`):** alta transaccional de cronogramas con al menos una actividad inicial (`[RR-08]`), edición de cronogramas y actividades con validaciones temporales y horarias (`[RR-09]`, `[RR-10]`, `[RR-11]`), cancelación lógica de actividades activas (`PATCH /api/actividades/:id/cancelar`), borrado físico de actividades (conservando al menos una por cronograma, `[RR-08]`) y borrado físico en cascada de cronogramas (`ON DELETE CASCADE`).
2. **Consulta, búsqueda y filtrado avanzado en servidor (`[REQ-32]`, `D-03`, `D-05`, `D-18`):** listado paginado y ordenable en servidor de cronogramas por hito (`GET /api/hitos/:idHito/cronogramas`), listado paginado de actividades por hito con filtro opcional por cronograma, rango de fechas, tipo, estado, búsqueda y ordenamiento incluyendo `horaInicio` (`GET /api/hitos/:idHito/actividades`), y catálogo de tipos de actividad existentes (`GET /api/actividades/tipos`).
3. **Vigencia y transiciones automáticas (`[RR-12]`, `[RR-13]`, `fn_finalizar_cronogramas_vencidos()`):** bloqueo de programación activa sobre hitos clausurados o cerrados (`[RR-12]`) y cronogramas finalizados (`[RR-13]`), reflejo de cancelaciones/finalizaciones automáticas ejecutadas por los triggers de PostgreSQL, y mecanismo de invocación de `fn_finalizar_cronogramas_vencidos()`.
4. **Interfaz web `[M-08]` (`/hitos/:idHito/cronogramas` + integración de navegación):** panel paginado de cronogramas con modo `"Todas las actividades"`, calendario mensual navegable por teclado + pestaña `Lista`, tabla paginada de actividades (TanStack Table en servidor), modales CRUD/detalle/confirmación, variante de solo lectura para `visitante`, `guia` y `comercio` (y `ente_publico` fuera de competencia, según decisión), e integración de accesos desde `ShellComponent`, `/hitos` y `/hitos/:id`.

### Explícitamente fuera de alcance
- **Cambios en scripts SQL (`sql/`):** `cronograma`, `actividad` (`sql/create.sql`, `sql/alter.sql`, `sql/insert.sql`), sus triggers/funciones (`sql/freddy_fernandez_triggers.sql`) y su seguridad lógica (`sql/freddy_fernandez_seguridad.sql`) ya existen y están montados en `rutas-venezuela-backend/docker-compose.yml` (`D-25`).
- **Ampliación de seguridad SQL de `guia` y `comercio`:** pertenece a `feature/07-guias-y-comercios`.
- **Inscripción/reserva de cupos o emisión de credenciales digitales para actividades:** pertenece a `feature/12-recorridos-credenciales-y-resenas`.
- **Reportes analíticos (`[REP-04]`…`[REP-06]`):** pertenecen a `feature/13-reportes-cobertura-e-historial`.
- **Modificaciones estructurales al CRUD de hitos (`[M-06]`):** solo se agregan botones/enlaces de navegación hacia cronogramas en `/hitos` y `/hitos/:id`.

### Decisiones aprobadas (registradas como `D-29` en `docs/decisiones.md`)
1. **Cierre del §12 y actualización de §11 en `docs/design/pantallas/M-08-cronogramas.md`:** se ratifican `D-17` y `D-18`, se aprueba el conjunto completo de adiciones al mockup y se actualiza §11 reflejando lo ya entregado en `02-territorio-y-entes` y `03-hitos-patrimoniales`.
2. **Integración con `/hitos`, `/hitos/:id`, `/hitos/cronogramas` y `/agenda`:** se añade acción directa `Ver cronogramas` (`calendar_month`) en `/hitos` y `/hitos/:id` apuntando a `/hitos/:idHito/cronogramas`, y se habilitan `/hitos/cronogramas` (`administrador`, `ente_publico`) y `/agenda` (`visitante`, `guia`, `comercio`) como selector compacto de hitos enfocado en abrir `/hitos/:idHito/cronogramas`.
3. **Invocación de `fn_finalizar_cronogramas_vencidos()`:** esquema híbrido sin dependencias nuevas — ejecución al arrancar `CronogramasModule` (`OnModuleInit`) + intervalo periódico configurable (`CRONOGRAMAS_VIGENCIA_INTERVALO_MS`, omitido en `NODE_ENV=test`) + endpoint manual `POST /api/cronogramas/finalizar-vencidos` (solo `administrador`).
4. **Alcance territorial de `ente_publico` (`D-20`, `D-25`):** lectura libre en cualquier hito (`GET`) para todos los roles autenticados; escritura (`POST`/`PATCH`/`DELETE` sobre cronogramas y actividades) para `administrador` (cualquier hito) y para `ente_publico` únicamente en hitos ubicados en municipios registrados en su `competencia` (`403 Forbidden` fuera de competencia; en UI se muestra modo solo lectura con aviso informativo).

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas (`sql/create.sql` y `sql/alter.sql`, autor: Freddy Fernández)
- **`cronograma`** (`sql/create.sql:182-194`, `sql/alter.sql:49-51`):
  - `id_cronograma NUMERIC(10,0) PK DEFAULT nextval('seq_cronograma')`
  - `id_hito NUMERIC(10,0) NOT NULL FK -> hito(id_hito)` (`fk_cronograma_hito`)
  - `nombre_cronograma VARCHAR(100) NOT NULL`
  - `fecha_inicio TIMESTAMP NOT NULL`
  - `fecha_fin TIMESTAMP NOT NULL`
  - `estado_cronograma VARCHAR(10) NOT NULL DEFAULT 'Activo'`
  - Restricciones:
    - `uq_cronograma_clave UNIQUE (id_hito, nombre_cronograma, fecha_inicio)`
    - `[RR-09]` `chk_cronograma_fechas CHECK (fecha_inicio <= fecha_fin)`
    - `[RR-09]` `chk_cronograma_estado CHECK (estado_cronograma IN ('Activo', 'Finalizado'))`
- **`actividad`** (`sql/create.sql:197-215`, `sql/alter.sql:53-56`):
  - `id_actividad NUMERIC(10,0) PK DEFAULT nextval('seq_actividad')`
  - `id_cronograma NUMERIC(10,0) NOT NULL FK -> cronograma(id_cronograma) ON DELETE CASCADE` (`fk_actividad_cronograma`)
  - `nombre_actividad VARCHAR(100) NOT NULL`
  - `fecha_act TIMESTAMP NOT NULL`
  - `tipo_act VARCHAR(50) NOT NULL`
  - `hora_inicio TIME(0) NOT NULL`
  - `hora_fin TIME(0) NOT NULL`
  - `cupo_maximo NUMERIC(6,0)` *(nullable)*
  - `costo_entrada NUMERIC(10,2)` *(nullable)*
  - `estado_actividad VARCHAR(10) NOT NULL DEFAULT 'Activa'`
  - Restricciones:
    - `uq_actividad_clave UNIQUE (id_cronograma, nombre_actividad, fecha_act)`
    - `[RR-10]` `chk_actividad_horas CHECK (hora_inicio < hora_fin)`
    - `[RR-10]` `chk_actividad_cupo CHECK (cupo_maximo IS NULL OR cupo_maximo >= 1)`
    - `[RR-10]` `chk_actividad_costo CHECK (costo_entrada IS NULL OR costo_entrada >= 0)`
    - `[RR-10]` `chk_actividad_estado CHECK (estado_actividad IN ('Activa', 'Cancelada', 'Finalizada'))`

### Tablas relacionadas (lectura)
- **`hito`**, **`parroquia`**, **`municipio`**, **`estado`**, **`hito_categoria`**, **`competencia`**: consultadas vía `HitosService` (`HitosModule`) o joins de lectura para contexto del hito (`estado_operativo`, `libre_acceso`, `admiteActividades`, `categorias[]`, `enMiCompetencia`).

### Triggers y funciones (`sql/freddy_fernandez_triggers.sql`)
Todas las excepciones usan `ERRCODE 'P0001'` con prefijo `RR-xx:`:
- **`fn_actividad_validar()` / `trg_actividad_validar`** (`BEFORE INSERT OR UPDATE ON actividad`):
  - `[RR-11]`: `CAST(NEW.fecha_act AS DATE) BETWEEN CAST(v_cronograma.fecha_inicio AS DATE) AND CAST(v_cronograma.fecha_fin AS DATE)`.
  - `[RR-13]`: si `NEW.estado_actividad = 'Activa'`, rechaza si `v_cronograma.estado_cronograma = 'Finalizado'`.
  - `[RR-12]`: si `NEW.estado_actividad = 'Activa'`, rechaza si `hito.estado_operativo IN ('clausurado temporalmente', 'cerrado permanentemente')`. *(Nota: permite actualizar actividades en estado `'Cancelada'` o `'Finalizada'`.)*
- **`fn_cronograma_validar_periodo()` / `trg_cronograma_validar_periodo`** (`BEFORE UPDATE OF fecha_inicio, fecha_fin ON cronograma`):
  - `[RR-11]`: impide reducir o desplazar el periodo si alguna actividad existente queda fuera del nuevo rango.
- **`fn_cronograma_finalizar_actividades()` / `trg_cronograma_finalizar_actividades`** (`AFTER UPDATE OF estado_cronograma ON cronograma`):
  - `[RR-13]` (transición automática): al pasar `estado_cronograma` a `'Finalizado'`, pasa a `'Finalizada'` todas sus actividades `'Activa'`.
- **`fn_hito_cancelar_actividades()` / `trg_hito_cancelar_actividades`** (`AFTER UPDATE OF estado_operativo ON hito`):
  - `[RR-12]` (transición automática): al pasar un hito a `'clausurado temporalmente'` o `'cerrado permanentemente'`, pasa a `'Cancelada'` todas sus actividades `'Activa'`.
- **`fn_cronograma_tiene_actividades()`** (`DEFERRABLE INITIALLY DEFERRED`):
  - `trg_cronograma_tiene_actividades` (`AFTER INSERT ON cronograma`) y `trg_actividad_cronograma_no_vacio` (`AFTER DELETE OR UPDATE OF id_cronograma ON actividad`): garantizan `[RR-08]` (todo cronograma existente tiene ≥ 1 actividad al `COMMIT`; permite borrado en cascada del cronograma completo).
- **`fn_finalizar_cronogramas_vencidos()` (`RETURNS INTEGER`):**
  - Actualiza `cronograma.estado_cronograma = 'Finalizado'` donde `estado_cronograma = 'Activo' AND fecha_fin < LOCALTIMESTAMP`, disparando `trg_cronograma_finalizar_actividades` y devolviendo la cantidad de cronogramas finalizados.

### Seguridad lógica (`sql/freddy_fernandez_seguridad.sql`)
| Rol | `cronograma`, `actividad` | `seq_cronograma`, `seq_actividad` | `fn_finalizar_cronogramas_vencidos()` |
| :--- | :--- | :--- | :--- |
| `rv_administrador` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` | `EXECUTE` |
| `rv_ente_publico` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` | — |
| `rv_visitante` | `SELECT` | — | — |
| `rv_guia` | `SELECT` | — | — |
| `rv_comercio` | `SELECT` | — | — |
| `rv_app` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` | `EXECUTE` |

- `PUBLIC` no tiene permisos sobre tablas, secuencias ni funciones de trigger.
- **Cambios SQL requeridos:** ninguno.
- **Dato útil en semillas (`sql/insert.sql:338-402`):** hay 20 cronogramas y 40 actividades cargados; los cronogramas `#14` (*Festival de Cometas en los Médanos*) y `#15` (*Feria de La Chinita 2026*) tienen `fecha_fin = '2026-11-30 23:59:00'` y `estado_cronograma = 'Activo'`, ideales para validar `fn_finalizar_cronogramas_vencidos()` en ambiente real.

### Reglas de acceso a datos y persistencia en NestJS
1. **Almacenamiento de `TIMESTAMP` y `TIME(0)`:**
   - `cronograma.fecha_inicio` se persiste como `${fechaInicio} 00:00:00`.
   - `cronograma.fecha_fin` se persiste como `${fechaFin} 23:59:59` *(coherente con `sql/insert.sql` que usa `23:59:00`; crítico para que `fn_finalizar_cronogramas_vencidos()`, que compara `fecha_fin < LOCALTIMESTAMP`, no finalice el cronograma durante su último día vigente)*.
   - `actividad.fecha_act` se persiste como `${fecha} 00:00:00`.
   - Las respuestas JSON siempre exponen fechas como `YYYY-MM-DD` (`TO_CHAR(..., 'YYYY-MM-DD')`) y horas `TIME(0)` como `HH:mm` (`TO_CHAR(..., 'HH24:MI')`).
2. **Transaccionalidad obligatoria:** `POST /api/hitos/:idHito/cronogramas` ejecuta la inserción del cronograma y sus actividades dentro de `dataSource.transaction(async (manager) => ...)` para cumplir `[RR-08]` al `COMMIT`.
3. **Normalización de `tipo` (`tipo_act`):** `.trim().toLowerCase()` (conservando tildes, p. ej. `'visita guiada'`, `'exposición'`, `'taller'`), alineado con `sql/insert.sql` y `D-25`. La UI capitaliza para mostrar.
4. **Costo de entrada en hitos de libre acceso (`[REQ-04] C`, `M-08 §8.2`):** al crear una actividad, si `costoEntrada` es `undefined` o `null` y el hito tiene `libreAcceso === true`, se guarda `0`; si el hito es con horario (`libreAcceso === false`), se guarda `null`. En `PATCH`, enviar `null` explícitamente borra el costo en hitos con horario (en hito de libre acceso se guarda `0` o el monto indicado si se especifica).
5. **Códigos HTTP y preservación de `RR-xx:`:**
   - `400 Bad Request`: errores de validación de DTO/formato o rango `desde > hasta`.
   - `403 Forbidden`: rol sin permiso o `ente_publico` sin competencia territorial sobre el hito *(según Decisión 4)*.
   - `404 Not Found`: hito, cronograma o actividad inexistente.
   - `409 Conflict`: `uq_cronograma_clave`, `uq_actividad_clave`, eliminación de la única actividad del cronograma (`RR-08`), o cancelación de actividad que no está en estado `'Activa'`.
   - `422 Unprocessable Entity`: violaciones de negocio `[RR-08]` (lista de actividades vacía al crear), `[RR-09]` (`fechaInicio > fechaFin`), `[RR-10]` (`horaInicio >= horaFin`, cupo/costo fuera de rango), `[RR-11]` (fecha fuera del periodo del cronograma), `[RR-12]` (hito clausurado/cerrado al programar actividad `Activa`), `[RR-13]` (cronograma `Finalizado` al agregar actividad o reprogramar fechas).
   - *(Como red de seguridad, `DatabaseExceptionFilter` traduce cualquier `P0001` no interceptado desde PostgreSQL conservando el mensaje del driver.)*
6. **Conversión numérica:** todas las columnas `NUMERIC` (`id_*`, `cupo_maximo`, `costo_entrada`, conteos) devueltas como `string` por `pg` se convierten explícitamente con `Number(...)`, preservando `null` cuando corresponde.

---

## 3. Contrato de API (Backend NestJS)

Se implementa **`CronogramasModule`** (`rutas-venezuela-backend/src/modules/cronogramas/`) siguiendo **MSC** (`controllers/`, `services/`, `dto/`, `models/`), **ESM** (imports relativos terminados en `.js`) y registrado en `AppModule`:
- Importa `HitosModule` para reutilizar `HitosService.obtenerHito(idHito, usuario)`.
- Controladores:
  - `HitoCronogramasController` (`@Controller('hitos')`): endpoints anidados bajo `/api/hitos/:idHito/cronogramas` y `/api/hitos/:idHito/actividades`. *(No colisiona con `HitosController` porque sus rutas tienen 3 segmentos distintos de `:id/estado`.)*
  - `CronogramasController` (`@Controller('cronogramas')`): `/api/cronogramas/finalizar-vencidos` *(declarada antes de `:id`)*, `/api/cronogramas/:id`, `/api/cronogramas/:id/actividades`.
  - `ActividadesController` (`@Controller('actividades')`): `/api/actividades/tipos` *(declarada antes de `:id`)*, `/api/actividades/:id`, `/api/actividades/:id/cancelar`.
- Servicios: `CronogramasService`, `ActividadesService` y *(si se aprueba tarea periódica en Decisión 3)* `VigenciaCronogramasService`.
- Todos los endpoints exigen `@UseGuards(AuthBasicaGuard, RolesGuard)`.

### Objeto compartido `HitoContextoCronograma`
```json
{
  "id": 2,
  "nombre": "Panteón Nacional",
  "estadoOperativo": "disponible",
  "libreAcceso": false,
  "admiteActividades": true,
  "categorias": ["monumento", "histórico"],
  "parroquia": { "id": 15, "nombre": "Altagracia" },
  "municipio": { "id": 12, "nombre": "Libertador" },
  "estado": { "id": 10, "nombre": "Distrito Capital" },
  "enMiCompetencia": true
}
```

---

### 3.1 Cronogramas (`/api/hitos/:idHito/cronogramas` y `/api/cronogramas`)

#### `GET /api/hitos/:idHito/cronogramas` *(Paginado en servidor, `D-05`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `idHito` (`ParseIntPipe`)
- **Query Params (`ConsultarCronogramasDto` extends `PaginacionDto`):**
  - `q?` (`string`, máx. 100; `ILIKE` sobre `nombre_cronograma`)
  - `estado?`: `'Activo' | 'Finalizado'`
  - `desde?`: `YYYY-MM-DD` *(solape de periodo: `CAST(c.fecha_fin AS DATE) >= desde`)*
  - `hasta?`: `YYYY-MM-DD` *(solape de periodo: `CAST(c.fecha_inicio AS DATE) <= hasta`; `400` si `desde > hasta`)*
  - `sortBy?`: `'fechaInicio'` (default) | `'fechaFin'` | `'nombre'` | `'estado'` | `'actividades'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?` (default `1`), `limit?` (default `10`, máx. `100`)
- **Respuesta `200 OK`:**
  ```json
  {
    "hito": { "...": "HitoContextoCronograma" },
    "data": [
      {
        "id": 3,
        "idHito": 2,
        "nombre": "Jornadas de Memoria Histórica",
        "fechaInicio": "2026-10-01",
        "fechaFin": "2026-12-15",
        "estado": "Activo",
        "conteoActividades": {
          "total": 2,
          "activas": 0,
          "canceladas": 0,
          "finalizadas": 2
        }
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1,
      "sortBy": "fechaInicio",
      "order": "ASC"
    }
  }
  ```
- **Errores esperados:** `400`, `401`, `404` (hito inexistente).

#### `POST /api/hitos/:idHito/cronogramas` *(`[REQ-04] C`, `[RR-08]`…`[RR-12]`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `idHito` (`ParseIntPipe`)
- **Body (`CrearCronogramaDto`):**
  ```ts
  export class CrearActividadDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    nombre!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    tipo!: string;

    @Matches(/^\d{4}-\d{2}-\d{2}$/)
    fecha!: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
    horaInicio!: string;

    @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
    horaFin!: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
    @Max(999999, { message: 'RR-10: El cupo máximo debe ser un entero entre 1 y 999999.' })
    cupoMaximo?: number | null;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0, { message: 'RR-10: El costo de entrada debe ser 0 o mayor.' })
    costoEntrada?: number | null;
  }

  export class CrearCronogramaDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    nombre!: string;

    @Matches(/^\d{4}-\d{2}-\d{2}$/)
    fechaInicio!: string;

    @Matches(/^\d{4}-\d{2}-\d{2}$/)
    fechaFin!: string;

    @IsArray()
    @ArrayMinSize(1, {
      message: 'RR-08: Todo cronograma debe incluir al menos una actividad.',
    })
    @ValidateNested({ each: true })
    @Type(() => CrearActividadDto)
    actividades!: CrearActividadDto[];
  }
  ```
- **Comportamiento transaccional:**
  1. Verifica existencia del hito (`404`) y competencia territorial si `usuario.rol === 'ente_publico'` (`403`, Decisión 4).
  2. Verifica `hito.admiteActividades` (`422` `RR-12` si está `'clausurado temporalmente'` o `'cerrado permanentemente'`).
  3. Valida calendario real de `fechaInicio`/`fechaFin` y `fechaInicio <= fechaFin` (`422` `RR-09`).
  4. Valida cada actividad: `horaInicio < horaFin` (`422` `RR-10`), `fecha` entre `fechaInicio` y `fechaFin` (`422` `RR-11`), y ausencia de duplicados `(nombre, fecha)` dentro del mismo payload (`409`).
  5. En `dataSource.transaction(async (manager) => ...)`, inserta el cronograma (`estado_cronograma = 'Activo'`, `fecha_inicio = YYYY-MM-DD 00:00:00`, `fecha_fin = YYYY-MM-DD 23:59:59`) y todas sus actividades (`estado_actividad = 'Activa'`, `tipo_act` normalizado `.trim().toLowerCase()`, `costo_entrada = 0` si omitido y `hito.libreAcceso === true`).
- **Respuesta `201 Created`:** objeto `CronogramaDetalle` (incluye `hito`, `conteoActividades` y `actividades[]`).
- **Errores esperados:** `400`, `401`, `403`, `404`, `409` (`uq_cronograma_clave`, `uq_actividad_clave`), `422` (`RR-08`, `RR-09`, `RR-10`, `RR-11`, `RR-12`).

#### `GET /api/cronogramas/:id` *(`[REQ-04] R`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK` (`CronogramaDetalle`):**
  ```json
  {
    "id": 3,
    "idHito": 2,
    "nombre": "Jornadas de Memoria Histórica",
    "fechaInicio": "2026-10-01",
    "fechaFin": "2026-12-15",
    "estado": "Activo",
    "conteoActividades": {
      "total": 2,
      "activas": 0,
      "canceladas": 0,
      "finalizadas": 2
    },
    "hito": { "...": "HitoContextoCronograma" },
    "actividades": [
      {
        "id": 5,
        "idCronograma": 3,
        "nombre": "Exposición fotográfica",
        "fecha": "2026-10-01",
        "tipo": "exposición",
        "horaInicio": "10:00",
        "horaFin": "17:00",
        "cupoMaximo": null,
        "costoEntrada": null,
        "estado": "Finalizada"
      }
    ]
  }
  ```
- **Errores esperados:** `400`, `401`, `404`.

#### `PATCH /api/cronogramas/:id` *(`[REQ-04] U`, `[RR-09]`, `[RR-11]`, `[RR-13]`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `id` (`ParseIntPipe`)
- **Body (`ActualizarCronogramaDto`):** `nombre?`, `fechaInicio?`, `fechaFin?`.
- **Comportamiento:**
  1. Obtiene el cronograma y su hito (`404` si no existe; `403` si `ente_publico` sin competencia).
  2. Si `estado === 'Finalizado'` y se intenta cambiar `fechaInicio` o `fechaFin`, responde `422 Unprocessable Entity` (`"RR-13: Un cronograma finalizado no se puede reprogramar; registra uno nuevo."`). Editar solo `nombre` sí está permitido.
  3. Valida `fechaInicioFinal <= fechaFinFinal` (`422` `RR-09`).
  4. Si cambian las fechas, verifica preventivamente si existen actividades fuera del nuevo rango y responde `422 Unprocessable Entity` (`RR-11`) listando las actividades afectadas.
  5. Actualiza `cronograma` (preservando `00:00:00` en `fecha_inicio` y `23:59:59` en `fecha_fin`) y retorna `CronogramaDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`, `409` (`uq_cronograma_clave`), `422` (`RR-09`, `RR-11`, `RR-13`).

#### `DELETE /api/cronogramas/:id` *(`[REQ-04] D`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `id` (`ParseIntPipe`)
- **Comportamiento:** verifica existencia (`404`) y competencia (`403`), contabiliza actividades asociadas y ejecuta borrado físico `DELETE FROM cronograma WHERE id_cronograma = $1` (las actividades se eliminan por `ON DELETE CASCADE`).
- **Respuesta `200 OK`:**
  ```json
  {
    "mensaje": "Cronograma eliminado definitivamente junto con sus actividades.",
    "id": 3,
    "actividadesEliminadas": 2
  }
  ```
- **Errores esperados:** `401`, `403`, `404`.

#### `POST /api/cronogramas/finalizar-vencidos` *(Sujeto a Decisión 3)*
- **Roles permitidos:** `administrador`
- **Comportamiento:** invoca `SELECT fn_finalizar_cronogramas_vencidos() AS finalizados`.
- **Respuesta `200 OK`:**
  ```json
  {
    "cronogramasFinalizados": 2,
    "ejecutadoEn": "2026-12-03T19:45:00.000Z"
  }
  ```
- **Errores esperados:** `401`, `403`.

---

### 3.2 Actividades Culturales (`/api/hitos/:idHito/actividades`, `/api/cronogramas/:idCronograma/actividades` y `/api/actividades`)

#### `GET /api/hitos/:idHito/actividades` *(`[REQ-32]`, `D-18`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `idHito` (`ParseIntPipe`)
- **Query Params (`ConsultarActividadesDto` extends `PaginacionDto`):**
  - `idCronograma?` (entero positivo; limita a un cronograma del hito, `D-18`)
  - `q?` (`string`, máx. 150; `ILIKE` sobre `nombre_actividad`, `tipo_act` o `nombre_cronograma`)
  - `desde?` (`YYYY-MM-DD`; `CAST(a.fecha_act AS DATE) >= desde`)
  - `hasta?` (`YYYY-MM-DD`; `CAST(a.fecha_act AS DATE) <= hasta`; `400` si `desde > hasta`)
  - `tipo?` (`string`, normalizado `.trim().toLowerCase()`)
  - `estado?`: `'Activa' | 'Cancelada' | 'Finalizada'`
  - `sortBy?`: `'fecha'` (default, con desempate `hora_inicio ASC`) | `'horaInicio'` (`D-18`) | `'nombre'` | `'tipo'` | `'cupo'` | `'costo'` | `'estado'` | `'cronograma'` | `'id'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?` (default `1`), `limit?` (default `20`, máx. `100`)
- **Respuesta `200 OK`:**
  ```json
  {
    "hito": { "...": "HitoContextoCronograma" },
    "filtros": {
      "idCronograma": 3,
      "q": null,
      "desde": "2026-11-01",
      "hasta": "2026-11-30",
      "tipo": null,
      "estado": null
    },
    "data": [
      {
        "id": 6,
        "idCronograma": 3,
        "nombre": "Recital de poesía",
        "fecha": "2026-11-07",
        "tipo": "recital",
        "horaInicio": "17:00",
        "horaFin": "19:00",
        "cupoMaximo": 60,
        "costoEntrada": 0,
        "estado": "Finalizada",
        "cronograma": {
          "id": 3,
          "nombre": "Jornadas de Memoria Histórica",
          "fechaInicio": "2026-10-01",
          "fechaFin": "2026-12-15",
          "estado": "Activo"
        }
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "sortBy": "fecha",
      "order": "ASC"
    }
  }
  ```
- **Errores esperados:** `400`, `401`, `404` (hito inexistente).

#### `GET /api/actividades/tipos` *(`D-06`, `D-18`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Query Params (`ConsultarTiposActividadDto`):** `idHito?` (entero positivo), `idCronograma?` (entero positivo).
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      { "tipo": "charla", "totalActividades": 4 },
      { "tipo": "concierto", "totalActividades": 4 },
      { "tipo": "taller", "totalActividades": 6 }
    ]
  }
  ```
- **Errores esperados:** `400`, `401`.

#### `GET /api/actividades/:id` *(`[REQ-04] R`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio`
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK` (`ActividadDetalle`):** incluye los campos de `ActividadResumen`, el bloque `hito` (`id`, `nombre`, `estadoOperativo`, `libreAcceso`, `admiteActividades`, `enMiCompetencia`) y `esUnicaEnCronograma: boolean` (para informar preventivamente la regla `[RR-08]` en la UI).
- **Errores esperados:** `400`, `401`, `404`.

#### `POST /api/cronogramas/:idCronograma/actividades` *(`[REQ-04] C`, `[RR-10]`…`[RR-13]`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `idCronograma` (`ParseIntPipe`)
- **Body:** `CrearActividadDto`.
- **Comportamiento:** valida existencia del cronograma (`404`), competencia (`403`), cronograma `'Activo'` (`422` `RR-13`), hito operativo (`422` `RR-12`), `fecha` dentro del periodo (`422` `RR-11`), `horaInicio < horaFin` (`422` `RR-10`), unicidad `uq_actividad_clave` (`409`), y regla de `costoEntrada = 0` si el hito es `libreAcceso` y viene omitido. Inserta con `estado_actividad = 'Activa'`.
- **Respuesta `201 Created`:** objeto `ActividadDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`, `409`, `422`.

#### `PATCH /api/actividades/:id` *(`[REQ-04] U`, `[RR-10]`…`[RR-13]`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `id` (`ParseIntPipe`)
- **Body (`ActualizarActividadDto`):** campos opcionales de `CrearActividadDto` (`nombre?`, `tipo?`, `fecha?`, `horaInicio?`, `horaFin?`, `cupoMaximo?`, `costoEntrada?`). No permite editar `estado`.
- **Comportamiento:** valida existencia (`404`), competencia (`403`), `horaInicioFinal < horaFinFinal` (`422` `RR-10`), `fechaFinal` dentro del periodo del cronograma (`422` `RR-11`), y —solo si la actividad actual está en estado `'Activa'`— exige que el cronograma siga `'Activo'` (`422` `RR-13`) y el hito admita actividades (`422` `RR-12`).
- **Respuesta `200 OK`:** objeto `ActividadDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`, `409`, `422`.

#### `PATCH /api/actividades/:id/cancelar` *(`[REQ-04] U`, `D-17`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `id` (`ParseIntPipe`)
- **Comportamiento:** verifica existencia (`404`) y competencia (`403`). Si `estado_actividad !== 'Activa'`, responde `409 Conflict` (`"Solo se pueden cancelar actividades en estado Activa."`). Actualiza `estado_actividad = 'Cancelada'` (irreversible) y devuelve `ActividadDetalle`.
- **Respuesta `200 OK`:** objeto `ActividadDetalle`.
- **Errores esperados:** `401`, `403`, `404`, `409`.

#### `DELETE /api/actividades/:id` *(`[REQ-04] D`, `[RR-08]`)*
- **Roles permitidos:** `administrador`, `ente_publico` *(sujeto a competencia territorial según Decisión 4)*
- **Path Params:** `id` (`ParseIntPipe`)
- **Comportamiento:** verifica existencia (`404`) y competencia (`403`). Si es la única actividad de su cronograma, responde `409 Conflict` (`"RR-08: Es la única actividad del cronograma; elimina el cronograma o agrega otra actividad antes."`). En caso contrario, ejecuta borrado físico `DELETE FROM actividad WHERE id_actividad = $1`.
- **Respuesta `200 OK`:**
  ```json
  {
    "mensaje": "Actividad eliminada definitivamente.",
    "id": 6,
    "idCronograma": 3
  }
  ```
- **Errores esperados:** `401`, `403`, `404`, `409`.

---

## 4. Especificación de Frontend (Angular 22 + TanStack Table + Tailwind CSS)

### 4.1 Modelos, Servicios y Rutas
- **Modelos:** `src/app/features/cronogramas/models/cronograma.model.ts` (`EstadoCronograma`, `EstadoActividad`, `ConteoActividades`, `CronogramaResumen`, `CronogramaDetalle`, `ActividadResumen`, `ActividadDetalle`, `TipoActividadConteo`, `ConsultarCronogramasQuery`, `ConsultarActividadesQuery`, `CrearCronogramaPayload`, `ActualizarCronogramaPayload`, `CrearActividadPayload`, `ActualizarActividadPayload`).
- **Servicio:** `src/app/features/cronogramas/services/cronogramas.service.ts` (consume los endpoints del §3 y reutiliza `HitosService` y `CatalogoTerritorialService`).
- **Rutas lazy en `app.routes.ts` (hijas de `ShellComponent`):**
  > Importante: declarar `hitos/cronogramas` **antes** de `hitos/:id` para evitar colisión de rutas.
  - `hitos/:idHito/cronogramas` → `CronogramasPageComponent` (`roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio']`).
  - `hitos/cronogramas` (`roles: ['administrador', 'ente_publico']`) y `agenda` (`roles: ['visitante', 'guia', 'comercio']`) → configuración final según **Decisión 2**.
- **Integración con `ShellComponent` y `features/hitos/`:**
  - Habilitar (`deshabilitado: false`) `CULTURA → Cronogramas de actividades` (`administrador`), `PATRIMONIO → Cronogramas de actividades` (`ente_publico`), `EXPLORAR → Agenda cultural` (`visitante`) y `OPERACIÓN → Agenda cultural` (`guia`).
  - En `HitosPageComponent` (`HitoAccionesCellComponent`) y `HitoDetallePageComponent` (`/hitos/:id`): añadir acción/botón **Ver cronogramas** (`calendar_month`) navegando a `/hitos/:id/cronogramas`.

### 4.2 Componentes principales (`src/app/features/cronogramas/`)
Siguiendo íntegramente `docs/design/pantallas/M-08-cronogramas.md` y los tokens ya definidos en `src/styles/tokens.css` (`--color-activa`, `--color-cancelada`, `--color-finalizada`):
1. **`CronogramasPageComponent` (`/hitos/:idHito/cronogramas`):**
   - **Cabecera:** migas de pan por rol, H1 con nombre del hito + `HitoEstadoBadgeComponent`, línea de contexto `Parroquia · Municipio · Estado · Categorías · Acceso`, botón **Actualizar** (`refresh`) y —solo para usuarios con permiso de escritura— botón primario **+ Nuevo cronograma** (deshabilitado con motivo accesible si `!hito.admiteActividades`).
   - **Banner de hito no operativo (`[RR-12]`):** si `!hito.admiteActividades`, alerta con motivo claro deshabilitando creación de cronogramas y actividades.
   - **Banner de solo lectura por competencia:** si `ente_publico` accede a un hito con `enMiCompetencia === false` *(Decisión 4 Opción A)*, aviso informativo ocultando botones de escritura.
   - **Estado sincronizado en query params:** `cronograma=<id|todas>`, `vista=calendario|lista`, `mes=AAAA-MM`, y parámetros de filtros/orden/paginación.
   - **Responsive:** 2 columnas en `≥ 1024 px` (panel izquierdo `≈ 300 px` + panel derecho); tira horizontal en `768–1023 px`; selector `<select>` de cronograma + pestaña `Lista` por defecto + tarjetas en `< 768 px`.
2. **`CronogramaListaPanelComponent` (panel izquierdo):**
   - Ítem fijo superior **"Todas las actividades"** (selección por defecto en modo solo lectura; en modo escritura se selecciona el primer cronograma si existe).
   - Lista paginada (`limit=10`, orden default `fechaInicio ASC`) gestionada contra `GET /api/hitos/:idHito/cronogramas`: buscador `q`, filtro `estado`, rango `desde`/`hasta`, select `Ordenar por` + botón dirección, paginador compacto y acciones rápidas editar/eliminar para escritores.
3. **`CalendarioActividadesComponent` (panel derecho superior):**
   - Encabezado del cronograma seleccionado (nombre, rango en `--font-mono`, badge Activo/Finalizado, resumen de conteos, botones `Editar cronograma`, `+ Nueva actividad` y `Eliminar cronograma` para escritores; nota informativa si está `Finalizado`).
   - Pestañas **`Calendario | Lista`** (`role="tablist"`) y selector de mes `‹ Mes Año ›` con `aria-live="polite"`.
   - Rejilla mensual `role="grid"` Lun–Dom con navegación completa por teclado (flechas, `Home`/`End`, `PageUp`/`PageDown`, `Enter`, `Esc`), días fuera de mes/periodo distinguidos, marca de `hoy`, hasta 2 chips por día (`HH:mm` + nombre + estado por borde/icono/tachado) y popover `+N más`.
   - Vista **`Lista`**: agenda del mes agrupada por día.
4. **`ActividadesTablaComponent` (sección inferior):**
   - Motor `DataTableComponent` (TanStack Table, paginado 20 por defecto, orden default `fecha ASC`) conectado a `GET /api/hitos/:idHito/actividades`.
   - Columnas: `Actividad` (clic abre detalle; tachada si `Cancelada`), `Fecha` (`DD/MM/AAAA`, mono), `Horario` (`HH:mm–HH:mm`, mono; ordenable por `horaInicio`), `Tipo`, `Cupo máximo` (`—` si `null`), `Costo de entrada` (`Libre` si `0`, `Bs. X,XX` si `> 0`, `—` si `null`), `Estado` (`EstadoActividadBadgeComponent`), `Cronograma` *(visible solo en modo `"Todas las actividades"`)*, y `Acciones` *(solo escritura: Editar, Cancelar solo si `Activa`, Eliminar deshabilitado si es única actividad del cronograma)*.
   - Filtros `[REQ-32]`: buscador `q`, `Desde` / `Hasta` (validando `Hasta ≥ Desde`), select `Tipo` (`GET /api/actividades/tipos?idHito=...`), select `Estado`, chips activos y `Limpiar filtros`.
5. **Modales y Badges (`components/`):**
   - `EstadoCronogramaBadgeComponent` y `EstadoActividadBadgeComponent` (color + forma/icono + texto).
   - `CronogramaFormModalComponent` (`720 px`): crear (con repetidor de ≥ 1 actividades `[RR-08]` y validación en vivo de `[RR-09]`/`[RR-10]`/`[RR-11]`) y editar (validación previa `[RR-11]` y fechas bloqueadas si `Finalizado` `[RR-13]`).
   - `ActividadFormModalComponent` (`640 px`): crear/editar actividad con combobox editable de tipos, casilla `Entrada libre`, validaciones `[RR-10]`…`[RR-13]`.
   - `ActividadDetalleModalComponent`: lectura completa para todos los roles + acciones en el pie para escritores.
   - Modales de confirmación (`480 px`, foco inicial en el botón seguro): **Cancelar actividad**, **Eliminar actividad** (con enlace a cancelar) y **Eliminar cronograma** (indicando cuántas actividades se eliminarán en cascada).

### 4.3 Estados y Accesibilidad (WCAG AA)
- Estados obligatorios: carga (esqueletos + `aria-busy="true"`), vacío sin filtros vs. con filtros (`Limpiar filtros`), error (`role="alert"` + `Reintentar`), hito inexistente (`404`), sin permisos (`403` / `rolGuard`).
- Mensajes de error del servidor conservando el prefijo `RR-08`…`RR-13` en el resumen superior del modal y bajo los campos implicados.
- Contraste AA ≥ 4.5:1, foco visible `--color-focus`, objetivos táctiles ≥ 44 × 44 px en móvil, alternativa `Lista` sin rejilla para todo usuario.

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01 (Alta transaccional de cronograma `[REQ-04] C`, `[RR-08]`…`[RR-11]`):** Dado un usuario autorizado, cuando envía `POST /api/hitos/:idHito/cronogramas` con periodo válido y ≥ 1 actividad válida, entonces se insertan cronograma (`Activo`, `fecha_fin` a `23:59:59`) y actividades (`Activa`) en una sola transacción (`201 Created`), aplicando `costoEntrada = 0` si se omitió en un hito de libre acceso; si `actividades` está vacío, `fechaInicio > fechaFin`, `horaInicio >= horaFin` o una fecha cae fuera del periodo, responde `400`/`422` con código `RR-08`/`RR-09`/`RR-10`/`RR-11`. *(Verificado en `CrearCronogramaDto`, `CronogramasService` y `cronogramas.service.spec.ts`.)*
- [x] **CA-02 (Protección por estado operativo del hito `[RR-12]`):** Dado un hito `'clausurado temporalmente'` o `'cerrado permanentemente'`, cuando se intenta crear un cronograma o una actividad `Activa`, el API responde `422` (`RR-12`); editar una actividad ya `'Cancelada'` o `'Finalizada'` del mismo hito sigue permitido. *(Verificado en `cronogramas.service.spec.ts` y `actividades.service.spec.ts`.)*
- [x] **CA-03 (Edición de cronograma `[REQ-04] U`, `[RR-09]`, `[RR-11]`, `[RR-13]`):** Dado un cronograma existente, cuando se actualiza su periodo excluyendo alguna actividad existente, responde `422` (`RR-11`); si está `'Finalizado'` e intentan cambiar sus fechas, responde `422` (`RR-13`), permitiendo editar solo el nombre. *(Verificado en `cronogramas.service.spec.ts`.)*
- [x] **CA-04 (Gestión de actividades `[REQ-04] C/U/D`, `[RR-08]`, `[RR-10]`…`[RR-13]`):** Dado un cronograma `Activo`, se pueden agregar, editar, cancelar (`PATCH /api/actividades/:id/cancelar`, solo si `Activa`; `409` en otro caso) y eliminar actividades; al intentar eliminar la única actividad del cronograma, responde `409 Conflict` (`RR-08`). *(Verificado en `actividades.service.spec.ts`.)*
- [x] **CA-05 (Borrado en cascada y unicidad `[REQ-04] D`):** Al ejecutar `DELETE /api/cronogramas/:id`, el cronograma y sus actividades se eliminan físicamente y se retorna `actividadesEliminadas`; los duplicados de `uq_cronograma_clave` y `uq_actividad_clave` responden `409 Conflict`. *(Verificado en `cronogramas.service.spec.ts`.)*
- [x] **CA-06 (Listado paginado de cronogramas en servidor `D-05`):** `GET /api/hitos/:idHito/cronogramas` filtra por `q`, `estado` y solape `desde`/`hasta`, ordena por `fechaInicio`, `fechaFin`, `nombre`, `estado`, `actividades`, y retorna `{ hito, data, meta }` con `conteoActividades`. *(Verificado en `cronogramas.service.spec.ts`.)*
- [x] **CA-07 (Consulta y filtrado avanzado de actividades `[REQ-32]`, `D-18`):** `GET /api/hitos/:idHito/actividades` filtra por `idCronograma`, `q`, `desde`, `hasta`, `tipo`, `estado`, ordena por lista blanca (incluyendo `fecha` y `horaInicio`), y `GET /api/actividades/tipos` devuelve el catálogo de tipos con conteo. *(Verificado en `actividades.service.spec.ts`.)*
- [x] **CA-08 (Control de acceso por rol y competencia `D-20`, `D-29`):** Todos los roles autenticados pueden consultar; `visitante`, `guia` y `comercio` reciben `403` en todo endpoint de escritura; `ente_publico` respeta la regla de competencia territorial aprobada en `D-29`. *(Verificado en `cronogramas.controllers.spec.ts`, `cronogramas.service.spec.ts` y `actividades.service.spec.ts`.)*
- [x] **CA-09 (Vigencia automática `fn_finalizar_cronogramas_vencidos()`):** La invocación híbrida (`VigenciaCronogramasService` en `OnModuleInit` + intervalo configurable + `POST /api/cronogramas/finalizar-vencidos`) invoca `fn_finalizar_cronogramas_vencidos()`. *(Verificado en `vigencia-cronogramas.service.spec.ts` y `cronogramas.controllers.spec.ts`.)*
- [x] **CA-10 (Frontend `[M-08]` navegación, calendario y tabla):** `/hitos/:idHito/cronogramas` sincroniza estado en URL, permite alternar entre cronogramas y `"Todas las actividades"`, navega el calendario por teclado y en vista `Lista`, y pagina/filtra/ordena la tabla de actividades contra el servidor. *(Verificado en `cronogramas.page.spec.ts` y `ng build`.)*
- [x] **CA-11 (Frontend formularios, confirmaciones y errores `RR-xx`):** Modales de cronograma (repetidor `[RR-08]`), actividad (combobox de tipos + `Entrada libre`), detalle y confirmaciones funcionan en escritorio y móvil, deshabilitando acciones prohibidas (`[RR-08]`, `[RR-12]`, `[RR-13]`) con motivo accesible. *(Verificado en `CronogramaFormModalComponent`, `ActividadFormModalComponent`, `ActividadDetalleModalComponent` y `cronogramas.page.spec.ts`.)*
- [x] **CA-12 (Variante de solo lectura e integración con `ShellComponent`, `/hitos` y `/hitos/:id`):** `visitante`, `guia` y `comercio` ven el modo lectura sin botones de escritura; `ente_publico` fuera de competencia ve el aviso de solo lectura; los enlaces del menú lateral (`/hitos/cronogramas`, `/agenda`), `/hitos` y `/hitos/:id` conducen correctamente al flujo aprobado en `D-29`. *(Verificado en `shell.component.spec.ts`, `hito-detalle.page.spec.ts`, `cronogramas-localizador.page.spec.ts` y `cronogramas.page.spec.ts`.)*
- [x] **CA-13:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend/` (113/113 tests) y `rutas-venezuela-frontend/` (44/44 tests).
- [ ] **CA-14 (Integración BD real):** Validación contra PostgreSQL/Supabase con `freddy_fernandez_triggers.sql` y `freddy_fernandez_seguridad.sql` activos verificando `RR-08`…`RR-13` y `fn_finalizar_cronogramas_vencidos()`. *(Pendiente de ejecución E2E contra PostgreSQL/Supabase vivo.)*

---

## 6. Desglose de Tareas (Orquestador → Workers)

1. [x] **Aprobación de Spec y Decisiones (Orquestador):**
   - [x] Crear rama `feature/04-cronogramas-culturales` desde `develop` y redactar `docs/specs/04-cronogramas-culturales.md`.
   - [x] Aprobar las 4 decisiones abiertas con el usuario, registrar `D-29` en `docs/decisiones.md`, cerrar §12 (y actualizar §11) en `docs/design/pantallas/M-08-cronogramas.md`, y aprobar esta spec.
2. [x] **BD/SQL:**
   - [x] Sin cambios en `sql/` (`freddy_fernandez_triggers.sql` y `freddy_fernandez_seguridad.sql` ya montados en `docker-compose.yml`).
3. [x] **Backend (`backend-dev`):**
   - [x] Implementar `CronogramasModule` (`HitoCronogramasController`, `CronogramasController`, `ActividadesController`, `CronogramasService`, `ActividadesService`, `VigenciaCronogramasService`, DTOs y modelos), registrarlo en `AppModule` y escribir pruebas unitarias en Vitest (25 tests nuevos).
4. [x] **Frontend (`frontend-dev`):**
   - [x] Implementar `features/cronogramas/` (servicio, modelos, `CronogramasLocalizadorPageComponent`, `CronogramasPageComponent`, panel de cronogramas, calendario/lista, tabla TanStack de actividades, modales y badges), integrar rutas y accesos en `app.routes.ts`, `ShellComponent`, `/hitos` y `/hitos/:id`, y escribir pruebas unitarias en Vitest (9 tests nuevos + actualizaciones en `shell` y `hito-detalle`).
5. [x] **Revisión y Cierre (Orquestador Neon):**
   - [x] Revisar diffs, verificar `npm run build`, `npm run lint` y `npm test` en backend y frontend, actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`, y marcar esta spec como `Completada`.
