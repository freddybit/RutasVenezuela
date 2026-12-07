# Spec 01: Autenticación Básica por Roles y Sesión

- **Estado:** Completada
- **Rama Gitflow:** `feature/01-auth`
- **Requisitos cubiertos:** Transversal de seguridad por roles (`docs/Proyectosep26ene27.pdf`), `D-21` y `D-22` (`docs/decisiones.md`), base para acceso de actores (`REQ-22`…`REQ-25`, `REQ-33`)
- **Mockups / Diseño:** `docs/design/pantallas/login.md`, `docs/design/sistema-de-diseno.md`, navegación por rol de `[M-01]`…`[M-11]`
- **Responsable(s):** Equipo Grupo 6

---

## 1. Objetivo y Alcance

Implementar el flujo completo de autenticación básica para demostración (`D-21`, `D-22`) para los cinco actores de RutasVenezuela (`visitante`, `guia`, `comercio`, `ente_publico` y `administrador`), conectando el backend NestJS con PostgreSQL y el frontend Angular:

- **En alcance:**
  - Módulo backend `AuthModule` en `rutas-venezuela-backend/src/modules/auth/` con `POST /api/auth/login`, `GET /api/auth/me` y `POST /api/auth/logout`.
  - Pantalla pública `/login` en `rutas-venezuela-frontend/` según `docs/design/pantallas/login.md`.
  - Actualización de `AuthService`, `UsuarioSesion`, `authHeadersInterceptor`, `authGuard`, `noAuthGuard`, `rolGuard`, menú lateral dinámico por rol en `ShellComponent` y ficha de sesión en `InicioPageComponent`.
  - Pruebas unitarias en Vitest para backend y frontend.
- **Fuera de alcance:**
  - Emisión de JWT, refresh tokens o hash/cifrado de contraseñas (descartado explícitamente en `D-21`).
  - Alta, edición o baja de actores (`REQ-22`…`REQ-25`, `REQ-33`), incluyendo auto-registro en `/registro`.
  - Recuperación o cambio de contraseña.
  - Modificación de scripts existentes en `sql/`.

---

## 2. Base de Datos y SQL Aplicable

- **Tablas involucradas (`sql/create.sql`):**
  - `perfil` (`id_perfil`, `contrasena`): superclase que almacena la contraseña en texto plano (`VARCHAR(50)`).
  - `visitante` (`id_visitante`, `cedula_pasaporte`, `nombres`, `apellidos`, `estado_cuenta`, `id_perfil`): clave alterna `uq_visitante_clave (cedula_pasaporte)`.
  - `guia` (`id_guia`, `rtn`, `codigo_licencia`, `acreditacion`, `id_perfil`): clave alterna compuesta `uq_guia_clave (rtn, codigo_licencia)`.
  - `comercio` (`id_comercio`, `rif`, `razon_social`, `id_perfil`): clave alterna `uq_comercio_clave (rif)`.
  - `ente_publico` (`id_ente_publico`, `rif`, `denominacion`, `funcionario_enlace`, `id_perfil`): clave alterna `uq_ente_publico_clave (rif)`.
  - `administrador` (`id_administrador`, `cedula_pasaporte`, `nombre`, `apellido`, `correo`, `id_perfil`): clave alterna `uq_administrador_clave (cedula_pasaporte)`.
- **Reglas de negocio y validación en consulta:**
  - La contraseña se compara en texto plano contra `perfil.contrasena` de forma exacta (sensible a mayúsculas y tildes, sin `trim()` sobre la contraseña).
  - Los identificadores enviados (`identificador`, `codigoLicencia`) se normalizan con `.trim()` antes de consultar.
  - Si el actor es `visitante` y `estado_cuenta = 'inactivo'` (por ejemplo, perfiles `7` y `13` en `sql/insert.sql`), el acceso se rechaza con `403 Forbidden` (tanto en `POST /api/auth/login` como en `GET /api/auth/me`).
- **Seguridad lógica (`GRANT`/`REVOKE` por rol):**
  - `AuthService` realiza exclusivamente consultas de lectura (`SELECT`) sobre `perfil` y las cinco tablas de actores utilizando la conexión `rv_app` de la API.
- **Estrategia de acceso a datos en NestJS:**
  - `AuthService` inyecta `DataSource` de TypeORM y ejecuta consultas SQL parametrizadas (`$1`, `$2`) de solo lectura con `JOIN perfil p ON p.id_perfil = <actor>.id_perfil`, evitando duplicar entidades TypeORM de dominio que pertenecen a módulos posteriores.
