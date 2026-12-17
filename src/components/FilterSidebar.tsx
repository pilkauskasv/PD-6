import { Bookmark, MapPin, RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { GeoPointItem } from '../types/meteo';
import { formatCoordinates } from '../utils/weatherConditions';

export type DatasetTab = 'all' | 'station' | 'place' | 'saved';

interface FilterSidebarProps {
  items: GeoPointItem[];
  filteredItems: GeoPointItem[];
  selectedItem: GeoPointItem | null;
  savedPlaceCodes: Record<string, boolean>;
  activeTab: DatasetTab;
  searchQuery: string;
  countryFilter: string;
  divisionFilter: string;
  onlyInViewport: boolean;
  divisions: string[];
  isLoadingData: boolean;
  dataError: string | null;
  onTabChange: (tab: DatasetTab) => void;
  onSearchChange: (value: string) => void;
  onCountryChange: (value: string) => void;
  onDivisionChange: (value: string) => void;
  onViewportFilterChange: (checked: boolean) => void;
  onResetFilters: () => void;
  onSelectItem: (item: GeoPointItem) => void;
  onRetryLoad: () => void;
}

const PAGE_SIZE = 60;

export function FilterSidebar({
  items,
  filteredItems,
  selectedItem,
  savedPlaceCodes,
  activeTab,
  searchQuery,
  countryFilter,
  divisionFilter,
  onlyInViewport,
  divisions,
  isLoadingData,
  dataError,
  onTabChange,
  onSearchChange,
  onCountryChange,
  onDivisionChange,
  onViewportFilterChange,
  onResetFilters,
  onSelectItem,
  onRetryLoad,
}: FilterSidebarProps) {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  );

  const hasActiveFilters =
    activeTab !== 'all' ||
    searchQuery.trim() !== '' ||
    countryFilter !== 'LT' ||
    divisionFilter !== 'ALL' ||
    onlyInViewport;

  const counts = useMemo(() => {
    let stations = 0;
    let places = 0;
    let saved = 0;
    for (const item of items) {
      if (item.kind === 'station') stations += 1;
      else places += 1;
      if (savedPlaceCodes[`${item.kind}:${item.code}`]) saved += 1;
    }
    return { total: items.length, stations, places, saved };
  }, [items, savedPlaceCodes]);

  return (
    <aside className="w-full lg:w-[390px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col max-h-[48vh] lg:max-h-full overflow-hidden">
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              API taškų filtravimas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Rodoma {filteredItems.length.toLocaleString('lt-LT')} iš{' '}
              {items.length.toLocaleString('lt-LT')} taškų
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setVisibleLimit(PAGE_SIZE);
                onResetFilters();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Atstatyti</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: `Visi (${counts.total})` },
              { id: 'station', label: `Stotys (${counts.stations})` },
              { id: 'place', label: `Vietovės` },
              { id: 'saved', label: `Išsaug. (${counts.saved})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setVisibleLimit(PAGE_SIZE);
                onTabChange(tab.id);
              }}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setVisibleLimit(PAGE_SIZE);
              onSearchChange(e.target.value);
            }}
            placeholder="Ieškoti pavadinimo ar kodo (pvz. Kaunas)..."
            aria-label="Ieškoti vietovės arba stoties"
            className="w-full pl-9 pr-8 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Išvalyti paiešką"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="country-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Šalis
            </label>
            <select
              id="country-filter"
              value={countryFilter}
              onChange={(e) => {
                setVisibleLimit(PAGE_SIZE);
                onCountryChange(e.target.value);
              }}
              className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="LT">Lietuva (LT)</option>
              <option value="ALL">Visos šalys</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="division-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Savivaldybė / regionas
            </label>
            <select
              id="division-filter"
              value={divisionFilter}
              onChange={(e) => {
                setVisibleLimit(PAGE_SIZE);
                onDivisionChange(e.target.value);
              }}
              className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">Visos savivaldybės</option>
              {divisions.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none pt-0.5">
          <input
            type="checkbox"
            checked={onlyInViewport}
            onChange={(e) => {
              setVisibleLimit(PAGE_SIZE);
              onViewportFilterChange(e.target.checked);
            }}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span>Tik matomoje žemėlapio srityje</span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {isLoadingData ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse flex items-center justify-between py-2"
              >
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 bg-slate-200 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-3/4" />
                </div>
                <div className="h-3 bg-slate-100 rounded w-20 ml-4" />
              </div>
            ))}
          </div>
        ) : dataError ? (
          <div className="p-6 text-center">
            <p className="text-sm text-red-700">{dataError}</p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-3 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Bandyti dar kartą
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8 text-center">
            <MapPin className="w-6 h-6 text-slate-300 mx-auto" />
            <p className="mt-2 text-sm font-medium text-slate-800">
              Taškų pagal pasirinktus filtrus nerasta
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pabandykite pakeisti paieškos žodį, savivaldybę arba atitolinkite
              žemėlapį.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-4 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100 transition-colors"
              >
                Išvalyti filtrus
              </button>
            )}
          </div>
        ) : (
          <>
            {visibleItems.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const isSaved = Boolean(
                savedPlaceCodes[`${item.kind}:${item.code}`]
              );
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-blue-50/70'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-sm font-medium truncate ${
                          isSelected ? 'text-blue-700' : 'text-slate-900'
                        }`}
                      >
                        {item.name}
                      </span>
                      {isSaved && (
                        <Bookmark className="w-3.5 h-3.5 text-blue-600 fill-blue-600 shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      <span>
                        {item.kind === 'station'
                          ? 'AMS stotis'
                          : item.administrativeDivision || 'Vietovė'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.countryCode}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0 pt-0.5">
                    {formatCoordinates(item.latitude, item.longitude)}
                  </span>
                </button>
              );
            })}

            {filteredItems.length > visibleLimit && (
              <div className="p-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Rodyti daugiau ({filteredItems.length - visibleLimit} liko)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
