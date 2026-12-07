# Spec 13: Reportes de Cobertura Territorial, Realidad Aumentada e Historial del Visitante (`REP-04`, `REP-05`, `REP-06`)

- **Estado:** Completada *(`D-35` registrada en `docs/decisiones.md`)*
- **Rama Gitflow:** `feature/13-reportes-cobertura-e-historial` *(nace de `develop`, `a9406fc`)*
- **Requisitos cubiertos:** `REP-04` (Cobertura Territorial del Catálogo Patrimonial), `REP-05` (Cobertura de Realidad Aumentada de los Hitos), `REP-06` (Historial del Visitante), cumplimiento integral de `D-23` y `D-30` (reportes nativos en Angular con exportación a PDF mediante `PdfExportService` sobre `jspdf` + `jspdf-autotable`)
- **Mockups / Diseño:** Sin mockups dedicados en `M-01`…`M-11`; se diseña `docs/design/pantallas/reportes-cobertura-e-historial.md` siguiendo `docs/design/sistema-de-diseno.md` (Paleta A "Azul Orinoco + Oro", `D-16`), la estructura compartida de `docs/design/pantallas/reportes-pasaporte-y-rutas.md` (`REP-01`…`REP-03`) y los ítems ya previstos en `ShellComponent` (`/reportes/cobertura-territorial`, `/reportes/cobertura-ra`)
- **Responsable(s):** Freddy Fernández *(consultas de solo lectura sobre tablas de Diego Mirabal, Gabriel Bracho y Freddy Fernández)*

---

## 1. Objetivo y Alcance

### En alcance
Implementar los tres reportes analíticos asignados a Freddy Fernández (`docs/RutasVenezuela_Grupo6.pdf`, §2.5, págs. 17–18) de forma nativa en la interfaz Angular con exportación directa a PDF en cliente (`D-23`, `D-30`), alimentados por endpoints agregados de solo lectura extendiendo `ReportesModule` (`/api/reportes`):

