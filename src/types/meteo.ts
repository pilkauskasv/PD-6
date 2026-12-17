export type GeoPointKind = 'place' | 'station';

export interface MeteoCoordinates {
  latitude: number;
  longitude: number;
}

export interface MeteoPlaceApi {
  code: string;
  name: string;
  administrativeDivision?: string;
  countryCode?: string;
  coordinates: MeteoCoordinates;
}

export interface MeteoStationApi {
  code: string;
  name: string;
  coordinates: MeteoCoordinates;
}

export interface GeoPointItem {
  id: string;
  code: string;
  name: string;
  kind: GeoPointKind;
  administrativeDivision: string;
  countryCode: string;
  latitude: number;
  longitude: number;
}

export interface ForecastTimestamp {
  forecastTimeUtc: string;
  airTemperature: number;
  feelsLikeTemperature: number;
  windSpeed: number;
  windGust: number;
  windDirection: number;
  cloudCover: number;
  seaLevelPressure: number;
  relativeHumidity: number;
  totalPrecipitation: number;
  conditionCode: string;
}

export interface ForecastResponse {
  place: MeteoPlaceApi & { country?: string };
  forecastType: string;
  forecastCreationTimeUtc: string;
  forecastTimestamps: ForecastTimestamp[];
}

export interface ObservationRecord {
  observationTimeUtc: string;
  airTemperature: number | null;
  feelsLikeTemperature: number | null;
  windSpeed: number | null;
  windGust: number | null;
  windDirection: number | null;
  cloudCover: number | null;
  seaLevelPressure: number | null;
  relativeHumidity: number | null;
  precipitation: number | null;
  snowDepth: number | null;
  conditionCode: string | null;
}

export interface StationObservationResponse {
  station: MeteoStationApi;
  observations: ObservationRecord[];
}

export interface SavedPlaceRecord {
  ownerId: string;
  placeCode: string;
  name: string;
  kind: GeoPointKind;
  administrativeDivision: string;
  countryCode: string;
  latitude: number;
  longitude: number;
}
