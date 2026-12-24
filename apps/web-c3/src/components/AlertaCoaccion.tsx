import { useEffect, useRef } from 'react';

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

export const AlertaCoaccion = () => {
  const soundPlayedRef = useRef(false);

  useEffect(() => {
    if (soundPlayedRef.current) return;
    soundPlayedRef.current = true;
    return playAlertSound(true);
  }, []);

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className="alert-banner alert-banner--coaccion"
    >
      🚨 ALERTA DE COACCIÓN ACTIVA — PROCEDER CON SIGILO ABSOLUTO 🚨
    </div>
  );
};