1. **`[REP-04]` Cobertura Territorial del Catálogo Patrimonial:**
   - **Propósito de negocio:** Detectar las parroquias y los municipios sin hitos registrados para priorizar la ampliación del catálogo patrimonial.
   - **Alcance de datos:** Jerarquía `estado → municipio → parroquia` mediante `LEFT JOIN hito`, contabilizando hitos por estado operativo (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`), priorizando primero las parroquias sin hitos (`totalHitos = 0`), y entregando totales agregados por municipio, por estado y globales (incluyendo total de parroquias sin hitos y porcentaje de cobertura parroquial).
   - **Filtros en servidor:** `idEstado`, `idMunicipio`, `estadoOperativo`, `soloSinHitos` (opcional) y `competencia` (`'mia' | 'todas'`, aplicable si `ente_publico` recibe acceso bajo `D-20`).

2. **`[REP-05]` Cobertura de Realidad Aumentada de los Hitos:**
   - **Propósito de negocio:** Identificar los hitos (especialmente los disponibles) que aún no tienen puntos de anclaje geoespaciales configurados para priorizar la carga de recursos 3D.
   - **Alcance de datos:** Catálogo de hitos cruzado con `punto_geoespacial` (`LEFT JOIN`), agrupado/ordenado por municipio con los hitos sin puntos de anclaje primero (`cantidadPuntosAnclaje = 0`), incluyendo categorías temáticas, estado operativo, conteo de anclajes, lista de códigos de recursos 3D (`recurso_tridimensional`) y resumen por municipio (hitos con RA, sin RA y `%` de cobertura RA).
   - **Filtros en servidor:** `idEstado`, `idMunicipio`, `categoria`, `estadoOperativo`, `soloSinAnclajes` (opcional) y `competencia` (`'mia' | 'todas'`, aplicable si `ente_publico` recibe acceso bajo `D-20`).

3. **`[REP-06]` Historial del Visitante:**
   - **Propósito de negocio:** Permitir al visitante y al administrador revisar cronológicamente lo ya recorrido, sus gastos/credenciales y su actividad registrada para planificar nuevas visitas.
   - **Diferenciación explícita respecto a `[REP-01]` (Spec 14):**
     - `REP-01` (*Expediente del Visitante, Accesibilidad y Pasaporte*) se centra en la ficha médica/emergencia, accesibilidad, pasaporte gamificado (rango y medallas/logros) y bitácora 3D de sellos (`paso` con coordenadas lat/lon/elevación/altura).
     - `REP-06` (*Historial del Visitante*) ofrece la **bitácora cronológica y financiera mensual** del visitante: agrupa por mes (`YYYY-MM`, ordenado por fecha) los **recorridos de rutas** (`recorrido`), **visitas a hitos** (`paso`), **credenciales digitales** asociadas y **montos abonados** (`credencial_digital`, tanto de hitos como de experiencias promocionales `experiencia_turistica`), indicando si la ruta fue completada y si se emitió evaluación (`evaluacion_experiencia`), complementado con bloques de **credenciales**, **reseñas publicadas** y **reportes de incidencias generados** (`reporte_ruta` vía `visitante.id_perfil = reporte_ruta.id_perfil_genera`).
   - **Filtros en servidor:** período (`desde` / `hasta`, `YYYY-MM-DD`), `tipoRegistro` (opcional) e `idVisitante` (forzado a `req.usuario.id` cuando el rol es `visitante`; seleccionable si se habilita a `administrador`).

4. **Reutilización arquitectónica (`D-30`):**
   - Extender el módulo existente `ReportesModule` (`/api/reportes`) sin crear un módulo paralelo.
   - Reutilizar `PdfExportService` (`rutas-venezuela-frontend/src/app/core/services/pdf-export.service.ts`) sin duplicar configuración ni dependencias PDF.
   - Mantener tablas principales limpias y concisas (máximo 5–6 columnas, un dato claro por celda), trasladando información extensa (listados de códigos 3D/parámetros de anclaje, desgloses completos de parroquias, detalles de credenciales/reseñas/incidencias) a modales de detalle y a las tablas completas de la exportación PDF.

### Explícitamente fuera de alcance
- Reportes `REP-01`…`REP-03` (ya completados por Gabriel Bracho en `feature/14-reportes-pasaporte-y-rutas`) y `REP-07`…`REP-09` (pendientes de Diego Mirabal en `feature/15-reportes-infraestructura-y-liquidacion`).
- CRUD de `punto_geoespacial` (`REQ-05`…`REQ-07`, ya implementado por Diego Mirabal en `06-realidad-aumentada` bajo `/ra` y `/ra/puntos`); en `REP-05` solo se consulta en modo lectura.
- Cualquier modificación de `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` o scripts SQL de otros integrantes.

### Decisiones aprobadas (`D-35`)
1. **Matriz de permisos por rol (`REP-04`, `REP-05`, `REP-06`):** `REP-04` y `REP-05` accesibles para `administrador` (alcance global) y `ente_publico` (filtrado por competencia territorial `D-20` por defecto, `competencia=mia`); `REP-06` accesible para `visitante` (forzado a su propia sesión desde `MIS REPORTES`) y `administrador` (con selector de visitante desde `REPORTES`).
2. **Métricas, filtros y desglose exacto de `REP-04` y `REP-05`:** en `REP-04` el filtro `estadoOperativo` se aplica sobre el `LEFT JOIN hito` para conservar visibles parroquias con `0` hitos, se añade el filtro opcional `soloSinHitos` y se exponen resúmenes por estado y por municipio; en `REP-05` se añade el filtro opcional `soloSinAnclajes` y el resumen de `%` de cobertura RA por municipio.
3. **Alcance y bloques de `REP-06` frente a `REP-01`:** bitácora cronológica mensual unificada (`recorrido`, `paso`, `credencial_digital`, `evaluacion_experiencia`, monto abonado sin doble conteo) más pestañas/bloques complementarios de **Credenciales**, **Reseñas** e **Incidencias reportadas** (`reporte_ruta`).
4. **Organización interna dentro de `ReportesModule` y confirmación SQL:** extender `ReportesModule` (`/api/reportes`) mediante `ReportesCoberturaController` y `ReportesCoberturaService` propios sin modificar los archivos de `REP-01`…`REP-03`, con **cero cambios en `sql/`** (solo consultas `SELECT`).
5. **Rutas Angular, entradas en `ShellComponent` y presentación de tablas:** habilitar `/reportes/cobertura-territorial` y `/reportes/cobertura-ra`, incorporar `/reportes/historial-visitante` en `app.routes.ts` y `ShellComponent`, y mantener tablas principales limpias de 5–6 columnas + modal de detalle + exportación PDF completa vía `PdfExportService` (`D-30`).

---

## 2. Base de Datos y SQL Aplicable

### Tablas involucradas en solo lectura (`sql/create.sql`)

| Reporte | Tablas consultadas (`SELECT`) | Columnas clave |
| :--- | :--- | :--- |
| **`REP-04`** Cobertura Territorial | `estado`, `municipio`, `parroquia`, `hito`, `competencia` | `estado(id_estado, nombre_estado)`, `municipio(id_municipio, id_estado, nombre_municipio)`, `parroquia(id_parroquia, id_municipio, nombre_parroquia)`, `hito(id_hito, id_parroquia, nombre_hito, estado_operativo, libre_acceso)`, `competencia(id_ente_publico, id_municipio)` |
| **`REP-05`** Cobertura de RA | `estado`, `municipio`, `parroquia`, `hito`, `hito_categoria`, `punto_geoespacial`, `competencia` | `hito(id_hito, id_parroquia, nombre_hito, estado_operativo)`, `hito_categoria(id_hito, categoria)`, `punto_geoespacial(id_punto_geoespacial, id_hito, latitud, longitud, altitud_respecto_suelo, azimut, inclinacion, rotacion, radio_efectivo, escala_visualizacion, recurso_tridimensional)` |
| **`REP-06`** Historial del Visitante | `visitante`, `pasaporte_turistico`, `recorrido`, `paso`, `ruta_turistica`, `hito`, `parroquia`, `municipio`, `estado`, `credencial_digital`, `experiencia_turistica`, `evaluacion_experiencia`, `reporte_ruta`, `infraestructura_fisica` | `visitante(id_visitante, cedula_pasaporte, nombres, apellidos, id_perfil)`, `recorrido(id_recorrido, id_visitante, id_ruta_turistica, fecha_completado, completado)`, `paso(id_paso, id_visitante, id_hito, fecha_paso, hora_paso, validado)`, `credencial_digital(id_credencial_digital, codigo_credencial, fecha_credencial, hora_credencial, monto_abonado, cantidad_beneficiarios, estado_pase, id_visitante, id_hito, id_experiencia_turistica, fecha_hora_canje)`, `experiencia_turistica(id_experiencia_turistica, titulo, id_ruta_turistica)`, `evaluacion_experiencia(id_evaluacion_experiencia, codigo_resenia, calificacion, indice_seguridad, fecha_emision, estado_resenia, id_visitante, id_hito, id_ruta_turistica)`, `reporte_ruta(id_reporte_ruta, numero_reporte, fecha_deteccion, estado_operativo, nivel_severidad, id_perfil_genera, id_hito, id_infraestructura_fisica)` |

### Restricciones, Triggers y Seguridad Lógica (`GRANT`/`REVOKE`)
- **Sin triggers ni funciones nuevas:** los tres reportes ejecutan exclusivamente consultas `SELECT` parametrizadas vía `@Inject(DataSource)` (mismo patrón que `ReportesService` de Spec 14).
- **Seguridad ya cubierta en los scripts existentes:**
  - `sql/diego_mirabal_seguridad.sql`: `GRANT SELECT` sobre `estado`, `municipio`, `parroquia`, `punto_geoespacial`, `competencia`, `infraestructura_fisica` a `rv_administrador`, `rv_ente_publico`, `rv_visitante`, `rv_guia`, `rv_comercio`, `rv_app`.
  - `sql/gabriel_bracho_seguridad.sql`: `GRANT SELECT` sobre `hito`, `hito_categoria`, `ruta_turistica`, `credencial_digital`, `recorrido`, `paso`, `evaluacion_experiencia`, `pasaporte_turistico` a todos los roles, y `SELECT` sobre `visitante` a `rv_administrador`, `rv_ente_publico`, `rv_visitante`, `rv_app`.
  - `sql/freddy_fernandez_seguridad.sql`: `GRANT SELECT` sobre `experiencia_turistica`, `incluye`, `reporte_ruta` a todos los roles.
- **Cambios requeridos en `sql/`:** **Ninguno.** No se modifica `sql/create.sql`, `sql/alter.sql`, `sql/insert.sql` ni ningún script de triggers o seguridad.

---

## 3. Contrato de API (Backend NestJS — `ReportesModule`, `/api/reportes`)

Arquitectura MSC dentro de `rutas-venezuela-backend/src/modules/reportes/` (ESM con imports `.js`), protegido con `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)` y `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })`.

**Estructura aprobada dentro de `ReportesModule` (`D-35` #4):**
- `controllers/reportes-cobertura.controller.ts` (`@Controller('reportes')`)
- `services/reportes-cobertura.service.ts` (`ReportesCoberturaService`)
- `dto/reporte-cobertura.dto.ts`
- `models/reporte-cobertura.model.ts`
- Registrados en `reportes.module.ts` junto a los existentes `ReportesController` y `ReportesService` (cero cambios en la lógica de `REP-01`…`REP-03`).

---

### 3.1 `GET /api/reportes/cobertura-territorial` (`[REP-04]`)
- **Roles permitidos (`D-35` #1):** `administrador`, `ente_publico` *(en `ente_publico` con `competencia='mia'` por defecto, `D-20`)*.
- **Query Params (`ConsultarReporteCoberturaTerritorialDto`):**
  - `idEstado?`: entero `>= 1`
  - `idMunicipio?`: entero `>= 1`
  - `estadoOperativo?`: `'disponible' | 'en restauración' | 'clausurado temporalmente' | 'cerrado permanentemente'` *(aplicado al `LEFT JOIN hito` para conservar visibles las parroquias con 0 hitos en ese estado, `D-35` #2)*
  - `soloSinHitos?`: `'true' | 'false'` *(opcional, default `'false'`)*
  - `competencia?`: `'mia' | 'todas'` *(relevante para `ente_publico`; default `'mia'`)*
- **Agrupación y orden en servidor:** `estado ASC`, `municipio ASC`, parroquias sin hitos primero (`CASE WHEN total_hitos = 0 THEN 0 ELSE 1 END ASC`), `total_hitos ASC`, `parroquia ASC`.
- **Respuesta `200 OK` (`ReporteCoberturaTerritorialRespuesta`):**
  ```json
  {
    "generadoEn": "2026-12-05T15:00:00.000Z",
    "filtros": {
      "idEstado": null,
      "idMunicipio": null,
      "estadoOperativo": null,
      "soloSinHitos": false,
      "competencia": "todas"
    },
    "totales": {
      "totalEstados": 4,
      "totalMunicipios": 10,
      "totalParroquias": 24,
      "parroquiasSinHitos": 9,
      "municipiosSinHitos": 2,
      "porcentajeCoberturaParroquial": 63,
      "totalHitos": 35,
      "disponibles": 28,
      "enRestauracion": 4,
      "clausurados": 2,
      "cerrados": 1
    },
    "resumenEstados": [
      {
        "idEstado": 1,
        "estado": "Distrito Capital",
        "totalMunicipios": 1,
        "totalParroquias": 5,
        "parroquiasSinHitos": 1,
        "totalHitos": 12,
        "disponibles": 10,
        "enRestauracion": 1,
        "clausurados": 1,
        "cerrados": 0,
        "porcentajeCobertura": 80
      }
    ],
    "resumenMunicipios": [
      {
        "idEstado": 1,
        "estado": "Distrito Capital",
        "idMunicipio": 1,
        "municipio": "Libertador",
        "totalParroquias": 5,
        "parroquiasSinHitos": 1,
        "totalHitos": 12,
        "disponibles": 10,
        "enRestauracion": 1,
        "clausurados": 1,
        "cerrados": 0,
        "porcentajeCobertura": 80
      }
    ],
    "parroquias": [
      {
        "idEstado": 1,
        "estado": "Distrito Capital",
        "idMunicipio": 1,
        "municipio": "Libertador",
        "idParroquia": 5,
        "parroquia": "San Agustín",
        "sinHitos": true,
        "totalHitos": 0,
        "disponibles": 0,
        "enRestauracion": 0,
        "clausurados": 0,
        "cerrados": 0
      }
    ]
  }
  ```
- **Errores esperados:** `400` (query inválida), `401` (no autenticado), `403` (rol no autorizado).

---

### 3.2 `GET /api/reportes/cobertura-ra` (`[REP-05]`)
- **Roles permitidos (`D-35` #1):** `administrador`, `ente_publico` *(en `ente_publico` con `competencia='mia'` por defecto, `D-20`)*.
- **Query Params (`ConsultarReporteCoberturaRaDto`):**
  - `idEstado?`: entero `>= 1`
  - `idMunicipio?`: entero `>= 1`
  - `categoria?`: texto normalizado `.trim().toLowerCase()`
  - `estadoOperativo?`: `'disponible' | 'en restauración' | 'clausurado temporalmente' | 'cerrado permanentemente'`
  - `soloSinAnclajes?`: `'true' | 'false'` *(opcional, default `'false'`)*
  - `competencia?`: `'mia' | 'todas'` *(relevante para `ente_publico`; default `'mia'`)*
- **Agrupación y orden en servidor:** `estado ASC`, `municipio ASC`, hitos sin puntos de anclaje primero (`CASE WHEN cantidad_puntos_ra = 0 THEN 0 ELSE 1 END ASC`), `cantidad_puntos_ra ASC`, `nombre_hito ASC`.
- **Respuesta `200 OK` (`ReporteCoberturaRaRespuesta`):**
  ```json
  {
    "generadoEn": "2026-12-05T15:00:00.000Z",
    "filtros": {
      "idEstado": null,
      "idMunicipio": null,
      "categoria": null,
      "estadoOperativo": null,
      "soloSinAnclajes": false,
      "competencia": "todas"
    },
    "totales": {
      "totalHitos": 20,
      "hitosConRa": 8,
      "hitosSinRa": 12,
      "hitosDisponiblesSinRa": 10,
      "totalPuntosAnclaje": 14,
      "porcentajeCoberturaRa": 40
    },
    "resumenMunicipios": [
      {
        "idEstado": 1,
        "estado": "Distrito Capital",
        "idMunicipio": 1,
        "municipio": "Libertador",
        "totalHitos": 8,
        "hitosConRa": 5,
        "hitosSinRa": 3,
        "totalPuntosAnclaje": 9,
        "porcentajeCoberturaRa": 63
      }
    ],
    "hitos": [
      {
        "idHito": 12,
        "nombreHito": "Casa Natal del Libertador",
        "idEstado": 1,
        "estado": "Distrito Capital",
        "idMunicipio": 1,
        "municipio": "Libertador",
        "parroquia": "Catedral",
        "categorias": ["histórico", "museo"],
        "estadoOperativo": "disponible",
        "tieneRa": false,
        "cantidadPuntosAnclaje": 0,
        "codigosRecursos3d": [],
        "puntosAnclaje": []
      }
    ]
  }
  ```
  *Nota:* Cada elemento de `puntosAnclaje[]` (para el modal **Ver detalle**) incluye `{ idPunto, recursoTridimensional, latitud, longitud, altitudRespectoSuelo, azimut, inclinacion, rotacion, radioEfectivo, escalaVisualizacion }`.
- **Errores esperados:** `400`, `401`, `403`.

---

### 3.3 `GET /api/reportes/historial-visitante` (`[REP-06]`)
- **Roles permitidos (`D-35` #1):** `visitante` (siempre forzado a `req.usuario.id`) y `administrador` (con `idVisitante?`, tomando el primer visitante si no se indica, mismo patrón que `REP-01`).
- **Query Params (`ConsultarReporteHistorialVisitanteDto`):**
  - `idVisitante?`: entero `>= 1` *(ignorado si el rol es `visitante`)*
  - `desde?`: fecha `YYYY-MM-DD`
  - `hasta?`: fecha `YYYY-MM-DD`
  - `tipoRegistro?`: `'todos' | 'recorrido' | 'visita' | 'credencial'` *(opcional, default `'todos'`)*
- **Lógica de agregación y diferenciación frente a `REP-01`:**
  - Resuelve el visitante y su `id_perfil` + `codigo_pasaporte`.
  - Consolida la bitácora mensual (`meses[]`, ordenados por mes descendente y registros ordenados por fecha descendente) cruzando:
    1. **Recorridos de rutas (`recorrido` + `ruta_turistica`):** fecha de completado (o último paso en hitos de la ruta si sigue en curso), si `completado = true/false`, si existe reseña en `evaluacion_experiencia` sobre esa ruta, credencial asociada (vía `experiencia_turistica.id_ruta_turistica = ruta_turistica.id_ruta_turistica`) y monto abonado.
    2. **Visitas presenciales a hitos (`paso` + `hito`):** fecha y hora de paso (`validado = TRUE`), si existe reseña en `evaluacion_experiencia` sobre ese hito, credencial asociada (`credencial_digital.id_hito = paso.id_hito` en la fecha o más cercana del visitante) y monto abonado.
    3. **Credenciales digitales independientes (`credencial_digital` sin `paso` coincidente en la misma fecha):** código de credencial, hito o experiencia promocional, estado del pase (`emitido`, `canjeado`, `cancelado`, `vencido`), cantidad de beneficiarios y monto abonado.
  - **Bloques complementarios (`D-35` #3):**
    - `credenciales[]`: resumen de credenciales digitales del período (incluyendo experiencias promocionales).
    - `resenas[]`: evaluaciones emitidas en el período (`codigoResenia`, destino hito/ruta, calificación, índice de seguridad, estado de moderación).
    - `incidenciasReportadas[]`: reportes de incidencias generados por el visitante en `reporte_ruta` (`id_perfil_genera = visitante.id_perfil`) durante el período.
  - **Evitar doble conteo financiero:** `totales.montoTotalAbonado` se calcula directamente como `SUM(monto_abonado)` sobre `credencial_digital` del visitante en el período excluyendo `'cancelado'`, garantizando exactitud contable.
- **Respuesta `200 OK` (`ReporteHistorialVisitanteRespuesta`):**
  ```json
  {
    "generadoEn": "2026-12-05T15:00:00.000Z",
    "filtros": {
      "idVisitante": 1,
      "desde": "2026-01-01",
      "hasta": "2026-12-31",
      "tipoRegistro": "todos"
    },
    "visitante": {
      "id": 1,
      "cedulaPasaporte": "V-27561556",
      "nombreCompleto": "María Fernanda Rojas",
      "codigoPasaporte": "RV-P-004127",
      "estadoCuenta": "activo"
    },
    "totales": {
      "rutasCompletadas": 2,
      "rutasEnCurso": 1,
      "hitosVisitados": 14,
      "credencialesEmitidas": 5,
      "credencialesCanjeadas": 4,
      "evaluacionesEmitidas": 6,
      "incidenciasReportadas": 2,
      "montoTotalAbonado": 1850.00
    },
    "meses": [
      {
        "claveMes": "2026-10",
        "etiquetaMes": "Octubre 2026",
        "rutasCompletadas": 1,
        "hitosVisitados": 4,
        "montoAbonado": 750.00,
        "registros": [
          {
            "idRegistro": "paso-101",
            "fecha": "2026-10-18",
            "tipo": "hito",
            "nombreDestino": "Panteón Nacional",
            "ubicacion": "Altagracia, Libertador (Distrito Capital)",
            "rutaCompletada": null,
            "evaluacionEmitida": true,
            "codigoResenia": "RES-00012",
            "calificacion": 5,
            "codigoCredencial": "RV-4HT10",
            "estadoPase": "canjeado",
            "cantidadBeneficiarios": 2,
            "montoAbonado": 300.00
          }
        ]
      }
    ],
    "credenciales": [],
    "resenas": [],
    "incidenciasReportadas": []
  }
  ```
- **Errores esperados:** `400`, `401`, `403`, `404` (visitante no encontrado).

---

## 4. Especificación de Frontend (Angular + Tailwind + `PdfExportService`)

### Rutas Angular (`rutas-venezuela-frontend/src/app/app.routes.ts`, lazy-loaded bajo `ShellComponent`)
- `/reportes/cobertura-territorial` (`rolGuard`: `['administrador', 'ente_publico']`) → `CoberturaTerritorialReportePageComponent`
- `/reportes/cobertura-ra` (`rolGuard`: `['administrador', 'ente_publico']`) → `CoberturaRaReportePageComponent`
- `/reportes/historial-visitante` (`rolGuard`: `['visitante', 'administrador']`) → `HistorialVisitanteReportePageComponent`

### Entradas en `ShellComponent` (`shell.component.ts`)
- En sección `REPORTES`:
  - Habilitar `Cobertura territorial` (`/reportes/cobertura-territorial`, icono `analytics`, quitando `deshabilitado: true`, `roles: ['administrador', 'ente_publico']`).
  - Habilitar `Cobertura de RA` (`/reportes/cobertura-ra`, icono `radar`, quitando `deshabilitado: true`, `roles: ['administrador', 'ente_publico']`).
  - Añadir `Historial visitante` (`/reportes/historial-visitante`, icono `history`, `roles: ['administrador']`).
- En sección `MIS REPORTES` (`roles: ['visitante']`):
  - Añadir `Mi historial` (`/reportes/historial-visitante`, icono `history`).

### Principios de UI y tablas limpias (máx. 5–6 columnas, 1 dato claro por celda)
Todas las vistas siguen `docs/design/sistema-de-diseno.md` (`D-16`) y `docs/design/pantallas/reportes-pasaporte-y-rutas.md`: cabecera con código `REP-0X` + fecha de emisión + botón primario **Exportar PDF** (`PdfExportService`, `D-30`), barra de filtros en servidor con botón **Limpiar**, grilla de 4 tarjetas KPI, tabla principal concisa y modal **Ver detalle** para el resto de atributos:

1. **`REP-04` Cobertura Territorial (`/reportes/cobertura-territorial`):**
   - **Filtros:** Estado, Municipio (cascada), Estado operativo, checkbox `Solo parroquias sin hitos` y (si `ente_publico`) checkbox `Solo mi competencia`.
   - **KPIs (4):** Parroquias totales, Parroquias sin hitos (alerta visual si `> 0`), `%` Cobertura parroquial, Total de hitos.
   - **Pestañas / bloques:** `Por parroquia` (default) y `Resumen por municipio y estado`.
   - **Tabla principal (`Por parroquia`, 6 columnas limpias):** `Parroquia` | `Municipio` | `Estado` | `Disponibles` | `Total hitos` | `Acciones` (`Ver detalle` → modal con desglose completo de los 4 estados operativos y subtotales del municipio/estado).
   - **Exportación PDF (`PdfExportService`, landscape):** KPIs + Tabla 1: Resumen por estado y municipio + Tabla 2: Detalle por parroquia con las 4 columnas de estado operativo (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`) y total.

