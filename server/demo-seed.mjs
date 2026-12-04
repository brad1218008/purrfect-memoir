import {
  PRESET_ROLES,
  getPresetById,
  pickRandomPreset,
  buildPresetPayload
} from "../public/js/presets.mjs";

export function isDemoSlug(slug) {
  return slug === "demo" || slug === "demo-cat-1207";
}

export function buildDynamicDemoCard({ slug = "demo", role = null, now = new Date() } = {}) {
  const chosenPreset =
    role && PRESET_ROLES.some((p) => p.id === role)
      ? getPresetById(role)
      : pickRandomPreset();

  const { foreverCode, payload } = buildPresetPayload(chosenPreset, {
    now,
    includeDemoPhotos: true
  });

  const ts = now.getTime();
  return {
    id: `demo-${chosenPreset.id}`,
    slug,
    isDemo: true,
    payload,
    requiresPasscode: false,
    createdAt: ts,
    expiresAt: ts + 30 * 24 * 60 * 60 * 1000,
    isPermanent: true,
    foreverCode,
    viewsCount: 1,
    giftClaimedAt: null,
    voucherClaims: {}
  };
}

export function ensureDemoCard(store) {
  const demo = buildDynamicDemoCard({ slug: "demo-cat-1207", role: "wife" });
  const existing = store.getCardBySlug("demo-cat-1207");
  if (existing.status === "ok") {
    store.updateCardPayload(existing.card.id, demo.payload);
    return existing.card;
  }

  return store.createCard({
    preferredSlug: "demo-cat-1207",
    payload: demo.payload,
    customForeverCode: demo.foreverCode,
    isPermanent: true
  });
}
