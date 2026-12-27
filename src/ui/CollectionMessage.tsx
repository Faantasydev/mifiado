import { useState } from 'preact/hooks';
import type { Customer } from '../domain/ledger';
import { fmtCOP } from '../domain/money';
import { Button, Field } from './ui';

export function CollectionMessage(props: {
  customer: Customer;
  business: string;
  balance: number;
  statement: string;
}) {
  const { customer, business, balance, statement } = props;
  const [mode, setMode] = useState<'statement' | 'reminder' | null>(null);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const reminder = () => `Hola, ${customer.name}. Te saludamos de ${business}. Tienes un saldo pendiente de ${fmtCOP(balance)}. ¿Nos cuentas cuándo podrías realizar un abono? Muchas gracias.`;
  const choose = (next: 'statement' | 'reminder') => {
    setMode(next);
    setMessage(next === 'statement' ? statement : reminder());
    setNotice('');
  };
  const digits = (customer.phone ?? '').replace(/[^0-9]/g, '');
  const phone = digits.length === 10 ? '57' + digits : digits;
  const link = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setNotice('Mensaje copiado.');
    } catch {
      setNotice('Selecciona el mensaje y cópialo para compartirlo.');
    }
  };

  return (
    <details class="optional-box">
      <summary>Compartir por WhatsApp</summary>
      <div class="stack">
        <Button variant="secondary" block onClick={() => choose('statement')}>Estado de cuenta</Button>
        {balance > 0 && <Button variant="secondary" block onClick={() => choose('reminder')}>Cobro amable</Button>}
        {mode && (
          <>
            <Field label="Revisa y edita el mensaje">
              <textarea class="search" rows={6} value={message}
                onInput={(e) => { setMessage(e.currentTarget.value); setNotice(''); }} />
            </Field>
            {message.trim() && <Button block onClick={() => { window.open(link, '_blank', 'noopener,noreferrer'); }}>Abrir WhatsApp</Button>}
            <Button variant="secondary" block disabled={!message.trim()} onClick={() => { void copy(); }}>Copiar mensaje</Button>
            {notice && <small role="status">{notice}</small>}
          </>
        )}
      </div>
    </details>
  );
}
