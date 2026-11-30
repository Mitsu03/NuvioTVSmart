import { createProfileScopedStore } from "./profileScopedStore.js";
import { LocalStore } from "../../core/storage/localStore.js";

const KEY = "tmdbSettings";

const DEFAULTS = {
  enabled: false,
  modernHomeEnabled: false,
  enrichContinueWatching: true,
  language: "en",
  useArtwork: true,
  useBasicInfo: true,
  useDetails: true,
  useReleaseDates: false,
  useCredits: true,
  useProductions: true,
  useNetworks: true,
  useEpisodes: true,
  useSeasonPosters: false,
  useTrailers: true,
  useMoreLikeThis: true,
  useCollections: true
};

export function normalizeTmdbLanguageCode(value = DEFAULTS.language) {
  const normalized = String(value || DEFAULTS.language)
    .trim()
    .replace(/_/g, "-");
  if (!normalized) {
    return DEFAULTS.language;
  }

  const [rawLanguage = DEFAULTS.language, rawRegion = ""] = normalized.split("-", 2);
  const language = rawLanguage.toLowerCase() || DEFAULTS.language;
  const region = /^[a-z]{2}$/i.test(rawRegion) ? rawRegion.toUpperCase() : rawRegion;
  return region ? `${language}-${region}` : language;
}

function normalizeTmdbSettings(value = {}) {
  const source = value && typeof value === "object" ? value : {};
  return {
    enabled: Boolean(source.enabled),
    modernHomeEnabled: Boolean(source.modernHomeEnabled),
    enrichContinueWatching: source.enrichContinueWatching !== false,
    language: normalizeTmdbLanguageCode(source.language),
    useArtwork: source.useArtwork !== false,
    useBasicInfo: source.useBasicInfo !== false,
    useDetails: source.useDetails !== false,
    useReleaseDates: source.useReleaseDates === true,
    useCredits: source.useCredits !== false,
    useProductions: source.useProductions !== false,
    useNetworks: source.useNetworks !== false,
    useEpisodes: source.useEpisodes !== false,
    useSeasonPosters: source.useSeasonPosters === true,
    useTrailers: source.useTrailers !== false,
    useMoreLikeThis: source.useMoreLikeThis !== false,
    useCollections: source.useCollections !== false
  };
}

const store = createProfileScopedStore({
  key: KEY,
  normalize: normalizeTmdbSettings
});

export const TmdbSettingsStore = {
  getForProfile(profileId) {
    return store.getForProfile(profileId);
  },

  get() {
    return store.get();
  },

  replaceForProfile(profileId, nextValue, options = {}) {
    const previous = store.getForProfile(profileId).useReleaseDates;
    const updated = store.replaceForProfile(profileId, nextValue, options);
    if (previous !== updated.useReleaseDates) {
      LocalStore.remove("homeContinueWatchingEnrichmentCache");
      LocalStore.remove("homeContinueWatchingDisplaySnapshot");
    }
    return updated;
  },

  setForProfile(profileId, partial, options = {}) {
    return this.replaceForProfile(
      profileId,
      { ...store.getForProfile(profileId), ...partial },
      options
    );
  },

  set(partial, options = {}) {
    return this.setForProfile(options.profileId, partial, options);
  }
};
