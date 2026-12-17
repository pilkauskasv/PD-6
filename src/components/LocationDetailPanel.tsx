import type { User } from 'firebase/auth';
import {
  Bookmark,
  CloudRain,
  Compass,
  Droplets,
  Gauge,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchPlaceForecast,
  fetchStationObservations,
} from '../services/meteoApi';
import type {
  ForecastResponse,
  GeoPointItem,
  StationObservationResponse,
} from '../types/meteo';
import {
  formatConditionLt,
  formatCoordinates,
  formatUtcToLt,
} from '../utils/weatherConditions';

interface LocationDetailPanelProps {
  user: User;
  item: GeoPointItem;
  isSaved: boolean;
  onToggleSave: (item: GeoPointItem) => Promise<void>;
  onClose: () => void;
}

function TemperatureSparkline({
  points,
}: {
  points: Array<{ time: string; temp: number }>;
}) {
  if (points.length < 2) return null;
  const temps = points.map((p) => p.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const range = Math.max(max - min, 1);

  const width = 320;
  const height = 72;
  const padX = 8;
  const padY = 12;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.temp - min) / range) * (height - padY * 2);
    return { x, y, temp: p.temp };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
        <span>Temperatūros dinamika</span>
        <span className="font-mono">
          {min.toFixed(1)}°C … {max.toFixed(1)}°C
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-18 bg-slate-50 border border-slate-200 rounded-lg"
        role="img"
        aria-label="Temperatūros kreivė"
      >
        <path
          d={linePath}
          fill="none"
          stroke="#2563EB"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={idx === 0 || idx === coords.length - 1 ? 3 : 1.75}
            fill="#2563EB"
          />
        ))}
      </svg>
    </div>
  );
}

