# MeteoŽemėlapis

Interaktyvi žiniatinklio aplikacija, atvaizduojanti Lietuvos hidrometeorologijos tarnybos (**Meteo.lt**) meteorologinių stočių ir vietovių duomenis **Google Maps** žemėlapyje. Aplikacija sukurta taip, kad visas užklausas į išorinį API galėtų siųsti tik per **Firebase** prisijungę vartotojai.

---

## Pagrindinės funkcijos

- **Firebase autentifikacija (`Google Sign-In`):** Neprisijungusiems vartotojams API užklausos yra blokuojamos tiek vartotojo sąsajoje, tiek serverio pusėje (`401 Unauthorized`).
- **Apsaugotas Meteo.lt API tarpinis sluoksnis (`server.ts`):** Kiekviena užklausa į `/api/meteo/*` patikrina `Authorization: Bearer <Firebase ID Token>` antraštę per `firebase-admin` ir tik tada kreipiasi į `https://api.meteo.lt/v1/`.
- **Koordinačių atvaizdavimas Google Maps žemėlapyje:**
  - **52** automatinės meteorologinės stotys (`AMS`) su faktiniais matavimais.
  - **2 444** vietovės (iš jų 2 324 Lietuvoje) su geografinėmis koordinatėmis (`latitude`, `longitude`) ir ilgalaike orų prognoze.
  - **Klasterizavimas (`Supercluster`):** Didelis taškų kiekis dinamiškai sugrupuojamas į klasterius pagal žemėlapio priartinimo lygį ir matomą sritį.
- **Daugiasluoksnis filtravimas:**
  - Tipas (`Visi`, `Stotys`, `Vietovės`, `Išsaugotos`).
  - Paieška pagal pavadinimą, kodą arba savivaldybę.
  - Šalies pasirinkimas (`Lietuva (LT)` / `Visos šalys`).
  - Savivaldybės / regiono filtras.
  - Filtravimas pagal tuo metu matomą žemėlapio sritį (`bounding box`).
- **Išsami telemetrija ir prognozės:** Pasirinkus stotį ar vietovę rodomos tikslios koordinatės, naujausi matavimai arba artimiausia prognozė, 24 valandų temperatūros kreivė bei valandinė lentelė.
- **Išsaugotos vietovės (`Cloud Firestore`):** Prisijungę vartotojai gali išsisaugoti mėgstamas stotis ar vietoves savo paskyroje (`users/{userId}/savedPlaces/{placeCode}`).

---

## Vartotojo instrukcija

1. **Prisijungimas:** Atidarę aplikaciją spauskite **„Prisijungti su Google“** viršutinėje juostoje arba prisijungimo lange ir pasirinkite savo Google paskyrą.
2. **Taškų filtravimas:** Kairėje esančioje filtravimo panelėje:
   - pasirinkite duomenų kategoriją (**Visi**, **Stotys**, **Vietovės**, **Išsaugotos**);
   - įveskite vietovės pavadinimą paieškos laukelyje (pvz., *Kaunas*, *Nida*);
   - susiaurinkite sąrašą pagal šalį, savivaldybę arba pažymėkite **„Tik matomoje žemėlapio srityje“**.
3. **Žemėlapio valdymas:**
   - Spauskite ant tamsių klasterių apskritimų, kad priartintumėte ir išskleistumėte taškus.
   - Viršutiniame kairiajame žemėlapio kampe galite perjungti žemėlapio tipą (**Žemėlapis**, **Reljefas**, **Palydovas**) arba grįžti į bendrą Lietuvos vaizdą (**„Centruoti Lietuvą“**).
4. **Duomenų peržiūra ir išsaugojimas:**
   - Paspaudus ant žymeklio žemėlapyje arba sąraše kairėje, dešinėje atidaromas detalus langas su koordinatėmis, temperatūra, vėjo greičiu, drėgme, slėgiu, krituliais ir 24 valandų dinamika.
   - Spauskite **„Išsaugoti“**, kad pažymėtumėte tašką ir vėliau jį greitai rastumėte skiltyje **„Išsaugotos“**.
5. **Atsijungimas:** Viršutiniame dešiniajame kampe spauskite **„Atsijungti“**.

---