- **Cambios requeridos en `sql/`:** Ninguno. Prohibido editar `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts de seguridad/triggers existentes.

---

## 3. Contrato de API (Backend NestJS)

Módulo `AuthModule` (`src/modules/auth/`), registrado en `AppModule`, respetando arquitectura MSC (`controllers/`, `services/`, `dto/`, `models/`).

### Mapeo por rol en base de datos

| Rol (`Rol`) | Tabla y join | Filtro en `login` | `id` devuelto | `nombre` devuelto | `subtitulo` devuelto |
| --- | --- | --- | --- | --- | --- |
| `visitante` | `visitante v JOIN perfil p` | `v.cedula_pasaporte = $1` | `Number(v.id_visitante)` | `${v.nombres} ${v.apellidos}` | `v.cedula_pasaporte` |
| `guia` | `guia g JOIN perfil p` | `g.rtn = $1 AND g.codigo_licencia = $2` | `Number(g.id_guia)` | `Guía ${g.rtn}` | `g.acreditacion` |
| `comercio` | `comercio c JOIN perfil p` | `c.rif = $1` | `Number(c.id_comercio)` | `c.razon_social` | `c.rif` |
| `ente_publico` | `ente_publico e JOIN perfil p` | `e.rif = $1` | `Number(e.id_ente_publico)` | `e.funcionario_enlace` | `e.denominacion` |
| `administrador` | `administrador a JOIN perfil p` | `a.cedula_pasaporte = $1` | `Number(a.id_administrador)` | `${a.nombre} ${a.apellido}` | `a.cedula_pasaporte` |

*(Nota: en PostgreSQL, las columnas `NUMERIC(10,0)` regresan como string en `pg`; el servicio debe convertir `id` e `idPerfil` explícitamente con `Number(...)`.)*

### `POST /api/auth/login`
- **Roles permitidos:** Público (sin guards). Código de respuesta HTTP explícito `200` (`@HttpCode(HttpStatus.OK)`).
- **Body (`LoginDto`):**
  ```ts
  export class LoginDto {
    @IsEnum(Rol)
    rol!: Rol;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    identificador!: string;

    @ValidateIf((dto: LoginDto) => dto.rol === Rol.GUIA)
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    codigoLicencia?: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    contrasena!: string;
  }
  ```
- **Respuesta `200 OK` (`RespuestaAuthDto` / `UsuarioAutenticado`):**
  ```json
  {
    "id": 1,
    "idPerfil": 81,
    "rol": "administrador",
    "nombre": "Freddy Fernández",
    "subtitulo": "V-10111222"
  }
  ```
- **Errores esperados:**
  - `400 Bad Request`: DTO inválido (rol fuera del enum, `identificador` o `contrasena` vacíos/excedidos, o `codigoLicencia` vacío/faltante cuando `rol === 'guia'`).
  - `401 Unauthorized`: Actor no encontrado para ese rol o contraseña distinta a `perfil.contrasena`. Mensaje: `"Credenciales inválidas. Verifica tus datos e inténtalo de nuevo."`
  - `403 Forbidden`: El actor es `visitante` con credenciales válidas (o existente) pero `estado_cuenta = 'inactivo'`. Mensaje: `"Tu cuenta de visitante se encuentra inactiva."`

### `GET /api/auth/me`
- **Roles permitidos:** Cualquier usuario autenticado (`@UseGuards(AuthBasicaGuard)`).
- **Headers requeridos:** `X-Usuario-Id` (entero positivo, PK del actor) y `X-Rol` (`Rol` válido).
- **Comportamiento:** Consulta en BD al actor correspondiente a `(request.usuario.id, request.usuario.rol)`.
- **Respuesta `200 OK`:**
  ```json
  {
    "id": 1,
    "idPerfil": 1,
    "rol": "visitante",
    "nombre": "Carlos Andrés Pérez Rojas",
    "subtitulo": "V-18456723"
  }
  ```
- **Errores esperados:**
  - `401 Unauthorized`: Headers `X-Usuario-Id` / `X-Rol` faltantes o malformados (emitido por `AuthBasicaGuard`), o inexistencia del registro para ese `(id, rol)` en BD.
  - `403 Forbidden`: Visitante con `estado_cuenta = 'inactivo'`.

### `POST /api/auth/logout`
- **Roles permitidos:** Público (`@HttpCode(HttpStatus.OK)`).
- **Respuesta `200 OK`:**
  ```json
  {
    "mensaje": "Sesión cerrada correctamente."
  }
  ```

---

## 4. Especificación de Frontend (Angular + Signals)

### 4.1 Rutas (`src/app/app.routes.ts`)
- `/login`: carga perezosa de `LoginPageComponent`, protegida con `canActivate: [noAuthGuard]`.
- `''`: `ShellComponent`, protegida con `canActivate: [authGuard]`, con ruta hija `''` → `InicioPageComponent`.
- `'**'`: `redirectTo: ''`.

### 4.2 Modelos, Servicio, Guards e Interceptor (`src/app/core/`)
- **`UsuarioSesion` (`core/models/auth.model.ts`):**
  ```ts
  export type RolUsuario =
    | 'administrador'
    | 'ente_publico'
    | 'visitante'
    | 'guia'
    | 'comercio';

  export interface UsuarioSesion {
    id: number;
    idPerfil: number;
    rol: RolUsuario;
    nombre: string;
    subtitulo?: string;
  }

  export interface LoginRequest {
    rol: RolUsuario;
    identificador: string;
    codigoLicencia?: string;
    contrasena: string;
  }
  ```
- **`AuthService` (`core/services/auth.service.ts`):**
  - Conserva persistencia síncrona en `sessionStorage` bajo la clave `rv_sesion` (validando `id` numérico positivo, `idPerfil` numérico positivo, `rol` válido y `nombre` string; `subtitulo` opcional).
  - Expone `login(credenciales: LoginRequest): Observable<UsuarioSesion>` → `POST ${environment.apiUrl}/auth/login`, y mediante `tap` guarda la sesión en `establecerSesion(usuario)`.
  - Expone `verificarSesion(): Observable<UsuarioSesion>` → `GET ${environment.apiUrl}/auth/me`, actualizando la sesión si responde `200`.
  - Expone `logout(): Observable<void>` (o método que llama a `POST /api/auth/logout` con `catchError(() => of(null))` y siempre ejecuta `cerrarSesion()`). `cerrarSesion()` sigue limpiando el signal y `sessionStorage` de forma síncrona.
- **`noAuthGuard` (`core/guards/no-auth.guard.ts`):**
  - Si `authService.estaAutenticado()` es `true`, redirige a `/` (`router.createUrlTree(['/'])`); en caso contrario retorna `true`.
- **`authGuard` y `rolGuard`:**
  - Con `/login` ya declarada en `app.routes.ts`, redirigen automáticamente a `/login` cuando no hay sesión activa.
- **`authHeadersInterceptor` (`core/interceptors/auth-headers.interceptor.ts`):**
  - Adjunta `X-Usuario-Id` y `X-Rol` en cada petición cuando existe sesión activa (excepto si no hay sesión).
  - **Regla crítica para evitar bucles/limpieza indebida:** si `error instanceof HttpErrorResponse && error.status === 401`:
    - Si la URL de la petición corresponde al endpoint de login (`/auth/login`), **no** limpia la sesión ni redirige: deja propagar el `401` para que `LoginPageComponent` muestre el mensaje de error en pantalla.
    - Para cualquier otra URL, llama a `authService.cerrarSesion()` y navega a `/login` con `{ queryParams: { motivo: 'sesion-expirada' } }`.

### 4.3 Componentes y Pantallas
- **`LoginPageComponent` (`features/auth/login.page.ts`):**
  - Implementa íntegramente `docs/design/pantallas/login.md`: selector de rol (`visitante`, `guia`, `comercio`, `ente_publico`, `administrador`), campos dinámicos según rol, alternador de visibilidad de contraseña, manejo de `?motivo=sesion-expirada`, mensajes de error `401`/`403`/red en `role="alert"` sin borrar el identificador escrito, estado cargando (`aria-busy`), panel colapsable **"Accesos de prueba (demo)"** y redirección a `/` al autenticarse.
- **`ShellComponent` (`core/layout/shell.component.ts` y `.html`):**
  - Muestra en barra superior avatar con iniciales, `usuario.nombre`, `usuario.subtitulo` y etiqueta legible del rol en español.
  - Botón `"Cerrar sesión"` ejecuta cierre de sesión y navega a `/login`.
  - Construye `seccionesVisibles` dinámicamente según `rolActual()`, con las secciones e ítems definidos en `docs/design/pantallas/login.md` §3.2; los ítems de módulos pendientes llevan `deshabilitado: true`, `aria-disabled="true"` y badge `"Pronto"`.
- **`InicioPageComponent` (`features/inicio/inicio.page.ts`):**
  - Muestra ficha de bienvenida con los datos de la sesión activa (`nombre`, `subtitulo`, rol legible, `id`, `idPerfil`) y estado del entorno.

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01:** Dado un usuario válido de cualquiera de los 5 roles (`visitante` activo, `guia`, `comercio`, `ente_publico`, `administrador`), cuando envía `POST /api/auth/login` con su identificador correspondiente (y `codigoLicencia` si es `guia`) y la contraseña en texto plano de `perfil`, entonces recibe `200 OK` con `{ id, idPerfil, rol, nombre, subtitulo }`.
- [x] **CA-02:** Dado un identificador inexistente o una contraseña incorrecta, cuando se envía `POST /api/auth/login`, entonces el backend responde `401 Unauthorized` con mensaje claro en español.
- [x] **CA-03:** Dado un intento de login con `rol = 'guia'` sin `codigoLicencia` (o con campos vacíos), cuando llega al backend, entonces `ValidationPipe` responde `400 Bad Request`.
- [x] **CA-04:** Dado un visitante con `estado_cuenta = 'inactivo'`, cuando intenta iniciar sesión (`POST /api/auth/login`) o consultar `GET /api/auth/me`, entonces recibe `403 Forbidden`.
- [x] **CA-05:** Dado un par de headers válidos `X-Usuario-Id` y `X-Rol`, cuando se consulta `GET /api/auth/me`, entonces responde `200 OK` con la identidad actualizada desde BD; si faltan o no existe el actor, responde `401 Unauthorized`.
- [x] **CA-06:** Dado un usuario autenticado o no, cuando llama a `POST /api/auth/logout`, entonces recibe `200 OK`.
- [x] **CA-07:** Dado un navegador sin sesión en `sessionStorage`, cuando intenta navegar a `/` o cualquier ruta protegida, entonces `authGuard` redirige a `/login`; si ya tiene sesión e intenta ir a `/login`, `noAuthGuard` redirige a `/`.
- [x] **CA-08:** Dado un fallo `401` en `POST /api/auth/login`, cuando el interceptor procesa el error, entonces no redirige ni recarga la ruta y permite que `/login` muestre la alerta de credenciales inválidas conservando el identificador escrito; ante un `401` en otra ruta, cierra sesión y redirige a `/login?motivo=sesion-expirada`.
- [x] **CA-09:** Dado un usuario autenticado en `ShellComponent`, cuando se renderiza la barra lateral, entonces solo muestra las secciones correspondientes a su rol (y etiqueta legible en el header); al pulsar "Cerrar sesión" limpia `sessionStorage` y navega a `/login`.
- [x] **CA-10:** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend/` y `rutas-venezuela-frontend/`.

