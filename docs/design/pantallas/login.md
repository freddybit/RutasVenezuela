# Diseño Visual · Autenticación (`/login`) y Shell por Rol

Fuente: `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro" aprobada en `D-16`, Inter + JetBrains Mono, Material Symbols Outlined), `docs/decisiones.md` (`D-21`, `D-22`) y mockups `[M-01]`…`[M-11]` (`docs/RutasVenezuela_Grupo6.pdf`).

---

## 1. Objetivo y Rutas

- **Ruta pública `/login`:** Fuera de `ShellComponent`. Permite a los 5 actores del sistema (`visitante`, `guia`, `comercio`, `ente_publico`, `administrador`) autenticarse contra `POST /api/auth/login`. Si ya existe sesión activa, `noAuthGuard` redirige a `/`.
- **Actualización de `ShellComponent` (todas las rutas autenticadas):** Muestra identidad activa en la barra superior, cierra sesión hacia `/login` y construye el menú lateral dinámicamente según el rol del usuario.
- **Actualización de `InicioPageComponent` (`/`):** Tarjeta de bienvenida con la identidad activa (`nombre`, `subtitulo`, rol legible, `id`, `idPerfil`) y estado del entorno.

---

## 2. Pantalla `/login`

### 2.1 Layout y Contenedor
- Viewport completo con fondo `--color-bg` (`min-h-screen bg-bg`), centrado vertical y horizontalmente con padding `16px` en móvil y `24px` en escritorio (`px-4 py-6 sm:px-6`).
- Tarjeta principal: `--color-surface` (`bg-surface`), borde `1px solid` `--color-border`, radio `--radius-lg` (`10px`), sombra `--shadow-card`, ancho máximo `440px` (`w-full max-w-[440px] p-6 sm:p-8`).
- Enlace inicial oculto o foco limpio en el H1/primer control; soporte completo desde `360px` sin scroll horizontal y con zoom al `200 %`.

### 2.2 Cabecera de Marca
- Emblema `RV` (`h-9 w-9 rounded-md bg-primary text-accent font-mono text-sm font-bold`) acompañado del nombre **RutasVenezuela**.
- Título `H1` (`text-[22px] leading-[30px] font-bold text-text`): **"Iniciar sesión"**.
- Subtítulo (`text-sm text-text-muted`): **"Plataforma de rutas turísticas y culturales de Venezuela"**.

### 2.3 Banner de Sesión Expirada (condicional)
- Se muestra únicamente cuando la ruta recibe `?motivo=sesion-expirada`.
- Estilo: `--color-warning-bg` (`#FFF4DC`), texto `--color-warning` (`#8A5300`), borde `1px solid` suave, radio `--radius-md`, icono `warning` (`aria-hidden="true"`), atributo `role="status"`.
- Copy exacto (según `sistema-de-diseno.md` §9): **"Tu sesión expiró. Inicia sesión de nuevo."**

### 2.4 Selector de Rol
- Grupo accesible de selección de rol (`role="radiogroup"` o botones tipo segmented control en 2–3 columnas adaptables / `<select>` en móvil si se prefiere, con `aria-label="Tipo de actor"`). Opciones en español:
  1. **Visitante** (`visitante`) — seleccionado por defecto
  2. **Guía turístico** (`guia`)
  3. **Comercio aliado** (`comercio`)
  4. **Ente público** (`ente_publico`)
  5. **Administrador** (`administrador`)
- Estado activo: fondo `--color-primary-soft` (`#E8EEF6`), borde `--color-primary` (`#14365D`), texto `--color-primary` con peso `600`, cumpliendo contraste WCAG AA (`≥ 4,5:1`).
- Comportamiento al cambiar de rol:
  - Actualiza dinámicamente la etiqueta, placeholder y ayuda del campo identificador.
  - Muestra u oculta el campo **"Código de licencia"** (solo visible cuando el rol es `guia`).
  - Limpia el error de autenticación previo (`role="alert"`) y errores de validación del cambio anterior, conservando el foco predecible.

### 2.5 Campos del Formulario y Validaciones
Todos los campos llevan `<label>` visible encima, sufijo `(obligatorio)`, `aria-required="true"`, `aria-invalid` cuando hay error y `aria-describedby` apuntando al texto de ayuda/error. Altura mínima `36px` en escritorio y `44px` en móvil (`min-h-11 md:min-h-9`), borde `--color-border-strong` (`#8A939E`), radio `--radius-md`, foco con anillo `--color-focus` (`2px` + `offset 2px`).