2. **`REP-05` Cobertura de RA (`/reportes/cobertura-ra`):**
   - **Filtros:** Estado, Municipio (cascada), Categoría, Estado operativo, checkbox `Solo sin anclajes RA` y (si `ente_publico`) checkbox `Solo mi competencia`.
   - **KPIs (4):** Total hitos, Con anclajes RA, Sin anclajes RA, `%` Cobertura RA.
   - **Pestañas / bloques:** `Por hito` (default) y `Cobertura por municipio`.
   - **Tabla principal (`Por hito`, 5 columnas limpias):** `Hito` | `Ubicación` (municipio/parroquia) | `Estado operativo` | `Anclajes RA` (conteo + badge) | `Acciones` (`Ver detalle` → modal con categorías completas y ficha técnica de cada `punto_geoespacial`: código de recurso 3D, coordenadas, orientación, radio y escala, más acceso rápido a `/ra/puntos` para `administrador`).
   - **Exportación PDF (`PdfExportService`, landscape):** KPIs + Tabla 1: Resumen de cobertura RA por municipio (`%`) + Tabla 2: Detalle de hitos con estado, municipio, parroquia, categorías, estado operativo, cantidad de anclajes y códigos de recursos 3D.

3. **`REP-06` Historial del Visitante (`/reportes/historial-visitante`):**
   - **Filtros:** Selector de visitante (solo `administrador`, si aplica), rango `Desde` / `Hasta` y tipo de actividad.
   - **KPIs (4):** Rutas completadas, Hitos visitados, Evaluaciones emitidas (o Credenciales), Monto total abonado (`Bs.`).
   - **Bloque principal agrupado por mes (`YYYY-MM`):** Encabezado mensual con subtotales (`rutas completadas`, `hitos visitados`, `monto abonado`) y tabla limpia de **6 columnas**: `Fecha` | `Ruta o hito` | `Estado / Completada` | `Evaluación` | `Monto` | `Acciones` (`Ver detalle` → modal con código de credencial, estado del pase, beneficiarios, código/calificación de reseña y ubicación).
   - **Bloques/pestañas complementarias (`D-35` #3):** `Credenciales`, `Reseñas` e `Incidencias reportadas`, cada una con tabla limpia ≤ 5–6 columnas.
   - **Exportación PDF (`PdfExportService`, landscape):** Ficha resumen del visitante + KPIs + Tablas mensuales con todas las columnas del PDF (fecha, ruta/hito, completada, evaluación emitida, credencial asociada, monto abonado) y subtotales por mes + tablas de credenciales, reseñas e incidencias.

### Estados obligatorios en las 3 vistas
- Carga (skeletons / botón PDF deshabilitado), vacío (mensaje contextual), error (`role="alert"` con botón **Reintentar**) y sin permisos (`rolGuard` + manejo de `403`).

---

## 5. Criterios de Aceptación y Pruebas (AI-TDD)

- [x] **CA-01 (`REP-04`):** `GET /api/reportes/cobertura-territorial` incluye parroquias con `0` hitos priorizadas al inicio dentro de cada estado/municipio, contabiliza los 4 estados operativos y entrega subtotales por municipio y estado + totales globales, respetando `competencia` si aplica a `ente_publico`.
- [x] **CA-02 (`REP-05`):** `GET /api/reportes/cobertura-ra` lista hitos ordenados por municipio colocando primero los que tienen `0` puntos geoespaciales, devuelve códigos de recursos 3D, detalle de anclajes y porcentaje de cobertura RA por municipio y global.
- [x] **CA-03 (`REP-06`):** `GET /api/reportes/historial-visitante` filtra por período (`desde`/`hasta`), agrupa por mes ordenado por fecha, fuerza `req.usuario.id` para el rol `visitante` (nunca expone datos de otro visitante), calcula totales exactos sin doble conteo de `monto_abonado` y cubre los bloques aprobados en `D-35`.
- [x] **CA-04 (Seguridad y SQL):** Los 3 endpoints aplican `AuthBasicaGuard` + `RolesGuard` + `@Roles(...)` según la matriz aprobada en `D-35` y no modifican ningún archivo en `sql/`.
- [x] **CA-05 (UI y PDF):** Las 3 pantallas renderizan tablas principales limpias (≤ 6 columnas), modal de detalle para datos extensos, estados de carga/vacío/error y descarga directa de `.pdf` vía `PdfExportService` (`D-30`).
- [x] **CA-06 (Integración `ShellComponent`):** Las rutas `/reportes/cobertura-territorial`, `/reportes/cobertura-ra` y `/reportes/historial-visitante` quedan registradas en `app.routes.ts` y habilitadas en el menú lateral para los roles aprobados.
- [x] **CA-07 (Calidad):** `npm run build`, `npm run lint` y `npm test` pasan sin errores en `rutas-venezuela-backend` (`41` archivos / `236` pruebas) y `rutas-venezuela-frontend` (`41` archivos / `93` pruebas).

---

## 6. Desglose de Tareas (Orquestador → Workers)

0. [x] **Aprobación de spec y registro de `D-35`:** consultar al usuario las 5 decisiones abiertas, ajustar esta spec si corresponde y registrar `D-35` en `docs/decisiones.md`.
1. [x] **Diseño UI/UX (`uiux-designer`):** redactar `docs/design/pantallas/reportes-cobertura-e-historial.md` alineado con `sistema-de-diseno.md` y `reportes-pasaporte-y-rutas.md`.
2. [x] **BD/SQL:** sin cambios en `sql/`; verificar únicamente las consultas `SELECT` contra el esquema vigente en `sql/create.sql` y privilegios ya concedidos.
3. [x] **Backend (`backend-dev`):** implementar endpoints `REP-04`, `REP-05` y `REP-06` dentro de `ReportesModule`, DTOs, modelos y pruebas unitarias Vitest (controlador + servicio).
4. [x] **Frontend (`frontend-dev`):** implementar las 3 vistas en `features/reportes/`, servicio/modelos HTTP, integración con `PdfExportService`, rutas en `app.routes.ts`, actualización de `ShellComponent` y pruebas unitarias Vitest.
5. [x] **Revisión (`Orquestador` + `docs-reviewer`):** revisar todos los diffs, ejecutar `build`, `lint` y `test` en backend y frontend, y actualizar `docs/trazabilidad.md` y `docs/pendientes-por-feature.md`.
