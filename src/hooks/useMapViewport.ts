import { useMap } from '@vis.gl/react-google-maps';
import type { BBox } from 'geojson';
import { useEffect, useState } from 'react';

interface MapViewportOptions {
  padding?: number;
}

function degreesPerPixel(zoomLevel: number): number {
  return 360 / (Math.pow(2, zoomLevel) * 256);
}

export function useMapViewport({ padding = 0 }: MapViewportOptions = {}) {
  const map = useMap();
  const [bbox, setBbox] = useState<BBox>([19.5, 53.5, 27.5, 56.8]);
  const [rawBbox, setRawBbox] = useState<BBox>([19.5, 53.5, 27.5, 56.8]);
  const [zoom, setZoom] = useState(7);

  useEffect(() => {
    if (!map) return;

    const updateViewport = () => {
      const bounds = map.getBounds();
      const currentZoom = map.getZoom();
      if (!bounds || currentZoom === undefined) return;

      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();

      setRawBbox([sw.lng(), sw.lat(), ne.lng(), ne.lat()]);

      const paddingDegrees = degreesPerPixel(currentZoom) * padding;
      const n = Math.min(90, ne.lat() + paddingDegrees);
      const s = Math.max(-90, sw.lat() - paddingDegrees);
      const w = sw.lng() - paddingDegrees;
      const e = ne.lng() + paddingDegrees;

      setBbox([w, s, e, n]);
      setZoom(currentZoom);
    };

    const listener = map.addListener('idle', updateViewport);
    updateViewport();

    return () => listener.remove();
  }, [map, padding]);

  return { bbox, rawBbox, zoom };
}
