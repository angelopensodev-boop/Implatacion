// src/components/FeedbackToast.jsx
import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

/**
 * Banner / Toast reutilizable para mostrar éxito, error o aviso.
 */
export function FeedbackBanner({ feedback, onClose }) {
  useEffect(() => {
    if (!feedback || feedback.persistente) return undefined;
    const timer = setTimeout(() => {
      onClose?.();
    }, 6000);
    return () => clearTimeout(timer);
  }, [feedback, onClose]);

  if (!feedback?.mensaje) return null;

  const tipo = feedback.tipo || 'info';
  const estilos =
    tipo === 'exito'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : tipo === 'error'
        ? 'border-red-200 bg-red-50 text-red-900'
        : 'border-blue-200 bg-blue-50 text-navy-900';

  const Icono =
    tipo === 'exito' ? CheckCircle2 : tipo === 'error' ? AlertCircle : Info;
  const iconColor =
    tipo === 'exito'
      ? 'text-emerald-600'
      : tipo === 'error'
        ? 'text-red-600'
        : 'text-blue-700';

  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-2xl border p-4 font-sans text-sm shadow-xs ${estilos}`}
    >
      <div className="flex items-start gap-2.5">
        <Icono className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
        <div>
          {feedback.titulo && <p className="font-bold">{feedback.titulo}</p>}
          <p>{feedback.mensaje}</p>
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
          aria-label="Cerrar aviso"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
