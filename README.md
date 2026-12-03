# Buena Vida · Paisajismo por etapas

Landing del servicio de paisajismo del vivero **Buena Vida** (alias; datos sintéticos). Muestra que el jardín se
puede hacer por etapas y junta los datos del espacio para que el vivero responda con una propuesta.

- Previsualización: https://id-preview--f0e2a2c8-48cd-49f3-8e0f-0d0dff918172.lovable.app
- Sin cuentas ni backend: todo se guarda en `localStorage` de este navegador.
- Idioma: español rioplatense. Tipografías: DM Serif Display y Nunito Sans.

## Pantallas

| Ruta        | Qué hace                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `/`         | Landing: etapas, plantas destacadas y formulario con revisión, confirmación y resultado.         |
| `/registro` | Pedidos, propuestas, historial de operaciones, conciliación, copia/restauración y fallo simulado. |

## Modelo

```text
Actor 1 ──< Comando 1 ──< Evento >── 1 Pedido | Propuesta
Pedido 1 ──< Propuesta >── 1 Actor (creador) / 0..1 Actor (decisor)
Borrador (fuera del estado): id temporal, id de operación, versión de catálogo, fecha, revisión esperada
```

| Entidad   | Id                         | Notas                                                                    |
| --------- | -------------------------- | ------------------------------------------------------------------------ |
| Pedido    | `pedido-0005` / `PAI-0005` | Instantánea: m², unidad, tarifa, mínimo, estimado y versión de catálogo. |
| Propuesta | `propuesta-0001`           | Registro y versión de partida, cambios, motivo, creador, decisión.       |
| Comando   | id de operación            | Tipo, entidad, actor, instante, revisión esperada, datos, resultado.     |
| Evento    | `evento-0001`              | Comando origen, estado anterior y nuevo, efecto, motivo.                 |

Dato editable: el borrador. Cálculo derivado: estimado en pantalla, sugerencia, próximo código, totales de
conciliación. Instantánea histórica: todo lo que queda en el pedido confirmado.

### Transiciones válidas

| Registro  | De        | A                      | Desde la página                    |
| --------- | --------- | ---------------------- | ---------------------------------- |
| Pedido    | (borrador) | Nuevo                 | Sí, al confirmar                   |
| Pedido    | Nuevo     | —                      | No cambia                          |
| Propuesta | —         | pendiente              | No (solo semilla)                  |
| Propuesta | pendiente | aprobada / rechazada   | No (solo semilla)                  |

### Reglas que no se rompen

1. Estimado = máx(mínimo, redondeo(m² × tarifa)), con superficie positiva y solo en m².
2. El código `PAI-nnnn` se deriva del mayor código existente: no hay contadores guardados.
3. Un mismo id de operación produce un único efecto; con otros datos se rechaza.
4. Si la revisión esperada no es la vigente, hay conflicto y no se escribe nada.
5. Primero se guarda y recién después se muestra el éxito. Si falla, quedan el estado anterior, el borrador y el
   mismo id de operación para reintentar.
6. La semilla se carga solo si la clave no existe. Una copia inválida se rechaza entera y nunca se pisa sola.
7. Los pedidos confirmados no se borran ni se editan.

## Persistencia

Clave `buena-vida-paisajismo.estado`: `{ schemaVersion: 2, revision, entidades, eventos, comandos }`.
El borrador vive en `buena-vida-paisajismo.borrador`. Una copia v1 (`schemaVersion: 1`, solo entidades) se migra a
v2 con `revision: 1` y listas vacías, y se valida completa antes de reemplazar la anterior. En ese caso la
conciliación muestra la diferencia (pedidos sin evento de origen) en lugar de ocultarla.

Límites de la demo: una sola sesión de edición; los perfiles son de prueba, no autenticación; `localStorage` no
garantiza exclusión entre computadoras.

## Código

- `src/domain/` — catálogo, reglas, motor de comandos, persistencia y semilla. Sin React.
- `src/domain/dominio.test.ts` — pruebas del dominio (`bunx vitest run`).
- `src/components/landing/` — formulario e ilustraciones SVG.
- `src/routes/` — `/` y `/registro`.

## Cómo probar a mano

1. Caso de aceptación: patio, 20 m², Diseño por etapas, «Hasta $ 150.000» → estimado $ 180.000, sugiere
   Parquización inicial y al confirmar genera PAI-0005.
2. Fallo de guardado: en `/registro` activar «Simular que el guardado falla», confirmar un pedido, desactivar y
   reintentar.
3. Edición desactualizada: dejar un pedido en revisión, confirmar otro en una segunda pestaña y volver a confirmar.
4. Copias: descargar la copia, editarla para romper una referencia y restaurarla: se rechaza sin cambios.