| Rol | Campo 1 (fuente `--font-mono`) | Placeholder | Campo 2 condicional (`--font-mono`) | Placeholder |
| --- | --- | --- | --- | --- |
| `visitante` | **Cédula o pasaporte** | `V-18456723` | — | — |
| `administrador` | **Cédula o pasaporte** | `V-10111222` | — | — |
| `comercio` | **RIF** | `J-40101371-1` | — | — |
| `ente_publico` | **RIF** | `G-20004111-3` | — | — |
| `guia` | **RTN** | `RTN-10037` | **Código de licencia** | `LIC-GT-2017-001` |

- **Contraseña:**
  - Etiqueta: **Contraseña (obligatorio)**.
  - `<input>` con tipo conmutable `password` / `text`.
  - Botón integrado a la derecha con icono Material Symbols `visibility` / `visibility_off`, `aria-label="Mostrar contraseña"` / `"Ocultar contraseña"`, área táctil mínima `44 × 44 px` en móvil.
- **Validaciones en cliente (antes de enviar):**
  - Campos obligatorios no vacíos (trim en identificadores; la contraseña se evalúa tal cual salvo estar vacía).
  - Si hay errores al intentar enviar, mostrar mensajes en `--color-danger` (`#B3261E`) bajo cada campo inválido y mover el foco al primer campo con error. **No se borra el identificador escrito.**

### 2.6 Mensajes de Error y Estado de Carga
- **Error de autenticación (`401` / `403` / red):**
  - Bloque destacado sobre el botón de envío con `role="alert"`, fondo `--color-danger-bg` (`#FDECEA`), texto `--color-danger` (`#B3261E`), icono `error` (`aria-hidden="true"`).
  - Se conserva intacto lo que escribió el usuario.
- **Botón principal:**
  - Etiqueta en reposo: **"Iniciar sesión"** (`w-full bg-primary hover:bg-primary-hover text-white rounded-md min-h-11 md:min-h-10 font-medium`).
  - Estado cargando: `disabled`, `aria-busy="true"`, spinner + **"Iniciando sesión…"**, bloquea reenvíos duplicados.

### 2.7 Panel Colapsable "Accesos de prueba (demo)"
- Ubicado debajo del formulario dentro de la tarjeta o inmediatamente debajo con un divisor `--color-border`.
- Implementado con `<details>` nativo (o botón con `aria-expanded` y `aria-controls`), **colapsado por defecto**.
- Título: **"Accesos de prueba (demo)"** con icono `key` o `info`.
- Lista las 5 cuentas semilla verificadas en `sql/insert.sql`:

| Rol | Actor | Credenciales mostradas (`--font-mono`) | Contraseña (`--font-mono`) |
| --- | --- | --- | --- |
| `administrador` | Freddy Fernández | `V-10111222` | `admin01.rutas` |
| `ente_publico` | Ministerio del Poder Popular para el Turismo | `G-20004111-3` | `ente01.institucional` |
| `visitante` | Carlos Andrés Pérez Rojas | `V-18456723` | `carlos.pérez2026` |
| `guia` | Guía nacional (INATUR) | `RTN-10037` · `LIC-GT-2017-001` | `guia01.caracas` |
| `comercio` | Restaurant El Techo de la Plaza C.A. | `J-40101371-1` | `comercio01.caracas` |

- Al hacer clic en una fila/botón de prueba (`min-h-11`), selecciona el rol correspondiente, rellena identificador (y licencia si es guía) y contraseña, y enfoca el botón **"Iniciar sesión"** sin omitir la llamada real a `POST /api/auth/login`.

---

## 3. Actualización de `ShellComponent` (Barra Superior y Menú Lateral por Rol)

### 3.1 Barra Superior
- Avatar circular con iniciales del usuario (`bg-primary-soft text-primary font-mono text-xs font-semibold`).
- Nombre principal (`usuario.nombre`), subtítulo/identificador secundario (`usuario.subtitulo`) si existe, y etiqueta legible en español del rol (`Visitante`, `Guía turístico`, `Comercio aliado`, `Ente público`, `Administrador`) en lugar del identificador técnico crudo.
- Botón **"Cerrar sesión"** (`logout`): limpia la sesión en `AuthService`, notifica opcionalmente a `POST /api/auth/logout` y navega a `/login`.

