import { useEffect, useRef } from 'react';
import { ShieldAlert } from 'lucide-react';

function playAlertSound(isCoaccion = false): () => void {
  try {
    const audioCtx = new AudioContext();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.frequency.value = isCoaccion ? 440 : 800;
    oscillator.type = isCoaccion ? 'sawtooth' : 'sine';
    gainNode.gain.value = 0.25;
    oscillator.start();

    let intervalId: number | undefined;
    if (isCoaccion) {
      let toggle = true;
      intervalId = window.setInterval(() => {
        gainNode.gain.value = toggle ? 0 : 0.25;
        toggle = !toggle;
      }, 200);
    }

    const stopTimeout = window.setTimeout(() => {
      if (intervalId) window.clearInterval(intervalId);
      try {
        oscillator.stop();
        void audioCtx.close();
      } catch {
        // Ignorar si ya estaba cerrado
      }
    }, isCoaccion ? 3000 : 800);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      window.clearTimeout(stopTimeout);
      try {
        oscillator.stop();
      } catch {
        // Ignorar si ya estaba detenido
      }
      void audioCtx.close().catch(() => null);
    };
  } catch {
    return () => {};
  }
}

export const AlertaCoaccion = ({ playSound = false }: { playSound?: boolean }) => {
  const soundPlayedRef = useRef(false);

  useEffect(() => {
    if (!playSound || soundPlayedRef.current) return;
    soundPlayedRef.current = true;
    return playAlertSound(true);
  }, [playSound]);

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className="alert-banner alert-banner--coaccion flex items-center justify-center gap-2.5 rounded-xl border border-purple-400/50 bg-gradient-to-r from-purple-900 via-purple-800 to-purple-900 px-4 py-2.5 text-xs font-extrabold tracking-wide text-white shadow-lg"
    >
      <ShieldAlert size={18} className="shrink-0 animate-pulse text-purple-200" aria-hidden="true" />
      <span>ALERTA DE COACCIÓN ACTIVA — PROCEDER CON SIGILO ABSOLUTO</span>
    </div>
  );
};
