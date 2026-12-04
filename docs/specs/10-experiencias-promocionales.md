# Spec 10: Experiencias Turísticas Promocionales y Consulta de Promociones Vigentes

- **Estado:** Completada *(implementada y verificada en pruebas unitarias, lint y build; pendiente aplicar y validar `sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql` en Supabase / PostgreSQL vivo)*
- **Rama Gitflow:** `feature/10-experiencias-promocionales` *(nace de `develop`)*
- **Requisitos cubiertos:** `REQ-13` (Estructuración de Experiencias Turísticas Promocionales), `REQ-14` (Validación Comercial de Precios, Cupos y Descuentos), `REQ-15` (Trazabilidad y Vinculación del Paquete Turístico), parte de consulta en tiempo real de promociones vigentes en ruta de `REQ-29` *(verificación y canje de credenciales ya cubiertos en `12-recorridos-credenciales-y-resenas`)*, reglas relacionales `RR-28` y `RR-29` *(en coordinación con `RR-35` y `RR-37` de `credencial_digital` y la regla `sirve ⊆ trabaja` de `D-31`)*.
- **Mockups / Diseño:** Referencia de navegación lateral `MI COMERCIO → Experiencias promocionales` en `[M-11]` (`docs/RutasVenezuela_Grupo6.pdf`, pág. 33) y `OPERACIÓN → Experiencias promocionales` en `ShellComponent`; especificación visual en `docs/design/pantallas/experiencias-promocionales.md` sobre `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`).
- **Responsable(s):** Freddy Fernández *(consumiendo rutas e hitos de Gabriel Bracho, territorio de Diego Mirabal y guías/comercios de `07-guias-y-comercios`)*.

---

## 1. Objetivo y Alcance

