import { Compass, Lock, MapPin, SlidersHorizontal } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

export function AuthGate({
  onSignIn,
  isSigningIn,
  authError,
}: AuthGateProps) {
  return (
    <main className="flex-1 bg-slate-50 flex items-center justify-center px-6 py-12">
      <div className="max-w-3xl w-full bg-white border border-slate-200 rounded-xl p-8 md:p-10">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Firebase autentifikacija · Meteo.lt API · Google Maps
          </p>
          <h1 className="mt-3 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
            Lietuvos meteorologinių stočių ir vietovių koordinačių žemėlapis
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
            Norėdami siųsti užklausas į išorinį Meteo.lt API, filtruoti daugiau
            nei 2 400 vietovių ir stebėti prognozes Google Maps žemėlapyje,
            prisijunkite naudodami savo Google paskyrą.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap"
            >
              {isSigningIn ? 'Jungiamasi...' : 'Prisijungti su Google'}
            </button>
          </div>

          {authError && (
            <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              {authError}
            </p>
          )}
        </div>

        <div className="mt-8 pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Lock className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Apsaugotos API užklausos</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Serverio maršrutai tikrina kiekvieną Firebase ID žetoną.
              Neprisijungę vartotojai negali vykdyti API užklausų.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Koordinačių žemėlapis</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Atvaizduojamos 52 AMS stotys ir 2 444 vietovės su geografinėmis
              koordinatėmis bei klasterizavimu.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Daugiasluoksnis filtravimas</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Filtravimas pagal tipą, šalį, savivaldybę, paieškos frazę ir
              matomą žemėlapio sritį.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
          <Compass className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Duomenų šaltinis: Lietuvos hidrometeorologijos tarnyba (api.meteo.lt)</span>
        </div>
      </div>
    </main>
  );
}
