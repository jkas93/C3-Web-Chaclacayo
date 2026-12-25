import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, functions } from '../services/firebase';
import { Copy, Globe, Link2Off } from 'lucide-react';
import { C3Dialog } from './ui';
import { useToast } from './ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';

export const PublicLinkManager = ({ rol }: { rol: string | null }) => {
  const [activeLink, setActiveLink] = useState<{ id: string; expiresAtMs: number } | null>(null);
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (rol !== 'ADMIN') return;
    const q = query(collection(db, 'enlaces_publicos'), where('activo', '==', true));
    let expiryTimer: number | undefined;
    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        if (expiryTimer) window.clearTimeout(expiryTimer);
        const now = Date.now();
        const vigente =
          snapshot.docs
            .map(document => ({
              id: document.id,
              expiresAtMs: Number(document.data().expiresAtMs || 0),
            }))
            .filter(enlace => Number.isFinite(enlace.expiresAtMs) && enlace.expiresAtMs > now)
            .sort((a, b) => b.expiresAtMs - a.expiresAtMs)[0] ?? null;
        setActiveLink(vigente);
        if (vigente) {
          const delay = Math.min(vigente.expiresAtMs - now + 100, 2_147_483_647);
          expiryTimer = window.setTimeout(() => setActiveLink(null), delay);
        }
      },
      () => showToast('No se pudieron consultar los enlaces públicos.', 'error')
    );
    return () => {
      if (expiryTimer) window.clearTimeout(expiryTimer);
      unsubscribe();
    };
  }, [rol, showToast]);

  if (rol !== 'ADMIN') return null;

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const gestionarEnlace = httpsCallable(functions, 'gestionarEnlacePublico');
      const response = await gestionarEnlace({ accion: 'CREAR' });
      const token = (response.data as { token: string }).token;
      const url = `${window.location.origin}/publico/${token}`;
      try {
        await navigator.clipboard.writeText(url);
        showToast('Enlace público generado y copiado al portapapeles.', 'success');
      } catch {
        showToast(`Enlace público generado: ${url}`, 'info');
      }
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Error al generar enlace público.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!activeLink) return;
    setBusy(true);
    try {
      const gestionarEnlace = httpsCallable(functions, 'gestionarEnlacePublico');
      await gestionarEnlace({ accion: 'REVOCAR', token: activeLink.id });
      setConfirmRevokeOpen(false);
      showToast('El enlace público fue caducado correctamente.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Error al caducar el enlace público.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!activeLink) return;
    const url = `${window.location.origin}/publico/${activeLink.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Enlace copiado al portapapeles.', 'success');
    } catch {
      showToast(`Copia manual requerida: ${url}`, 'info');
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-c3-accent-soft text-c3-navy-800 dark:text-c3-accent">
            <Globe size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0 text-xs">
            <span className="font-bold text-c3-text">Mapa Público en Vivo</span>
            <span className="mx-2 text-c3-border-strong">·</span>
            <span className="text-c3-text-secondary">
              {activeLink
                ? `Activo hasta ${new Date(activeLink.expiresAtMs).toLocaleTimeString('es-PE', { timeZone: 'America/Lima' })}`
                : 'Sin enlace activo'}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeLink ? (
            <>
              <button type="button" onClick={handleCopy} className="btn btn--ghost btn--sm">
                <Copy size={13} aria-hidden="true" /> Copiar URL
              </button>
              <button
                type="button"
                onClick={() => setConfirmRevokeOpen(true)}
                className="btn btn--danger btn--sm"
                disabled={busy}
              >
                <Link2Off size={13} aria-hidden="true" /> Caducar Enlace
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              className="btn btn--ghost btn--sm"
              disabled={busy}
            >
              {busy ? 'Generando...' : 'Generar Enlace'}
            </button>
          )}
        </div>
      </div>

      <C3Dialog
        open={confirmRevokeOpen}
        onClose={() => {
          if (!busy) setConfirmRevokeOpen(false);
        }}
        title="Revocar enlace público"
        maxWidth="420px"
      >
        <p className="mt-0 text-sm text-c3-text-secondary">
          ¿Desea caducar el enlace público activo? Nadie podrá seguir viendo las unidades con esta
          URL.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setConfirmRevokeOpen(false)}
            disabled={busy}
          >
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={handleRevoke} disabled={busy}>
            {busy ? 'Caducando...' : 'Sí, caducar enlace'}
          </button>
        </div>
      </C3Dialog>
    </>
  );
};