### En alcance
Definir el contrato completo de base de datos, API NestJS y pantallas Angular para la gestión integral de experiencias turísticas promocionales y la consulta en tiempo real de promociones vigentes:
1. **Gestión de Experiencias Turísticas Promocionales (`[REQ-13]`, `[REQ-14]`, `[REQ-15]`, `[RR-28]`, `[RR-29]`):** CRUD transaccional sobre `experiencia_turistica` e `incluye` (exigiendo al menos un hito incluido por experiencia), identificado por su clave compuesta `(titulo, fecha_activacion)` (`uq_experiencia_turistica_clave`), con descripción detallada, código promocional opcional, precio total consolidado (que ya incluye el porcentaje de descuento sobre los costos individuales según la Regla #12 de `docs/RutasVenezuela-Traduccion-y-restricciones-ER.pdf`), cupo máximo por grupo (`>= 1`), porcentaje de descuento (`0..100`), ventana de vigencia (`fecha_vencimiento > fecha_activacion`) y trazabilidad hacia `ruta_turistica`, `guia` y `comercio`.
2. **Consulta en tiempo real de Promociones Vigentes (`[REQ-29]` parte promociones):** endpoint y filtros dedicados para consultar promociones vigentes aplicables a una ruta o hito en curso (`fecha_activacion <= momento <= fecha_vencimiento`), además de búsqueda textual y filtros avanzados en servidor (`vigencia`, `idRuta`, `idHito`, `idComercio`, `idGuia`, `idEstado`, `idMunicipio`, `conDescuento`, `soloMias`, `precioMin`/`precioMax`, `cupoMin`, `codigoPromocional`).
3. **Integridad y Seguridad en PostgreSQL (`sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql`, `D-07`, `D-12`):**
   - Implementar `[RR-28]` mediante `CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED` sobre `experiencia_turistica` e `incluye` (siguiendo el patrón de `[RR-08]` para permitir inserción y reemplazo/borrado transaccional `incluye` → `experiencia_turistica`).
   - Ampliar `sql/freddy_fernandez_seguridad.sql` con `GRANT`/`REVOKE` de mínimo privilegio sobre `experiencia_turistica`, `incluye`, `seq_experiencia_turistica`, `seq_incluye`, `rv_app` y el bloque idempotente de revocación en Supabase para `anon` y `authenticated`.
4. **Interfaz Angular (`features/experiencias/`):** sección dedicada `EXPERIENCIAS` en `ShellComponent` con dos rutas sobre `ExperienciasPageComponent` (`modoVista`): `/promociones` (`Promociones vigentes`, exploración global en solo lectura `[REQ-29]` para los 5 roles) y `/experiencias` (vista operativa/territorial acotada por rol: `Gestión de experiencias` total para `administrador`, `Mis experiencias` con `soloMias=true` para `comercio`/`guia`, y `En mi competencia` con `competencia=mia` en solo lectura para `ente_publico`), con tabla paginada/ordenable en servidor mediante `@tanstack/angular-table` (`D-03`, máximo 6 columnas) y modal **Ver detalle**.

### Explícitamente fuera de alcance
- **Emisión, billetera, cancelación, verificación y canje de `credencial_digital` (`[REQ-16]`, `[REQ-17]` y parte de verificación/canje de `[REQ-29]`):** ya implementados en `feature/12-recorridos-credenciales-y-resenas` (`CredencialesModule`, `/credenciales`, `/validar-credencial`).
- **Gestión de guías (`guia`, `trabaja`, `sirve`) y comercios (`comercio`, `disponible`):** ya cubierta en `feature/07-guias-y-comercios` (`D-31`).
- **Reporte `[REP-09]` Liquidación de Credenciales y Promociones (`[M-11]`):** pertenece a `feature/15-reportes-infraestructura-y-liquidacion`.
- **Modificación de `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts SQL de otros integrantes** (`diego_mirabal_*.sql`, `gabriel_bracho_*.sql`).

### Decisiones aprobadas (`D-32`, registradas en `docs/decisiones.md`)
1. **Matriz de permisos por rol:** lectura del catálogo y promociones vigentes (`[REQ-29]`) para todos los roles autenticados; escritura (`POST`, `PATCH`, `PATCH /finalizar`, `DELETE`) para `administrador` (alcance total), `comercio` titular (`id_comercio = req.usuario.id`) y `guia` titular (`id_guia = req.usuario.id`), conforme a §1.3 y `[REQ-13]`.
2. **Coherencia `ruta_turistica` ↔ `guia` ↔ `comercio` ↔ `incluye`:** validación estricta al crear/editar: ruta fija activa (`id_visitante_creador IS NULL AND estado_ruta = 'activa'`, permitiendo editar metadatos de experiencias históricas si no se altera su ruta inactiva), guía adscrito a la ruta en `sirve` (`sirve ⊆ trabaja` de `D-31`) y todos los hitos incluidos en `incluye` pertenecientes a `conforma` de esa ruta (y no `'cerrado permanentemente'`).
3. **Política de borrado y edición ante dependencias en `credencial_digital`:** `DELETE /api/experiencias/:id` realiza borrado físico transaccional (`incluye` → `experiencia_turistica`) cuando no existen credenciales, y responde `409 Conflict` si existen filas en `credencial_digital`; se incorpora `PATCH /api/experiencias/:id/finalizar` para cierre anticipado de vigencia sin eliminar historial; `PATCH /api/experiencias/:id` protege cupo, fechas y responsables frente a credenciales existentes (`[RR-35]`, `[RR-37]`).
4. **Alcance exacto en SQL:** ampliar `sql/freddy_fernandez_triggers.sql` con trigger diferido `[RR-28]` (`DEFERRABLE INITIALLY DEFERRED`) y validación `precio_total >= 0`, y `sql/freddy_fernandez_seguridad.sql` con `GRANT`/`REVOKE` de mínimo privilegio sobre `experiencia_turistica`, `incluye`, `seq_experiencia_turistica`, `seq_incluye`, `rv_app` y revocación Supabase a `anon`/`authenticated`.
5. **Diseño UI y accesos (`EXPERIENCIAS` en sidebar):** sección propia `EXPERIENCIAS` en `ShellComponent` con 2 vistas claramente diferenciadas sobre `ExperienciasPageComponent` (`modoVista`): `/promociones` (exploración global en solo lectura para los 5 roles, iniciando en vigentes con las 4 pestañas disponibles) y `/experiencias` (acotada por rol: gestión total para `administrador`, `soloMias=true` para `comercio`/`guia` y `competencia=mia` en solo lectura para `ente_publico`), manteniendo tabla de 6 columnas (`D-03`) y detalle completo en modal.

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas de Freddy Fernández (`sql/create.sql:571-599`, `sql/alter.sql:197-210`, `sql/freddy_fernandez.sql:176-205, 352-365`)
- **`experiencia_turistica`:**
  - `id_experiencia_turistica NUMERIC(10,0) NOT NULL DEFAULT nextval('seq_experiencia_turistica')` (`PK`: `pk_experiencia_turistica`)
  - `titulo VARCHAR(150) NOT NULL`
  - `fecha_activacion TIMESTAMP NOT NULL`
  - `descripcion TEXT`
  - `precio_total NUMERIC(12,2) NOT NULL` *(sin `CHECK` en `create.sql`; validar `>= 0` en DTO/servicio y opcionalmente en trigger según `D-32`)*
  - `cupo_maximo_por_grupo NUMERIC(4,0) NOT NULL`
  - `porcentaje_descuento NUMERIC(5,2) NOT NULL`
  - `fecha_vencimiento TIMESTAMP NOT NULL`
  - `codigo_promocional VARCHAR(30)`
  - `id_ruta_turistica NUMERIC(10,0) NOT NULL FK -> ruta_turistica(id_ruta_turistica)` (`fk_experiencia_ruta`, `NO ACTION`)
  - `id_guia NUMERIC(10,0) NOT NULL FK -> guia(id_guia)` (`fk_experiencia_guia`, `NO ACTION`)
  - `id_comercio NUMERIC(10,0) NOT NULL FK -> comercio(id_comercio)` (`fk_experiencia_comercio`, `NO ACTION`)
  - Restricciones ya activas en DDL:
    - `uq_experiencia_turistica_clave UNIQUE (titulo, fecha_activacion)`
    - `[RR-29]` `chk_experiencia_vigencia CHECK (fecha_vencimiento > fecha_activacion)`
    - `[RR-29]` `chk_experiencia_cupo CHECK (cupo_maximo_por_grupo >= 1)`
    - `[RR-29]` `chk_experiencia_descuento CHECK (porcentaje_descuento BETWEEN 0 AND 100)`
- **`incluye`:**
  - `id_incluye NUMERIC(10,0) NOT NULL DEFAULT nextval('seq_incluye')` (`PK`: `pk_incluye`)
  - `id_experiencia_turistica NUMERIC(10,0) NOT NULL FK -> experiencia_turistica(id_experiencia_turistica)` (`fk_incluye_experiencia`, `NO ACTION`)
  - `id_hito NUMERIC(10,0) NOT NULL FK -> hito(id_hito)` (`fk_incluye_hito`, `NO ACTION`)
  - Restricción en DDL: `uq_incluye_clave UNIQUE (id_experiencia_turistica, id_hito)`
  - *Nota operativa:* `fk_incluye_experiencia` usa `NO ACTION` (sin `ON DELETE CASCADE`), por lo que cualquier eliminación física de una experiencia requiere borrar primero sus filas en `incluye` dentro de la misma transacción.

### Tablas externas consumidas (solo lectura / coordinación de integridad)
- **`ruta_turistica`** y **`conforma`** (Gabriel Bracho): ruta vinculada a la experiencia y conjunto de hitos que la conforman. `RutasService.obtenerDetalleRuta` (`GET /api/rutas/:id`) ya lee `experiencia_turistica` para mostrar promociones asociadas en ruta.
- **`hito`**, **`parroquia`**, **`municipio`**, **`estado`** (Gabriel Bracho / Diego Mirabal): hitos incluidos en `incluye`, estado operativo y ubicación territorial para filtros regionales.
- **`guia`**, **`sirve`**, **`trabaja`**, **`comercio`** (Freddy Fernández, `07-guias-y-comercios`, `D-31`): guía conductor (`id_guia`), su adscripción `sirve` a la ruta (`sirve ⊆ trabaja`) y comercio promotor (`id_comercio`), sin exponer `comercio.cuenta_bancaria`.
- **`credencial_digital`** (Gabriel Bracho, `12-recorridos-credenciales-y-resenas`): referencia `id_experiencia_turistica` con `NO ACTION` y aplica los triggers ya activos en `sql/gabriel_bracho_triggers.sql`:
  - `[RR-35]` solo el `guia` o el `comercio` asignado en `experiencia_turistica` puede canjear credenciales de esa experiencia;
  - `[RR-37]` `cantidad_beneficiarios <= cupo_maximo_por_grupo` y `fecha_credencial` dentro de `[fecha_activacion, fecha_vencimiento]`.
  - `CredencialesService` (`GET /api/credenciales/catalogos/destinos` y `GET /api/credenciales/verificar/:codigo`) ya consulta `experiencia_turistica` e `incluye` para emitir credenciales y mostrar promociones vigentes.

### Verificación con datos semilla (`sql/insert.sql:1295-1352`)
- Existen 20 registros en `experiencia_turistica` y 34 registros en `incluye`:
  - Todas las experiencias semilla tienen `>= 1` hito en `incluye` (`[RR-28]`).
  - Todas apuntan a rutas fijas (`id_visitante_creador IS NULL`; la experiencia #14 ya vencida apunta a la ruta fija #17 `inactiva`).
  - Todas cumplen `(id_guia, id_ruta_turistica) ∈ sirve` y que cada hito en `incluye` pertenece a `conforma(id_ruta_turistica)`.

### Cambios SQL aprobados (`D-32`, sin tocar `create.sql`, `alter.sql`, `insert.sql` ni scripts de otros autores)
1. **`sql/freddy_fernandez_triggers.sql`:**
   - Implementar `[RR-28]` con `fn_experiencia_tiene_hitos()` y dos triggers diferidos (`CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED`, análogos a `trg_cronograma_tiene_actividades` / `trg_actividad_cronograma_no_vacio` de `[RR-08]`):
     - `trg_experiencia_tiene_hitos`: `AFTER INSERT ON experiencia_turistica`
     - `trg_incluye_experiencia_no_vacia`: `AFTER DELETE OR UPDATE OF id_experiencia_turistica ON incluye`
     - Ambos verifican `IF EXISTS (SELECT 1 FROM experiencia_turistica ...) AND NOT EXISTS (SELECT 1 FROM incluye ...)` para permitir borrar `incluye` y luego `experiencia_turistica` en la misma transacción, lanzando `ERRCODE = 'P0001'` con prefijo `RR-28:` si falta al menos un hito al `COMMIT`.
   - Implementar `fn_experiencia_validar_precio()` (`BEFORE INSERT OR UPDATE OF precio_total ON experiencia_turistica`) lanzando `ERRCODE = 'P0001'` con prefijo `RR-29:` si `NEW.precio_total < 0`.
2. **`sql/freddy_fernandez_seguridad.sql`:**
   Ampliar el script de seguridad lógica con la matriz aprobada en `D-32`:

   | Rol PostgreSQL | `experiencia_turistica` | `incluye` | `seq_experiencia_turistica`, `seq_incluye` |
   | :--- | :--- | :--- | :--- |
   | `rv_app` *(API NestJS)* | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (ambas) |
   | `rv_administrador` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (ambas) |
   | `rv_comercio` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (ambas) |
   | `rv_guia` | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE, DELETE` | `USAGE` (ambas) |
   | `rv_visitante` | `SELECT` | `SELECT` | — |
   | `rv_ente_publico` | `SELECT` | `SELECT` | — |

   - Revocar `ALL` sobre `fn_experiencia_tiene_hitos()` y `fn_experiencia_validar_precio()` a `PUBLIC` y extender el bloque idempotente de Supabase (`anon` y `authenticated`) sobre `experiencia_turistica`, `incluye`, `seq_experiencia_turistica`, `seq_incluye` y nuevas funciones de trigger.

---

## 3. Contrato de API (Backend NestJS)

Se implementa **`ExperienciasModule`** (`rutas-venezuela-backend/src/modules/experiencias/`), siguiendo arquitectura **MSC** (`controllers/experiencias.controller.ts`, `services/experiencias.service.ts`, `dto/experiencia.dto.ts`, `models/experiencia.model.ts`), **ESM** (imports `.js`) y registrado en `AppModule`.

Todos los endpoints usan prefijo global `/api`, `@UseGuards(AuthBasicaGuard, RolesGuard)`, `@Roles(...)`, `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })`, consultas SQL parametrizadas sobre `DataSource`, `sortBy` validado contra lista blanca explícita y `paginar()` para respuestas `{ data, meta }`. Los valores `NUMERIC` y `COUNT(*)` devueltos como `string` por `pg` se normalizan explícitamente con `Number(...)`. En ninguna respuesta se expone `comercio.cuenta_bancaria`.

### Normalización de fechas y reglas de formato
- `fechaActivacion` y `fechaVencimiento` aceptan fecha ISO completa (`YYYY-MM-DDTHH:mm:ss` / ISO-8601) o fecha corta (`YYYY-MM-DD`). Si se envía solo `YYYY-MM-DD`, `fechaActivacion` se normaliza a `00:00:00` y `fechaVencimiento` a `23:59:00` (consistente con `sql/insert.sql`).
- `codigoPromocional`: opcional; si viene vacío o solo espacios se guarda como `NULL`, de lo contrario se normaliza con `.trim().toUpperCase()` (máximo 30 caracteres).
- `estadoVigencia` (calculado en servidor frente a `CURRENT_TIMESTAMP`):
  - `'programada'` si `fecha_activacion > CURRENT_TIMESTAMP`
  - `'vigente'` si `fecha_activacion <= CURRENT_TIMESTAMP AND fecha_vencimiento >= CURRENT_TIMESTAMP`
  - `'vencida'` si `fecha_vencimiento < CURRENT_TIMESTAMP`

---

### `GET /api/experiencias/catalogos`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` (`D-32`).
- **Comportamiento:** devuelve opciones activas para filtros y formularios de creación/edición:
  - `rutas[]`: rutas fijas activas (`id`, `nombreRecorrido`, `idMunicipio`, `nombreMunicipio`, `nombreEstado`, `guiasIds[]` adscritos en `sirve`, `hitos[]` de `conforma` con `{ id, nombre, orden, estadoOperativo }`).
  - `guias[]`: `{ id, rtn, codigoLicencia, acreditacion, municipiosIds[], rutasIds[] }`.
  - `comercios[]`: `{ id, rif, razonSocial, categoriaComercial }` *(sin `cuentaBancaria`)*.
  - `hitos[]`: `{ id, nombre, parroquia, municipio, estado, estadoOperativo }`.
- **Errores esperados:** `401`, `403`.

### `GET /api/experiencias/vigentes` *(consulta en tiempo real `[REQ-29]`)*
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` (`D-32`).
- **Query Params (`ConsultarPromocionesVigentesDto` extends `PaginacionDto`):**
  - `idRuta?`: `number` (promociones asociadas a una ruta específica en curso)
  - `idHito?`: `number` (promociones cuyo paquete incluye ese hito en `incluye`)
  - `codigoPromocional?`: `string` (coincidencia exacta insensible a mayúsculas sobre `codigo_promocional`)
  - `soloMias?`: `'true' | 'false'` (para `comercio` o `guia`: filtra sus propias promociones vigentes)
  - `fechaReferencia?`: `string` ISO opcional para evaluar vigencia en un instante dado (por defecto `CURRENT_TIMESTAMP`)
  - `q?`: búsqueda textual (`titulo`, `descripcion`, `codigo_promocional`, `nombre_recorrido`, `razon_social`, `acreditacion`)
  - `sortBy?`: `'fechaVencimiento'` (default) | `'porcentajeDescuento'` | `'precioTotal'` | `'titulo'` | `'fechaActivacion'`
  - `order?`: `'ASC'` (default) | `'DESC'`
  - `page?`, `limit?`
- **Comportamiento:** filtra `et.fecha_activacion <= $fechaRef AND et.fecha_vencimiento >= $fechaRef` y devuelve `{ data: ExperienciaResumen[], meta }` con los hitos incluidos resumidos.
- **Errores esperados:** `400`, `401`, `403`.

### `GET /api/experiencias`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` (`D-32`).
- **Query Params (`ConsultarExperienciasDto` extends `PaginacionDto`):**
  - `q?`: búsqueda `ILIKE` por `titulo`, `descripcion`, `codigo_promocional`, `rt.nombre_recorrido`, `c.razon_social`, `g.rtn`, `g.acreditacion` o nombre de hito en `incluye`.
  - `vigencia?`: `'vigente' | 'programada' | 'vencida'` (por defecto sin filtro o `'vigente'` en UI)
  - `idRuta?`: entero `>= 1`
  - `idHito?`: entero `>= 1` (vía `EXISTS` en `incluye`)
  - `idComercio?`: entero `>= 1`
  - `idGuia?`: entero `>= 1`
  - `idEstado?`, `idMunicipio?`: filtro territorial sobre el municipio de la ruta (`rt.id_municipio`)
  - `conDescuento?`: `'true' | 'false'` (`porcentaje_descuento > 0`)
  - `soloMias?`: `'true' | 'false'` (restringe a `et.id_comercio = usuario.id` si es `comercio` o `et.id_guia = usuario.id` si es `guia`)
  - `competencia?`: `'mia'` (exclusivo para `ente_publico`, `D-20`: restringe a experiencias cuya ruta o algún hito en `incluye` pertenezca a municipios registrados en `competencia`)
  - `precioMin?`, `precioMax?`: rango numérico sobre `precio_total`
  - `cupoMin?`: entero `>= 1` sobre `cupo_maximo_por_grupo`
  - `sortBy?`: `'fechaActivacion'` (default) | `'fechaVencimiento'` | `'titulo'` | `'precioTotal'` | `'porcentajeDescuento'` | `'cupoMaximoPorGrupo'` | `'totalHitos'` | `'id'`
  - `order?`: `'DESC'` (default) | `'ASC'`
  - `page?`, `limit?`
- **Respuesta `200 OK`:**
  ```json
  {
    "data": [
      {
        "id": 1,
        "titulo": "Caracas Bolivariana con almuerzo criollo",
        "descripcion": "Experiencia promocional que combina el recorrido guiado con servicios del comercio aliado.",
        "fechaActivacion": "2026-01-15T00:00:00.000Z",
        "fechaVencimiento": "2026-12-31T23:59:00.000Z",
        "estadoVigencia": "vigente",
        "precioTotal": 45,
        "cupoMaximoPorGrupo": 15,
        "porcentajeDescuento": 10,
        "codigoPromocional": "BOLIVAR10",
        "idRutaTuristica": 1,
        "nombreRecorrido": "Ruta Bolivariana del Centro Histórico",
        "idMunicipio": 12,
        "nombreMunicipio": "Libertador",
        "nombreEstado": "Distrito Capital",
        "idGuia": 1,
        "guiaRtn": "RTN-10037",
        "guiaAcreditacion": "Guía de turismo nacional - INATUR",
        "idComercio": 1,
        "comercioRazonSocial": "Restaurant El Techo de la Plaza C.A.",
        "totalHitos": 3,
        "totalCredenciales": 1
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 20,
      "totalPages": 2,
      "sortBy": "fechaActivacion",
      "order": "DESC"
    }
  }
  ```
- **Errores esperados:** `400`, `401`, `403`.

### `GET /api/experiencias/:id`
- **Roles permitidos:** `administrador`, `ente_publico`, `visitante`, `guia`, `comercio` (`D-32`).
- **Path Params:** `id` (`ParseIntPipe`)
- **Respuesta `200 OK` (`ExperienciaDetalle`):** incluye todos los campos de `ExperienciaResumen` más:
  - `ruta`: `{ id, nombreRecorrido, estadoRuta, duracion, nivelDificultad, idMunicipio, nombreMunicipio, nombreEstado }`
  - `guia`: `{ id, rtn, codigoLicencia, acreditacion, tarifaHoraria, adscritoEnSirve }`
  - `comercio`: `{ id, rif, razonSocial, categoriaComercial, aforo }` *(nunca incluye `cuentaBancaria`)*
  - `hitos[]`: `{ id, nombre, estadoOperativo, parroquia, municipio, estado, perteneceARuta, ordenEnRuta }`
  - `conteos`: `{ totalCredenciales, credencialesEmitidas, credencialesCanjeadas, maxBeneficiariosCredencial }`
- **Errores esperados:** `400`, `401`, `403`, `404` (`"No se encontró la experiencia turística especificada."`).

### `POST /api/experiencias`
- **Roles permitidos:** `administrador`, `comercio`, `guia` (`D-32`).
- **Body (`CrearExperienciaDto`):**
  ```ts
  export class CrearExperienciaDto {
    @IsString() @IsNotEmpty() @MaxLength(150)
    titulo!: string;

    @IsString() @IsNotEmpty()
    fechaActivacion!: string;

    @IsString() @IsNotEmpty()
    fechaVencimiento!: string;

    @IsOptional() @IsString() @MaxLength(2000)
    descripcion?: string | null;

    @IsNumber({ maxDecimalPlaces: 2 }) @Min(0)
    precioTotal!: number;

    @IsInt() @Min(1) @Max(9999)
    cupoMaximoPorGrupo!: number;

    @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100)
    porcentajeDescuento!: number;

    @IsOptional() @IsString() @MaxLength(30)
    codigoPromocional?: string | null;

    @IsInt() @Min(1)
    idRutaTuristica!: number;

    @IsOptional() @IsInt() @Min(1)
    idGuia?: number;

    @IsOptional() @IsInt() @Min(1)
    idComercio?: number;

    @IsArray() @ArrayMinSize(1) @IsInt({ each: true }) @Min(1, { each: true })
    hitosIds!: number[];
  }
  ```
- **Reglas de negocio en servicio:**
  - Si `usuario.rol === 'comercio'`, `idComercio` se fija automáticamente a `usuario.id` (rechazando con `403` si intenta indicar otro `idComercio`) y `idGuia` es obligatorio.
  - Si `usuario.rol === 'guia'`, `idGuia` se fija automáticamente a `usuario.id` (rechazando con `403` si intenta indicar otro `idGuia`) y `idComercio` es obligatorio.
  - Si `usuario.rol === 'administrador'`, ambos `idGuia` e `idComercio` son obligatorios.
  - Valida coherencia entre `ruta_turistica`, `guia` (`sirve`), `comercio` e `hitosIds` según `D-32` #2, y ejecuta inserción transaccional de `experiencia_turistica` + `incluye` (`hitosIds` deduplicado, `>= 1` hito `[RR-28]`).
- **Respuesta `201 Created`:** `ExperienciaDetalle`.
- **Errores esperados:** `400` (`[RR-28]`, `[RR-29]`, coherencia ruta/guía/hitos), `401`, `403`, `404` (ruta/guía/comercio/hito inexistente), `409` (`uq_experiencia_turistica_clave`: ya existe una experiencia con el mismo título y fecha de activación).

### `PATCH /api/experiencias/:id`
- **Roles permitidos:** `administrador`, `comercio` titular, `guia` titular (`D-32`).
- **Body (`ActualizarExperienciaDto`):** campos opcionales equivalentes a `CrearExperienciaDto` (`titulo?`, `fechaActivacion?`, `fechaVencimiento?`, `descripcion?`, `precioTotal?`, `cupoMaximoPorGrupo?`, `porcentajeDescuento?`, `codigoPromocional?`, `idRutaTuristica?`, `idGuia?`, `idComercio?`, `hitosIds?` con `@ArrayMinSize(1)` si se envía).
- **Reglas ante titularidad y credenciales asociadas (`D-32` #3):**
  - Un `comercio` solo edita experiencias donde `et.id_comercio === usuario.id` y no puede transferir `idComercio` a otro comercio (`403`); análogo para `guia` con `et.id_guia === usuario.id`.
  - Si la experiencia ya tiene credenciales en `credencial_digital`, el servicio protege la consistencia de `[RR-35]` y `[RR-37]`: no permite reducir `cupoMaximoPorGrupo` por debajo del máximo de `cantidad_beneficiarios` emitido, ni mover `fechaActivacion`/`fechaVencimiento` dejando fuera `fecha_credencial` existentes, ni cambiar `idGuia`/`idComercio` si ya existen credenciales canjeadas por el responsable anterior (`409 Conflict` con detalle).
  - Si se envía `hitosIds`, reemplaza filas de `incluye` dentro de la misma transacción aprovechando el trigger diferido `[RR-28]`.
- **Respuesta `200 OK`:** `ExperienciaDetalle`.
- **Errores esperados:** `400`, `401`, `403`, `404`, `409`.

### `PATCH /api/experiencias/:id/finalizar` (`D-32`)
- **Roles permitidos:** `administrador`, `comercio` titular, `guia` titular.
- **Comportamiento:** cierra anticipadamente la vigencia de la experiencia sin eliminarla ni afectar credenciales históricas (ajusta `fecha_vencimiento` al momento actual si es posterior a `fecha_activacion` y no deja credenciales activas/futuras huérfanas, o devuelve `409` si existen credenciales `'emitido'` con fecha programada posterior).
- **Respuesta `200 OK`:** `ExperienciaDetalle`.
- **Errores esperados:** `401`, `403`, `404`, `409`.

### `DELETE /api/experiencias/:id`
- **Roles permitidos:** `administrador`, `comercio` titular, `guia` titular (`D-32`).
- **Comportamiento (`D-32` #3):** verifica si existen filas en `credencial_digital` con `id_experiencia_turistica = id`. Si existen credenciales (emitidas, canjeadas, canceladas o vencidas), responde **`409 Conflict`** indicando el conteo exacto y sugiriendo finalizar la vigencia en lugar de borrar. Si no existen credenciales asociadas, ejecuta en transacción `DELETE FROM incluye WHERE id_experiencia_turistica = $1` → `DELETE FROM experiencia_turistica WHERE id_experiencia_turistica = $1`.
- **Respuesta `200 OK`:** `{ "mensaje": "Experiencia turística eliminada correctamente.", "id": 1 }`
- **Errores esperados:** `401`, `403`, `404`, `409`.

---

## 4. Especificación de Frontend (Angular + TanStack Table)

### Integración en `ShellComponent` y `app.routes.ts`
- En `ShellComponent` (`D-32`): sección dedicada `EXPERIENCIAS` (antes de `REPORTES`) sin ítems redundantes:
  - `Promociones vigentes` (`/promociones`, icono `local_offer`, todos los 5 roles)
  - `Gestión de experiencias` (`/experiencias`, icono `confirmation_number`, `administrador`)
  - `Mis experiencias` (`/experiencias`, icono `assignment_ind`, `comercio`, `guia`)
  - `En mi competencia` (`/experiencias`, icono `account_balance`, `ente_publico`)
- En `app.routes.ts`: rutas lazy-loaded `promociones` (`modoVista: 'promociones'`, 5 roles) y `experiencias` (`modoVista: 'gestion'`, `administrador`, `ente_publico`, `guia`, `comercio`) sobre `ExperienciasPageComponent` con `rolGuard`.

### Vistas y componentes (`features/experiencias/`)
1. **Promociones vigentes (`/promociones`) y Vista acotada por rol (`/experiencias`):**
   - **Cabecera:** miga de pan `Experiencias / <vista>`, `H1` contextual y botón primario **`+ Nueva experiencia`** visible únicamente en `/experiencias` para `administrador`, `comercio` y `guia`.
   - **Pestañas rápidas / Consulta `[REQ-29]`:**
     - En `/promociones`: vista global de **solo lectura** que inicia en `Promociones vigentes` (`GET /api/experiencias/vigentes`) manteniendo visibles las 4 pestañas (`Promociones vigentes`, `Todas`, `Programadas`, `Vencidas`) para consultar toda la oferta nacional.
     - En `/experiencias`: inicia en `Todas` (`GET /api/experiencias`) con las 4 pestañas de vigencia, forzando `soloMias=true` para `guia`/`comercio` (solo aparecen las experiencias que pueden gestionar) y `competencia=mia` en solo lectura para `ente_publico` (solo experiencias dentro de sus municipios de `competencia`).
   - **Tabla principal limpia (`DataTableComponent`, TanStack Table, `D-03`, 5 columnas):**
     1. `Experiencia` (`titulo` limpio) — ordenable (`titulo`)
     2. `Ruta` (`nombreRecorrido`) — no ordenable
     3. `Precio` (`precioTotal` en `Bs.`) — ordenable (`precioTotal`)
     4. `Vigencia` (`estadoVigencia`: `Vigente`, `Programada`, `Vencida`) — ordenable (`fechaVencimiento`)
     5. `Acciones` (**Ver detalle** `visibility` para todos; **Editar** `edit`, **Finalizar** `event_busy` y **Eliminar** `delete` solo en `/experiencias` para `administrador` o titular `comercio`/`guia` según `D-32`)
     *(La descripción completa, código promocional, porcentaje de descuento, rango de fechas, cupo máximo, municipio, comercio promotor, guía responsable, listado de hitos incluidos `incluye`, enlace a `/validar-credencial` y conteos de credenciales viven en el modal **Ver detalle** para mantener la tabla limpia.)*
   - **Modales:**
     - **Detalle de experiencia (`680 px`):** descripción, badge de vigencia, precio total consolidado (aclarando que ya incluye el porcentaje de descuento), código promocional con botón copiar, enlaces navegables a la ruta (`/rutas/:id`) y a cada hito incluido (`/hitos/:id`), ficha resumida de guía y comercio (sin cuenta bancaria), métricas de credenciales y acceso directo para `visitante` a emitir credencial en `/credenciales`.
     - **Crear / Editar experiencia (`760 px`):** título, descripción, rango de fechas (`fechaActivacion` / `fechaVencimiento`), precio total (`>= 0`), porcentaje de descuento (`0..100`), cupo máximo por grupo (`>= 1`), código promocional opcional, selector de ruta (con filtrado reactivo de guías adscritos en `sirve` e hitos en `conforma` según `D-32` #2), selector de comercio y guía (pre-bloqueado al actor en sesión cuando crea un `comercio` o `guia`) y checklist de hitos incluidos (`>= 1`, `[RR-28]`).
     - **Confirmación de baja / finalizar (`480 px`):** muestra mensaje `409 Conflict` si existen credenciales asociadas y ofrece finalizar vigencia anticipadamente.
2. **Estados obligatorios:** carga (skeleton/spinner), vacío con acción de limpiar filtros o crear experiencia, error (`DatabaseExceptionFilter` propagado en `role="alert"`) y sin permisos (`403`).

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01:** `GET /api/experiencias` ejecuta paginación, búsqueda textual `q`, filtros avanzados (`vigencia`, `idRuta`, `idHito`, `idComercio`, `idGuia`, `idEstado`, `idMunicipio`, `conDescuento`, `soloMias`, `precioMin`/`precioMax`, `cupoMin`) y ordenamiento `sortBy`/`order` por lista blanca en PostgreSQL devolviendo `{ data, meta }`.
- [x] **CA-02:** `GET /api/experiencias/vigentes` responde la consulta en tiempo real `[REQ-29]` devolviendo exclusivamente experiencias activas en la fecha de referencia filtrables por `idRuta`, `idHito` y `codigoPromocional`.
- [x] **CA-03:** `POST /api/experiencias` crea `experiencia_turistica` + `incluye` (`>= 1` hito) en una sola transacción cumpliendo `[RR-28]` y `[RR-29]`; duplicados de `(titulo, fechaActivacion)` devuelven `409 Conflict` y arreglos vacíos de hitos o fechas invertidas devuelven `400 Bad Request`.
- [x] **CA-04:** La coherencia entre `ruta_turistica`, `guia` (`sirve`), `comercio` e `incluye` cumple la regla aprobada en `D-32` #2, y la autorización/titularidad por rol cumple `D-32` #1 (devolviendo `403 Forbidden` ante intentos sobre experiencias de terceros o roles sin permiso de escritura).
- [x] **CA-05:** `PATCH /api/experiencias/:id` permite actualizar metadatos y reemplazar el conjunto de hitos en `incluye` dentro de la misma transacción sin violar el trigger diferido `[RR-28]`, protegiendo `cupoMaximoPorGrupo`, fechas y responsables cuando existen credenciales en `credencial_digital` (`409 Conflict`, `[RR-35]`, `[RR-37]`).
- [x] **CA-06:** `DELETE /api/experiencias/:id` bloquea con `409 Conflict` cuando existen credenciales asociadas en `credencial_digital` (y `PATCH /api/experiencias/:id/finalizar` permite cerrar vigencia según `D-32` #3); sin credenciales dependientes, elimina en transacción `incluye` → `experiencia_turistica`.
- [x] **CA-07:** Ningún endpoint de `/api/experiencias` expone `comercio.cuenta_bancaria`.
- [x] **CA-08:** `sql/freddy_fernandez_triggers.sql` implementa `[RR-28]` mediante triggers diferidos `DEFERRABLE INITIALLY DEFERRED` (y validación `precio_total >= 0`), y `sql/freddy_fernandez_seguridad.sql` define privilegios mínimos por actor, `rv_app` y revocación Supabase para `anon`/`authenticated` sobre `experiencia_turistica`, `incluye`, `seq_experiencia_turistica` y `seq_incluye`.
- [x] **CA-09:** `ShellComponent` muestra la sección `EXPERIENCIAS` con `/promociones` (solo lectura global, 5 roles) y `/experiencias` (acotada por rol/competencia para `administrador`, `comercio`, `guia` y `ente_publico`), la tabla principal mantiene un máximo de 6 columnas limpias con TanStack Table (`D-03`) y el detalle completo vive en el modal **Ver detalle**.
- [x] **CA-10:** `npm run build`, `npm run lint` y `npm test` (Vitest: 193 BE / 80 FE) pasan sin errores en `rutas-venezuela-backend/` y `rutas-venezuela-frontend/`; **pendiente:** aplicar y validar `sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql` contra PostgreSQL / Supabase vivo.

---

## 6. Desglose de Tareas (Orquestador → Workers)

0. [x] **Aprobación de spec y registro de `D-32`:** spec aprobada y `D-32` registrada en `docs/decisiones.md`.
1. [x] **Diseño UI/UX (`uiux-designer`):** redactar `docs/design/pantallas/experiencias-promocionales.md` alineado con `docs/design/sistema-de-diseno.md` (`D-16`) y `D-32`.
2. [x] **BD/SQL (`backend-dev` + revisión Orquestador):** ampliar `sql/freddy_fernandez_triggers.sql` y `sql/freddy_fernandez_seguridad.sql` sin modificar `create.sql`, `alter.sql`, `insert.sql` ni scripts de otros integrantes.
3. [x] **Backend (`backend-dev`):** implementar `ExperienciasModule` (`src/modules/experiencias/`), registrarlo en `AppModule` y escribir pruebas unitarias Vitest.
4. [x] **Frontend (`frontend-dev`):** implementar `features/experiencias/`, registrar `/experiencias` en `app.routes.ts`, habilitar accesos en `ShellComponent` y escribir pruebas unitarias Vitest.
5. [x] **Verificación (`Orquestador` + `docs-reviewer`):** revisar diffs, ejecutar `build`, `lint` y `test` en backend y frontend, y actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`.
