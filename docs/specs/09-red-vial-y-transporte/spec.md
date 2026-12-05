# Red vial y transporte · Bloque A

Alcance aprobado para Diego Mirabal en la rama `feature/diego-09-red-vial-y-transporte`. Este bloque cubre REQ-10.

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

Los bloques B (paradas y equipamiento) y C (consulta REQ-28) se desarrollan en etapas posteriores.
