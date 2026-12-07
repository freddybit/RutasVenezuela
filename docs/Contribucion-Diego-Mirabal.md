# Contribución individual de Diego Mirabal

RutasVenezuela · Sistemas de Bases de Datos · Grupo 6 · UCAB

**Segunda entrega:** Base de datos transaccional (OLTP) y aplicación web.

Mi contribución comprende la implementación del modelo relacional asignado, las restricciones de integridad, las rutinas PL/pgSQL, la seguridad lógica en PostgreSQL, los módulos web de administración, realidad aumentada y red vial y transporte, así como tres reportes y sus pruebas. El desarrollo se realizó sobre la arquitectura común del equipo, con PostgreSQL 17, NestJS, TypeORM, Angular, TanStack Table y Tailwind CSS.

## 1. Modelo relacional y scripts SQL

Implementé 17 tablas y sus 17 secuencias, incluyendo claves primarias, claves alternas (`UNIQUE`), restricciones de dominio (`CHECK`) y claves foráneas. Las relaciones asignadas se distribuyen de la siguiente manera:

| Área | Tablas |
| --- | --- |
| División territorial y horarios | `estado`, `municipio`, `parroquia`, `horario` |
| Realidad aumentada | `punto_geoespacial` |
| Perfiles, entes públicos y administración | `perfil`, `ente_publico`, `competencia`, `administrador` |
| Infraestructura vial | `infraestructura_fisica`, `infraestructura_modo`, `se_despliega` |
| Transporte y equipamiento | `parada_transporte`, `equipamiento_urbano`, `funciona`, `usa`, `cercana` |

El script individual `sql/diego_mirabal.sql` identifica las estructuras de mi autoría, incorporadas también a los scripts unificados `sql/create.sql`, `sql/alter.sql` y `sql/drop.sql`. La carga inicial documentada en `sql/insert.sql` comprende 599 registros para estas 17 tablas, con datos territoriales, horarios, perfiles, puntos geoespaciales, vías y paradas de transporte del contexto venezolano.

## 2. Integridad y programación en PL/pgSQL

En `sql/diego_mirabal_triggers.sql` se documentan 20 triggers, 12 funciones y 4 procedimientos almacenados. Las reglas que requieren consultar varias filas o tablas se implementaron en el gestor de base de datos, además de las restricciones declarativas del esquema.

| Regla o requisito | Implementación |
| --- | --- |
| RR-01 | Exigir al menos un municipio por estado al finalizar la transacción. |
| RR-21 | Exigir al menos un modo de recorrido por vía física. |
| RR-23 | Exigir al menos un horario de funcionamiento por parada. |
| RR-25 | Impedir paradas activas sobre vías en cierre total y pasar automáticamente las paradas activas a mantenimiento cuando se cierra la vía. |
| RR-52 | Validar que cada perfil corresponda a exactamente uno de los cinco tipos de actores. |
| RR-69 | Evitar coincidencias de cédula o pasaporte entre administradores y visitantes. |
| REQ-33 | Validar el registro y actualización de administradores, proteger su documento de identidad y controlar su eliminación. |
| VA-03 | Impedir la eliminación de divisiones territoriales con hitos asociados. |

Los triggers diferidos (`DEFERRABLE INITIALLY DEFERRED`) permiten registrar estructuras padre-hijo dentro de una misma transacción y verificar su integridad al confirmarla. Se utilizan también triggers `BEFORE` y `AFTER` para validaciones y cambios automáticos de estado.

Las rutinas de administración incluyen `fn_registrar_administrador` y `fn_validar_datos_administrador`, junto con los procedimientos `sp_actualizar_administrador`, `sp_eliminar_administrador`, `sp_eliminar_municipio` y `sp_eliminar_estado`. El registro del administrador y su perfil se realiza de manera conjunta; la baja controlada protege frente a la autoeliminación y la eliminación del último administrador.

## 3. Seguridad lógica en PostgreSQL

En `sql/diego_mirabal_seguridad.sql` implementé privilegios sobre las tablas, secuencias y rutinas asignadas, siguiendo el principio de mínimo privilegio y la separación de responsabilidades entre los roles `rv_administrador`, `rv_app`, `rv_visitante`, `rv_guia`, `rv_comercio` y `rv_ente_publico`.

