# 06. Realidad aumentada

Aprobada por Diego Mirabal el 4 de diciembre de 2026. Base develop en 77e44ed. Rama feature/diego-06-realidad-aumentada. Cubre REQ-05 a REQ-07 y la consulta de HU-ID-03.

## Alcance y datos

Un administrador gestiona anclajes de hitos existentes. Cualquier rol con sesión puede simular un origen y recuperar los recursos activos por distancia. Cada anclaje tiene una referencia de hasta 255 caracteres. El simulador muestra el código o ruta y permite abrir hipervínculos HTTP(S) válidos. Los datos iniciales incluyen referencias GLB. La disponibilidad de los archivos multimedia es independiente del CRUD.

Usar punto_geoespacial, hito y ubicacion_geografica. Conservar PK, secuencia, FK al hito y unicidad de (id_hito, latitud, longitud, altitud_respecto_suelo). El SQL de Diego ya incluye los permisos sobre tabla y secuencia. Los CHECK aplican RR-14. No se requiere migración ni trigger nuevo.

## Consulta y referencia vertical

El origen expresa latitud y longitud en grados y elevación en metros sobre el nivel del mar. Adoptar la elevación de la ubicación geográfica del hito como aproximación del suelo en el anclaje. Altura absoluta del punto = elevacion_sobre_nivel_mar + altitud_respecto_suelo. En PostgreSQL, convertir los ángulos a radianes, calcular a = sin²(Δφ/2) + cos(φ1) cos(φ2) sin²(Δλ/2), acotar a entre 0 y 1 y calcular horizontal = 2 × 6371000 × asin(sqrt(a)). La distancia final en metros es sqrt(horizontal² + (elevación del origen − altura absoluta del punto)²). Incluir cuando distancia <= radio_efectivo sin redondear y ordenar por distancia, luego ID. Sin tipos espaciales.

## Contrato de API

Bajo /api/ra, aplicar AuthBasicaGuard y RolesGuard de D-21.

| Método y recurso | Autorización | Uso |
| --- | --- | --- |
| GET /puntos | Administrador | page, limit, sortBy, order, idHito, recurso, radioMin y radioMax. Respuesta data y meta según el contrato compartido. |
| GET /puntos/:id | Administrador | Detalle para editar. |
| POST /puntos | Administrador | Crear y devolver el punto (201). |
| PATCH /puntos/:id | Administrador | Modificar los campos enviados y devolver el punto. |
| DELETE /puntos/:id | Administrador | Eliminar tras confirmación en UI (204). |
| GET /proximidad | Todos los roles autenticados | Parámetros obligatorios latitud, longitud y elevacion. Devolver puntos con ID, hito, referencia, posición, orientación, escala, radio y distancia en metros. Cero coincidencias produce una colección vacía. |

Para altas se requieren idHito, latitud, longitud, altitudRespectoSuelo, azimut, inclinacion, rotacion, radioEfectivo, escalaVisualizacion y recursoTridimensional. Validar números finitos, precisión y escala según create.sql; latitud de −90 a 90 y longitud de −180 a 180 (hasta seis decimales), altitud y radio con dos, ángulos y escala con tres. Azimut y rotación en [0,360), inclinación en [-90,90], radio y escala positivos. Validar referencia no vacía. Rechazar exceso de precisión antes de persistir. Validar intervalo de filtros. Parametrizar valores, permitir únicamente columnas de orden conocidas y usar ID como desempate. Errores previstos 400 por datos inválidos, 401 por ausencia de sesión, 403 por rol, 404 por punto o hito inexistente y 409 por clave de anclaje duplicada.

## Pantallas e integración

/ra ofrece el simulador a todos los roles autenticados. /ra/puntos presenta la gestión administrativa y el formulario reutilizable de alta y edición. Usar DataTableComponent, estilos Tailwind, paginación y orden del servidor. Los filtros se combinan y reinician la página. Reutilizar el servicio de hitos para el selector y leerCoordenada para texto con coma o punto. Aplicar la precisión propia de cada campo. Incluir estados de carga, vacío, error y confirmación de borrado. Registrar módulo, rutas y menú en los puntos de integración existentes.

