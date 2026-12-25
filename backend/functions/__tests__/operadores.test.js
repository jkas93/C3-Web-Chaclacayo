const mockCreateUser = jest.fn();
const mockUpdateUser = jest.fn();
const mockDeleteUser = jest.fn();
const mockGetUser = jest.fn();
const mockSetCustomUserClaims = jest.fn();
const mockRevokeRefreshTokens = jest.fn();

const mockOperadorGet = jest.fn();
const mockOperadorSet = jest.fn();
const mockOperadorUpdate = jest.fn();
const mockOperadorDelete = jest.fn();
const mockPatrulleroGet = jest.fn();
const mockUsuariosQueryGet = jest.fn();
const mockCuadrantesAdd = jest.fn();
const mockExigirAdmin = jest.fn();
const mockRegistrarAuditoria = jest.fn();

jest.mock('../src/config/constants', () => ({
  ENFORCE_WEB_APP_CHECK: false,
}));

jest.mock('../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  withRequestId: (meta) => ({ requestId: 'test-req-1', ...meta }),
}));

jest.mock('../src/config/firebase', () => {
  const FieldValue = { serverTimestamp: () => 'MOCK_TS' };
  const admin = {
    firestore: { FieldValue },
    auth: () => ({
      createUser: mockCreateUser,
      updateUser: mockUpdateUser,
      deleteUser: mockDeleteUser,
      getUser: mockGetUser,
      setCustomUserClaims: mockSetCustomUserClaims,
      revokeRefreshTokens: mockRevokeRefreshTokens,
    }),
  };

  const db = {
    collection: (name) => {
      if (name === 'operadores_c3') {
        return {
          doc: (uid) => ({
            get: () => mockOperadorGet(uid),
            set: (data) => mockOperadorSet(uid, data),
            update: (data) => mockOperadorUpdate(uid, data),
            delete: () => mockOperadorDelete(uid),
          }),
        };
      }
      if (name === 'patrulleros') {
        return {
          doc: (uid) => ({
            get: () => mockPatrulleroGet(uid),
          }),
        };
      }
      if (name === 'usuarios') {
        return {
          where: () => ({
            limit: () => ({
              get: () => mockUsuariosQueryGet(),
            }),
          }),
        };
      }
      if (name === 'cuadrantes') {
        return {
          add: (data) => mockCuadrantesAdd(data),
        };
      }
      throw new Error(`Colección no mockeada: ${name}`);
    },
  };

  return { admin, db, messaging: {} };
});

jest.mock('../src/services/authGuards', () => ({
  exigirAdministradorActivo: (...args) => mockExigirAdmin(...args),
}));

jest.mock('../src/services/audit', () => ({
  registrarAuditoria: (...args) => mockRegistrarAuditoria(...args),
}));

const {
  crearOperadorC3,
  editarOperadorC3,
  cambiarEstadoOperadorC3,
  sincronizarClaimsSesion,
} = require('../src/callables/operadores');

