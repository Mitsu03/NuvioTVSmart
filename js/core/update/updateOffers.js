// Fork switch. Accepting an official NuvioMedia package replaces the fork's build,
// and fork releases carry no webOS, Tizen or Vega packages to offer instead, so
// the app neither checks for updates nor downloads them. Every update path reads
// this constant; upstream syncs only have to keep those few lines.
export const APP_UPDATE_OFFERS_ENABLED = false;

// Overrides for the "Check for updates" row in Settings > About.
export function updateOffersOffRow(t) {
  if (APP_UPDATE_OFFERS_ENABLED) return {};
  return {
    title: t("about_updates_off_title", {}, "App updates are off"),
    subtitle: t(
      "about_updates_off_subtitle",
      {},
      "This is a custom build. Install new versions manually."
    ),
    icon: null,
    disabled: true
  };
}