## Archivos para la defensa

| Archivo dentro del módulo de NestJS | Responsabilidad |
| --- | --- |
| `realidad-aumentada.module.ts` | Registra el controlador y el servicio en NestJS. |
| `controllers/realidad-aumentada.controller.ts` | Publica el CRUD y la consulta, aplica los guards existentes y restringe las operaciones de gestión al administrador. |
| `dto/punto-anclaje.dto.ts` | Valida los campos de alta, edición y filtros, y define las columnas permitidas para ordenar. |
| `dto/consulta-proximidad.dto.ts` | Define las coordenadas de origen y la respuesta de puntos cercanos. |
| `services/realidad-aumentada.service.ts` | Ejecuta las consultas con parámetros. La BD compara el radio de cada punto con su distancia al origen. La consulta de listado usa un orden estable y una misma instantánea para los registros y el total. |
| `dto/punto-anclaje.dto.spec.ts` | Comprueba límites, precisión y validación parcial del DTO. |

| Archivo dentro de la feature Angular | Responsabilidad |
| --- | --- |
| `models/realidad-aumentada.model.ts` | Representa los datos que intercambia la API y valida la precisión antes de convertir la entrada decimal con la utilidad de hitos. |
| `services/realidad-aumentada.service.ts` | Envía las solicitudes HTTP al backend y construye los parámetros de filtrado y orden. |
| `ra-proximidad.page.ts` y `.html` | Recogen el origen y muestran hito, distancia, radio y referencia. Los enlaces HTTP(S) se pueden abrir. |
| `ra-puntos.page.ts` y `.html` | Controlan la tabla, el catálogo de hitos, el estado de los filtros y las operaciones de gestión. |
| `components/punto-form.component.ts` y `.html` | Comparten el formulario de creación y edición. Validan los valores antes de emitir los datos. |
| `components/punto-acciones.component.ts` | Dispara las acciones de editar o eliminar la fila seleccionada. |
| `ra-proximidad.page.spec.ts` y `ra-puntos.page.spec.ts` | Prueban los formularios y el envío de consultas de tabla y proximidad. |

## Prueba guiada con los datos de insert.sql

1. Inicia sesión como visitante. En **General → Realidad aumentada**, introduce latitud `10,50621`, longitud `-66,91469` y elevación `901,50`. Pulsa **Consultar recursos cercanos**. El punto 1 de Plaza Bolívar de Caracas debe aparecer a 0 m.
2. Conserva las coordenadas. Con elevación `916,50` el punto 1 aparece a 15 m. Con `916,51` la lista queda vacía.
3. Prueba el Teatro Teresa Carreño con latitud `10,50071`, longitud `-66,89759` y elevación `881,50`. Deben aparecer el punto 4 a 0 m y el punto 5 a 15,73 m, cuyos radios son 15 m y 20 m respectivamente.
4. Como administrador, abre **Gestionar puntos de anclaje**. Selecciona Teatro Teresa Carreño y pulsa **Aplicar filtros**. Alterna el orden de la columna **Radio (m)** y comprueba que se invierte el orden de los puntos 4 y 5. Escribe `detalle` en el buscador. Solo debe quedar el punto 5. Limpia los filtros y cambia de página para recorrer los 25 registros.
5. Con **Nuevo punto** selecciona Plaza Bolívar de Caracas. Usa latitud `10,50620`, longitud `-66,91468`, altitud `1,50`, azimut `0`, inclinación `-90`, rotación `359,999`, radio `10`, escala `1,250` y referencia `prueba-ra.mp3`. Guarda y busca esa referencia. Edita el radio a `17,25`. Un intento con radio cero debe mostrar un error. Elimina únicamente el punto que acabas de crear.
6. Con sesión de visitante, la gestión está restringida tanto en la pantalla como en la API. Las solicitudes administrativas con el rol visitante devuelven 403 y las solicitudes sin sesión devuelven 401 según el mecanismo de demo D-21.