- Revocación de permisos a `PUBLIC` y a los roles `anon` y `authenticated` de Supabase dentro del alcance del script.
- Asignación de privilegios de lectura y escritura por tabla, y de privilegios específicos por columna para `perfil` y `administrador`.
- Restricción de la lectura de `perfil.contrasena` a `rv_app` entre los roles de aplicación; bloqueo del cambio directo de `cedula_pasaporte` y de la eliminación directa de administradores por esos roles.
- Permisos `USAGE` sobre las secuencias y `EXECUTE` sobre las funciones y procedimientos autorizados. Uso de `SECURITY DEFINER` y `search_path` explícito en rutinas seleccionadas que necesitan acceso controlado a otras tablas.

La seguridad de la base de datos se complementa con la validación de roles y entradas en los módulos de la API, mediante los guards, DTOs y consultas parametrizadas de la arquitectura compartida.

## 4. Módulos de la aplicación web

| Módulo y requisitos | Contribución |
| --- | --- |
| Gestión de administradores (`01b`, REQ-33, VA-03, M-01 a M-04) | Consulta, registro, modificación y eliminación controlada de cuentas; integración con las rutinas PL/pgSQL, filtros por campo y confirmación de baja. |
| Realidad aumentada (`06`, REQ-05 a REQ-07) | Gestión de puntos geoespaciales y simulador de proximidad 3D; validación de coordenadas, ángulos, escala y radio efectivo; acceso a las referencias de recursos tridimensionales. |
| Red vial y transporte (`09`, REQ-10 a REQ-12, REQ-28) | Consulta y gestión de vías, modos de recorrido, paradas, equipamiento y horarios; operaciones transaccionales y consulta de nodos seguros por ruta. |
| Corrección del registro de hitos | Ajuste del formulario y del manejo de coordenadas decimales con coma (`hito-form.page.html` y `hito.model.ts`, commit `e55a8ca`). |

En realidad aumentada, la proximidad se calcula en PostgreSQL mediante la distancia horizontal de Haversine y la diferencia vertical. La elevación del hito se utiliza como referencia del suelo (D-34), sin PostGIS ni tipos espaciales propietarios. La consulta incluye los puntos cuya distancia 3D es menor o igual a su radio efectivo. El módulo web implementa un simulador de proximidad, no una superposición nativa mediante cámara.

La consulta de nodos seguros recupera las paradas activas en el orden de la ruta y excluye aquellas asociadas a vías con cierre total o incidencias activas. Los módulos de gestión emplean formularios, validación, tablas paginadas, ordenamiento y filtros conforme a la arquitectura del equipo.

**Delimitación de autoría:** el esquema SQL territorial, de horarios y entes públicos forma parte de mi asignación. Los controladores y vistas iniciales de `02-territorio-y-entes` fueron integrados por el equipo para habilitar los módulos dependientes; no se atribuyen aquí como desarrollo web individual. Se reutilizaron los componentes comunes de autenticación, tablas y exportación a PDF.

## 5. Reportes y exportación a PDF

Desarrollé los reportes REP-07, REP-08 y REP-09 con consultas SQL parametrizadas de solo lectura en PostgreSQL 17, endpoints de NestJS y TypeORM con autorización por rol, y pantallas Angular con filtros, indicadores y resultados agrupados. Reutilicé `PdfExportService`, basado en jsPDF y AutoTable, para exportar los mismos datos y totales de la consulta (D-23 y D-30).

| Reporte | Roles | Lógica de consulta y presentación |
| --- | --- | --- |
| REP-07 / M-09 — Monitoreo de Vías e Infraestructura Crítica | Administrador y ente público | Incidencias abiertas, clasificación por severidad y recurrencia por vía o hito; CTE, `LEFT JOIN`, `COUNT(*) FILTER` y filtros de fechas, estado, severidad y municipio. |
| REP-08 / M-10 — Afluencia Turística e Impacto Patrimonial | Ente público | Conteo de pasos validados en ocho franjas de dos horas (06–08 a 20–22); `COUNT(*) FILTER` y `GROUPING SETS` para detalle por hito, subtotales por municipio y total general. |
| REP-09 / M-11 — Liquidación de Credenciales y Promociones | Guía y comercio | Credenciales canjeadas por el perfil validador de la sesión, agrupadas por mes y servicio, con cantidad de credenciales, beneficiarios y suma de `monto_abonado`. |

