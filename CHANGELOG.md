# Changelog — MiFiado

## 2026-12-25 — Fase 4: preparación del piloto gratuito

- Aviso de privacidad del piloto (`docs/pilot/aviso-privacidad-piloto.md`,
  versión `piloto-2026-12-25-v1`) y casilla de autorización obligatoria al
  crear la cuenta en `src/ui/AuthModal.tsx`; el backend la valida y la
  registra en D1 (`consents`). El login existente no cambia.
- Migración D1 `0003_pilot.sql`: `consents`, `audit_log`, `support_tickets`,
  `support_grants` y `customers.data_consent_at`.
- Panel admin: última conexión/sync, conteo de movimientos, estado del
  consentimiento, ampliación gratuita del piloto, incidencias de soporte,
  autorizaciones temporales (48 h) y auditoría.
- App del tendero: soporte por WhatsApp/correo en Ajustes, autorización de
  soporte desde la cuenta, autorización del cliente para guardar su teléfono,
  instalación PWA cuando el celular la ofrece y 3 pasos iniciales breves.
- Seguimiento del piloto ampliado en `docs/pilot/seguimiento.csv`.
- Sin cambios de precios ni reglas financieras; sin servicios pagos nuevos.
- Inicio rediseñado en una sola página: sin navegación inferior ni pantalla
  separada de Clientes; Ajustes se abre con el botón «⚙ Ajustes» de la
  cabecera y vuelve con «← Volver». El alta de un cliente nuevo es un panel
  inline en Inicio (ya no una pantalla completa). En escritorio el total es
  una franja compacta a todo el ancho, el buscador va sobre la lista y los
  clientes ocupan 3 columnas.
- El formulario de fiado/abono ya no se abre como segundo popup encima de la
  ficha del cliente: ocupa el espacio de Movimientos dentro de la misma
  ficha; «Cancelar» regresa al historial. La ficha conserva su layout en dos
  columnas de escritorio con filas automáticas: «Opciones» queda pegada bajo
  «Compartir por WhatsApp» y ningún botón se mueve cuando el popup crece al
  intercambiar Movimientos ↔ formulario. Nunca popup sobre popup.
- Nueva regla obligatoria en `AGENTS.md` (n.º 11): cambios mínimos — prohibido
  rediseñar por completo una pantalla/popup/flujo sin propuesta y aprobación;
  ante una observación puntual se corrige solo ese punto conservando el resto.
- Nueva regla obligatoria en `AGENTS.md` (n.º 10): una acción = una sola
  entrada visible por pantalla; prohibido repetir botones/pestañas/secciones
  que hacen lo mismo.
- Crear un cliente ya no abre su ficha automáticamente: queda en la lista y
  la ficha se abre tocando su tarjeta. En la ficha, «+ Nuevo fiado» y
  «Recibir abono» se unieron en un solo «+ Registrar movimiento» (el
  formulario ya incluye el selector Fiado/Abono).
- Ficha del cliente en escritorio con el formulario de fiado/abono abierto:
  «Archivar cliente» se alinea en la misma línea que el último botón del
  formulario («Cancelar») y su nota queda encima del botón; el resto del
  layout no cambia.
- Popups (Modal compartido en `src/ui/ui.tsx`): el fondo queda bloqueado
  mientras hay un modal abierto (sin scroll de página; solo se desplaza el
  contenido del modal) y la posición de la página se restaura al cerrarlo.
- Casilla «Acepto el aviso de privacidad. *»: etiqueta corta, en una sola
  línea, alineada verticalmente con la casilla.
- Ajustes del tendero ya no muestra «Opciones avanzadas / Dirección del
  servidor (sync)»: un comerciante no debe poder cambiar la API. La app usa
  siempre el servidor publicado (`DEFAULT_API`); el panel admin no necesita
  ese ajuste porque vive en otro origen y usa su propia constante.