### 3.2 Menú Lateral Dinámico por Rol
Siguiendo `docs/design/sistema-de-diseno.md` §7.13 y los mockups `[M-01]`…`[M-11]`, las secciones usan versalitas monoespaciadas (`--text-xs`, `--font-mono`, `--color-text-muted`). Los ítems cuyas pantallas pertenecen a features posteriores se muestran deshabilitados (`aria-disabled="true"`, sin navegación) con una insignia discreta **"Pronto"** (`bg-bg text-text-muted border border-border rounded-full px-1.5 py-0.5 text-[11px]`).

| Rol | Secciones e Ítems | Estado inicial en `01-auth` |
| --- | --- | --- |
| **Todos** | `GENERAL`: **Inicio** (`/`, icono `home`) | Activo |
| **`administrador`** | `TERRITORIO`: División territorial (`map`), Catálogo de hitos (`location_on`), Realidad aumentada (`view_in_ar`)<br>`MOVILIDAD`: Rutas fijas (`route`), Vías (`edit_road`), Paradas de transporte (`directions_bus`)<br>`INSTITUCIONES`: Entes públicos (`account_balance`)<br>`CULTURA`: Cronogramas de actividades (`calendar_month`)<br>`REPORTES`: Monitoreo de vías (`monitoring`), Cobertura territorial (`analytics`), Cobertura de RA (`radar`)<br>`SEGURIDAD`: Administradores (`admin_panel_settings`) | Ítems de dominio marcados `Pronto` (`aria-disabled="true"`) hasta implementar sus features |
| **`ente_publico`** | `SUPERVISIÓN`: Incidencias por validar (`report_problem`)<br>`PATRIMONIO`: Hitos de mi competencia (`account_balance`), Cronogramas de actividades (`calendar_month`)<br>`REPORTES`: Afluencia turística (`groups`), Monitoreo de vías (`monitoring`) | Ítems de dominio marcados `Pronto` (`aria-disabled="true"`) |
| **`visitante`** | `EXPLORAR`: Rutas (`route`), Hitos patrimoniales (`location_on`), Agenda cultural (`calendar_month`)<br>`MI CUENTA`: Mi pasaporte (`badge`), Mis credenciales (`qr_code_2`), Mis reseñas (`reviews`), Perfil y accesibilidad (`accessible`) | Ítems de dominio marcados `Pronto` (`aria-disabled="true"`) |
| **`guia`** | `OPERACIÓN`: Itinerarios asignados (`route`), Validar credencial (`qr_code_scanner`), Experiencias promocionales (`local_offer`), Agenda cultural (`calendar_month`)<br>`REPORTES`: Liquidación (`receipt_long`) | Ítems de dominio marcados `Pronto` (`aria-disabled="true"`) |
| **`comercio`** | `MI COMERCIO`: Validar credencial (`qr_code_scanner`), Experiencias promocionales (`local_offer`)<br>`REPORTES`: Liquidación (`receipt_long`) | Ítems de dominio marcados `Pronto` (`aria-disabled="true"`) |

---

## 4. Actualización de `InicioPageComponent` (`/`)

- Mantiene estructura sobria con `H1` **"Bienvenido, {nombre}"** (o **"Plataforma RutasVenezuela"**) y tarjetas `bg-surface border border-border rounded-lg shadow-card`.
- Muestra la ficha de sesión activa:
  - Nombre completo / razón social (`usuario.nombre`)
  - Rol legible en español + identificador secundario (`usuario.subtitulo`)
  - Identificador interno de actor (`id`) y de perfil (`idPerfil`) en `--font-mono`
- Muestra tarjeta informativa del entorno (`apiUrl`) y acceso directo a las secciones disponibles según el rol.

---

## 5. Accesibilidad y Microcopys

- Contraste mínimo `4,5:1` en textos e indicadores, `3:1` en bordes de controles.
- Teclado completo en el selector de rol, formulario, botón mostrar/ocultar contraseña y acordeón de accesos de prueba; foco visible (`--color-focus`).
- Microcopys alineados con `sistema-de-diseno.md` §9:
  - Error de red: `"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo."`
  - Sesión expirada: `"Tu sesión expiró. Inicia sesión de nuevo."`
  - Credenciales inválidas: `"Credenciales inválidas. Verifica tus datos e inténtalo de nuevo."`
  - Cuenta inactiva: `"Tu cuenta de visitante se encuentra inactiva."`
