export function getFriendlyErrorMessage(error: unknown, fallback: string): string {
  const errObj = error as { code?: string; message?: string } | null;
  const code = errObj?.code ?? '';

  switch (code) {
    case 'functions/unauthenticated':
    case 'unauthenticated':
      return 'Su sesión ha expirado. Vuelva a iniciar sesión.';
    case 'functions/permission-denied':
    case 'permission-denied':
      return 'No cuenta con permisos suficientes para realizar esta operación.';
    case 'functions/not-found':
    case 'not-found':
      return 'El registro solicitado no fue encontrado.';
    case 'functions/already-exists':
    case 'already-exists':
      return 'El registro ya existe en el sistema.';
    case 'functions/failed-precondition':
    case 'failed-precondition':
      return errObj?.message || 'El estado actual no permite completar esta acción.';
    case 'functions/invalid-argument':
    case 'invalid-argument':
      return errObj?.message || 'Los datos ingresados no son válidos.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con ese correo electrónico.';
    case 'auth/invalid-email':
      return 'El correo electrónico ingresado no es válido.';
    default:
      if (typeof errObj?.message === 'string' && errObj.message.trim() && !errObj.message.includes('FirebaseError:')) {
        return errObj.message;
      }
      return fallback;
  }
}
