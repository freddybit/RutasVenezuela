# Spec 18: Componentes UI Avanzados, Pulido Visual y Cierre UX de Módulos de Gabriel Bracho

- **Estado:** Completada
- **Rama Gitflow:** `feature/18-componentes-ui-y-pulido-ux` *(nace de `develop`)*
- **Requisitos cubiertos:** Entregable #18 de la planificación del Grupo 6 (*Componentes UI Avanzados*: paginación reactiva, filtros dinámicos multinivel y ordenamiento de tablas en tiempo real), `[REQ-16]`, `[REQ-17]`, `[RR-36]`, `[M-06]`, `[M-07]`, `[D-16]`, `[D-36]` y pendientes UX de Gabriel en `feature/12`.
- **Mockups / Diseño:** `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro"), `docs/design/pantallas/login.md`, `M-06-hitos-patrimoniales.md`, `M-07-pasaporte.md`, `rutas-turisticas.md`, `recorridos-credenciales-y-resenas.md` y `reportes-pasaporte-y-rutas.md`.
- **Responsable(s):** Gabriel Bracho

---

## 1. Objetivo y Alcance

### En alcance
1. **Entregable #18 — Componentes UI Avanzados (`shared/` y `core/`):**
   - `ToastService` (`shared/services/toast.service.ts`) y `ToastContainerComponent` (`shared/components/toast-container/toast-container.component.ts`) montados globalmente en `App` (`app.html`), cumpliendo §7.7 de `sistema-de-diseno.md`.
   - `FilterBarComponent` (`shared/components/filter-bar/`): barra de filtros dinámicos multinivel con chips removibles de filtros activos, botón `Limpiar filtros` y colapsado responsivo en móvil (`Filtros (n)`).
   - `CodigoQrSvgComponent` (`shared/components/codigo-qr-svg/`): generador SVG determinístico para códigos de credenciales digitales sin dependencias externas.
   - Pulido visual 100% retrocompatible de `DataTableComponent` (cabeceras ordenadas destacadas, estado vacío expresivo, tarjetas móviles refinadas).
   - Buscador global **`Ctrl K`** y refinamiento visual de `ShellComponent` (topbar translúcida, paleta rápida por rol + búsqueda bajo demanda de hitos/rutas, pie institucional).
2. **Primera impresión y navegación (`/login`, `/registro`, `/`, `ShellComponent`):**
   - Diseño editorial dividido en `/login` y `/registro` con panel de marca Azul Orinoco + Oro (`D-16`), manteniendo intactos todos los controles, validaciones y accesos de prueba.
   - Página de presentación y recomendaciones en vivo en `/` (`InicioPageComponent`) con hero editorial, cifras reales del catálogo, progreso de pasaporte (`visitante`), hitos/rutas recomendados con fotografías curadas y accesos rápidos por rol.
   - Ordenamiento natural del menú lateral en `ShellComponent`: `Inicio` primero en `GENERAL` y `Vías` ubicado en la sección operativa de cada rol (`EXPLORAR`, `PATRIMONIO`, `OPERACIÓN`, `MI COMERCIO`, `MOVILIDAD`).
3. **Cierre de pendientes de `feature/12` y pulido UX de los 5 módulos de Gabriel (`03`, `05`, `08`, `12`, `14`):**
   - **Backend (`CredencialesModule`, sin cambios en `sql/`):**
     - Ampliar `PATCH /api/credenciales/:id/cancelar` para que `guia` y `comercio` en punto de control puedan cancelar credenciales `emitido` cuando `[RR-36]` impida validarlas (restringido al titular de la experiencia si aplica).
     - En `CredencialesService.listarCredenciales`, incluir `cd.id_hito IS NOT NULL` para `guia` y `comercio` de modo que el historial de `/validar-credencial` muestre también pases de hitos emitidos, cancelados o vencidos (cumpliendo `[RR-34]`).
   - **`/credenciales`:** sugerencia automática del próximo día/horario abierto según `cuenta_con`, bloqueo estricto de fechas pasadas y horarios cerrados `[RR-36]` en emisión, tarifa fija autoritativa (`precioTotal * beneficiarios`) para experiencias promocionales, acotación de fechas, 4 KPIs y vista previa con QR SVG e imagen de destino.
   - **`/validar-credencial`:** tarjeta estilo pase digital con QR SVG, botón `Cancelar credencial` con confirmación inline para pases en estado `emitido` bloqueados por `[RR-36]`, y filtro por estado (`emitido`/`canjeado`/`cancelado`/`vencido`) en la tabla de historial.
   - **`/hitos/:id`, `/rutas/:id` y fotografías curadas:** paquete de 5 fotografías editoriales locales en `public/images/patrimonio/` y helper `obtenerImagenPatrimonio` aplicado en `/`, `/hitos/:id`, `/rutas/:id` y selectores de destino en modales de credenciales/reseñas.
   - **`/resenas`:** ocultar columna `Estado` de moderación para roles no moderadores (`visitante`, `guia`, `comercio`), manteniéndola visible solo para `administrador` y `ente_publico`.
   - **`/pasaporte`:** cabecera estilo Pasaporte Oficial, barra de progreso en rangos, toggle `Tabla detallada` / `Vista timbres (M-07)` en bitácora y `FilterBarComponent`.
   - **`/rutas` y `/rutas/:id`:** filtros dependientes acotados en `/rutas` y línea de tiempo vertical unificada (`conforma ∪ usa`) con ETA en `/rutas/:id`.
   - **`/hitos`, `/resenas`, `/visitantes` y `/reportes/{expediente,cobertura-rutas,afluencia}`:** `FilterBarComponent`, cascadas territoriales acotadas, estrellas visuales y hojas de reporte más limpias.

### Explícitamente fuera de alcance
- **Cero cambios en `sql/*.sql` ni en el esquema/triggers/roles de PostgreSQL/Supabase.**
- **Cero modificaciones en módulos, specs o código de Diego Mirabal y Freddy Fernández.**

---

## 2. Contrato Backend Mínimo (`CredencialesModule`)

- **`PATCH /api/credenciales/:id/cancelar`:**
  - `@Roles(Rol.VISITANTE, Rol.GUIA, Rol.COMERCIO, Rol.ADMINISTRADOR)`.
  - Reglas:
    - `visitante`: solo si `idVisitante === usuario.id`.
    - `guia` / `comercio`: si `idExperienciaTuristica !== null`, verifica que la experiencia pertenezca al guía o comercio en sesión (`403 Forbidden` si es ajena); si es de `hito`, permite cancelar desde punto de control.
    - Estado obligatorio `'emitido'` (`409 Conflict` en otro estado).
    - Compatible 1:1 con `sql/gabriel_bracho_seguridad.sql:201` (`GRANT UPDATE (estado_pase, ...) ON TABLE credencial_digital TO rv_guia, rv_comercio`).

---

## 3. Criterios de Aceptación

- [x] **CA-01:** `ToastService` / `ToastContainerComponent`, `FilterBarComponent` y `CodigoQrSvgComponent` funcionan y cuentan con pruebas unitarias en Vitest.
- [x] **CA-02:** `ShellComponent` abre la paleta `Ctrl K` sin lanzar peticiones HTTP en inicialización y filtra opciones habilitadas por rol sin regresiones en `shell.component.spec.ts`.
- [x] **CA-03:** `/login`, `/registro` y `/` muestran la nueva presentación Azul Orinoco + Oro manteniendo 100% de sus selectores, formularios y pruebas.
- [x] **CA-04:** `/credenciales` sugiere automáticamente el próximo día/horario abierto de `cuenta_con` y advierte si la fecha elegida cae en día/horario cerrado (`[RR-36]`).
- [x] **CA-05:** `PATCH /api/credenciales/:id/cancelar` y `/validar-credencial` permiten a `guia`, `comercio` y `administrador` cancelar credenciales en estado `emitido` cuando `[RR-36]` impida validarlas.
- [x] **CA-06:** `npm run lint`, `npm test` y `npm run build` pasan al 100% tanto en `rutas-venezuela-backend/` como en `rutas-venezuela-frontend/`, con cero cambios en `sql/`.
