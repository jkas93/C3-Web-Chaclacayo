import { useState } from 'react';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import { SERVICIO_CONFIG, TipoServicio } from '../types/enums';
import type { Patrullero } from '../types/Patrullero';
import { PublicLinkManager } from '../components/PublicLinkManager';
import { C3Dialog, C3Listbox, C3RadioGroup } from '../components/ui';
import type { C3ListboxOption, C3RadioOption } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';

const formatTimeAgo = (timestampMs: number | undefined): string => {
  if (!timestampMs) return 'Sin datos';
  const diff = Date.now() - timestampMs;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `hace ${seconds} seg`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `hace ${hours}h ${minutes % 60}m`;
};

const isStale = (timestampMs: number | undefined): boolean => {
  if (!timestampMs) return true;
  return Date.now() - timestampMs > 30 * 60 * 1000;
};

const TURNO_OPTIONS: C3ListboxOption[] = [
  { value: 'DIA', label: 'Día', icon: '☀️' },
  { value: 'NOCHE', label: 'Noche', icon: '🌙' },
];

export const PatrullerosPage = () => {
  const { rol } = useAuth();
  const { patrulleros, loading, error: patrullerosError } = usePatrulleros(rol);
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    unidad: '',
    placa: '',
    cip: '',
    turno: 'DIA',
    tipoServicio: (rol === 'ADMIN' || !rol ? '' : rol) as TipoServicio | '',
    email: '',
    password: '',
  });

  const openCreateModal = () => {
    setFormData({
      nombre: '',
      unidad: '',
      placa: '',
      cip: '',
      turno: 'DIA',
      tipoServicio: (rol === 'ADMIN' || !rol ? '' : rol) as TipoServicio | '',
      email: '',
      password: '',
    });
    setIsEditing(false);
    setEditingUid(null);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEditModal = (p: Patrullero) => {
    setFormData({
      nombre: p.nombre,
      unidad: p.unidad || '',
      placa: p.placa || '',
      cip: p.cip || '',
      turno: p.turno || 'DIA',
      tipoServicio: p.tipoServicio,
      email: p.email || '',
      password: '',
    });
    setIsEditing(true);
    setEditingUid(p.uid);
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.nombre.trim() || !formData.tipoServicio || !formData.unidad.trim()) {
      setErrorMsg('Por favor completa todos los campos obligatorios (*).');
      return;
    }

    if (!isEditing) {
      if (!formData.email.trim() || !formData.password) {
        setErrorMsg('Email y contraseña son obligatorios para crear.');
        return;
      }
      if (formData.password.length < 8) {
        setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (isEditing) {
        const editarPatrulleroFn = httpsCallable(functions, 'editarPatrullero');
        await editarPatrulleroFn({
          uid: editingUid,
          nombre: formData.nombre.trim(),
          unidad: formData.unidad.trim(),
          placa: formData.placa.trim().toUpperCase(),
          cip: formData.cip.trim(),
          turno: formData.turno,
          tipoServicio: formData.tipoServicio,
        });
        showToast('Unidad actualizada correctamente.', 'success');
      } else {
        const crearPatrulleroFn = httpsCallable(functions, 'crearPatrullero');
        await crearPatrulleroFn({
          nombre: formData.nombre.trim(),
          unidad: formData.unidad.trim(),
          placa: formData.placa.trim().toUpperCase(),
          cip: formData.cip.trim(),
          turno: formData.turno,
          tipoServicio: formData.tipoServicio,
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        });
        showToast('Unidad creada correctamente.', 'success');
      }

      setShowModal(false);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, `Error al ${isEditing ? 'editar' : 'crear'} unidad.`));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'DISPONIBLE':        return 'var(--c3-success, #4CAF50)';
      case 'EN_SERVICIO':       return 'var(--c3-warning-dark, #F57C00)';
      default:                  return '#757575';
    }
  };

  const servicioOptions: C3RadioOption[] = (Object.values(TipoServicio) as TipoServicio[])
    .filter(tipo => rol === 'ADMIN' || tipo === rol)
    .map(tipo => {
      const cfg = SERVICIO_CONFIG[tipo];
      return {
        value: tipo,
        label: cfg.label,
        icon: cfg.emoji,
        color: cfg.color,
        bgColor: cfg.bgColor,
      };
    });

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <header className="page-header">
        <h1 className="page-header__title" id="patrulleros-heading">Gestión de Unidades Móviles</h1>
        {rol === 'ADMIN' && (
          <button
            id="add-patrullero-btn"
            onClick={openCreateModal}
            className="btn btn--primary"
            aria-label="Agregar nueva unidad móvil"
          >
            + Nueva Unidad
          </button>
        )}
      </header>

      <div style={{ flex: 1, overflow: 'auto', padding: '1.5rem' }} role="region" aria-labelledby="patrulleros-heading">
        <PublicLinkManager rol={rol} />

        {patrullerosError && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '12px 16px', borderRadius: '8px', marginBottom: '1rem' }}>
            {patrullerosError}
          </div>
        )}

        {loading ? (
          <p role="status">Cargando unidades...</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
            {patrulleros.map(p => {
              const stale = isStale(p.ultimaActualizacion);
              const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
              const servCfg = SERVICIO_CONFIG[p.tipoServicio] ?? { emoji: '❓', label: p.tipoServicio, color: '#666', bgColor: '#eee' };

              return (
                <article
                  key={p.uid}
                  className="card"
                  style={{
                    borderLeft: `4px solid ${servCfg.color}`,
                    opacity: shouldWarn ? 0.75 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: '4px',
                      background: servCfg.bgColor, color: servCfg.color,
                      padding: '2px 8px', borderRadius: '12px',
                      fontSize: '0.75rem', fontWeight: 'bold',
                    }}>
                      {servCfg.emoji} {servCfg.label}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {shouldWarn && (
                        <span style={{
                          background: '#FF5252', color: 'white', padding: '2px 8px',
                          borderRadius: '10px', fontSize: '0.65rem', fontWeight: 'bold',
                        }}>
                          ⚠️ Sin señal
                        </span>
                      )}
                      {rol === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          style={{
                            background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px',
                            cursor: 'pointer', padding: '2px 8px', fontSize: '12px',
                          }}
                        >
                          ✏️ Editar
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 2px 0' }}>{p.unidad || p.nombre}</h3>
                      <span style={{ fontSize: '0.8rem', color: 'var(--c3-text-secondary)', background: '#eee', padding: '2px 6px', borderRadius: '4px' }}>
                        Placa: {p.placa || 'S/N'}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: getEstadoColor(p.estado) }} role="status">
                      {p.estado}
                    </span>
                  </div>

                  <div style={{ marginTop: '6px', fontSize: '0.85rem', color: '#475569' }}>
                    <div>
                      <strong>
                        {p.tipoServicio === 'POLICIA' ? '👮 Oficial:' :
                         p.tipoServicio === 'SALUD' ? '⚕️ Paramédico:' :
                         p.tipoServicio === 'BOMBEROS' ? '🚒 Bombero:' : '👤 Encargado:'}
                      </strong> {p.nombre} {p.cip && p.cip !== '-' ? `(ID: ${p.cip})` : ''}
                    </div>
                  </div>

                  <p style={{ fontSize: '0.85rem', color: 'var(--c3-text-secondary)', margin: '2px 0 0 0' }}>
                    <span aria-hidden="true">📍</span> {p.latitud?.toFixed(4) ?? 'N/A'}, {p.longitud?.toFixed(4) ?? 'N/A'}
                  </p>
                  <p style={{
                    fontSize: '0.75rem',
                    color: shouldWarn ? '#FF5252' : 'var(--c3-text-muted)',
                    margin: '0',
                    fontWeight: shouldWarn ? 'bold' : 'normal',
                  }}>
                    🕐 Última señal: {formatTimeAgo(p.ultimaActualizacion)}
                  </p>
                </article>
              );
            })}
            {patrulleros.length === 0 && (
              <p style={{ color: 'var(--c3-text-muted)' }}>No hay unidades registradas para este servicio.</p>
            )}
          </div>
        )}
      </div>

      <C3Dialog
        open={showModal}
        onClose={() => {
          if (isSubmitting) return;
          setShowModal(false);
          setErrorMsg(null);
        }}
        title={isEditing ? 'Editar Unidad' : 'Nueva Unidad Móvil'}
        maxWidth="520px"
      >
        {errorMsg && (
          <div role="alert" style={{ background: '#FFEBEE', color: '#C62828', padding: '10px', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <C3RadioGroup
              label="Tipo de Servicio *"
              value={formData.tipoServicio}
              onChange={(val) => {
                if (rol === 'ADMIN') {
                  setFormData({ ...formData, tipoServicio: val as TipoServicio });
                }
              }}
              options={servicioOptions}
            />
          </div>

          <div className="form-group">
            <label htmlFor="pat-unidad" className="form-label">Unidad (Vehículo) <span style={{ color: '#C62828' }}>*</span></label>
            <input id="pat-unidad" required value={formData.unidad} onChange={e => setFormData({ ...formData, unidad: e.target.value })} className="form-input" placeholder="Ej. Unidad Alpha" />
          </div>

          <div className="form-group">
            <label htmlFor="pat-placa" className="form-label">Placa</label>
            <input id="pat-placa" value={formData.placa} onChange={e => setFormData({ ...formData, placa: e.target.value })} className="form-input" placeholder="Ej. EGA-342" />
          </div>

          <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '0.95rem', color: '#334155' }}>👤 Datos del Encargado</h3>
            <div className="form-group">
              <label htmlFor="pat-nombre" className="form-label">Nombre del Personal <span style={{ color: '#C62828' }}>*</span></label>
              <input id="pat-nombre" required value={formData.nombre} onChange={e => setFormData({ ...formData, nombre: e.target.value })} className="form-input" placeholder="Ej. Juan Perez" />
            </div>
            <div className="form-group" style={{ marginTop: '12px' }}>
              <label htmlFor="pat-cip" className="form-label">Identificador (CIP, DNI, etc)</label>
              <input id="pat-cip" value={formData.cip} onChange={e => setFormData({ ...formData, cip: e.target.value })} className="form-input" placeholder="Opcional" />
            </div>
          </div>

          <div className="form-group">
            <C3Listbox
              label="Turno"
              value={formData.turno}
              onChange={(val) => setFormData({ ...formData, turno: val })}
              options={TURNO_OPTIONS}
            />
          </div>

          {!isEditing && (
            <div style={{ padding: '1rem', background: '#fff7ed', borderRadius: '8px', border: '1px solid #ffedd5' }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '0.95rem', color: '#9a3412' }}>🔐 Credenciales de Acceso</h3>
              <div className="form-group">
                <label htmlFor="pat-email" className="form-label">Correo electrónico <span style={{ color: '#C62828' }}>*</span></label>
                <input id="pat-email" type="email" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="form-input" />
              </div>
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label htmlFor="pat-password" className="form-label">Contraseña <span style={{ color: '#C62828' }}>*</span></label>
                <input id="pat-password" type="password" required value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className="form-input" minLength={8} />
                <small style={{ color: '#64748b' }}>Mínimo 8 caracteres</small>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '1rem' }}>
            <button type="button" disabled={isSubmitting} onClick={() => setShowModal(false)} className="btn btn--ghost">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn btn--primary" style={{ opacity: isSubmitting ? 0.7 : 1 }}>
              {isSubmitting ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Crear Unidad')}
            </button>
          </div>
        </form>
      </C3Dialog>
    </div>
  );
};
