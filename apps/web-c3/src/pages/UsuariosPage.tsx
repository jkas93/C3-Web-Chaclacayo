import { useState } from 'react';
import { useUsuarios } from '../hooks/useUsuarios';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import type { Usuario } from '../types/Usuario';
import { C3Dialog } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';

const PHONE_REGEX = /^9\d{8}$/;

export const UsuariosPage = () => {
  const { usuarios, loading, error: usuariosError, truncated } = useUsuarios();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [resettingDni, setResettingDni] = useState<string | null>(null);
  const [resetTargetDni, setResetTargetDni] = useState<string | null>(null);
  const [provisioningDni, setProvisioningDni] = useState<string | null>(null);
  const [isProvisionOpen, setIsProvisionOpen] = useState(false);
  const [provisionForm, setProvisionForm] = useState({ dni: '', claveTemporal: '', confirmarClave: '' });
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [provisionNotice, setProvisionNotice] = useState<string | null>(null);
  const [deactivatingDni, setDeactivatingDni] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<{ dni: string; motivo: string; error: string | null } | null>(null);

  // --- REGISTRO STATE ---
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    nombre: '', dni: '', telefono: '', direccion: '',
    correo: '', fechaNacimiento: '', contactoEmergenciaNombre: '', contactoEmergenciaTelefono: '',
    claveTemporal: '', pinNormal: '', pinCoaccion: '',
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // --- EDICIÓN STATE ---
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    nombre: '', telefono: '', direccion: '',
    correo: '', fechaNacimiento: '', contactoEmergenciaNombre: '', contactoEmergenciaTelefono: '',
    dni: '',
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    const {
      nombre, dni, telefono, direccion, correo, fechaNacimiento,
      contactoEmergenciaNombre, contactoEmergenciaTelefono, claveTemporal, pinNormal, pinCoaccion,
    } = regForm;

    if (!nombre.trim() || !dni.trim() || !telefono.trim() || !direccion.trim() || !claveTemporal || !pinNormal.trim() || !pinCoaccion.trim()) {
      return setRegError('Complete los campos obligatorios (*).');
    }
    if (!/^\d{8}$/.test(dni.trim())) return setRegError('El DNI debe tener exactamente 8 dígitos.');
    if (!PHONE_REGEX.test(telefono.trim())) return setRegError('Teléfono inválido (debe tener 9 dígitos y empezar con 9).');
    if (contactoEmergenciaTelefono.trim() && !PHONE_REGEX.test(contactoEmergenciaTelefono.trim())) {
      return setRegError('El teléfono de contacto de emergencia debe tener 9 dígitos y empezar con 9.');
    }
    if (pinNormal.length !== 4 || pinCoaccion.length !== 4) return setRegError('Los PINs deben ser exactamente de 4 dígitos.');
    if (pinNormal === pinCoaccion) return setRegError('El PIN de coacción debe ser distinto al normal.');
    if (claveTemporal.length < 8 || claveTemporal.length > 128) {
      return setRegError('La clave temporal debe tener entre 8 y 128 caracteres.');
    }
    if (/\s/.test(claveTemporal)) {
      return setRegError('La clave temporal no puede contener espacios.');
    }

    setRegLoading(true);
    try {
      const crearVecino = httpsCallable(functions, 'crearVecino');
      await crearVecino({
        nombre, dni, telefono, direccion, correo, fechaNacimiento,
        contactoEmergenciaNombre, contactoEmergenciaTelefono,
        claveTemporal, pinNormal, pinCoaccion,
      });

      showToast('Vecino registrado correctamente.', 'success');
      setIsRegisterOpen(false);
      setRegForm({
        nombre: '', dni: '', telefono: '', direccion: '',
        correo: '', fechaNacimiento: '', contactoEmergenciaNombre: '', contactoEmergenciaTelefono: '',
        claveTemporal: '', pinNormal: '', pinCoaccion: '',
      });
    } catch (err: unknown) {
      setRegError(getFriendlyErrorMessage(err, 'Error al registrar al vecino.'));
    } finally {
      setRegLoading(false);
    }
  };

  const openEditModal = (u: Usuario) => {
    setEditError(null);
    setEditForm({
      dni: u.dni,
      nombre: u.nombre || '',
      telefono: u.telefono || '',
      direccion: u.direccion || '',
      correo: u.correo || '',
      fechaNacimiento: u.fechaNacimiento || '',
      contactoEmergenciaNombre: u.contactoEmergenciaNombre || '',
      contactoEmergenciaTelefono: u.contactoEmergenciaTelefono || '',
    });
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    const { dni, nombre, telefono, direccion, correo, fechaNacimiento, contactoEmergenciaNombre, contactoEmergenciaTelefono } = editForm;

    if (!nombre.trim() || !telefono.trim() || !direccion.trim()) {
      return setEditError('Complete los campos obligatorios (*).');
    }
    if (!PHONE_REGEX.test(telefono.trim())) return setEditError('Teléfono inválido (9 dígitos, empieza con 9).');
    if (contactoEmergenciaTelefono.trim() && !PHONE_REGEX.test(contactoEmergenciaTelefono.trim())) {
      return setEditError('El teléfono de contacto de emergencia debe tener 9 dígitos y empezar con 9.');
    }

    setEditLoading(true);
    try {
      const editarVecino = httpsCallable(functions, 'editarVecino');
      await editarVecino({
        dni, nombre, telefono, direccion, correo, fechaNacimiento,
        contactoEmergenciaNombre, contactoEmergenciaTelefono,
      });

      showToast('Vecino actualizado correctamente.', 'success');
      setIsEditOpen(false);
    } catch (err: unknown) {
      setEditError(getFriendlyErrorMessage(err, 'Error al actualizar al vecino.'));
    } finally {
      setEditLoading(false);
    }
  };

  const handleResetDispositivo = async () => {
    if (!resetTargetDni) return;
    const dni = resetTargetDni;
    setResettingDni(dni);
    try {
      const resetFn = httpsCallable(functions, 'resetearDispositivoVecino');
      await resetFn({ vecinoDni: dni });
      setResetTargetDni(null);
      showToast(`Dispositivo del vecino ${dni} reseteado correctamente.`, 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'No se pudo resetear el dispositivo.'), 'error');
    } finally {
      setResettingDni(null);
    }
  };

  const openProvisionModal = (dni: string) => {
    setProvisionError(null);
    setProvisionForm({ dni, claveTemporal: '', confirmarClave: '' });
    setIsProvisionOpen(true);
  };

  const handleProvisionarAcceso = async (e: React.FormEvent) => {
    e.preventDefault();
    const { dni, claveTemporal, confirmarClave } = provisionForm;
    setProvisionError(null);
    setProvisionNotice(null);
    if (claveTemporal.length < 8 || claveTemporal.length > 128) {
      return setProvisionError('La clave temporal debe tener entre 8 y 128 caracteres.');
    }
    if (/\s/.test(claveTemporal)) {
      return setProvisionError('La clave temporal no puede contener espacios.');
    }
    if (claveTemporal !== confirmarClave) {
      return setProvisionError('Las claves temporales no coinciden.');
    }

    setProvisioningDni(dni);
    try {
      const provisionar = httpsCallable(functions, 'provisionarAccesoVecino');
      await provisionar({ dni, claveTemporal });
      setIsProvisionOpen(false);
      setProvisionForm({ dni: '', claveTemporal: '', confirmarClave: '' });
      setProvisionNotice(`Acceso de ${dni} provisionado. Entregue la clave temporal personalmente al vecino.`);
      showToast(`Acceso temporal provisionado para ${dni}.`, 'success');
    } catch (error) {
      setProvisionError(getFriendlyErrorMessage(error, 'No se pudo provisionar el acceso.'));
    } finally {
      setProvisioningDni(null);
    }
  };

  const handleDesactivarVecino = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deactivateTarget) return;
    const motivo = deactivateTarget.motivo.trim();
    if (motivo.length < 5) {
      setDeactivateTarget({ ...deactivateTarget, error: 'Indique un motivo de al menos 5 caracteres.' });
      return;
    }

    setDeactivatingDni(deactivateTarget.dni);
    try {
      const desactivar = httpsCallable(functions, 'desactivarVecino');
      await desactivar({ dni: deactivateTarget.dni, motivo });
      showToast(`Vecino ${deactivateTarget.dni} desactivado y sesión revocada.`, 'success');
      setDeactivateTarget(null);
    } catch (error) {
      setDeactivateTarget(prev => prev ? {
        ...prev,
        error: getFriendlyErrorMessage(error, 'No se pudo desactivar al vecino.'),
      } : null);
    } finally {
      setDeactivatingDni(null);
    }
  };

  const colSpanBase = 5;
  const colSpanTotal = isAdmin ? colSpanBase + 2 : colSpanBase;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <header className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <h1 className="page-header__title" id="usuarios-heading">Registro de Vecinos</h1>
          <div
            style={{ background: '#e3f2fd', color: '#1976d2', padding: '4px 12px', borderRadius: 'var(--c3-radius-pill)', fontWeight: 'bold' }}
            role="status"
          >
            Total: {usuarios.length}
          </div>
        </div>
        {isAdmin && (
          <button className="btn btn--primary" onClick={() => setIsRegisterOpen(true)}>
            + Registrar Vecino
          </button>
        )}
      </header>

      <div style={{ flex: 1, overflow: 'auto', padding: '1.5rem' }} role="region" aria-labelledby="usuarios-heading">
        {usuariosError && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px 14px', borderRadius: '6px', marginBottom: '12px' }}>
            {usuariosError}
          </div>
        )}

        {truncated && (
          <div role="status" style={{ background: '#FFF8E1', color: '#8D6E00', padding: '10px 14px', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>
            Mostrando los últimos 200 registros del padrón.
          </div>
        )}

        {provisionNotice && (
          <div role="status" style={{ background: '#E8F5E9', color: '#1B5E20', padding: '10px 14px', borderRadius: '6px', marginBottom: '12px' }}>
            {provisionNotice}
          </div>
        )}

        {loading ? (
          <p role="status" aria-live="polite">Cargando vecinos...</p>
        ) : (
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="data-table" aria-describedby="usuarios-caption">
              <caption id="usuarios-caption" className="sr-only">
                Listado de vecinos registrados en el sistema
              </caption>
              <thead>
                <tr>
                  <th scope="col">DNI</th>
                  <th scope="col">Nombre</th>
                  <th scope="col">Teléfono</th>
                  <th scope="col">Dirección</th>
                  <th scope="col">Fecha Registro</th>
                  {isAdmin && <th scope="col">Dispositivo</th>}
                  {isAdmin && <th scope="col">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {usuarios.map(u => (
                  <tr key={u.uid} style={{ opacity: u.activo === false ? 0.65 : 1 }}>
                    <td style={{ fontWeight: 'bold' }}>{u.dni}</td>
                    <td>
                      {u.nombre}
                      {u.activo === false && (
                        <span style={{
                          marginLeft: '8px', fontSize: '0.7rem', fontWeight: 700,
                          background: '#FFEBEE', color: '#C62828', padding: '2px 6px', borderRadius: '4px',
                        }}>
                          Inactivo
                        </span>
                      )}
                    </td>
                    <td>{u.telefono}</td>
                    <td style={{ color: 'var(--c3-text-secondary)' }}>{u.direccion}</td>
                    <td style={{ color: 'var(--c3-text-secondary)', fontSize: '0.9em' }}>
                      {new Date(u.creadoEnMs).toLocaleString('es-PE', { timeZone: 'America/Lima' })}
                    </td>

                    {isAdmin && (
                      <td>
                        {u.deviceId ? (
                          <span style={{
                            fontSize: '0.75rem',
                            background: '#E8F5E9', color: '#2E7D32',
                            padding: '2px 6px', borderRadius: '4px',
                            fontFamily: 'monospace',
                          }}>
                            ✅ {u.deviceId.slice(0, 8)}…
                          </span>
                        ) : (
                          <span style={{
                            fontSize: '0.75rem',
                            background: '#FFF3E0', color: '#E65100',
                            padding: '2px 6px', borderRadius: '4px',
                          }}>
                            ⚠ Sin vincular
                          </span>
                        )}
                      </td>
                    )}

                    {isAdmin && (
                      <td>
                        <span style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn--ghost"
                            style={{ fontSize: '0.75rem', padding: '4px 8px', borderColor: '#6A1B9A', color: '#6A1B9A' }}
                            onClick={() => openProvisionModal(u.dni)}
                            disabled={provisioningDni === u.dni}
                            title="Crear o restablecer la clave de acceso"
                          >
                            {provisioningDni === u.dni ? 'Procesando...' : 'Clave acceso'}
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost"
                            style={{ fontSize: '0.75rem', padding: '4px 8px', borderColor: '#1976d2', color: '#1976d2' }}
                            onClick={() => openEditModal(u)}
                            title="Editar datos del vecino"
                          >
                            ✏️ Editar
                          </button>

                          {u.activo !== false && (
                            <button
                              type="button"
                              className="btn btn--ghost"
                              style={{ fontSize: '0.75rem', padding: '4px 8px', borderColor: '#C62828', color: '#C62828' }}
                              onClick={() => setDeactivateTarget({ dni: u.dni, motivo: '', error: null })}
                              disabled={deactivatingDni === u.dni}
                              title="Desactivar cuenta y bloquear el acceso"
                            >
                              {deactivatingDni === u.dni ? 'Desactivando...' : 'Desactivar'}
                            </button>
                          )}

                          {u.deviceId && (
                            <button
                              type="button"
                              id={`reset-device-${u.dni}`}
                              className="btn btn--ghost"
                              style={{ fontSize: '0.75rem', padding: '4px 8px', color: '#E65100', borderColor: '#E65100' }}
                              onClick={() => setResetTargetDni(u.dni)}
                              title="Liberar dispositivo"
                            >
                              📱 Reset
                            </button>
                          )}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
                {usuarios.length === 0 && (
                  <tr>
                    <td colSpan={colSpanTotal} style={{ padding: '24px', textAlign: 'center', color: 'var(--c3-text-muted)' }}>
                      No hay vecinos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* --- MODAL REGISTRAR --- */}
      <C3Dialog
        open={isRegisterOpen}
        onClose={() => {
          if (!regLoading) {
            setIsRegisterOpen(false);
            setRegError(null);
          }
        }}
        title="Registrar Nuevo Vecino"
        maxWidth="640px"
      >
        {regError && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '4px', marginBottom: '16px', fontSize: '0.9rem' }}>
            {regError}
          </div>
        )}
        <form onSubmit={handleRegister}>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 250px' }}>
              <h3 style={{ fontSize: '1rem', color: '#1976d2', borderBottom: '1px solid #e0e0e0', paddingBottom: '4px', marginBottom: '12px' }}>Datos Principales (*)</h3>
              <div className="form-group">
                <label htmlFor="reg-dni" className="form-label">DNI (*)</label>
                <input id="reg-dni" className="form-input" type="text" maxLength={8} value={regForm.dni} onChange={e => setRegForm({ ...regForm, dni: e.target.value.replace(/\D/g, '') })} required />
              </div>
              <div className="form-group">
                <label htmlFor="reg-nombre" className="form-label">Nombre Completo (*)</label>
                <input id="reg-nombre" className="form-input" type="text" value={regForm.nombre} onChange={e => setRegForm({ ...regForm, nombre: e.target.value })} required />
              </div>
              <div className="form-group">
                <label htmlFor="reg-telefono" className="form-label">Teléfono (*)</label>
                <input id="reg-telefono" className="form-input" type="text" maxLength={9} value={regForm.telefono} onChange={e => setRegForm({ ...regForm, telefono: e.target.value.replace(/\D/g, '') })} required />
              </div>
              <div className="form-group">
                <label htmlFor="reg-direccion" className="form-label">Dirección (*)</label>
                <input id="reg-direccion" className="form-input" type="text" value={regForm.direccion} onChange={e => setRegForm({ ...regForm, direccion: e.target.value })} required />
              </div>
            </div>

            <div style={{ flex: '1 1 250px' }}>
              <h3 style={{ fontSize: '1rem', color: '#388e3c', borderBottom: '1px solid #e0e0e0', paddingBottom: '4px', marginBottom: '12px' }}>Perfil y Emergencia</h3>
              <div className="form-group">
                <label htmlFor="reg-correo" className="form-label">Correo Electrónico</label>
                <input id="reg-correo" className="form-input" type="email" value={regForm.correo} onChange={e => setRegForm({ ...regForm, correo: e.target.value })} placeholder="Opcional" />
              </div>
              <div className="form-group">
                <label htmlFor="reg-fecha-nac" className="form-label">Fecha de Nacimiento</label>
                <input id="reg-fecha-nac" className="form-input" type="date" value={regForm.fechaNacimiento} onChange={e => setRegForm({ ...regForm, fechaNacimiento: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="reg-contacto-nombre" className="form-label">Contacto: Nombre</label>
                <input id="reg-contacto-nombre" className="form-input" type="text" value={regForm.contactoEmergenciaNombre} onChange={e => setRegForm({ ...regForm, contactoEmergenciaNombre: e.target.value })} placeholder="Familiar, amigo..." />
              </div>
              <div className="form-group">
                <label htmlFor="reg-contacto-tel" className="form-label">Contacto: Teléfono</label>
                <input id="reg-contacto-tel" className="form-input" type="text" maxLength={9} value={regForm.contactoEmergenciaTelefono} onChange={e => setRegForm({ ...regForm, contactoEmergenciaTelefono: e.target.value.replace(/\D/g, '') })} placeholder="999888777" />
              </div>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="reg-clave-temporal" className="form-label">Clave temporal de acceso (*)</label>
            <input
              id="reg-clave-temporal"
              className="form-input"
              type="password"
              minLength={8}
              maxLength={128}
              value={regForm.claveTemporal}
              onChange={e => setRegForm({ ...regForm, claveTemporal: e.target.value })}
              placeholder="Mínimo 8 caracteres, sin espacios"
              required
            />
            <small>Entréguela personalmente al vecino; no se almacena en el navegador.</small>
          </div>

          <h3 style={{ fontSize: '1rem', color: '#d32f2f', borderBottom: '1px solid #e0e0e0', paddingBottom: '4px', marginBottom: '12px', marginTop: '8px' }}>Seguridad de Pines (*)</h3>
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="reg-pin-normal" className="form-label">PIN Normal (*)</label>
              <input id="reg-pin-normal" className="form-input" type="password" maxLength={4} value={regForm.pinNormal} onChange={e => setRegForm({ ...regForm, pinNormal: e.target.value.replace(/\D/g, '') })} placeholder="4 dígitos" required />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="reg-pin-coaccion" className="form-label">PIN Coacción (*)</label>
              <input id="reg-pin-coaccion" className="form-input" type="password" maxLength={4} value={regForm.pinCoaccion} onChange={e => setRegForm({ ...regForm, pinCoaccion: e.target.value.replace(/\D/g, '') })} placeholder="4 dígitos" required />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
            <button type="submit" className="btn btn--primary" style={{ flex: 1 }} disabled={regLoading}>
              {regLoading ? 'Registrando...' : 'Registrar Vecino'}
            </button>
            <button type="button" className="btn btn--ghost" style={{ flex: 1 }} onClick={() => setIsRegisterOpen(false)} disabled={regLoading}>
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL PROVISIONAR ACCESO --- */}
      <C3Dialog
        open={isProvisionOpen}
        onClose={() => {
          if (provisioningDni === null) setIsProvisionOpen(false);
        }}
        title="Crear clave temporal"
        maxWidth="460px"
      >
        <p style={{ color: 'var(--c3-text-muted)', fontSize: '0.9rem', marginBottom: '16px' }}>
          Vecino con DNI {provisionForm.dni}. La clave se invalidará cuando el vecino cree su clave personal.
        </p>
        {provisionError && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '4px', marginBottom: '16px', fontSize: '0.9rem' }}>
            {provisionError}
          </div>
        )}
        <form onSubmit={handleProvisionarAcceso}>
          <div className="form-group">
            <label className="form-label" htmlFor="provision-access-key">Nueva clave temporal</label>
            <input
              id="provision-access-key"
              className="form-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              value={provisionForm.claveTemporal}
              onChange={e => setProvisionForm({ ...provisionForm, claveTemporal: e.target.value })}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="provision-access-key-confirm">Confirmar clave temporal</label>
            <input
              id="provision-access-key-confirm"
              className="form-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              value={provisionForm.confirmarClave}
              onChange={e => setProvisionForm({ ...provisionForm, confirmarClave: e.target.value })}
              required
            />
          </div>
          <small>Entréguela personalmente; la consola no la almacenará ni volverá a mostrarla.</small>
          <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
            <button type="submit" className="btn btn--primary" style={{ flex: 1 }} disabled={provisioningDni !== null}>
              {provisioningDni ? 'Provisionando...' : 'Confirmar acceso'}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              style={{ flex: 1 }}
              onClick={() => setIsProvisionOpen(false)}
              disabled={provisioningDni !== null}
            >
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL EDITAR --- */}
      <C3Dialog
        open={isEditOpen}
        onClose={() => {
          if (!editLoading) setIsEditOpen(false);
        }}
        title={`Editar Vecino (DNI: ${editForm.dni})`}
        maxWidth="620px"
      >
        <p style={{ color: 'var(--c3-text-muted)', fontSize: '0.85rem', marginBottom: '16px', marginTop: 0 }}>
          Nota: El DNI y los PINs no se pueden editar por seguridad.
        </p>

        {editError && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '4px', marginBottom: '16px', fontSize: '0.9rem' }}>
            {editError}
          </div>
        )}

        <form onSubmit={handleEditSubmit}>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 250px' }}>
              <h3 style={{ fontSize: '1rem', color: '#1976d2', borderBottom: '1px solid #e0e0e0', paddingBottom: '4px', marginBottom: '12px' }}>Datos Principales (*)</h3>
              <div className="form-group">
                <label htmlFor="edit-nombre" className="form-label">Nombre Completo (*)</label>
                <input id="edit-nombre" className="form-input" type="text" value={editForm.nombre} onChange={e => setEditForm({ ...editForm, nombre: e.target.value })} required />
              </div>
              <div className="form-group">
                <label htmlFor="edit-telefono" className="form-label">Teléfono (*)</label>
                <input id="edit-telefono" className="form-input" type="text" maxLength={9} value={editForm.telefono} onChange={e => setEditForm({ ...editForm, telefono: e.target.value.replace(/\D/g, '') })} required />
              </div>
              <div className="form-group">
                <label htmlFor="edit-direccion" className="form-label">Dirección (*)</label>
                <input id="edit-direccion" className="form-input" type="text" value={editForm.direccion} onChange={e => setEditForm({ ...editForm, direccion: e.target.value })} required />
              </div>
            </div>

            <div style={{ flex: '1 1 250px' }}>
              <h3 style={{ fontSize: '1rem', color: '#388e3c', borderBottom: '1px solid #e0e0e0', paddingBottom: '4px', marginBottom: '12px' }}>Perfil y Emergencia</h3>
              <div className="form-group">
                <label htmlFor="edit-correo" className="form-label">Correo Electrónico</label>
                <input id="edit-correo" className="form-input" type="email" value={editForm.correo} onChange={e => setEditForm({ ...editForm, correo: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-fecha-nac" className="form-label">Fecha de Nacimiento</label>
                <input id="edit-fecha-nac" className="form-input" type="date" value={editForm.fechaNacimiento} onChange={e => setEditForm({ ...editForm, fechaNacimiento: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-contacto-nombre" className="form-label">Contacto: Nombre</label>
                <input id="edit-contacto-nombre" className="form-input" type="text" value={editForm.contactoEmergenciaNombre} onChange={e => setEditForm({ ...editForm, contactoEmergenciaNombre: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-contacto-tel" className="form-label">Contacto: Teléfono</label>
                <input id="edit-contacto-tel" className="form-input" type="text" maxLength={9} value={editForm.contactoEmergenciaTelefono} onChange={e => setEditForm({ ...editForm, contactoEmergenciaTelefono: e.target.value.replace(/\D/g, '') })} />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
            <button type="submit" className="btn btn--primary" style={{ flex: 1 }} disabled={editLoading}>
              {editLoading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
            <button type="button" className="btn btn--ghost" style={{ flex: 1 }} onClick={() => setIsEditOpen(false)} disabled={editLoading}>
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL DESACTIVAR VECINO --- */}
      <C3Dialog
        open={deactivateTarget !== null}
        onClose={() => {
          if (deactivatingDni === null) setDeactivateTarget(null);
        }}
        title={`Desactivar vecino (DNI ${deactivateTarget?.dni ?? ''})`}
        maxWidth="480px"
      >
        {deactivateTarget && (
          <form onSubmit={handleDesactivarVecino} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--c3-text-muted)' }}>
              Se bloqueará el inicio de sesión del vecino y se revocarán sus sesiones activas.
            </p>
            {deactivateTarget.error && (
              <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '6px', fontSize: '0.85rem' }}>
                {deactivateTarget.error}
              </div>
            )}
            <div className="form-group">
              <label htmlFor="desactivar-motivo" className="form-label">Motivo de desactivación (*)</label>
              <textarea
                id="desactivar-motivo"
                className="form-input"
                rows={3}
                minLength={5}
                value={deactivateTarget.motivo}
                onChange={e => setDeactivateTarget({ ...deactivateTarget, motivo: e.target.value, error: null })}
                required
                autoFocus
                disabled={deactivatingDni !== null}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn--ghost" onClick={() => setDeactivateTarget(null)} disabled={deactivatingDni !== null}>
                Cancelar
              </button>
              <button type="submit" className="btn btn--danger" disabled={deactivatingDni !== null || deactivateTarget.motivo.trim().length < 5}>
                {deactivatingDni ? 'Desactivando...' : 'Desactivar vecino'}
              </button>
            </div>
          </form>
        )}
      </C3Dialog>

      {/* --- MODAL RESET DISPOSITIVO --- */}
      <C3Dialog
        open={resetTargetDni !== null}
        onClose={() => {
          if (resettingDni === null) setResetTargetDni(null);
        }}
        title="Liberar dispositivo vinculado"
        maxWidth="440px"
      >
        <p style={{ marginTop: 0, color: 'var(--c3-text-muted)', fontSize: '0.9rem' }}>
          ¿Confirma desvincular el dispositivo del vecino con DNI <strong>{resetTargetDni}</strong>? Podrá iniciar sesión desde un teléfono distinto.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn btn--ghost" onClick={() => setResetTargetDni(null)} disabled={resettingDni !== null}>
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={() => void handleResetDispositivo()} disabled={resettingDni !== null}>
            {resettingDni ? 'Reseteando...' : 'Confirmar reset'}
          </button>
        </div>
      </C3Dialog>
    </div>
  );
};
