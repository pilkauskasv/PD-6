import type { FeatureCollection, Point } from 'geojson';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import Supercluster, {
  type AnyProps,
  type ClusterProperties,
  type Options,
} from 'supercluster';
import { useMapViewport } from './useMapViewport';

export function useSupercluster<T extends AnyProps>(
  geojson: FeatureCollection<Point, T>,
  superclusterOptions: Options<T, ClusterProperties>
) {
  const clusterer = useMemo(() => {
    return new Supercluster<T, ClusterProperties>(superclusterOptions);
  }, [superclusterOptions]);

  const [version, dataWasUpdated] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    clusterer.load(geojson.features);
    dataWasUpdated();
  }, [clusterer, geojson]);

  const { bbox, rawBbox, zoom } = useMapViewport({ padding: 80 });

  const clusters = useMemo(() => {
    if (!clusterer || version === 0) return [];
    return clusterer.getClusters(bbox, Math.floor(zoom));
  }, [version, clusterer, bbox, zoom]);

  const getChildren = useCallback(
    (clusterId: number) => clusterer.getChildren(clusterId),
    [clusterer]
  );

  const getLeaves = useCallback(
    (clusterId: number) => clusterer.getLeaves(clusterId, 50),
    [clusterer]
  );

  const getClusterExpansionZoom = useCallback(
    (clusterId: number) => clusterer.getClusterExpansionZoom(clusterId),
    [clusterer]
  );

  return {
    clusters,
    rawBbox,
    zoom,
    getChildren,
    getLeaves,
    getClusterExpansionZoom,
  };
}
