/// <reference types="google.maps" />
import {useCallback, useEffect, useRef, useState} from 'react';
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
import {Clock, ExternalLink, MapPin, Navigation, Phone, Search} from 'lucide-react';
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

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('429')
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

  const [officePlace, setOfficePlace] = useState<ResolvedLocation | null>(null);
  const [cameraProps, setCameraProps] = useState<MapCameraProps | null>(null);
  const [mapTypeId, setMapTypeId] = useState<string>('satellite');
  const [isResolving, setIsResolving] = useState(true);
  const [lookupError, setLookupError] = useState<string | null>(null);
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
    if (
      loadingStatus === APILoadingStatus.FAILED ||
      loadingStatus === APILoadingStatus.AUTH_FAILURE
    ) {
      setIsResolving(false);
      setLookupError(
        lang === 'en'
          ? 'Unable to load interactive map right now.'
          : 'ካርታውን አሁን መጫን አልተቻለም።',
      );
      if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
        onQuotaExceeded();
      }
    }
  }, [loadingStatus, lang, onQuotaExceeded]);

  // Resolve "MODERN HOME FINISHING, Addis Ababa" via Places API (New) Text Search
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    async function resolveOfficeLocation() {
      try {
        setIsResolving(true);
        setLookupError(null);

        const {places} = await placesLib!.Place.searchByText({
          textQuery: 'MODERN HOME FINISHING, Lebu Medhane Alem, Addis Ababa',
          fields: ['displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
        });

        let matchedPlace = places?.[0];
        let isDirectMatch = Boolean(matchedPlace?.location);

        if (!matchedPlace?.location) {
          const fallbackRes = await placesLib!.Place.searchByText({
            textQuery: 'Lebu Medhane Alem, Addis Ababa, Ethiopia',
            fields: ['displayName', 'formattedAddress', 'location'],
            maxResultCount: 1,
          });
          matchedPlace = fallbackRes.places?.[0];
        }

        if (!cancelled && matchedPlace?.location) {
          const lat = matchedPlace.location.lat();
          const lng = matchedPlace.location.lng();
          setOfficePlace({
            lat,
            lng,
            name: isDirectMatch
              ? (matchedPlace.displayName ?? 'MODERN HOME FINISHING')
              : 'MODERN HOME FINISHING',
            formattedAddress:
              matchedPlace.formattedAddress ?? 'Addis Ababa, opposite Lebu Medhane Alem',
          });
          setCameraProps({center: {lat, lng}, zoom: 15});
        } else if (!cancelled) {
          setLookupError(
            lang === 'en'
              ? 'Office coordinates could not be resolved.'
              : 'የቢሮውን ቦታ ማግኘት አልተቻለም።',
          );
        }
      } catch (err) {
        if (isQuotaError(err)) {
          onQuotaExceeded();
        }
        if (!cancelled) {
          setLookupError(
            lang === 'en'
              ? 'Unable to load location data. Please use the Google Maps link.'
              : 'የቦታ መረጃውን መጫን አልተቻለም። እባክዎ የጎግል ካርታ ሊንኩን ይጠቀሙ።',
          );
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
  }, [placesLib, lang, onQuotaExceeded]);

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
    }, 220);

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
          setCameraProps({center: {lat, lng}, zoom: 15});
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

  const directionsHref = officePlace
    ? `https://www.google.com/maps/dir/?api=1&destination=${officePlace.lat},${officePlace.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        'Lebu Medhane Alem, Addis Ababa, Ethiopia',
      )}`;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left: Office Address, Hours & Area Search */}
      <div className="flex flex-col justify-between gap-6 lg:col-span-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'Main Office Location' : 'ዋና የቢሮ መገኛ'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
            {lang === 'en'
              ? 'Visit our main office opposite Lebu Medhane Alem.'
              : 'ለቡ መድኃኔዓለም ፊት ለፊት የሚገኘውን ዋና ቢሯችንን ይጎብኙ።'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
            {lang === 'en'
              ? 'Visit our main office opposite Lebu Medhane Alem to meet General Manager Engineer Tilahun Geremew and review aluminum, paint, gypsum, lighting, plumbing, and tiling options.'
              : 'ለቡ መድኃኔዓለም ፊት ለፊት የሚገኘውን ዋና ቢሯችንን በመጎብኘት ከዋና ስራ አስኪያጅ ኢንጂነር ጥላሁን ገረመው ጋር በአካል ይመካከሩ።'}
          </p>

          <div className="mt-6 space-y-4 rounded-2xl border border-stone-900/10 bg-white/60 p-5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Office Address' : 'የቢሮ አድራሻ'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#141413] dark:text-white">
                  {officePlace?.name ?? 'MODERN HOME FINISHING'}
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  {officePlace?.formattedAddress ??
                    (lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-stone-900/10 pt-4 dark:border-white/10">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Consultation Hours' : 'የስራ ሰዓት'}
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#141413] dark:text-stone-200">
                  {lang === 'en' ? brand.officeHoursEn : brand.officeHoursAm}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-stone-900/10 pt-4 dark:border-white/10">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Office Direct Phone' : 'ቀጥታ የቢሮ ስልክ'}
                </p>
                <a
                  href={`tel:${brand.phoneRaw}`}
                  className="mt-0.5 inline-block text-sm font-semibold text-[#141413] tabular-nums hover:text-[#A16207] dark:text-white dark:hover:text-[#FACC15]"
                >
                  {brand.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Landmark Search + Directions CTA */}
        <div className="space-y-3">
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
                    : 'አዲስ አበባ ውስጥ አካባቢ ይፈልጉ (ለምሳሌ ቦሌ፣ ሲኤምሲ)...'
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
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[#141413] transition-colors hover:bg-stone-100 cursor-pointer dark:text-stone-200 dark:hover:bg-white/10"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                      <span className="truncate">{suggestion.placePrediction?.text.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-sm font-medium text-white transition-all duration-150 hover:bg-stone-800 sm:w-auto dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
          >
            <Navigation className="h-4 w-4" />
            <span>{lang === 'en' ? 'Get Directions on Google Maps' : 'በጎግል ካርታ አቅጣጫ ይመልከቱ'}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>
      </div>

      {/* Right: Interactive Google Map */}
      <div className="lg:col-span-7">
        <div className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-stone-900/15 bg-white/50 backdrop-blur-md sm:h-[460px] lg:h-full lg:min-h-[480px] dark:border-white/15 dark:bg-white/[0.04]">
          {isResolving && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-stone-600 dark:text-stone-300">
              <MapPin className="h-6 w-6 animate-pulse text-[#CA8A04] dark:text-[#FACC15]" />
              <span>
                {lang === 'en' ? 'Loading Addis Ababa office map...' : 'የቢሮው ካርታ በመጫን ላይ ነው...'}
              </span>
            </div>
          )}

          {!isResolving && lookupError && !officePlace && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
              <MapPin className="h-7 w-7 text-[#CA8A04] dark:text-[#FACC15]" />
              <p className="max-w-sm text-sm text-stone-600 dark:text-stone-300">{lookupError}</p>
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-4 py-2 text-xs font-medium text-white dark:bg-[#FACC15] dark:text-[#141413]"
              >
                <span>{lang === 'en' ? 'Open in Google Maps' : 'ጎግል ካርታን ይክፈቱ'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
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
                  maxWidth={240}
                  onCloseClick={() => setInfoOpen(false)}
                >
                  <div className="p-1 text-[#141413]">
                    <p className="text-xs font-bold">{officePlace.name}</p>
                    <p className="mt-0.5 text-[11px] text-stone-600">
                      {officePlace.formattedAddress}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#A16207]">
                      {brand.phoneDisplay}
                    </p>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          )}
        </div>
      </div>
    </div>
  );
}

export function OfficeLocationSection({lang}: OfficeLocationSectionProps) {
  const {publicData} = useAppContext();
  const brand = publicData.brand;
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
        <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-6 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-sm font-semibold text-[#141413] dark:text-white">
            {lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm}
          </p>
          <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
            {lang === 'en' ? brand.officeHoursEn : brand.officeHoursAm}
          </p>
        </div>
      )}
    </section>
  );
}
