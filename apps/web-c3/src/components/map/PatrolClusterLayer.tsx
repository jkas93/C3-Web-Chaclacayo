import { useEffect, useRef } from 'react';
import { MarkerClusterer, SuperClusterAlgorithm } from '@googlemaps/markerclusterer';
import { EstadoPatrullero } from '../../types/enums';
import type { Patrullero } from '../../types/Patrullero';
import { getUnidadIcon } from '../../utils/MapMarkerUtils';
import { CustomAdvancedMarker } from '../CustomAdvancedMarker';

interface PatrolClusterLayerProps {
  map: google.maps.Map | null;
  patrulleros: Patrullero[];
  assignedPatrolUid: string | null;
  clusterEnabled: boolean;
  onSelectPatrol: (uid: string) => void;
}

function renderSafeFragment(htmlContent: string): DocumentFragment {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');
  const fragment = document.createDocumentFragment();
  Array.from(doc.body.childNodes).forEach(node => {
    fragment.appendChild(document.importNode(node, true));
  });
  return fragment;
}

/**
 * PatrolClusterLayer — Usa @googlemaps/markerclusterer cuando está activo en producción,
 * manteniendo animaciones individuales vía CustomAdvancedMarker para la unidad asignada
 * o cuando el clustering está desactivado.
 */
export const PatrolClusterLayer = ({
  map,
  patrulleros,
  assignedPatrolUid,
  clusterEnabled,
  onSelectPatrol,
}: PatrolClusterLayerProps) => {
  const onSelectRef = useRef(onSelectPatrol);

  useEffect(() => {
    onSelectRef.current = onSelectPatrol;
  }, [onSelectPatrol]);

  const canUseNativeCluster =
    clusterEnabled &&
    Boolean(map) &&
    typeof window.google?.maps?.marker?.AdvancedMarkerElement === 'function';

  useEffect(() => {
    if (!canUseNativeCluster || !map) return;
    const MarkerCtor = window.google.maps.marker.AdvancedMarkerElement;
    const clusterTargets = patrulleros.filter(p => p.uid !== assignedPatrolUid);
    if (clusterTargets.length === 0) return;

    const markers: google.maps.marker.AdvancedMarkerElement[] = [];
    const listeners: google.maps.MapsEventListener[] = [];

    clusterTargets.forEach(p => {
      const isActive = p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO;
      const iconData = getUnidadIcon(p.tipoServicio, isActive, false);
      const container = document.createElement('div');
      container.style.transform = 'translate(0, 50%)';
      container.style.cursor = 'pointer';
      container.replaceChildren(renderSafeFragment(iconData.htmlContent));

      const marker = new MarkerCtor({
        position: { lat: p.latitud, lng: p.longitud },
        content: container,
        zIndex: 50,
      });
      listeners.push(
        marker.addListener('gmp-click', () => {
          onSelectRef.current(p.uid);
        })
      );
      markers.push(marker);
    });

    const clusterer = new MarkerClusterer({
      map,
      markers,
      algorithm: new SuperClusterAlgorithm({ radius: 70 }),
    });

    return () => {
      listeners.forEach(l => l.remove());
      clusterer.clearMarkers();
      clusterer.setMap(null);
      markers.forEach(m => {
        m.map = null;
      });
    };
  }, [canUseNativeCluster, map, patrulleros, assignedPatrolUid]);

  return (
    <>
      {patrulleros.map(p => {
        const isAssigned = assignedPatrolUid === p.uid;
        if (canUseNativeCluster && !isAssigned) return null;

        const isActive = p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO;
        const iconData = getUnidadIcon(p.tipoServicio, isActive, isAssigned);
        return (
          <CustomAdvancedMarker
            key={p.uid}
            position={{ lat: p.latitud, lng: p.longitud }}
            iconData={iconData}
            zIndex={isAssigned ? 999 : 50}
            onClick={() => onSelectPatrol(p.uid)}
          />
        );
      })}
    </>
  );
};
