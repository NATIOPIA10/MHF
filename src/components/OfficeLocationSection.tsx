/// <reference types="google.maps" />
import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  type MapCameraChangedEvent,
  type MapCameraProps,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {Clock, ExternalLink, Mail, MapPin, Navigation, Phone, Search} from 'lucide-react';
import {useAppContext} from '../context/AppContext';

interface OfficeLocationSectionProps {
  lang: 'en' | 'am';
}

interface ResolvedLocation {
  lat: number;
  lng: number;
  name: string;
  formattedAddress: string;
}

const OFFICIAL_OFFICE_LOCATION = {
  lat: 8.952469,
  lng: 38.715724,
  dms: `8°57'08.9"N 38°42'56.6"E`,
  coordQuery: '8.952469,38.715724',
} as const;

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('429')
  );
}

function isOfficialOfficeAddress(officeAddressEn?: string): boolean {
  const raw = (officeAddressEn ?? '').trim();
  return !raw || /lebu\s+medhane\s*alem/i.test(raw);
}

function buildOfficialMapQuery(officeAddressEn?: string): string {
  if (isOfficialOfficeAddress(officeAddressEn)) {
    return OFFICIAL_OFFICE_LOCATION.coordQuery;
  }
  const raw = (officeAddressEn ?? '').trim();
  const cleaned = raw
    .replace(/\b(opposite|in front of|near|beside)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return OFFICIAL_OFFICE_LOCATION.coordQuery;
  }
  return /ethiopia/i.test(cleaned) ? cleaned : `${cleaned}, Ethiopia`;
}

