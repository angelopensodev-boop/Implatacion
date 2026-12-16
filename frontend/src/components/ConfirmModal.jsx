// src/components/ConfirmModal.jsx
import { useEffect, useId } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmModal({
  abierto,
  titulo,
  descripcion,
  textoConfirmar = 'Confirmar',
  variante = 'navy', // 'navy' | 'danger'
  cargando = false,
  onConfirm,
  onCancel,
  children,
}) {
  const tituloId = useId();
  const descripcionId = useId();

  useEffect(() => {
    if (!abierto) return undefined;

    function handleKeyDown(e) {
      if (e.key === 'Escape' && !cargando) {
        onCancel?.();
      }
    }

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto, cargando, onCancel]);

  if (!abierto) return null;

  const btnStyle =
    variante === 'danger'
      ? 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-600/30'
      : 'bg-navy-900 text-white hover:bg-navy-800 focus:ring-blue-700/30';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 font-sans backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
      aria-describedby={descripcion ? descripcionId : undefined}
      onClick={() => {
        if (!cargando) onCancel?.();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                variante === 'danger'
                  ? 'border border-red-200 bg-red-50 text-red-600'
                  : 'border border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id={tituloId} className="text-base font-bold text-navy-950">
              {titulo}
            </h3>
          </div>
          <button
            type="button"
            disabled={cargando}
            onClick={onCancel}
            aria-label="Cerrar diálogo"
            className="cursor-pointer rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-600 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {descripcion && (
            <p id={descripcionId} className="text-sm leading-relaxed text-slate-600">
              {descripcion}
            </p>
          )}
          {children}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            disabled={cargando}
            onClick={onCancel}
            className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={cargando}
            onClick={onConfirm}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold shadow-xs transition focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${btnStyle}`}
          >
            {cargando ? 'Procesando...' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