describe('Callables de Operadores C3', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExigirAdmin.mockResolvedValue({ uid: 'admin-1', rol: 'ADMIN', activo: true });
    mockRegistrarAuditoria.mockResolvedValue(undefined);
    mockSetCustomUserClaims.mockResolvedValue(undefined);
    mockUpdateUser.mockResolvedValue(undefined);
    mockRevokeRefreshTokens.mockResolvedValue(undefined);
    mockOperadorSet.mockResolvedValue(undefined);
    mockOperadorUpdate.mockResolvedValue(undefined);
    mockOperadorDelete.mockResolvedValue(undefined);
    mockDeleteUser.mockResolvedValue(undefined);
  });

  test('crearOperadorC3 rechaza rol ADMIN y revierte Auth si falla Firestore', async () => {
    await expect(
      crearOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: {
          email: 'bad@chaclacayo.gob.pe',
          password: 'Password123',
          nombre: 'Admin Extra',
          rol: 'ADMIN',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });

    mockCreateUser.mockResolvedValueOnce({ uid: 'op-fail' });
    mockOperadorSet.mockRejectedValueOnce(new Error('firestore down'));

    await expect(
      crearOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: {
          email: 'nuevo@chaclacayo.gob.pe',
          password: 'Password123',
          nombre: 'Nuevo Operador',
          rol: 'POLICIA',
        },
      })
    ).rejects.toMatchObject({ code: 'internal' });

    expect(mockOperadorDelete).toHaveBeenCalledWith('op-fail');
    expect(mockDeleteUser).toHaveBeenCalledWith('op-fail');
  });

  test('editarOperadorC3 protege autoedición, cuentas ADMIN y revoca tokens cuando cambia el rol', async () => {
    await expect(
      editarOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: { uid: 'admin-1', nombre: 'Yo Mismo', rol: 'SALUD' },
      })
    ).rejects.toMatchObject({ code: 'failed-precondition' });

    mockOperadorGet.mockResolvedValueOnce({ exists: false });
    await expect(
      editarOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: { uid: 'missing-uid', nombre: 'Inexistente', rol: 'POLICIA' },
      })
    ).rejects.toMatchObject({ code: 'not-found' });

    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'admin-2', rol: 'ADMIN', nombre: 'Otro Admin' }),
    });
    await expect(
      editarOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: { uid: 'admin-2', nombre: 'Intento', rol: 'BOMBEROS' },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });

    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'op-1', rol: 'POLICIA', nombre: 'Carlos Antiguo' }),
    });

    const result = await editarOperadorC3.run({
      auth: { uid: 'admin-1' },
      data: { uid: 'op-1', nombre: 'Carlos Salud', rol: 'SALUD' },
    });

    expect(result).toEqual({ success: true });
    expect(mockUpdateUser).toHaveBeenCalledWith('op-1', { displayName: 'Carlos Salud' });
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith('op-1', { role: 'SALUD' });
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('op-1');
    expect(mockOperadorUpdate).toHaveBeenCalledWith(
      'op-1',
      expect.objectContaining({
        nombre: 'Carlos Salud',
        rol: 'SALUD',
        actualizadoPor: 'admin-1',
      })
    );
    expect(mockRegistrarAuditoria).toHaveBeenCalledWith(
      'OPERADOR_EDITADO',
      'admin-1',
      null,
      expect.stringContaining('UID: op-1')
    );
  });

  test('cambiarEstadoOperadorC3 desactiva con motivo y reactiva restaurando claims', async () => {
    await expect(
      cambiarEstadoOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: { uid: 'admin-1', activo: false, motivo: 'Auto bloqueo' },
      })
    ).rejects.toMatchObject({ code: 'failed-precondition' });

    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'admin-2', rol: 'ADMIN', activo: true }),
    });
    await expect(
      cambiarEstadoOperadorC3.run({
        auth: { uid: 'admin-1' },
        data: { uid: 'admin-2', activo: false, motivo: 'Motivo válido' },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });

    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'op-1', rol: 'BOMBEROS', activo: true }),
    });

    const offRes = await cambiarEstadoOperadorC3.run({
      auth: { uid: 'admin-1' },
      data: { uid: 'op-1', activo: false, motivo: 'Rotación mensual' },
    });

    expect(offRes).toEqual({ success: true, activo: false });
    expect(mockUpdateUser).toHaveBeenCalledWith('op-1', { disabled: true });
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('op-1');
    expect(mockOperadorUpdate).toHaveBeenCalledWith(
      'op-1',
      expect.objectContaining({
        activo: false,
        desactivadoPor: 'admin-1',
        motivoDesactivacion: 'Rotación mensual',
      })
    );
    expect(mockRegistrarAuditoria).toHaveBeenCalledWith(
      'OPERADOR_DESACTIVADO',
      'admin-1',
      null,
      expect.stringContaining('Motivo: Rotación mensual')
    );

    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'op-1', rol: 'BOMBEROS', activo: false }),
    });

    const onRes = await cambiarEstadoOperadorC3.run({
      auth: { uid: 'admin-1' },
      data: { uid: 'op-1', activo: true },
    });

    expect(onRes).toEqual({ success: true, activo: true });
    expect(mockUpdateUser).toHaveBeenCalledWith('op-1', { disabled: false });
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith('op-1', { role: 'BOMBEROS' });
    expect(mockRegistrarAuditoria).toHaveBeenCalledWith(
      'OPERADOR_REACTIVADO',
      'admin-1',
      null,
      'UID: op-1'
    );
  });

  test('sincronizarClaimsSesion rechaza cuentas deshabilitadas y asigna rol de operador activo', async () => {
    mockGetUser.mockResolvedValueOnce({ uid: 'op-disabled', disabled: true });
    mockOperadorGet.mockResolvedValueOnce({ exists: false });
    mockPatrulleroGet.mockResolvedValueOnce({ exists: false });
    mockUsuariosQueryGet.mockResolvedValueOnce({ empty: true, docs: [] });

    await expect(
      sincronizarClaimsSesion.run({ auth: { uid: 'op-disabled' }, data: {} })
    ).rejects.toMatchObject({ code: 'permission-denied' });

    mockGetUser.mockResolvedValueOnce({ uid: 'op-1', disabled: false });
    mockOperadorGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ uid: 'op-1', rol: 'SALUD', activo: true }),
    });
    mockPatrulleroGet.mockResolvedValueOnce({ exists: false });
    mockUsuariosQueryGet.mockResolvedValueOnce({ empty: true, docs: [] });

    const syncRes = await sincronizarClaimsSesion.run({ auth: { uid: 'op-1' }, data: {} });
    expect(syncRes).toEqual({ success: true, role: 'SALUD' });
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith('op-1', { role: 'SALUD' });
  });
});
