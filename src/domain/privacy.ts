/** Datos del aviso de privacidad del piloto y del responsable (Fase 4).
 *  `PRIVACY_VERSION` debe coincidir con la del servidor
 *  (`apps/api/src/logic.ts`); el texto completo vive en
 *  `docs/pilot/aviso-privacidad-piloto.md`. */
export const PRIVACY_VERSION = 'piloto-2026-12-25-v1';

export const RESPONSIBLE_NAME = 'Andrés Julián Marín Caballero';
export const RESPONSIBLE_CITY = 'Curití, Santander, Colombia';
export const SUPPORT_EMAIL = 'ajulian26@hotmail.com';
export const SUPPORT_WHATSAPP = '573043099892';

export const SUPPORT_WHATSAPP_URL =
  `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hola, soy comerciante de MiFiado y necesito ayuda con mi negocio.')}`;
