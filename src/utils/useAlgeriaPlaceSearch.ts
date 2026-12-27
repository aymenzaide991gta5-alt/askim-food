// Adapted from Google Maps Platform React Autocomplete pattern (Places API New)
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { CustomerLocation } from '../types/menu';

export interface AlgeriaPlaceSelection {
  location: CustomerLocation;
  formattedAddress: string;
  displayName: string;
  viewport?: google.maps.LatLngBounds | null;
}

export interface UseAlgeriaPlaceSearchReturn {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  selectSuggestion: (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => Promise<AlgeriaPlaceSelection | null>;
  resetSession: () => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '').toUpperCase();
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? String((err as { status?: unknown }).status ?? '').toUpperCase()
      : '';
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OVERQUOTA') ||
    msg.includes('429') ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT'
  );
}

/**
 * Debounced Places API (New) autocomplete restricted to Algeria (`dz`) in Arabic.
 * Reuses a single AutocompleteSessionToken per search session and notifies the
 * app-level quota handler if quota exhaustion occurs.
 */
export function useAlgeriaPlaceSearch(
  inputString: string,
  biasCenter: CustomerLocation | null = null
): UseAlgeriaPlaceSearchReturn {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();
  const biasLat = biasCenter ? Number(biasCenter.lat.toFixed(3)) : null;
  const biasLng = biasCenter ? Number(biasCenter.lng.toFixed(3)) : null;
  const biasKey = biasLat !== null && biasLng !== null ? `${biasLat},${biasLng}` : 'dz';

  useEffect(() => {
    if (!placesLib) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${biasKey}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest = {
        input: trimmed,
        language: 'ar',
        region: 'DZ',
        includedRegionCodes: ['dz'],
        sessionToken: sessionTokenRef.current,
      };

      if (biasLat !== null && biasLng !== null) {
        request.locationBias = {
          center: { lat: biasLat, lng: biasLng },
          radius: 50000,
        };
      }

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          // Keep lastFetchedKeyRef latched — require new input or explicit retry
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setError('تم الوصول إلى حد البحث المؤقت — يمكنك الضغط مباشرة على الخريطة أو لصق رابط خرائط جوجل.');
          } else {
            setError('تعذّر البحث عن العنوان حالياً — حاول مجدداً أو اضغط على الخريطة مباشرة.');
          }
          console.error('Algeria place autocomplete failed:', err);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, biasKey, biasLat, biasLng, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setError(null);
    setIsLoading(false);
  }, []);

  const selectSuggestion = useCallback(
    async (
      suggestion: google.maps.places.AutocompleteSuggestion
    ): Promise<AlgeriaPlaceSelection | null> => {
      if (!placesLib || !suggestion.placePrediction) return null;

      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const loc = place.location;
        if (!loc) {
          setError('لم تتوفر إحداثيات لهذا المكان — اختر نتيجة أخرى أو اضغط على الخريطة.');
          return null;
        }

        const selection: AlgeriaPlaceSelection = {
          location: {
            lat: Number(loc.lat().toFixed(6)),
            lng: Number(loc.lng().toFixed(6)),
          },
          formattedAddress: place.formattedAddress ?? suggestion.placePrediction.text.text,
          displayName: place.displayName ?? suggestion.placePrediction.text.text,
          viewport: place.viewport ?? null,
        };

        resetSession();
        return selection;
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError('تعذّر جلب تفاصيل الموقع المختار — اضغط على الخريطة لتثبيت النقطة.');
        console.error('Place detail fetch failed:', err);
        return null;
      }
    },
    [placesLib, resetSession]
  );

  return {
    suggestions,
    isLoading,
    error,
    retry,
    selectSuggestion,
    resetSession,
  };
}