function EmbeddedOfficeMapFrame({
  lang,
  officeName,
  addressDisplay,
  mapSearchQuery,
  phoneDisplay,
  directionsHref,
}: {
  lang: 'en' | 'am';
  officeName: string;
  addressDisplay: string;
  mapSearchQuery: string;
  phoneDisplay: string;
  directionsHref: string;
}) {
  const query = encodeURIComponent(mapSearchQuery);
  const zoom = mapSearchQuery === OFFICIAL_OFFICE_LOCATION.coordQuery ? 18 : 17;
  const embedSrc = `https://maps.google.com/maps?q=${query}&t=k&z=${zoom}&ie=UTF8&iwloc=B&output=embed`;

  return (
    <div className="relative h-full w-full">
      <iframe
        title={lang === 'en' ? `${officeName} Satellite Map` : `${officeName} የሳተላይት ካርታ`}
        src={embedSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-full w-full border-0"
        allowFullScreen
      />
      <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-col items-stretch gap-2 sm:right-4 sm:bottom-4 sm:left-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="pointer-events-auto min-w-0 rounded-xl border border-stone-900/15 bg-white/95 px-3 py-2 shadow-md backdrop-blur-md sm:px-4 sm:py-2.5 dark:border-white/15 dark:bg-[#141413]/95">
          <p className="truncate font-display text-xs font-semibold text-[#141413] dark:text-white">
            {officeName}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-stone-600 dark:text-stone-300">
            {addressDisplay}
            {phoneDisplay ? ` · ${phoneDisplay}` : ''}
          </p>
        </div>
        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#0284C7]/60 bg-[#141413]/90 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] shadow-md backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:bg-[#0284C7] hover:text-white sm:min-h-[40px]"
        >
          <span>{lang === 'en' ? 'Open Map' : 'ካርታ ክፈት'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

function OfficeLocationLayout({
  lang,
  officeName,
  addressDisplay,
  hoursDisplay,
  phoneDisplay,
  phoneRaw,
  emailDisplay,
  gmDisplay,
  directionsHref,
  searchSlot,
  mapSlot,
}: {
  lang: 'en' | 'am';
  officeName: string;
  addressDisplay: string;
  hoursDisplay: string;
  phoneDisplay: string;
  phoneRaw: string;
  emailDisplay?: string;
  gmDisplay: string;
  directionsHref: string;
  searchSlot?: ReactNode;
  mapSlot: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left: Main Office Location Info Card */}
      <div className="flex flex-col justify-between gap-6 lg:col-span-5">
        <div>
          <div className="rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
            <p className="text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
              {lang === 'en' ? 'Main Office Location' : 'ዋና የቢሮ መገኛ'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? `Visit our main office in ${addressDisplay}.`
                : `${addressDisplay} የሚገኘውን ዋና ቢሯችንን ይጎብኙ።`}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? `Meet ${gmDisplay ? `${gmDisplay} and our finishing team` : 'our finishing team'} to review decorative paints, gypsum ceilings, lighting, plumbing, and tiling options in person.`
                : `${gmDisplay ? `ከ${gmDisplay} እና ከቡድናችን ጋር` : 'ከቡድናችን ጋር'} በአካል በመገናኘት ስለ ፊኒሺንግ ስራዎ ይመካከሩ።`}
            </p>
          </div>

          <div className="mt-6 divide-y divide-stone-900/10 rounded-2xl border border-stone-900/10 bg-white/80 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:divide-white/10 dark:border-white/15 dark:bg-white/[0.04]">
            <div className="flex items-start gap-3.5 pb-4">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Office Address' : 'የቢሮ አድራሻ'}
                </p>
                <p className="mt-1 font-display text-sm font-semibold tracking-wide text-[#141413] sm:text-base dark:text-white">
                  {officeName}
                </p>
                <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">
                  {addressDisplay}
                </p>
                <p className="mt-1 font-mono text-xs text-stone-500 dark:text-stone-400">
                  {OFFICIAL_OFFICE_LOCATION.dms}
                </p>
              </div>
            </div>

            {hoursDisplay && (
              <div className="flex items-start gap-3.5 py-4">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Consultation Hours' : 'የስራ ሰዓት'}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#141413] dark:text-stone-100">
                    {hoursDisplay}
                  </p>
                </div>
              </div>
            )}

            {phoneDisplay && (
              <div className="flex items-start gap-3.5 py-4 last:pb-0">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                  <Phone className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Office Direct Phone' : 'ቀጥታ የቢሮ ስልክ'}
                  </p>
                  <a
                    href={phoneRaw ? `tel:${phoneRaw}` : '#contact'}
                    className="mt-1 inline-block font-display text-base font-semibold text-[#141413] tabular-nums transition-colors hover:text-[#0284C7] dark:text-white dark:hover:text-[#FACC15]"
                  >
                    {phoneDisplay}
                  </a>
                </div>
              </div>
            )}

            {emailDisplay && (
              <div className="mt-2 flex items-start gap-3.5 rounded-xl bg-[#E0F2FE]/65 p-3 dark:bg-[#38BDF8]/[0.12]">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#0B0B0A]">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0369A1] dark:text-[#7DD3FC]">
                    {lang === 'en' ? 'Official Email' : 'ኦፊሴላዊ ኢሜይል'}
                  </p>
                  <a
                    href={`mailto:${emailDisplay}`}
                    className="mt-1 inline-block text-sm font-semibold text-[#141413] break-all transition-colors hover:text-[#0284C7] dark:text-white dark:hover:text-[#38BDF8]"
                  >
                    {emailDisplay}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Landmark Search (when Maps Places API active) + Directions CTA */}
        <div className="space-y-3">
          {searchSlot}
          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-center text-sm font-medium leading-snug text-white transition-all duration-150 hover:bg-[#0284C7] hover:text-white sm:w-auto sm:leading-normal dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
          >
            <Navigation className="h-4 w-4 shrink-0 text-[#38BDF8] transition-colors group-hover:text-white dark:text-[#0369A1] dark:group-hover:text-[#0369A1]" />
            <span>{lang === 'en' ? 'Get Directions on Google Maps' : 'በጎግል ካርታ አቅጣጫ ይመልከቱ'}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
          </a>
        </div>
      </div>

      {/* Right: Interactive Map */}
      <div className="lg:col-span-7">
        <div className="relative h-[320px] w-full overflow-hidden rounded-2xl border border-stone-900/15 bg-white/50 shadow-sm backdrop-blur-md transition-colors hover:border-[#0284C7]/80 sm:h-[460px] lg:h-full lg:min-h-[480px] dark:border-white/15 dark:bg-white/[0.04] dark:hover:border-[#FACC15]/70">
          {mapSlot}
        </div>
      </div>
    </div>
  );
}

function OfficeMapInner({
  lang,
  onQuotaExceeded,
}: {
  lang: 'en' | 'am';
  onQuotaExceeded: () => void;
}) {
  const {publicData} = useAppContext();
  const brand = publicData.brand;
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();

  const isOfficialAddress = isOfficialOfficeAddress(brand.officeAddressEn);
  const mapSearchQuery = buildOfficialMapQuery(brand.officeAddressEn);

  const addressDisplay =
    (lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm)?.trim() ||
    (lang === 'en' ? 'Addis Ababa, opposite Lebu Medhane Alem' : 'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት');

  const [officePlace, setOfficePlace] = useState<ResolvedLocation | null>(() =>
    isOfficialAddress
      ? {
          lat: OFFICIAL_OFFICE_LOCATION.lat,
          lng: OFFICIAL_OFFICE_LOCATION.lng,
          name: 'MODERN HOME FINISHING',
          formattedAddress: OFFICIAL_OFFICE_LOCATION.dms,
        }
      : null,
  );
  const [cameraProps, setCameraProps] = useState<MapCameraProps | null>(() =>
    isOfficialAddress
      ? {
          center: {lat: OFFICIAL_OFFICE_LOCATION.lat, lng: OFFICIAL_OFFICE_LOCATION.lng},
          zoom: 18,
        }
      : null,
  );
  const [mapTypeId, setMapTypeId] = useState<string>('satellite');
  const [isResolving, setIsResolving] = useState(!isOfficialAddress);
  const [lookupError, setLookupError] = useState<boolean>(false);
  const [infoOpen, setInfoOpen] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const handleCameraChange = useCallback((ev: MapCameraChangedEvent) => {
    setCameraProps(ev.detail);
  }, []);

  const handleMapTypeIdChange = useCallback((ev: {map: google.maps.Map}) => {
    const nextType = ev.map.getMapTypeId();
    if (nextType) {
      setMapTypeId(nextType);
    }
  }, []);

  useEffect(() => {
    if (isOfficialAddress) return;
    if (
      loadingStatus === APILoadingStatus.FAILED ||
      loadingStatus === APILoadingStatus.AUTH_FAILURE
    ) {
      setIsResolving(false);
      setLookupError(true);
      if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
        onQuotaExceeded();
      }
    }
  }, [isOfficialAddress, loadingStatus, onQuotaExceeded]);

  // Pin exact official office coordinates (8°57'08.9"N 38°42'56.6"E) directly,
  // or resolve custom admin-entered office address via Places API (New) Text Search.
  useEffect(() => {
    if (isOfficialAddress) {
      setOfficePlace({
        lat: OFFICIAL_OFFICE_LOCATION.lat,
        lng: OFFICIAL_OFFICE_LOCATION.lng,
        name: 'MODERN HOME FINISHING',
        formattedAddress: OFFICIAL_OFFICE_LOCATION.dms,
      });
      setCameraProps({
        center: {lat: OFFICIAL_OFFICE_LOCATION.lat, lng: OFFICIAL_OFFICE_LOCATION.lng},
        zoom: 18,
      });
      setIsResolving(false);
      setLookupError(false);
      return;
    }

    if (!placesLib) return;
    let cancelled = false;

    async function resolveOfficeLocation() {
      try {
        setIsResolving(true);
        setLookupError(false);

        const {places} = await placesLib!.Place.searchByText({
          textQuery: mapSearchQuery,
          fields: ['displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
        });

        const matchedPlace = places?.[0];

        if (!cancelled && matchedPlace?.location) {
          const lat = matchedPlace.location.lat();
          const lng = matchedPlace.location.lng();
          setOfficePlace({
            lat,
            lng,
            name: 'MODERN HOME FINISHING',
            formattedAddress: matchedPlace.formattedAddress ?? mapSearchQuery,
          });
          setCameraProps({center: {lat, lng}, zoom: 17});
        } else if (!cancelled) {
          setOfficePlace({
            lat: OFFICIAL_OFFICE_LOCATION.lat,
            lng: OFFICIAL_OFFICE_LOCATION.lng,
            name: 'MODERN HOME FINISHING',
            formattedAddress: OFFICIAL_OFFICE_LOCATION.dms,
          });
          setCameraProps({
            center: {lat: OFFICIAL_OFFICE_LOCATION.lat, lng: OFFICIAL_OFFICE_LOCATION.lng},
            zoom: 18,
          });
        }
      } catch (err) {
        if (isQuotaError(err)) {
          onQuotaExceeded();
        }
        if (!cancelled) {
          setLookupError(true);
        }
      } finally {
        if (!cancelled) {
          setIsResolving(false);
        }
      }
    }

    void resolveOfficeLocation();
    return () => {
      cancelled = true;
    };
  }, [isOfficialAddress, placesLib, mapSearchQuery, onQuotaExceeded]);

  // Autocomplete suggestions for locating Addis Ababa branches / nearby landmarks
  useEffect(() => {
    if (!placesLib) return;
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    const {AutocompleteSessionToken, AutocompleteSuggestion} = placesLib;
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new AutocompleteSessionToken();
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        includedRegionCodes: ['et'],
        sessionToken: sessionTokenRef.current ?? undefined,
      })
        .then((res: {suggestions?: google.maps.places.AutocompleteSuggestion[]}) => {
          if (!cancelled) {
            setSuggestions(res.suggestions ?? []);
          }
        })
        .catch((err: unknown) => {
          if (isQuotaError(err)) {
            onQuotaExceeded();
          }
          if (!cancelled) {
            setSuggestions([]);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchInput, onQuotaExceeded]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          const lat = place.location.lat();
          const lng = place.location.lng();
          setOfficePlace({
            lat,
            lng,
            name: place.displayName ?? 'MODERN HOME FINISHING',
            formattedAddress: place.formattedAddress ?? suggestion.placePrediction.text.text,
          });
          setCameraProps({center: {lat, lng}, zoom: 17});
          setInfoOpen(true);
        }
        setSearchInput('');
        setSuggestions([]);
        sessionTokenRef.current = null;
      } catch (err) {
        if (isQuotaError(err)) {
          onQuotaExceeded();
        }
      }
    },
    [placesLib, onQuotaExceeded],
  );

  const hoursDisplay =
    (lang === 'en' ? brand.officeHoursEn : brand.officeHoursAm)?.trim() ||
    (lang === 'en' ? 'Mon – Sat · 8:30 AM – 6:00 PM' : 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00');
  const phoneDisplay = brand.phoneDisplay?.trim() || '+251 960 131 020';
  const phoneRaw = brand.phoneRaw?.trim() || '+251960131020';
  const emailDisplay = brand.email?.trim() || '';
  const gmDisplay = (lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm)?.trim() ?? '';
  const officeName = officePlace?.name || 'MODERN HOME FINISHING';

  const directionsHref = officePlace
    ? `https://www.google.com/maps/dir/?api=1&destination=${officePlace.lat},${officePlace.lng}`
    : isOfficialAddress
      ? `https://www.google.com/maps/dir/?api=1&destination=${OFFICIAL_OFFICE_LOCATION.lat},${OFFICIAL_OFFICE_LOCATION.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearchQuery)}`;

  const searchSlot = (
    <div className="relative">
      <label htmlFor="map-area-search" className="sr-only">
        {lang === 'en' ? 'Preview area on map' : 'ቦታ በካርታ ላይ ይፈልጉ'}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          id="map-area-search"
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={
            lang === 'en'
              ? 'Search Addis Ababa landmark or project area...'
              : 'አዲስ አበባ ውስጥ አካባቢ ይፈልጉ (ለምሳሌ ለቡ፣ ቦሌ፣ ሲኤምሲ)...'
          }
          className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/55 py-2.5 pr-4 pl-10 text-base text-[#141413] backdrop-blur-md outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
        />
      </div>

      {suggestions.length > 0 && (
        <ul className="absolute right-0 left-0 z-20 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-stone-900/15 bg-white/95 p-1 shadow-lg backdrop-blur-xl dark:border-white/15 dark:bg-[#171715]/95">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.placePrediction?.placeId ?? index}>
              <button
                type="button"
                onClick={() => void handleSelectSuggestion(suggestion)}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#141413] transition-colors hover:bg-[#E0F2FE]/75 hover:text-[#0369A1] cursor-pointer dark:text-stone-200 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                <span className="truncate">{suggestion.placePrediction?.text.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const mapSlot = (
    <>
      {isResolving && (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-stone-600 dark:text-stone-300">
          <MapPin className="h-6 w-6 animate-pulse text-[#CA8A04] dark:text-[#FACC15]" />
          <span>
            {lang === 'en' ? 'Loading Lebu Medhane Alem office map...' : 'የለቡ መድኃኔዓለም ቢሮ ካርታ በመጫን ላይ ነው...'}
          </span>
        </div>
      )}

      {!isResolving && lookupError && !officePlace && (
        <EmbeddedOfficeMapFrame
          lang={lang}
          officeName={officeName}
          addressDisplay={addressDisplay}
          mapSearchQuery={mapSearchQuery}
          phoneDisplay={phoneDisplay}
          directionsHref={directionsHref}
        />
      )}

      {officePlace && cameraProps && (
        <GoogleMap
          {...cameraProps}
          mapId="DEMO_MAP_ID"
          mapTypeId={mapTypeId}
          mapTypeControl
          onMapTypeIdChanged={handleMapTypeIdChange}
          onCameraChanged={handleCameraChange}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{width: '100%', height: '100%'}}
        >
          <AdvancedMarker
            ref={markerRef}
            position={{lat: officePlace.lat, lng: officePlace.lng}}
            onClick={() => setInfoOpen((prev) => !prev)}
            title={officePlace.name}
          >
            <Pin background="#EAB308" borderColor="#141413" glyphColor="#141413" scale={1.15} />
          </AdvancedMarker>

          {infoOpen && marker && (
            <InfoWindow
              anchor={marker}
              maxWidth={260}
              onCloseClick={() => setInfoOpen(false)}
            >
              <div className="p-1 text-[#141413]">
                <p className="text-xs font-bold">{officePlace.name}</p>
                <p className="mt-0.5 text-[11px] font-medium text-stone-800">
                  {addressDisplay}
                </p>
                <p className="mt-0.5 text-[10px] text-stone-500">
                  {officePlace.formattedAddress}
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#A16207]">
                  {phoneDisplay}
                </p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      )}
    </>
  );

  return (
    <OfficeLocationLayout
      lang={lang}
      officeName={officeName}
      addressDisplay={addressDisplay}
      hoursDisplay={hoursDisplay}
      phoneDisplay={phoneDisplay}
      phoneRaw={phoneRaw}
      emailDisplay={emailDisplay}
      gmDisplay={gmDisplay}
      directionsHref={directionsHref}
      searchSlot={searchSlot}
      mapSlot={mapSlot}
    />
  );
}

function OfficeFallbackLocation({lang}: {lang: 'en' | 'am'}) {
  const {publicData} = useAppContext();
  const brand = publicData.brand;

  const addressDisplay =
    (lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm)?.trim() ||
    (lang === 'en' ? 'Addis Ababa, opposite Lebu Medhane Alem' : 'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት');
  const mapSearchQuery = buildOfficialMapQuery(brand.officeAddressEn);
  const hoursDisplay =
    (lang === 'en' ? brand.officeHoursEn : brand.officeHoursAm)?.trim() ||
    (lang === 'en' ? 'Mon – Sat · 8:30 AM – 6:00 PM' : 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00');
  const phoneDisplay = brand.phoneDisplay?.trim() || '+251 960 131 020';
  const phoneRaw = brand.phoneRaw?.trim() || '+251960131020';
  const emailDisplay = brand.email?.trim() || '';
  const gmDisplay = (lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm)?.trim() ?? '';
  const officeName = 'MODERN HOME FINISHING';

  const directionsHref = isOfficialOfficeAddress(brand.officeAddressEn)
    ? `https://www.google.com/maps/dir/?api=1&destination=${OFFICIAL_OFFICE_LOCATION.lat},${OFFICIAL_OFFICE_LOCATION.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearchQuery)}`;

  return (
    <OfficeLocationLayout
      lang={lang}
      officeName={officeName}
      addressDisplay={addressDisplay}
      hoursDisplay={hoursDisplay}
      phoneDisplay={phoneDisplay}
      phoneRaw={phoneRaw}
      emailDisplay={emailDisplay}
      gmDisplay={gmDisplay}
      directionsHref={directionsHref}
      mapSlot={
        <EmbeddedOfficeMapFrame
          lang={lang}
          officeName={officeName}
          addressDisplay={addressDisplay}
          mapSearchQuery={mapSearchQuery}
          phoneDisplay={phoneDisplay}
          directionsHref={directionsHref}
        />
      }
    />
  );
}

export function OfficeLocationSection({lang}: OfficeLocationSectionProps) {
  const handleQuotaExceeded = useCallback(() => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }, []);

  return (
    <section
      id="location"
      className="w-full border-b border-stone-900/10 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-white/10"
    >
      {MAPS_API_KEY ? (
        <APIProvider
          apiKey={MAPS_API_KEY}
          libraries={['places', 'marker']}
          language={lang === 'am' ? 'am' : 'en'}
          region="ET"
        >
          <OfficeMapInner lang={lang} onQuotaExceeded={handleQuotaExceeded} />
        </APIProvider>
      ) : (
        <OfficeFallbackLocation lang={lang} />
      )}
    </section>
  );
}
