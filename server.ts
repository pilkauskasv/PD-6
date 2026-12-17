import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const METEO_BASE_URL = 'https://api.meteo.lt/v1';
const SAFE_CODE_REGEX = /^[a-z0-9-]{1,100}$/;

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      return null;
    }
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    return parsed.projectId;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
  };
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const apiCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  apiCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({
      error: 'Autentifikacijos servisas dar nesukonfigūruotas.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Tik prisijungę vartotojai gali siųsti užklausas į API.',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      error: 'Trūksta galiojančio prieigos žetono.',
    });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Netinkamas arba pasibaigęs autentifikacijos žetonas.',
    });
  }
}

async function fetchMeteoJson<T>(endpointPath: string, ttlMs: number): Promise<T> {
  const cached = getCached<T>(endpointPath);
  if (cached) {
    return cached;
  }

  const targetUrl = `${METEO_BASE_URL}${endpointPath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(targetUrl, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MeteoZemelapis/1.0',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const error = new Error(`Meteo API atsakė su klaida: ${response.status}`);
      (error as Error & { status?: number }).status = response.status;
      throw error;
    }

    const json = (await response.json()) as T;
    setCached(endpointPath, json, ttlMs);
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get(
    '/api/meteo/places',
    requireFirebaseAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const data = await fetchMeteoJson<
          Array<{
            code: string;
            name: string;
            administrativeDivision?: string;
            countryCode?: string;
            coordinates?: { latitude: number; longitude: number };
          }>
        >('/places', 10 * 60 * 1000);

        const validPlaces = data.filter(
          (item) =>
            item &&
            typeof item.code === 'string' &&
            typeof item.name === 'string' &&
            item.coordinates &&
            typeof item.coordinates.latitude === 'number' &&
            typeof item.coordinates.longitude === 'number' &&
            Number.isFinite(item.coordinates.latitude) &&
            Number.isFinite(item.coordinates.longitude)
        );

        res.json(validPlaces);
      } catch (err) {
        const status = (err as { status?: number }).status || 502;
        res.status(status >= 400 && status < 600 ? status : 502).json({
          error: 'Nepavyko gauti vietovių sąrašo iš Meteo.lt API.',
        });
      }
    }
  );

  app.get(
    '/api/meteo/stations',
    requireFirebaseAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        const data = await fetchMeteoJson<
          Array<{
            code: string;
            name: string;
            coordinates?: { latitude: number; longitude: number };
          }>
        >('/stations', 10 * 60 * 1000);

        const validStations = data.filter(
          (item) =>
            item &&
            typeof item.code === 'string' &&
            typeof item.name === 'string' &&
            item.coordinates &&
            typeof item.coordinates.latitude === 'number' &&
            typeof item.coordinates.longitude === 'number' &&
            Number.isFinite(item.coordinates.latitude) &&
            Number.isFinite(item.coordinates.longitude)
        );

        res.json(validStations);
      } catch (err) {
        const status = (err as { status?: number }).status || 502;
        res.status(status >= 400 && status < 600 ? status : 502).json({
          error: 'Nepavyko gauti meteorologinių stočių sąrašo iš Meteo.lt API.',
        });
      }
    }
  );

  app.get(
    '/api/meteo/places/:code/forecast',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const code = String(req.params.code || '').trim();
      if (!SAFE_CODE_REGEX.test(code)) {
        res.status(400).json({ error: 'Neteisingas vietovės kodas.' });
        return;
      }

      try {
        const data = await fetchMeteoJson(
          `/places/${code}/forecasts/long-term`,
          3 * 60 * 1000
        );
        res.json(data);
      } catch (err) {
        const status = (err as { status?: number }).status || 502;
        res.status(status === 404 ? 404 : 502).json({
          error:
            status === 404
              ? 'Šiai vietovei ilgalaikė prognozė nerasta.'
              : 'Nepavyko gauti orų prognozės iš Meteo.lt API.',
        });
      }
    }
  );

  app.get(
    '/api/meteo/stations/:code/observations',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const code = String(req.params.code || '').trim();
      if (!SAFE_CODE_REGEX.test(code)) {
        res.status(400).json({ error: 'Neteisingas stoties kodas.' });
        return;
      }

      try {
        const data = await fetchMeteoJson(
          `/stations/${code}/observations/latest`,
          3 * 60 * 1000
        );
        res.json(data);
      } catch (err) {
        const status = (err as { status?: number }).status || 502;
        res.status(status === 404 ? 404 : 502).json({
          error:
            status === 404
              ? 'Šios stoties naujausi stebėjimai nerasti.'
              : 'Nepavyko gauti stebėjimo duomenų iš Meteo.lt API.',
        });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