## Technologijų rinkinys

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Žemėlapiai:** `@vis.gl/react-google-maps` (`AdvancedMarker`, `InfoWindow`), `supercluster`
- **Backend:** Express (`server.ts`), Node.js
- **Autentifikacija ir duomenų bazė:** Firebase Authentication, Cloud Firestore, `firebase-admin`
- **Išorinis API:** [Lietuvos hidrometeorologijos tarnybos API](https://api.meteo.lt/v1/) (`/places`, `/stations`, `/places/{code}/forecasts/long-term`, `/stations/{code}/observations/latest`)

---

## Serverio API maršrutai

Visi `/api/meteo/*` maršrutai reikalauja galiojančio Firebase ID žetono antraštėje `Authorization: Bearer <token>`:

| Metodas | Maršrutas | Aprašymas |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Serverio būsenos patikra |
| `GET` | `/api/meteo/places` | Grąžina visų vietovių sąrašą su koordinatėmis |
| `GET` | `/api/meteo/stations` | Grąžina visų meteorologinių stočių sąrašą su koordinatėmis |
| `GET` | `/api/meteo/places/:code/forecast` | Grąžina pasirinktos vietovės ilgalaikę orų prognozę |
| `GET` | `/api/meteo/stations/:code/observations` | Grąžina pasirinktos stoties naujausius faktinius matavimus |

---

## Projekto struktūra

```text
├── server.ts                          # Express serveris, Firebase žetonų tikrinimas ir Meteo.lt API tarpininkas
├── firebase-applet-config.json        # Firebase kliento konfigūracija
├── firebase-blueprint.json            # Firestore duomenų modelio aprašymas
├── firestore.rules                    # Firestore saugumo taisyklės
├── index.html                         # Pagrindinis HTML šablonas ir šriftai
└── src/
    ├── App.tsx                        # Pagrindinis darbalaukio išdėstymas ir būsenų valdymas
    ├── firebase.ts                    # Firebase SDK inicializacija ir klaidų apdorojimas
    ├── contexts/
    │   └── FirebaseContext.tsx        # Autentifikacijos ir išsaugotų vietovių kontekstas
    ├── services/
    │   └── meteoApi.ts                # Autentifikuotas API klientas
    ├── hooks/
    │   ├── useMapViewport.ts          # Žemėlapio matomos srities (bbox) sekimas
    │   └── useSupercluster.ts         # Klasterizavimo logika
    ├── components/
    │   ├── AuthGate.tsx               # Prisijungimo langas neprisijungusiems vartotojams
    │   ├── FilterSidebar.tsx          # Daugiasluoksnio filtravimo panelė ir sąrašas
    │   ├── MeteoMap.tsx               # Google Maps komponentas su AdvancedMarker ir InfoWindow
    │   ├── LocationDetailPanel.tsx    # Stoties matavimų ir prognozės detalus rodinys
    │   └── ErrorBoundary.tsx          # Klaidų gaudyklė
    ├── types/
    │   └── meteo.ts                   # TypeScript duomenų tipai
    └── utils/
        └── weatherConditions.ts       # Orų sąlygų vertimai ir laiko/koordinačių formatavimas
```

---

## Paleidimas lokaliai

### 1. Reikalavimai

- Node.js `v22+`
- Sukonfigūruotas `firebase-applet-config.json` failas projekto šakniniame kataloge
- Google Maps JavaScript API raktas aplinkos kintamajame `VITE_GOOGLE_MAPS_API_KEY`

### 2. Aplinkos kintamieji

Nukopijuokite `.env.example` į `.env` ir įrašykite reikiamas reikšmes:

```bash
cp .env.example .env
```

```env
APP_URL="http://localhost:3000"
VITE_GOOGLE_MAPS_API_KEY="JŪSŲ_GOOGLE_MAPS_API_RAKTAS"
```

### 3. Priklausomybių diegimas ir paleidimas

```bash
# Įdiegti priklausomybes
npm install

# Paleisti kūrimo režimu (port 3000)
npm run dev

# Patikrinti TypeScript tipus
npm run lint

# Sukompiliuoti produkcinei aplinkai
npm run build

# Paleisti sukompiliuotą versiją
NODE_ENV=production npm start
```
