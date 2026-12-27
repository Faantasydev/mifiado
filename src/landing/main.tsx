/** Página comercial de MiFiado (raíz pública). La app del tendero vive en /app.html. */
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './landing.css';
import { Card } from '../ui/ui';
import { AuthModal } from '../ui/AuthModal';

const APP_URL = '/app.html';

function Landing() {
  // Sesión existente en este origen (misma clave que usa el sync de la app):
  // solo cambia el rótulo del enlace; el flujo de auth es el de la app (/app.html).
  let hasSession = false;
  try { hasSession = !!localStorage.getItem('mifiado-token'); } catch { hasSession = false; }
  const [showAuth, setShowAuth] = useState(false);
  useEffect(() => {
    // Viene de "Entrar / Crear cuenta" en Ajustes: el login se presenta AQUÍ,
    // sobre la página principal, no sobre el panel de fiados.
    try {
      if (sessionStorage.getItem('mifiado-open-auth') === '1') {
        sessionStorage.removeItem('mifiado-open-auth');
        setShowAuth(true);
      }
    } catch { /* almacenamiento no disponible */ }
  }, []);
  return (
    <div class="landing">
      <header class="l-nav">
        <div class="l-container l-nav-inner">
          <span class="l-logo">MiFiado</span>
          <span class="l-nav-actions">
            <a
              class="btn btn-secondary"
              href={APP_URL}
              onClick={(e) => {
                if (hasSession) return; // ya hay sesión: navegación normal a la app
                e.preventDefault();
                setShowAuth(true);
              }}
            >{hasSession ? 'Ir a la app' : 'Entrar'}</a>
            <a class="btn btn-primary" href={APP_URL}>Probar gratis</a>
          </span>
        </div>
      </header>

      <section class="l-section l-hero">
        <div class="l-container">
          <div class="l-hero-grid">
            <div class="l-hero-copy">
              <h1>Deja el cuaderno.<br />No pierdas más fiados.</h1>
              <p class="sub">
                Controla quién te debe, cuánto te debe y cuánto te ha pagado, desde tu
                celular — incluso sin internet. Tan rápido como anotarlo en papel.
              </p>
              <div class="l-ctas">
                <a class="btn btn-primary" href={APP_URL} style={{ minHeight: 52 }}>Probar 7 días gratis</a>
                <a class="btn btn-secondary" href="#como" style={{ minHeight: 52 }}>Ver cómo funciona</a>
              </div>
              <p class="l-note">Sin tarjeta · Sin registro complicado · Tu cliente no necesita descargar nada</p>
            </div>

            <div class="card l-mock" aria-label="Ejemplo de la aplicación">
              <small>Total por cobrar</small>
              <div style={{ fontSize: 28, fontWeight: 800 }}>$485.000</div>
              <div class="tx-row"><span>María Rodríguez</span><strong>$85.000</strong></div>
              <div class="tx-row"><span>Carlos Pérez</span><strong>$150.000</strong></div>
              <div class="tx-row"><span>Juan Martínez</span><strong>$250.000</strong></div>
              <p><small>Ejemplo ilustrativo</small></p>
            </div>
          </div>
        </div>
      </section>

      <section class="l-section l-section-alt">
        <div class="l-container">
          <h2>Hecho para el día a día de la tienda</h2>
          <div class="l-grid cols-3">
            {[
              ['Anota en segundos', 'Solo el nombre del cliente y el valor. La descripción es opcional, como en el cuaderno.'],
              ['Funciona sin internet', 'Registra fiados y abonos sin señal. Todo se sincroniza solo cuando vuelve la conexión.'],
              ['Nunca pierdes la cuenta', 'Respaldo en la nube y en varios celulares. Si cambias de teléfono, tus datos siguen ahí.'],
              ['Recuerda quién debe', 'Busca por nombre, mira el saldo y cuánto lleva debiendo cada cliente.'],
              ['Corrige sin tachones', 'Un error se anula conservando el historial: nada se borra ni se descuadra.'],
              ['Comparte por WhatsApp', 'Envía al cliente su estado de cuenta en un toque, sin aplicaciones raras.'],
            ].map(([t, d]) => (
              <Card class="l-card"><h3>{t}</h3><p>{d}</p></Card>
            ))}
          </div>
        </div>
      </section>

      <section id="como" class="l-section">
        <div class="l-container">
          <h2>Así de fácil es empezar</h2>
          <div class="l-grid cols-3 l-steps">
            <Card class="l-card l-step"><h3>Prueba gratis</h3><p>Abre el enlace, crea tu negocio y úsalo 7 días con tus clientes reales. Pasa tu saldo del cuaderno en minutos.</p></Card>
            <Card class="l-card l-step"><h3>Anota como siempre</h3><p>Fiado nuevo o abono en menos de 5 segundos, con o sin internet. El saldo se calcula solo.</p></Card>
            <Card class="l-card l-step"><h3>Sigue con respaldo</h3><p>Todo queda guardado y sincronizado entre tus dispositivos. Descarga tu Excel/PDF cuando quieras.</p></Card>
          </div>
        </div>
      </section>

      <section class="l-section l-section-alt">
        <div class="l-container">
          <div class="l-price-wrap">
            <Card class="l-card l-price">
              <span class="l-badge">7 días gratis</span>
              <h2>Precio simple</h2>
              <div class="amount">$39.900 <small style={{ fontSize: 16 }}>COP / año</small></div>
              <p>7 días de prueba gratis, sin tarjeta.<br />Un pago al año, sin mensualidades. Confirmamos tu pago por WhatsApp.</p>
              <a class="btn btn-primary" href={APP_URL} style={{ minHeight: 52 }}>Empezar mi prueba gratis</a>
            </Card>
          </div>
        </div>
      </section>

      <section class="l-section l-faq">
        <div class="l-container">
          <h2>Preguntas frecuentes</h2>
          <Card class="l-card">
            <div class="l-faq-list">
              <div class="l-faq-item">
                <h3>¿Necesito internet para usarlo?</h3>
                <p>No. Puedes trabajar sin conexión hasta por 7 días; al volver la señal, todo se sincroniza automáticamente.</p>
              </div>
              <div class="l-faq-item">
                <h3>¿Mi cliente tiene que descargar algo?</h3>
                <p>No. MiFiado es solo para ti. A tu cliente le compartes su estado de cuenta por WhatsApp.</p>
              </div>
              <div class="l-faq-item">
                <h3>¿Sirve en mi celular?</h3>
                <p>Funciona en Android, iPhone y computador. Está pensado incluso para celulares básicos: rápido y liviano.</p>
              </div>
              <div class="l-faq-item">
                <h3>¿Qué pasa si cambio de celular?</h3>
                <p>Entras con tu cuenta en el nuevo equipo y tus clientes y movimientos se sincronizan allí.</p>
              </div>
              <div class="l-faq-item">
                <h3>¿Puedo llevar lo que ya tengo en el cuaderno?</h3>
                <p>Sí. Al crear cada cliente puedes registrar su saldo anterior con su fecha, tal como está en tu cuaderno.</p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onDone={async () => {
            setShowAuth(false);
            window.location.assign(APP_URL);
          }}
          onError={() => {}}
        />
      )}

      <footer class="l-footer">
        <div class="l-container">
          <p>MiFiado — Tu cuaderno de fiados, digital y con respaldo.</p>
          <p><a href={APP_URL}>Probar gratis</a> · <a href="/admin.html">Acceso del equipo</a></p>
        </div>
      </footer>
    </div>
  );
}

render(<Landing />, document.getElementById('app')!);

// Registrar/actualizar el SW también desde la landing para no quedar
// atrapado en la caché de una versión anterior (autoUpdate recarga solo).
import('virtual:pwa-register')
  .then(({ registerSW }) => registerSW({ immediate: true, onNeedRefresh: () => location.reload() }))
  .catch(() => {});
