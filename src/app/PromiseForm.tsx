import { useState } from 'preact/hooks';
import { Button, Field } from '../ui/ui';

export function PromiseForm({ date, today, onSave }: {
  date: string;
  today: string;
  onSave: (date: string) => Promise<void>;
}) {
  const [value, setValue] = useState(date);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(next: string) {
    if (saving) return;
    if (next && next < today) {
      setError('Elige una fecha desde hoy.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSave(next);
      setValue(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el compromiso.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <details class="optional-box" onToggle={(e) => {
      if ((e.currentTarget as HTMLDetailsElement).open) {
        setValue(date);
        setError('');
      }
    }}>
      <summary>Compromiso de pago{date && " · " + date.split("-").reverse().join("/")}</summary>
      <form onSubmit={(e) => {
        e.preventDefault();
        if (value) void save(value);
      }}>
        <small>El aviso aparece en Inicio en este dispositivo.</small>
        <Field label="Fecha de pago">
          <input type="date" min={today} required value={value}
            onInput={(e) => setValue((e.target as HTMLInputElement).value)} />
        </Field>
        {error && <p role="alert">{error}</p>}
        <div class="stack">
          <Button type="submit" disabled={saving || !value || value === date}>Guardar compromiso</Button>
          {date && <Button variant="secondary" disabled={saving} onClick={() => void save('')}>Quitar compromiso</Button>}
        </div>
      </form>
    </details>
  );
}
