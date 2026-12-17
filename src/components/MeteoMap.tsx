/// <reference types="google.maps" />
import {
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import type { BBox, Feature, FeatureCollection, Point } from 'geojson';
import { LocateFixed } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ClusterProperties } from 'supercluster';
import { useSupercluster } from '../hooks/useSupercluster';
import type { GeoPointItem } from '../types/meteo';
import { formatCoordinates } from '../utils/weatherConditions';

interface MeteoMapProps {
  items: GeoPointItem[];
  selectedItem: GeoPointItem | null;
  onSelectItem: (item: GeoPointItem | null) => void;
  onViewportChange: (bbox: BBox) => void;
}

interface MarkerFeatureProps {
  item: GeoPointItem;
}

const LITHUANIA_CENTER = { lat: 55.1694, lng: 23.8813 };
const LITHUANIA_ZOOM = 7;

const SUPERCLUSTER_OPTIONS = {
  radius: 58,
  maxZoom: 14,
  minPoints: 3,
};

function ClusterMarker({
  clusterId,
  position,
  pointCount,
  label,
  onClusterClick,
}: {
  clusterId: number;
  position: google.maps.LatLngLiteral;
  pointCount: number;
  label: string;
  onClusterClick: (clusterId: number, pos: google.maps.LatLngLiteral) => void;
}) {
  const sizePx =
    pointCount >= 500 ? 44 : pointCount >= 100 ? 38 : pointCount >= 20 ? 34 : 30;

  return (
    <AdvancedMarker
      position={position}
      onClick={() => onClusterClick(clusterId, position)}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
      zIndex={20}
    >
      <div
        style={{ width: sizePx, height: sizePx }}
        className="rounded-full bg-slate-900/90 text-white border-2 border-white shadow-md flex items-center justify-center text-xs font-mono font-semibold cursor-pointer hover:bg-blue-600 transition-colors"
        title={`${pointCount} taškų grupė`}
      >
        {label}
      </div>
    </AdvancedMarker>
  );
}

function PointMarker({
  item,
  isSelected,
  onMarkerClick,
}: {
  item: GeoPointItem;
  isSelected: boolean;
  onMarkerClick: (
    marker: google.maps.marker.AdvancedMarkerElement,
    item: GeoPointItem
  ) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const handleClick = useCallback(() => {
    if (marker) {
      onMarkerClick(marker, item);
    }
  }, [marker, item, onMarkerClick]);

  const isStation = item.kind === 'station';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: item.latitude, lng: item.longitude }}
      onClick={handleClick}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
      zIndex={isSelected ? 100 : isStation ? 40 : 10}
      title={`${item.name} (${formatCoordinates(item.latitude, item.longitude)})`}
    >
      <div
        className={`rounded-full border-2 border-white shadow-sm cursor-pointer transition-transform ${
          isSelected
            ? 'w-5 h-5 bg-blue-600 ring-4 ring-blue-600/25 scale-110'
            : isStation
              ? 'w-4 h-4 bg-teal-600 hover:scale-125'
              : 'w-3 h-3 bg-blue-500 hover:scale-125'
        }`}
      />
    </AdvancedMarker>
  );
}

