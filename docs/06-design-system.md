# 06 — Pilares visuales

**Componentes únicos** (`src/ui/ui.tsx`): `Button` (primary/secondary/danger/ghost), `Card`, `Field`+inputs, `MoneyInput` (formatea COP mientras escribes), `SearchBar`, `Modal` (bottom-sheet móvil), `EmptyState`, `Toast`. Las pantallas consumen, no redefinen.

**Cuadrícula (`src/styles/tokens.css`):** base 4/8 px, margen 16 px, columnas 4/8/12, botón 48 px, táctil ≥44×44, radios 8/12/16. Nada de 13/19/27 px sueltos.

**Tokens:** color primario verde #15803d, fondo claro; variables CSS para color/tipografía/espacios. Tema oscuro: fase posterior.

**Pantallas merchant:** una sola pantalla principal (Inicio: cabecera con ⚙ Ajustes, total compacto, buscador sobre la lista, alta de cliente **inline** en la misma página y grilla de clientes a todo el ancho) · Detalle (saldo, historial con reversas, WhatsApp, archivar) · Formularios de fiado/abono (muestran saldo resultante y advertencias antes de guardar) · Ajustes (se abre con «⚙ Ajustes» y vuelve con «← Volver»; negocio, PIN, Excel/PDF/respaldo). Sin navegación inferior fija ni pantalla separada de Clientes: Inicio ya es la lista.

**Ancho por entrada (regla estructural):** `#app` no define ancho global en `tokens.css`. La app del tendero usa `.merchant-shell` (560px en móvil; se expande a 980px en tablet y 1100px en escritorio con layout en grillas, ver `src/app/app.css`); la landing y el admin usan su contenedor de 1100px. Nunca agregar `max-width`/`padding` global a `#app`: topa todas las páginas y reproduce el bug de “columna móvil en PC”.

**Breakpoints canónicos (responsive por arquitectura, `docs/03`):** `<768px` 1 columna · `768–1023px` 2 columnas · `≥1024px` 3 columnas o layout a dos columnas según página. Formularios centrados (login/PIN) son la excepción: ancho fijo acotado (320–420px) centrado en cualquier pantalla, sin desborde.

**Alineación entre vecinos (regla obligatoria):** las tarjetas que comparten fila en una grilla tienen **igual altura** (`align-items: stretch` en el contenedor, no `start`) y están construidas como columna flex: contenido arriba y acciones primarias en un pie `.card-actions` (`margin-top: auto`) pegado al borde inferior. Así, los botones primarios de tarjetas vecinas **coinciden en la misma línea inferior** aunque una tarjeta tenga más contenido que la otra (párrafos, desplegables, advertencias). Nada de botones “flotando” a alturas distintas según el contenido de su tarjeta — se ve desnivelado y rompe la simetría de la grilla. Todo bloque opcional/colapsable va **antes** del pie de acciones, nunca después desplazándolo si se prefiere el botón visible; y al expandir un acordeón, solo crece su propia tarjeta sin desalinear las acciones de la fila ya renderizadas en las demás (el pie sigue en el borde inferior de la suya).

**Sin textos entre paréntesis en la interfaz (regla de copy de UI):** ningún texto visible para el usuario lleva aclaraciones entre paréntesis —etiquetas de campos, botones, opciones, títulos de acordeón, avisos y prompts—. Al encontrar una aclaración entre paréntesis no se reformula con comas ni `·`: el texto explicativo se elimina completo (el control ya se entiende por su etiqueta principal; ej. «Usuario *», «Contraseña *», «Descripción», «Descargar Excel»). Excepción: solo formatos técnicos inevitables y con autorización del dueño.

**Orden de clientes en Inicio:** selector por deuda junto al título Clientes, con mayor a menor por defecto y opción de menor a mayor. La búsqueda conserva el orden seleccionado y las tarjetas mantienen su diseño.

El alta de cliente usa el mismo modal compartido que la ficha. Los campos de deuda, fecha, compromiso y datos adicionales se completan en el mismo formulario, sin tarjetas internas.

El formulario de alta muestra primero el nombre. Al escribirlo aparecen la deuda y los datos adicionales en la misma ventana. La fecha de compromiso aparece al ingresar una deuda. El detalle, WhatsApp y límite se abren dentro del formulario.

Al crear un cliente, su tarjeta conserva el orden elegido y resalta el borde en rojo durante un segundo. La lista acerca la tarjeta a la vista y limpia la búsqueda para mostrarla. Se respeta la preferencia de movimiento reducido.
