import type { User } from 'firebase/auth';
import type {
  ForecastResponse,
  MeteoPlaceApi,
  MeteoStationApi,
  StationObservationResponse,
} from '../types/meteo';

async function authenticatedFetch<T>(user: User, url: string): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let message = `API užklausos klaida (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) {
        message = payload.error;
      }
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function fetchMeteoPlaces(user: User): Promise<MeteoPlaceApi[]> {
  return authenticatedFetch<MeteoPlaceApi[]>(user, '/api/meteo/places');
}

export async function fetchMeteoStations(user: User): Promise<MeteoStationApi[]> {
  return authenticatedFetch<MeteoStationApi[]>(user, '/api/meteo/stations');
}

export async function fetchPlaceForecast(
  user: User,
  code: string
): Promise<ForecastResponse> {
  return authenticatedFetch<ForecastResponse>(
    user,
    `/api/meteo/places/${encodeURIComponent(code)}/forecast`
  );
}

export async function fetchStationObservations(
  user: User,
  code: string
): Promise<StationObservationResponse> {
  return authenticatedFetch<StationObservationResponse>(
    user,
    `/api/meteo/stations/${encodeURIComponent(code)}/observations`
  );
}