function MeteoMapInner({
  items,
  selectedItem,
  onSelectItem,
  onViewportChange,
}: MeteoMapProps) {
  const map = useMap();
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'terrain' | 'hybrid'>(
    'roadmap'
  );
  const [infoAnchor, setInfoAnchor] = useState<{
    anchor: google.maps.marker.AdvancedMarkerElement;
    item: GeoPointItem;
  } | null>(null);

  const geojson = useMemo<FeatureCollection<Point, MarkerFeatureProps>>(
    () => ({
      type: 'FeatureCollection',
      features: items.map((item) => ({
        type: 'Feature',
        id: item.id,
        geometry: {
          type: 'Point',
          coordinates: [item.longitude, item.latitude],
        },
        properties: { item },
      })),
    }),
    [items]
  );

  const { clusters, rawBbox, getClusterExpansionZoom } = useSupercluster(
    geojson,
    SUPERCLUSTER_OPTIONS
  );

  useEffect(() => {
    onViewportChange(rawBbox);
  }, [rawBbox, onViewportChange]);

  useEffect(() => {
    if (!map || !selectedItem) return;
    map.panTo({ lat: selectedItem.latitude, lng: selectedItem.longitude });
    const currentZoom = map.getZoom() ?? 7;
    if (currentZoom < 10) {
      map.setZoom(10);
    }
  }, [map, selectedItem]);

  const handleClusterClick = useCallback(
    (clusterId: number, position: google.maps.LatLngLiteral) => {
      if (!map) return;
      const expansionZoom = Math.min(getClusterExpansionZoom(clusterId), 14);
      map.panTo(position);
      map.setZoom(expansionZoom);
    },
    [map, getClusterExpansionZoom]
  );

  const handleMarkerClick = useCallback(
    (
      marker: google.maps.marker.AdvancedMarkerElement,
      item: GeoPointItem
    ) => {
      setInfoAnchor({ anchor: marker, item });
      onSelectItem(item);
    },
    [onSelectItem]
  );

  const handleResetView = useCallback(() => {
    if (!map) return;
    map.panTo(LITHUANIA_CENTER);
    map.setZoom(LITHUANIA_ZOOM);
  }, [map]);

  return (
    <div className="relative flex-1 h-full min-h-[420px] bg-slate-100">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={LITHUANIA_CENTER}
        defaultZoom={LITHUANIA_ZOOM}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        onClick={() => setInfoAnchor(null)}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        {clusters.map((feature) => {
          const [lng, lat] = feature.geometry.coordinates;
          const props = feature.properties as
            | (ClusterProperties & { cluster: true })
            | (MarkerFeatureProps & { cluster?: false });

          if ('cluster' in props && props.cluster) {
            return (
              <ClusterMarker
                key={`cluster-${props.cluster_id}`}
                clusterId={props.cluster_id}
                position={{ lat, lng }}
                pointCount={props.point_count}
                label={String(props.point_count_abbreviated)}
                onClusterClick={handleClusterClick}
              />
            );
          }

          const pointItem = (feature as Feature<Point, MarkerFeatureProps>)
            .properties.item;
          return (
            <PointMarker
              key={pointItem.id}
              item={pointItem}
              isSelected={selectedItem?.id === pointItem.id}
              onMarkerClick={handleMarkerClick}
            />
          );
        })}

        {infoAnchor && (
          <InfoWindow
            anchor={infoAnchor.anchor}
            onCloseClick={() => setInfoAnchor(null)}
            maxWidth={260}
          >
            <div className="p-1 text-slate-900">
              <p className="text-sm font-semibold">{infoAnchor.item.name}</p>
              <p className="text-xs text-slate-600 mt-0.5">
                {infoAnchor.item.kind === 'station'
                  ? 'Meteorologijos stotis'
                  : infoAnchor.item.administrativeDivision || 'Vietovė'}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-1">
                {formatCoordinates(
                  infoAnchor.item.latitude,
                  infoAnchor.item.longitude
                )}
              </p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Map toolbar overlay */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm">
          {(
            [
              { id: 'roadmap', label: 'Žemėlapis' },
              { id: 'terrain', label: 'Reljefas' },
              { id: 'hybrid', label: 'Palydovas' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setMapTypeId(mode.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mapTypeId === mode.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <LocateFixed className="w-3.5 h-3.5 text-slate-500" />
          <span>Centruoti Lietuvą</span>
        </button>
      </div>

      {/* Legend overlay */}
      <div className="absolute bottom-4 left-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm px-3 py-2 flex items-center gap-4 text-xs text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" />
          <span>AMS stotys</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
          <span>Vietovės</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" />
          <span>Klasteriai</span>
        </span>
      </div>
    </div>
  );
}

export function MeteoMap(props: MeteoMapProps) {
  return <MeteoMapInner {...props} />;
}
