/** Componentes compartidos: única implementación (AGENTS.md regla 3). */
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';

export function Button(props: {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  block?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ComponentChildren;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={props.type ?? 'button'}
      class={`btn btn-${props.variant ?? 'primary'}${props.block ? ' btn-block' : ''}`}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

export function Card(props: { children: ComponentChildren; onClick?: () => void; class?: string }) {
  return (
    <div class={`card${props.class ? ' ' + props.class : ''}`} onClick={props.onClick} role={props.onClick ? 'button' : undefined}>
      {props.children}
    </div>
  );
}

export function Field(props: { label: string; children: ComponentChildren }) {
  return (
    <label class="field">
      <span class="field-label">{props.label}</span>
      {props.children}
    </label>
  );
}

/* Bloqueo de scroll del fondo mientras haya un modal abierto (contador por si
   se encadenan modales). Solo se puede desplazar el contenido del propio modal. */
let openModals = 0;
let savedScrollY = 0;

function lockBodyScroll() {
  savedScrollY = window.scrollY;
  document.body.style.position = 'fixed';
  document.body.style.top = `-${savedScrollY}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  document.body.style.overflow = 'hidden';
}

function unlockBodyScroll() {
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  document.body.style.overflow = '';
  window.scrollTo(0, savedScrollY);
}

export function Modal(props: { title: string; onClose: () => void; children: ComponentChildren }) {
  useEffect(() => {
    if (openModals === 0) lockBodyScroll();
    openModals++;
    return () => {
      openModals--;
      if (openModals === 0) unlockBodyScroll();
    };
  }, []);

  return (
    <div class="modal-backdrop" onClick={props.onClose}>
      <div class="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={props.title}>
        <div class="modal-head">
          <h2>{props.title}</h2>
          <button class="icon-btn" aria-label="Cerrar" onClick={props.onClose}>✕</button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function SearchBar(props: { value: string; onInput: (v: string) => void; placeholder?: string }) {
  return (
    <input
      class="search"
      type="search"
      inputMode="search"
      placeholder={props.placeholder ?? 'Buscar cliente por nombre…'}
      value={props.value}
      onInput={(e) => props.onInput((e.target as HTMLInputElement).value)}
    />
  );
}

export function EmptyState(props: { title: string; children?: ComponentChildren }) {
  return (
    <div class="empty">
      <p class="empty-title">{props.title}</p>
      {props.children}
    </div>
  );
}

export function Toast(props: { message: string }) {
  return <div class="toast" role="status">{props.message}</div>;
}
