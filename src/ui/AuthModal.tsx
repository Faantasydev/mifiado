/** Componente de autenticación único, reutilizable desde landing y Ajustes. */
import { useState } from 'preact/hooks';
import { Button, Field, Modal } from '../ui/ui';
import { login, register } from '../sync/sync';
import { PRIVACY_VERSION, SUPPORT_WHATSAPP_URL } from '../domain/privacy';

type AuthMode = 'entrar' | 'crear';

interface AuthModalProps {
  onClose: () => void;
  onDone: () => Promise<void>;
  onError: (m: string) => void;
}

/** Usuario automático desde el nombre del negocio: minúsculas, sin espacios,
 * sin tildes ni símbolos (cumple el formato que exige el servidor). */
function slugifyUsername(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 32);
}

export function AuthModal(props: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('entrar');
  const [businessName, setBusinessName] = useState('');
  const [user, setUser] = useState('');
  // Si el tendero edita el usuario a mano, deja de auto-generarse desde el nombre.
  const [userTouched, setUserTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Fase 4 (piloto): autorización del aviso de privacidad, desmarcada al inicio.
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      if (mode === 'crear') {
        if (!privacyAccepted) { setError('Marca la casilla para aceptar el aviso de privacidad del piloto.'); return; }
        await register(businessName, user, password, phone || undefined, { privacyAccepted, privacyVersion: PRIVACY_VERSION });
      } else {
        await login(user, password);
      }
      await props.onDone();
    } catch (err) {
      setError((err as Error).message ?? 'No se pudo conectar con el servidor');
    } finally { setBusy(false); }
  }

  return (
    <Modal title={mode === 'crear' ? 'Crear negocio' : 'Entrar a mi cuenta'} onClose={props.onClose}>
      <form onSubmit={(e) => void submit(e as unknown as Event)}>
        {mode === 'crear' && (
          <>
            <Field label="Nombre del negocio *">
              <input required value={businessName} onInput={(e) => {
                const v = (e.target as HTMLInputElement).value;
                setBusinessName(v);
                if (!userTouched) setUser(slugifyUsername(v));
              }} placeholder="Miscelánea San José" />
            </Field>
            <Field label="Usuario *">
              <input required value={user} onInput={(e) => { setUserTouched(true); setUser((e.target as HTMLInputElement).value.toLowerCase()); }} placeholder={slugifyUsername(businessName) || 'tunegocio'} />
            </Field>
            <Field label="WhatsApp de soporte">
              <input inputMode="tel" value={phone} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} placeholder="300 123 4567" />
            </Field>
          </>
        )}
        {mode === 'entrar' && (
          <Field label="Usuario *">
            <input required value={user} onInput={(e) => { setUserTouched(true); setUser((e.target as HTMLInputElement).value.toLowerCase()); }} placeholder="tunegocio" />
          </Field>
        )}
        <Field label="Contraseña *">
          <input required type="password" minLength={6} value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} />
        </Field>
        {mode === 'crear' && (
          <>
            <label class="check-row">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted((e.target as HTMLInputElement).checked)}
              />
              <span>Acepto el aviso de privacidad. *</span>
            </label>
            <details class="optional-box privacy-box">
              <summary>Ver aviso de privacidad</summary>
              <p><small><strong>Responsable:</strong> MiFiado. Puedes ejercer tus derechos de acceso, corrección y eliminación de tus datos escribiéndonos por el canal de ayuda de MiFiado.</small></p>
              <p><small><strong>Qué datos se guardan y para qué:</strong> nombre del negocio, usuario y contraseña guardada de forma cifrada, y tus clientes y movimientos. De tus clientes se guarda el nombre o apodo, y su teléfono solo si quieres compartirle el estado de cuenta. Sirven para llevar tu cuaderno de fiados, sincronizar entre tus celulares y darte soporte. No pedimos cédulas ni direcciones de tus clientes.</small></p>
              <p><small><strong>Dónde se guardan:</strong> en tu celular y en la nube de Cloudflare en Estados Unidos cuando sincronizas. Si pierdes el celular sin haber sincronizado, esos movimientos pendientes pueden perderse: conecta el celular cuando puedas y descarga respaldos desde Ajustes.</small></p>
              <p><small><strong>Tus derechos:</strong> puedes pedir ver, corregir o eliminar tus datos escribiéndonos por el canal de ayuda de MiFiado. Al terminar el piloto podrás consultar y exportar todo tu historial; no se borra nada automáticamente.</small></p>
              <p><small><strong>Privacidad:</strong> el responsable solo revisa datos técnicos, por ejemplo si tu cuenta sincronizó. Para ver información financiera tuya primero pide tu autorización por tiempo limitado. Este piloto es gratuito y no te pide pagos.</small></p>
            </details>
          </>
        )}
        {error && <div class="warn-box">{error}</div>}
        <div class="stack auth-actions">
          <Button type="submit" block disabled={busy}>
            {busy ? 'Conectando…' : mode === 'crear' ? 'Crear cuenta gratis' : 'Entrar'}
          </Button>
          <div class="auth-toggle">
            <Button variant="ghost" onClick={() => setMode(mode === 'crear' ? 'entrar' : 'crear')}>
              {mode === 'crear' ? 'Entrar con mi cuenta' : 'Crear negocio'}
            </Button>
          </div>
        </div>
      </form>
      <p><small>¿Olvidaste tu contraseña o necesitas ayuda? <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer">Escríbenos por WhatsApp</a> y verificamos tu identidad.</small></p>
    </Modal>
  );
}