export function LocationDetailPanel({
  user,
  item,
  isSaved,
  onToggleSave,
  onClose,
}: LocationDetailPanelProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [observations, setObservations] =
    useState<StationObservationResponse | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const itemKind = item.kind;
  const itemCode = item.code;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setForecast(null);
    setObservations(null);

    const load = async () => {
      try {
        if (itemKind === 'station') {
          const data = await fetchStationObservations(user, itemCode);
          if (!cancelled) setObservations(data);
        } else {
          const data = await fetchPlaceForecast(user, itemCode);
          if (!cancelled) setForecast(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Nepavyko gauti išsamių duomenų iš Meteo.lt API.'
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [user, itemKind, itemCode]);

  const latestObservation = useMemo(() => {
    if (!observations?.observations?.length) return null;
    return observations.observations[observations.observations.length - 1];
  }, [observations]);

  const nextForecast = useMemo(() => {
    if (!forecast?.forecastTimestamps?.length) return null;
    return forecast.forecastTimestamps[0];
  }, [forecast]);

  const sparklinePoints = useMemo(() => {
    if (itemKind === 'station' && observations?.observations?.length) {
      return observations.observations
        .slice(-24)
        .filter((o) => typeof o.airTemperature === 'number')
        .map((o) => ({
          time: o.observationTimeUtc,
          temp: o.airTemperature as number,
        }));
    }
    if (itemKind === 'place' && forecast?.forecastTimestamps?.length) {
      return forecast.forecastTimestamps.slice(0, 24).map((f) => ({
        time: f.forecastTimeUtc,
        temp: f.airTemperature,
      }));
    }
    return [];
  }, [itemKind, observations, forecast]);

  const handleBookmark = async () => {
    setIsSaving(true);
    try {
      await onToggleSave(item);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="w-full lg:w-[400px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col max-h-[52vh] lg:max-h-full overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">
            {item.kind === 'station'
              ? 'Meteorologijos stotis'
              : 'Orų prognozės vietovė'}
            {' · '}
            {item.countryCode}
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900 truncate">
            {item.name}
          </h2>
          {item.administrativeDivision && (
            <p className="text-xs text-slate-600 mt-0.5 truncate">
              {item.administrativeDivision}
            </p>
          )}
          <div className="mt-2 flex items-center gap-2 text-xs font-mono text-slate-500">
            <Compass className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{formatCoordinates(item.latitude, item.longitude)}</span>
            <span aria-hidden="true">·</span>
            <span>{item.code}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleBookmark}
            disabled={isSaving}
            aria-label={isSaved ? 'Pašalinti iš išsaugotų' : 'Išsaugoti vietą'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              isSaved
                ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${isSaved ? 'fill-blue-600' : ''}`}
            />
            <span>{isSaved ? 'Išsaugota' : 'Išsaugoti'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Uždaryti detalų rodinį"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 bg-slate-100 rounded-lg border border-slate-200"
                />
              ))}
            </div>
            <div className="h-20 bg-slate-100 rounded-lg" />
            <div className="h-44 bg-slate-100 rounded-lg" />
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        ) : item.kind === 'station' && observations && latestObservation ? (
          <>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
              <span>Naujausi faktiniai matavimai</span>
              <span className="font-mono">
                {formatUtcToLt(latestObservation.observationTimeUtc)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Thermometer className="w-3.5 h-3.5" />
                  <span>Temperatūra</span>
                </div>
                <p className="mt-1 text-xl font-bold font-mono text-slate-900">
                  {latestObservation.airTemperature !== null
                    ? `${latestObservation.airTemperature.toFixed(1)}°C`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jutiminė:{' '}
                  <span className="font-mono">
                    {latestObservation.feelsLikeTemperature !== null
                      ? `${latestObservation.feelsLikeTemperature.toFixed(1)}°C`
                      : '—'}
                  </span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Wind className="w-3.5 h-3.5" />
                  <span>Vėjas</span>
                </div>
                <p className="mt-1 text-xl font-bold font-mono text-slate-900">
                  {latestObservation.windSpeed !== null
                    ? `${latestObservation.windSpeed} m/s`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gūsiai:{' '}
                  <span className="font-mono">
                    {latestObservation.windGust !== null
                      ? `${latestObservation.windGust} m/s`
                      : '—'}
                  </span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Drėgmė ir krituliai</span>
                </div>
                <p className="mt-1 text-base font-semibold font-mono text-slate-900">
                  {latestObservation.relativeHumidity !== null
                    ? `${latestObservation.relativeHumidity}%`
                    : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Krituliai:{' '}
                  <span className="font-mono">
                    {latestObservation.precipitation !== null
                      ? `${latestObservation.precipitation} mm`
                      : '0 mm'}
                  </span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>Slėgis ir sąlygos</span>
                </div>
                <p className="mt-1 text-base font-semibold font-mono text-slate-900">
                  {latestObservation.seaLevelPressure !== null
                    ? `${latestObservation.seaLevelPressure} hPa`
                    : '—'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {formatConditionLt(latestObservation.conditionCode)}
                </p>
              </div>
            </div>

            <TemperatureSparkline points={sparklinePoints} />

            <div className="mt-5">
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Paskutinių valandų stebėjimai
              </h3>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="text-left font-medium px-3 py-2">Laikas</th>
                      <th className="text-right font-medium px-3 py-2">Temp.</th>
                      <th className="text-right font-medium px-3 py-2">Vėjas</th>
                      <th className="text-left font-medium px-3 py-2">Sąlygos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {observations.observations
                      .slice(-12)
                      .reverse()
                      .map((obs) => (
                        <tr key={obs.observationTimeUtc} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                            {formatUtcToLt(obs.observationTimeUtc)}
                          </td>
                          <td className="px-3 py-2 font-mono text-right text-slate-900 whitespace-nowrap">
                            {obs.airTemperature !== null
                              ? `${obs.airTemperature.toFixed(1)}°`
                              : '—'}
                          </td>
                          <td className="px-3 py-2 font-mono text-right text-slate-600 whitespace-nowrap">
                            {obs.windSpeed !== null ? `${obs.windSpeed} m/s` : '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-600 truncate max-w-[120px]">
                            {formatConditionLt(obs.conditionCode)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : item.kind === 'place' && forecast && nextForecast ? (
          <>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
              <span>Artimiausia ilgalaikė prognozė</span>
              <span className="font-mono">
                {formatUtcToLt(nextForecast.forecastTimeUtc)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Thermometer className="w-3.5 h-3.5" />
                  <span>Temperatūra</span>
                </div>
                <p className="mt-1 text-xl font-bold font-mono text-slate-900">
                  {nextForecast.airTemperature.toFixed(1)}°C
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jutiminė:{' '}
                  <span className="font-mono">
                    {nextForecast.feelsLikeTemperature.toFixed(1)}°C
                  </span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Wind className="w-3.5 h-3.5" />
                  <span>Vėjas</span>
                </div>
                <p className="mt-1 text-xl font-bold font-mono text-slate-900">
                  {nextForecast.windSpeed} m/s
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gūsiai:{' '}
                  <span className="font-mono">{nextForecast.windGust} m/s</span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <CloudRain className="w-3.5 h-3.5" />
                  <span>Krituliai ir drėgmė</span>
                </div>
                <p className="mt-1 text-base font-semibold font-mono text-slate-900">
                  {nextForecast.totalPrecipitation} mm
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Drėgmė:{' '}
                  <span className="font-mono">
                    {nextForecast.relativeHumidity}%
                  </span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>Slėgis ir sąlygos</span>
                </div>
                <p className="mt-1 text-base font-semibold font-mono text-slate-900">
                  {nextForecast.seaLevelPressure} hPa
                </p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {formatConditionLt(nextForecast.conditionCode)}
                </p>
              </div>
            </div>

            <TemperatureSparkline points={sparklinePoints} />

            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Valandinė prognozė (artimiausios 24 val.)
                </h3>
                {forecast?.forecastCreationTimeUtc && (
                  <span className="text-[11px] font-mono text-slate-400">
                    Atnaujinta {formatUtcToLt(forecast.forecastCreationTimeUtc)}
                  </span>
                )}
              </div>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="text-left font-medium px-3 py-2">Laikas</th>
                      <th className="text-right font-medium px-3 py-2">Temp.</th>
                      <th className="text-right font-medium px-3 py-2">Krit.</th>
                      <th className="text-left font-medium px-3 py-2">Sąlygos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {forecast.forecastTimestamps.slice(0, 24).map((row) => (
                      <tr key={row.forecastTimeUtc} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                          {formatUtcToLt(row.forecastTimeUtc)}
                        </td>
                        <td className="px-3 py-2 font-mono text-right text-slate-900 whitespace-nowrap">
                          {row.airTemperature.toFixed(1)}°
                        </td>
                        <td className="px-3 py-2 font-mono text-right text-slate-600 whitespace-nowrap">
                          {row.totalPrecipitation} mm
                        </td>
                        <td className="px-3 py-2 text-slate-600 truncate max-w-[120px]">
                          {formatConditionLt(row.conditionCode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">
            Šiam taškui išsamių duomenų nerasta.
          </p>
        )}
      </div>
    </section>
  );
}
