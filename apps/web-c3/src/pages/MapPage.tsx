import { useSearchParams } from 'react-router-dom';
import { MapDashboard } from '../components/MapDashboard';

export const MapPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialIncidenteId = searchParams.get('incidente');

  const handleDismissInitial = () => {
    if (!initialIncidenteId) return;
    const next = new URLSearchParams(searchParams);
    next.delete('incidente');
    setSearchParams(next, { replace: true });
  };

  return (
    <div style={{ height: '100%', width: '100%' }}>
      <MapDashboard
        initialIncidenteId={initialIncidenteId}
        onDismissInitialIncidente={handleDismissInitial}
      />
    </div>
  );
};