---

## 6. Desglose de Tareas (Orquestador → Workers)

1. [x] **BD/SQL:** Verificar que `rv_app` tiene `SELECT` sobre `perfil`, `visitante`, `guia`, `comercio`, `ente_publico` y `administrador` (sin cambios en `sql/`).
2. [x] **Backend (`backend-dev` / Hydrogen):** Crear `src/modules/auth/` (`dto/login.dto.ts`, `models/usuario-autenticado.model.ts`, `services/auth.service.ts`, `controllers/auth.controller.ts`, `auth.module.ts`), registrarlo en `AppModule` y escribir pruebas unitarias en Vitest (`auth.service.spec.ts`, `auth.controller.spec.ts`).
3. [x] **Frontend (`frontend-dev` / Hydrogen):** Actualizar `auth.model.ts`, `auth.service.ts`, `auth-headers.interceptor.ts`, crear `no-auth.guard.ts`, implementar `features/auth/login.page.ts`, actualizar `ShellComponent`, `InicioPageComponent` y `app.routes.ts`, y escribir pruebas unitarias en Vitest.
4. [x] **Revisión (Orquestador Neon + `docs-reviewer`):** Revisar diffs, ejecutar `build`, `lint`, `test` y verificación funcional contra BD; actualizar `docs/trazabilidad.md` y marcar esta spec como `Completada`.
