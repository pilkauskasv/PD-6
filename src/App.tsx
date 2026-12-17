import { APIProvider } from '@vis.gl/react-google-maps';
import type { BBox } from 'geojson';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { FilterSidebar, type DatasetTab } from './components/FilterSidebar';
import { LocationDetailPanel } from './components/LocationDetailPanel';
import { MeteoMap } from './components/MeteoMap';
import { useFirebase } from './contexts/FirebaseContext';
import { fetchMeteoPlaces, fetchMeteoStations } from './services/meteoApi';
import type { GeoPointItem } from './types/meteo';

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

export default function App() {
  const {
    user,
    authReady,
    isSigningIn,
    authError,
    savedPlaceCodes,
    signInWithGoogle,
    signOutUser,
    toggleSavePlace,
  } = useFirebase();

  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [allItems, setAllItems] = useState<GeoPointItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [activeTab, setActiveTab] = useState<DatasetTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('LT');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [onlyInViewport, setOnlyInViewport] = useState(false);
  const [viewportBbox, setViewportBbox] = useState<BBox>([
    19.5, 53.5, 27.5, 56.8,
  ]);
  const [selectedItem, setSelectedItem] = useState<GeoPointItem | null>(null);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Strictly only fetch Meteo API data when auth is ready AND user is signed in
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAllItems([]);
      setSelectedItem(null);
      setDataError(null);
      setIsLoadingData(false);
      return;
    }

    let cancelled = false;
    setIsLoadingData(true);
    setDataError(null);

    const loadDataset = async () => {
      try {
        const [stations, places] = await Promise.all([
          fetchMeteoStations(user),
          fetchMeteoPlaces(user),
        ]);

        if (cancelled) return;

        const stationItems: GeoPointItem[] = stations.map((s) => ({
          id: `station:${s.code}`,
          code: s.code,
          name: s.name,
          kind: 'station',
          administrativeDivision: 'Meteorologinė stotis (AMS)',
          countryCode: 'LT',
          latitude: s.coordinates.latitude,
          longitude: s.coordinates.longitude,
        }));

        const placeItems: GeoPointItem[] = places.map((p) => ({
          id: `place:${p.code}`,
          code: p.code,
          name: p.name,
          kind: 'place',
          administrativeDivision: p.administrativeDivision ?? '',
          countryCode: p.countryCode ?? 'LT',
          latitude: p.coordinates.latitude,
          longitude: p.coordinates.longitude,
        }));

        const merged = [...stationItems, ...placeItems].sort((a, b) =>
          a.name.localeCompare(b.name, 'lt')
        );
        setAllItems(merged);
      } catch (err) {
        if (!cancelled) {
          setDataError(
            err instanceof Error
              ? err.message
              : 'Nepavyko užkrauti Meteo.lt duomenų.'
          );
        }
      } finally {
        if (!cancelled) setIsLoadingData(false);
      }
    };

    void loadDataset();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, reloadNonce]);

  const divisions = useMemo(() => {
    const set = new Set<string>();
    for (const item of allItems) {
      if (
        item.kind === 'place' &&
        item.administrativeDivision &&
        (countryFilter === 'ALL' || item.countryCode === countryFilter)
      ) {
        set.add(item.administrativeDivision);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'lt'));
  }, [allItems, countryFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const [west, south, east, north] = viewportBbox;

    return allItems.filter((item) => {
      if (activeTab === 'station' && item.kind !== 'station') return false;
      if (activeTab === 'place' && item.kind !== 'place') return false;
      if (
        activeTab === 'saved' &&
        !savedPlaceCodes[`${item.kind}:${item.code}`]
      ) {
        return false;
      }

      if (countryFilter !== 'ALL' && item.countryCode !== countryFilter) {
        return false;
      }

      if (
        divisionFilter !== 'ALL' &&
        item.administrativeDivision !== divisionFilter
      ) {
        return false;
      }

      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesCode = item.code.toLowerCase().includes(q);
        const matchesDiv = item.administrativeDivision.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesDiv) return false;
      }

      if (onlyInViewport) {
        if (
          item.longitude < west ||
          item.longitude > east ||
          item.latitude < south ||
          item.latitude > north
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    allItems,
    activeTab,
    savedPlaceCodes,
    countryFilter,
    divisionFilter,
    searchQuery,
    onlyInViewport,
    viewportBbox,
  ]);

  const handleResetFilters = useCallback(() => {
    setActiveTab('all');
    setSearchQuery('');
    setCountryFilter('LT');
    setDivisionFilter('ALL');
    setOnlyInViewport(false);
  }, []);

  const handleCountryChange = useCallback((nextCountry: string) => {
    setCountryFilter(nextCountry);
    setDivisionFilter('ALL');
  }, []);

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Three-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-8">
        <a
          href="/"
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          MeteoŽemėlapis
        </a>

        {user ? (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                { id: 'all', label: 'Žemėlapis' },
                { id: 'station', label: 'Stotys' },
                { id: 'place', label: 'Prognozės' },
                { id: 'saved', label: 'Išsaugotos' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  activeTab === nav.id
                    ? 'text-slate-900 border-blue-600'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>
        ) : (
          <div className="hidden md:block" />
        )}

        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="text-xs text-slate-400 whitespace-nowrap">
              Tikrinama sesija...
            </span>
          ) : user ? (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-slate-600 truncate max-w-[180px]">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={signOutUser}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Atsijungti
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={isSigningIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isSigningIn ? 'Jungiamasi...' : 'Prisijungti su Google'}
            </button>
          )}
        </div>
      </header>

      {!authReady ? (
        <main className="flex-1 flex items-center justify-center bg-slate-50">
          <p className="text-sm text-slate-500">Kraunama autentifikacija...</p>
        </main>
      ) : !user ? (
        <AuthGate
          onSignIn={signInWithGoogle}
          isSigningIn={isSigningIn}
          authError={authError}
        />
      ) : (
        <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <FilterSidebar
            items={allItems}
            filteredItems={filteredItems}
            selectedItem={selectedItem}
            savedPlaceCodes={savedPlaceCodes}
            activeTab={activeTab}
            searchQuery={searchQuery}
            countryFilter={countryFilter}
            divisionFilter={divisionFilter}
            onlyInViewport={onlyInViewport}
            divisions={divisions}
            isLoadingData={isLoadingData}
            dataError={dataError}
            onTabChange={setActiveTab}
            onSearchChange={setSearchQuery}
            onCountryChange={handleCountryChange}
            onDivisionChange={setDivisionFilter}
            onViewportFilterChange={setOnlyInViewport}
            onResetFilters={handleResetFilters}
            onSelectItem={setSelectedItem}
            onRetryLoad={() => setReloadNonce((n) => n + 1)}
          />

          <div className="flex-1 flex flex-col lg:flex-row min-h-0 min-w-0">
            {GOOGLE_MAPS_API_KEY ? (
              <APIProvider
                apiKey={GOOGLE_MAPS_API_KEY}
                libraries={['marker']}
                language="lt"
                region="LT"
              >
                <MeteoMap
                  items={filteredItems}
                  selectedItem={selectedItem}
                  onSelectItem={setSelectedItem}
                  onViewportChange={setViewportBbox}
                />
              </APIProvider>
            ) : (
              <div className="flex-1 flex items-center justify-center bg-slate-100 p-6">
                <p className="text-sm text-slate-600">
                  Google Maps API raktas (`VITE_GOOGLE_MAPS_API_KEY`) dar
                  nesukonfigūruotas.
                </p>
              </div>
            )}

            {selectedItem && (
              <LocationDetailPanel
                user={user}
                item={selectedItem}
                isSaved={Boolean(
                  savedPlaceCodes[`${selectedItem.kind}:${selectedItem.code}`]
                )}
                onToggleSave={toggleSavePlace}
                onClose={() => setSelectedItem(null)}
              />
            )}
          </div>
        </main>
      )}
    </div>
  );
}
