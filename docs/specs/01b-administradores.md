# 01b · Gestión de cuentas de administradores

Contrato aprobado por Diego Mirabal para la rama `feature/diego-01b-administradores`. Responsable del módulo: Diego Mirabal. Requisitos VA-03 y REQ-33. La primera entrega muestra M-01 a M-04 en las páginas 21 a 24.

## Alcance

Una persona con sesión de administrador puede buscar y consultar cuentas administrativas, registrar otra cuenta, editar los datos permitidos y eliminar otra cuenta previa confirmación. La ruta Angular es `/administradores` en la sección Seguridad. Se reutilizan el menú, las guardas de sesión y rol, la tabla compartida y los estilos actuales.

## Contrato aprobado

Las respuestas públicas de una cuenta contienen id, cedulaPasaporte, nombre, apellido y correo. Los cinco endpoints aplican las guardas de autenticación y rol administrador.

| Método y ruta | Entrada y resultado |
| --- | --- |
| GET /api/administradores | page, limit, sortBy, order y q. Filtros parciales combinables cedulaPasaporte, nombre, apellido y correo además de q. Las comparaciones ignoran mayúsculas. Devuelve data y meta según PaginacionDto. Orden secundario estable por id. |
| GET /api/administradores/:id | Devuelve la ficha pública. |
| POST /api/administradores | Recibe cedulaPasaporte, nombre, apellido, correo y contrasena. Devuelve la ficha creada (201). |
| PATCH /api/administradores/:id | Admite nombre, apellido, correo y contrasena opcional. Rechaza cambios de documento. Devuelve la ficha actualizada. |
| DELETE /api/administradores/:id | Toma el ejecutor de la sesión, llama al procedimiento con ambos identificadores y devuelve confirmación. |

Se aplican los límites de administrador en create.sql (20 caracteres para documento, 50 por nombre o apellido y 150 para correo). La confirmación de contraseña se compara en el formulario. Las operaciones de escritura usan fn_registrar_administrador, sp_actualizar_administrador y sp_eliminar_administrador sobre administrador y perfil. Se mantienen las comprobaciones de PostgreSQL, incluyendo RR-69 y el bloqueo de autoeliminación. Errores previstos: 400 datos inválidos, 401 sesión ausente, 403 rol incorrecto, 404 cuenta inexistente y 409 conflicto de registro o baja.

El alta compara el documento con RTN, licencia y RIF de actores ya registrados mediante consultas en el módulo. RR-69 sigue siendo la regla de base de datos para visitantes y administradores. Los identificadores institucionales permiten detectar coincidencias literales; el esquema no almacena una cédula personal en esas tablas. Un conflicto de referencia en la baja conserva la cuenta y su perfil.

## Criterios de aceptación

1. M-01 permite buscar, ordenar y paginar desde el servidor, con estados de carga, error y lista vacía.
2. M-02 rechaza datos incompletos y contraseñas distintas. Tras registrar, el listado permite encontrar la cuenta.
3. M-03 conserva el documento y la contraseña anterior si se omite la nueva. Al volver a abrir la ficha se ven los cambios guardados.
4. M-04 exige escribir el documento para confirmar la baja ajena. Cancelar conserva la cuenta. La autoeliminación muestra el diálogo informativo y se rechaza también en la API.
5. Una sesión de ente público queda fuera del menú y recibe 403 al consultar la API. Ninguna respuesta incluye credenciales.
6. Comprobar compilación, lint y pruebas de ambos proyectos y recorrido con dos administradores de prueba en PostgreSQL.
7. Identificar la fila propia con **TÚ**. En el registro, mostrar **Antes de guardar** y **Qué podrá gestionar**, con dos opciones: registrar y volver al listado o guardar y crear otro. Mostrar los cambios pendientes en edición y conservar la contraseña cuando la nueva queda vacía.
