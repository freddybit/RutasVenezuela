# Red vial y transporte

Alcance aprobado para Diego Mirabal en la rama `feature/diego-09-red-vial-y-transporte`. El bloque A cubre REQ-10.

## Datos y reglas

Una vía tiene código único, uno de los seis tipos del DDL, estado operativo, terreno opcional, desnivel opcional en metros y al menos un modo. Las escrituras de la vía y sus modos se confirman juntas. RR-21 verifica los modos al confirmar la transacción. RR-25 pasa las paradas activas a mantenimiento cuando la vía entra en cierre total. El administrador reactiva las paradas después de la reapertura.

La ficha consulta las rutas de `se_despliega` y obtiene el municipio desde cada ruta. Las asociaciones se gestionan en el recorrido. El bloque A solo las lee.

## Contrato HTTP

| Método y recurso bajo /api | Acceso | Resultado |
|---|---|---|
| GET /vias | Sesión activa | Página con data y meta. Acepta page, limit, sortBy, order, q, tipo, estado, modo, ruta y municipio. |
| GET /vias/catalogo | Sesión activa | Rutas asociadas a alguna vía con municipio para los filtros. |
| GET /vias/:id | Sesión activa | Vía, modos y rutas con sus municipios. |
| POST /vias | Administrador | Crea en una transacción. Requiere codigo, tipo y modos. estado vale abierta por defecto. |
| PATCH /vias/:id | Administrador | Modifica los campos enviados. terreno y desnivel aceptan null. Si se envía modos, sustituye la selección completa. |
| DELETE /vias/:id | Administrador | Elimina la vía si sus dependencias lo permiten. |

## Pantalla y criterios de aceptación

- En /vias, los cinco roles consultan la tabla y la ficha. Solo el administrador ve las acciones de alta, edición y eliminación.
- El servidor combina filtros y búsqueda por código o terreno, pagina y ordena por código, tipo, estado, terreno o desnivel. El ID deshace empates.
- Un código repetido devuelve 409. Una vía referenciada devuelve 409 al intentar eliminarla. Un modo inválido o una lista vacía devuelve 400.
- En una base de prueba con los datos del proyecto, cerrar AV-URDANETA-CCS cambia Capitolio y La Hoyada a mantenimiento. Reabrir conserva ese estado.


## Bloque B · Paradas y equipamiento (REQ-11 y REQ-12)

La ruta Angular /paradas permite consultar una ficha de inventario y filtrar la tabla por texto, modalidad, estado, vía, accesibilidad y equipamiento. Todos los roles autenticados leen y el administrador gestiona las paradas. La ficha incluye horarios oficiales, rutas y orden del itinerario, hitos cercanos y ubicación decimal. La auditoría muestra el inventario actual.

El recurso /api/paradas ofrece GET paginado, GET /:id, POST, PATCH /:id y DELETE /:id. GET /catalogo devuelve vías y horarios para seleccionar. Las escrituras guardan ubicación, parada, equipamiento y horarios en una transacción. Las altas y reasignaciones requieren una vía sin cierre total. La actualización conserva las dependencias de rutas e hitos y el borrado respeta las claves foráneas.

Contrato de datos: codigo, nombre, modalidad, estado, tarifa, accesibilidad, frecuencia, capacidad, viaId, latitud, longitud, elevacion, altura, equipamiento (textos) y horarios (IDs). La lista devuelve data y meta; cada fila incluye id, codigo, nombre, modalidad, estado, viaId, via (código), accesibilidad y tarifa. El detalle añade todos los campos del formulario, rutas (nombre, orden) e hitos (nombres). El catálogo devuelve vias (id, codigo, estado) y horarios (id, dia, apertura, cierre). Los filtros usan q, modalidad, estado, viaId, accesibilidad (búsqueda textual), equipamiento (tipo), page, limit, sortBy y order. Columnas ordenables: codigo, nombre, modalidad, estado, via, accesibilidad y tarifa.

## Bloque C · Localización de nodos seguros (REQ-28)

Desde /paradas cada rol autenticado puede seleccionar una ruta y actualizar la consulta. GET /api/red-vial/rutas/:idRuta/nodos-seguros devuelve un arreglo de objetos con id, orden, codigo, nombre, modalidad y via, ordenado por usa.orden_parada. Una ruta existente sin candidatos devuelve un arreglo vacío. Una ruta inexistente devuelve 404. Solo participan paradas activas asociadas por usa, cuya vía física admite el paso y carece de reportes en estado activo. Una incidencia de un hito o de otra vía no afecta al resultado. La resolución del último reporte hace reaparecer una parada todavía activa. Tras un cierre total, RR-25 requiere reactivación administrativa al reabrir. La consulta no cambia estados operativos.

### Prueba de aceptación en una copia de la base de demostración

1. En Paradas de transporte, elegir «Ruta de la Montaña Caraqueña». La vía SEN-SABAS-NIEVES tiene cierre parcial y dos reportes activos. Maripérez queda excluida.
2. En Incidencias, entrar como INPARQUES y confirmar el cierre del reporte 0003. Volver a Paradas y pulsar «Actualizar consulta». Maripérez sigue excluida por el reporte 0004.
3. Cerrar el reporte 0004 y repetir la consulta. Debe aparecer TEL-MARIPEREZ en la posición 1, incluso con el cierre parcial.
4. Elegir «Ruta Bolivariana del Centro Histórico» y comprobar que figura MET-CAPITOLIO. Como administrador, editar AV-URDANETA-CCS en Vías y guardar el estado «cierre total». Actualizar la consulta y verificar que desaparece Capitolio.
5. Reabrir la vía y consultar de nuevo. El trigger RR-25 conserva Capitolio y La Hoyada en mantenimiento. En Paradas, editar solo Capitolio, elegir «activa» y guardar. Capitolio reaparece en la ruta y La Hoyada sigue en mantenimiento.

Para repetir el recorrido desde su estado inicial se necesita una copia de los datos de demostración anterior al cierre de los reportes. El módulo de incidencias conserva el cierre para auditoría.
