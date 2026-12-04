# Gestión de administradores · M-01 a M-04

Referencia visual: RutasVenezuela_Grupo6.pdf, páginas 21–24. Mantener el shell actual y los componentes compartidos del frontend.

| Vista | Controles y comportamiento |
| --- | --- |
| M-01 · Administradores | Tabla con cédula o pasaporte, nombre, apellido, correo y acciones por fila. Marca TÚ junto a la cuenta autenticada. Búsqueda general y filtros combinables por campo, encabezados ordenables y paginación. «Nuevo administrador» abre M-02. La acción de ficha abre M-03. |
| M-02 · Nuevo administrador | Identificación, nombre, apellido, correo, contraseña y confirmación. Indicar los campos requeridos y mostrar el error junto al campo. Cancelar vuelve al listado. Conservar los datos si el servidor rechaza el registro. Incluir los paneles «Antes de guardar» y «Qué podrá gestionar», y las acciones «Guardar y crear otro» y «Registrar administrador». |
| M-03 · Ficha | Mostrar el nombre de la cuenta y su documento de solo lectura. Permitir actualizar nombre, apellido y correo. «Cambiar contraseña» presenta los campos de nueva contraseña y confirmación. Indicar los cambios sin guardar. La contraseña vacía conserva la anterior. Guardar actualiza la ficha. «Eliminar» abre M-04. |
| M-04 · Baja de otra cuenta | Identificar el destinatario por nombre y documento, advertir que perderá acceso y habilitar la confirmación al escribir su documento. Cancelar cierra el diálogo. |
| M-04 · Cuenta propia | Mostrar «No puede eliminar su propia cuenta», explicar que otra cuenta administradora puede darle de baja y ofrecer volver a la ficha. |

Durante un guardado o una baja se bloquea el envío duplicado. Mostrar el resultado y devolver el foco a un control visible al cerrar un diálogo.