En REP-09 se obtiene el perfil del guía o comercio a partir de su identidad en la sesión y se seleccionan las credenciales canjeadas correspondientes. El precio y el descuento de la promoción son información descriptiva: no se vuelve a aplicar el descuento al monto ya abonado, para evitar alterar la liquidación.

## 6. Casos de demostración para la defensa

Los siguientes valores son referencias de la semilla utilizada en la documentación inicial de los reportes; deben contrastarse con `sql/insert.sql` y los filtros de la versión que se ejecute durante la defensa. No representan necesariamente los totales actuales de una base con registros adicionales.

| Reporte | Sesión y filtro | Referencia esperada |
| --- | --- | --- |
| REP-07 | Administrador o ente público, todas las fechas | 11 incidencias abiertas: 3 críticas, 5 medias y 3 bajas; 2 incidencias en `SEN-SABAS-NIEVES`. |
| REP-08 | Ente público, todas las franjas | 42 visitas, 9 municipios y 19 hitos; 22 visitas en la franja 10–12. |
| REP-09 | Guía 1, 14/03/2026 | `CRED-2026-0013`: Caracas Bolivariana con almuerzo criollo, 2 beneficiarios, Bs. 81,00. |
| REP-09 | Comercio 5, 18/04/2026 | `CRED-2026-0014`: Gran Tour Libertador, 4 beneficiarios, Bs. 204,00. |
| REP-09 | Guía 2, 25/07/2026 | `CRED-2026-0001`: hito directo, 2 beneficiarios, Bs. 10,00. |

Para REP-09 también se trabajó en casos de canje de distintos meses y servicios, destinados a comprobar subtotales, totales y aislamiento por perfil validador. Los documentos de trabajo registran una prueba transaccional revertida y una ampliación propuesta o preparada de ocho canjes (`CRED-2026-0029` a `CRED-2026-0036`); su disponibilidad en la semilla integrada debe comprobarse antes de utilizarlos como datos definitivos de demostración.

## 7. Pruebas y trazabilidad

| Evidencia | Alcance documentado |
| --- | --- |
| `sql/pruebas_diego_mirabal_triggers.sql` | 36 casos de aceptación y rechazo para reglas de integridad y rutinas, con `SET CONSTRAINTS ALL IMMEDIATE` y `ROLLBACK`. |
| `sql/pruebas_diego_mirabal_seguridad.sql` | 26 casos de permisos con `SET ROLE`, incluyendo operaciones permitidas y denegadas. |
| Backend y frontend (`*.spec.ts`) | Pruebas unitarias de administradores, realidad aumentada, transporte y reportes; comprobaciones de lint y compilación según los informes de desarrollo. |

Las pruebas SQL buscan validar tanto las operaciones válidas como el rechazo de aquellas que infringen reglas o privilegios. Las pruebas de la aplicación complementan estas verificaciones. Los resultados finales de ejecución deben corresponder a la revisión del repositorio utilizada en la entrega.

Las ramas de trabajo documentadas para mis aportes son:

| Rama | Alcance |
| --- | --- |
| `feature/diego-seguridad-triggers` | Integridad, rutinas, seguridad SQL y pruebas. |
| `feature/correccion-registro-hitos` | Corrección del formulario de hitos. |
| `feature/diego-01b-administradores` | Gestión de cuentas de administradores. |
| `feature/diego-06-realidad-aumentada` | Puntos geoespaciales y proximidad 3D. |
| `feature/diego-09-red-vial-y-transporte` | Vías, paradas y nodos seguros. |
| `feature/diego-15-reportes` | REP-07, REP-08 y REP-09. |

La trazabilidad de los requisitos, responsables y decisiones se complementa con `docs/trazabilidad.md`, `docs/decisiones.md`, las especificaciones de `docs/specs/` y el historial de Git. La rama de integración del equipo es `develop`.
