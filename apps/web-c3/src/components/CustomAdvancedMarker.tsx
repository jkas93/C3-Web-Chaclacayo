import { useEffect, useRef } from 'react';
import { useGoogleMap } from '@react-google-maps/api';
import { lerp, calculateBearing, nearestBearing } from '../utils/MapMarkerUtils';

function renderSafeMarkerFragment(htmlContent: string): DocumentFragment {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');
  const fragment = document.createDocumentFragment();
  Array.from(doc.body.childNodes).forEach(node => {
    fragment.appendChild(document.importNode(node, true));
  });
  return fragment;
}

export const CustomAdvancedMarker = ({ position, iconData, zIndex, onClick, animate = true }: {
  position: google.maps.LatLngLiteral;
  iconData: { size: number; htmlContent: string };
  zIndex?: number;
  onClick?: () => void;
  animate?: boolean;
}) => {
  const map = useGoogleMap();
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const initialPositionRef = useRef(position);
  const initialHtmlRef = useRef(iconData.htmlContent);
  const initialZIndexRef = useRef(zIndex);
  const onClickRef = useRef(onClick);

  useEffect(() => {
    onClickRef.current = onClick;
  }, [onClick]);

  useEffect(() => {
    initialHtmlRef.current = iconData.htmlContent;
  }, [iconData.htmlContent]);

  useEffect(() => {
    initialZIndexRef.current = zIndex;
  }, [zIndex]);

  const currentPosRef = useRef<google.maps.LatLngLiteral>(position);
  const targetPosRef = useRef<google.maps.LatLngLiteral>(position);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const bearingRef = useRef(0);
  const ANIM_DURATION = 800;
  const positionLat = position.lat;
  const positionLng = position.lng;

  // Update HTML content safely
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.replaceChildren(renderSafeMarkerFragment(iconData.htmlContent));
      const rotating = containerRef.current.querySelector<HTMLElement>('.marker-rotation-container');
      if (rotating) rotating.style.transform = `rotate(${bearingRef.current}deg)`;
    }
  }, [iconData.htmlContent]);

  useEffect(() => {
    if (containerRef.current) containerRef.current.style.cursor = onClick ? 'pointer' : 'default';
  }, [onClick]);

  // Create & Teardown Marker safely
  useEffect(() => {
    if (!map) return;
    const MarkerCtor = window.google?.maps?.marker?.AdvancedMarkerElement;
    if (!MarkerCtor) return;

    const container = document.createElement('div');
    container.style.transform = 'translate(0, 50%)';
    container.style.cursor = onClickRef.current ? 'pointer' : 'default';
    container.replaceChildren(renderSafeMarkerFragment(initialHtmlRef.current));
    containerRef.current = container;
    currentPosRef.current = initialPositionRef.current;
    targetPosRef.current = initialPositionRef.current;

    let listener: google.maps.MapsEventListener | null = null;
    try {
      const marker = new MarkerCtor({
        map,
        position: currentPosRef.current,
        content: container,
        zIndex: initialZIndexRef.current,
      });
      markerRef.current = marker;
      listener = marker.addListener('gmp-click', () => {
        onClickRef.current?.();
      });
    } catch (error) {
      console.warn('No se pudo inicializar AdvancedMarkerElement:', error);
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (listener) listener.remove();
      if (markerRef.current) {
        markerRef.current.map = null;
        markerRef.current = null;
      }
      containerRef.current = null;
    };
  }, [map]);

  // Interpolación suave al cambiar posición
  useEffect(() => {
    if (!markerRef.current) return;
    const nextPosition = { lat: positionLat, lng: positionLng };
    if (!animate) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      markerRef.current.position = nextPosition;
      currentPosRef.current = nextPosition;
      return;
    }
    const from = { ...currentPosRef.current };
    targetPosRef.current = nextPosition;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startTimeRef.current = null;

    const step = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const t = Math.min(elapsed / ANIM_DURATION, 1);
      const eased = 1 - Math.pow(1 - t, 3);

      const interpolated = {
        lat: lerp(from.lat, targetPosRef.current.lat, eased),
        lng: lerp(from.lng, targetPosRef.current.lng, eased),
      };

      if (markerRef.current) {
        markerRef.current.position = interpolated;
        currentPosRef.current = interpolated;

        if (Math.abs(targetPosRef.current.lat - from.lat) > 0.000005 || Math.abs(targetPosRef.current.lng - from.lng) > 0.000005) {
          const bearing = calculateBearing(from.lat, from.lng, targetPosRef.current.lat, targetPosRef.current.lng);
          const rotationContainer = containerRef.current?.querySelector('.marker-rotation-container') as HTMLElement | undefined;
          if (rotationContainer) {
            bearingRef.current = nearestBearing(bearingRef.current, bearing);
            rotationContainer.style.transform = `rotate(${bearingRef.current}deg)`;
          }
        }
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [positionLat, positionLng, animate]);

  // Update Z-Index
  useEffect(() => {
    if (markerRef.current && zIndex !== undefined) markerRef.current.zIndex = zIndex;
  }, [zIndex]);

  return null;
};
