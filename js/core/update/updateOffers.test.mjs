import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const storage = new Map();
globalThis.localStorage = {
  get length() {
    return storage.size;
  },
  key: (index) => [...storage.keys()][index] ?? null,
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

const { getLatestAppUpdate, getLatestAppUpdateWithRetry } = await import("./appUpdateService.js");
const { APP_UPDATE_OFFERS_ENABLED } = await import("./updateOffers.js");
const { Platform } = await import("../../platform/index.js");
const { createSettingsScreenMethods12 } =
  await import("../../ui/screens/settings/settingsScreenMethods-12-render-trakt-stats-strip.js");

const PLATFORMS = ["webos", "tizen", "vega", "browser"];
const TAG = "99.0.0";

// A newer official release that upstream would offer on every platform.
function officialRelease() {
  const asset = (name) => ({
    name,
    size: 1000,
    state: "uploaded",
    digest: `sha256:${"a".repeat(64)}`,
    browser_download_url: `https://github.com/NuvioMedia/NuvioTVSmart/releases/download/${TAG}/${name}`
  });
  return {
    tag_name: TAG,
    assets: [
      asset(`NuvioTV-webOS-${TAG}.ipk`),
      asset(`NuvioTV-webOS-FullHD-${TAG}.ipk`),
      asset(`NuvioTV-Tizen-${TAG}.wgt`),
      asset(`NuvioTV-Tizen-${TAG}.wgt.json`),
      asset(`NuvioTV-Vega-armv7-${TAG}.vpkg`)
    ]
  };
}

function trackFetch(t) {
  const previous = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    return { ok: true, status: 200, json: async () => officialRelease() };
  };
  t.after(() => {
    globalThis.fetch = previous;
  });
  return requests;
}

test("no platform requests or offers an official release", async (t) => {
  assert.equal(APP_UPDATE_OFFERS_ENABLED, false);
  const requests = trackFetch(t);
  for (const platform of PLATFORMS) {
    const options = { currentVersion: "1.8.3", platform };
    assert.equal(await getLatestAppUpdate(options), null, platform);
    assert.equal(await getLatestAppUpdateWithRetry(options), null, platform);
    // The same release is a valid offer when the check does run.
    const offered = await getLatestAppUpdate({
      ...options,
      fetchImpl: async () => ({ ok: true, json: async () => officialRelease() })
    });
    assert.equal(offered?.tag, TAG, platform);
  }
  assert.deepEqual(requests, []);
});

test("Settings shows updates as off, without a check or update switches", async (t) => {
  const requests = trackFetch(t);
  const previousPlatform = Platform.current;
  t.after(() => {
    Platform.current = previousPlatform;
  });
  for (const name of PLATFORMS) {
    Platform.current = { ...previousPlatform, name };
    const rows = [];
    const toggles = [];
    createSettingsScreenMethods12().renderAboutSection.call(
      {
        actionMap: new Map(),
        aboutUpdateStatus: "",
        renderSectionHeader: () => "",
        renderActionRow: (row) => rows.push(row),
        renderToggleRow: (row) => toggles.push(row)
      },
      {}
    );
    assert.deepEqual(toggles, [], name);
    const row = rows.find((item) => item.focusKey === "about:checkUpdates");
    assert.equal(row.disabled, true, name);
    assert.match(row.title, /off/i);
    assert.match(row.subtitle, /manually/i);
  }
  assert.deepEqual(requests, []);
});

// A new release lookup from an upstream sync has to be gated here too.
test("only the gated modules know the official release feed", async () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const found = [];
  for (const folder of ["js", "vega/update", "vega/src", "vega/companion", "services/webos/src"]) {
    for (const name of await readdir(root + folder, { recursive: true })) {
      if (!/\.(js|ts|tsx)$/.test(name)) continue;
      const path = `${folder}/${name.replaceAll("\\", "/")}`;
      const source = await readFile(root + path, "utf8");
      if (!/NuvioTVSmart\/releases\/latest/.test(source)) continue;
      found.push(path);
      assert.match(source, /APP_UPDATE_OFFERS_ENABLED &&/, path);
    }
  }
  assert.deepEqual(found.sort(), [
    "js/core/update/appUpdateService.js",
    "vega/update/bootstrap.js"
  ]);
  assert.match(
    await readFile(`${root}js/app.js`, "utf8"),
    /if \(!APP_UPDATE_OFFERS_ENABLED \|\| updateCheckStarted\) \{\s*return;/
  );
});
