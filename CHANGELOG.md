# Changelog

All notable changes to Cookie are documented here.

## [1.4.2] - 2026-11-11

### Added

- Added an option to rely on `navigator.globalPrivacyControl` without the
  private `Sec-GPC` detection request when Geo mode is disabled.

### Fixed

- Make “Only necessary” deny every optional category and service in the
  opt-out model instead of restoring the all-granted opt-out default.
- Apply valid stored choices and the new-visitor opt-out default to Google
  Consent Mode synchronously before GTM handles its page-load event.
- Insert automatic head output immediately after the opening `<head>` so the
  Consent Mode default and early update precede conventional GTM snippets.
- Keep consent-first server-side gating enabled in manual render mode.
- Preserve the configured static consent model when a GPC-only configuration
  request fails; only Geo mode falls back to the cache-safe opt-in model.

## [1.4.1] - 2026-11-11

### Fixed

- Keep the Design Studio preferences preview background around the complete
  dialog and use internal scrolling when its content is taller than the
  simulated browser, in desktop/mobile and light/dark preview modes.

## [1.4.0] - 2026-10-07

### Added

- Added optional consent per individual declared service, including nested
  service switches, stable service keys, service-level cookie cleanup, body
  classes and JavaScript API methods.
- Added `data-consent-service="service-key"` for service-specific scripts and
  embeds, plus `domain=category:service-key` auto-blocking rules.
- Added service choices to the consent cookie, consent log, admin viewer and
  CSV export. Existing category-only consent cookies initialize each service
  from its category choice.

### Fixed

- Tear down previously unblocked iframes and other managed external elements
  before an automatic reload after consent is revoked. This prevents Firefox
  from reconnecting an allowed iframe during the navigation race.

## [1.3.3] - 2026-09-30

### Fixed

- Let the Design Studio preview controls wrap into two bounded rows on narrow
  admin screens so device/theme toggles and the preview browser no longer make
  the ProcessWire page wider than a mobile viewport.

## [1.3.2] - 2026-09-30

### Fixed

- Keep the dimming overlay below the consent banner and preferences window at
  responsive tablet widths by isolating the widget's stacking context and
  defining a local layer order for all widget surfaces. The overlay no longer
  uses backdrop-filter, which could be composited across the foreground layer,
  and foreground windows remain fully opaque throughout their entrance
  animation so contrast evaluation never samples a dimmed intermediate state.

## [1.3.1] - 2026-09-26

### Added

- Added optional additional legal links configured as JSON and displayed next
  to the Privacy policy and Imprint links.
- Added per-cookie storage durations in service definitions while preserving
  the legacy service-level duration and cookie-name list format.

### Fixed

- Display the saved consent ID when requested even if consent logging is
  disabled; logging now controls storage only, not frontend visibility.
- Assign unique RFC 4122 consent IDs to legacy log rows in PHP instead of
  calling MySQL's `UUID()` function, allowing clean install and upgrade on
  SQLite and PostgreSQL while preserving MySQL behavior.

## [1.3.0] - 2026-09-24

### Added

- Added an enabled-by-default compact-output option that removes comments and
  formatting whitespace from Cookie's inline CSS and public widget markup
  without modifying the rest of the rendered page.
- Added ISO 3166-2 subdivision rules to geo mode, with region rules taking
  priority over country rules and Quebec (`CA-QC`) included as opt-in by
  default.
- Added server-side `Sec-GPC: 1` detection alongside
  `navigator.globalPrivacyControl`, plus a configurable temporary confirmation
  shown instead of the normal banner when the signal is honored.
- Added random consent IDs to saved choices, the public JS state, consent-log
  records and exports, with an option to display the current ID in preferences.
- Added an optional consent-cookie domain setting so a consent choice can be
  shared with trusted subdomains using the same category and policy contract.
- Added validation that accepts only a valid parent of the current HTTP host.

### Changed

- Consent logging no longer reads or hashes visitor IP addresses. Upgrading
  assigns random IDs to legacy rows, removes the old `ip_hash` column and
  deletes the obsolete per-site hash salt.
- Geo and GPC request state is resolved through the private no-store endpoint,
  including when geo mode itself is disabled.
- Saving a shared consent cookie removes a legacy host-only cookie with the
  same name, and resetting consent clears both scopes.

### Fixed

- Made the Design Studio and supporting admin screens follow ProcessWire's
  light, dark and automatic admin color schemes while keeping the simulated
  frontend preview independent.

## [1.1.2] - 2026-07-30

### Fixed

- Video poster images are now stored in the public
  `site/assets/Cookie/posters/` directory instead of ProcessWire's protected
  cache directory, preventing 403 responses with the default `.htaccess`.

## [1.1.1] - 2026-07-30

### Fixed

- Regional configuration and optional consent-log endpoints no longer emit a
  ProcessWire session cookie. Loading or saving cookie preferences therefore
  does not make later anonymous navigation bypass CloudCache.
- Aligned all module class release versions.

## [1.1.0] - 2026-07-30

### Added

- Added a private/no-store regional configuration endpoint for geo mode.

### Changed

- Cacheable HTML now carries a conservative opt-in fallback instead of a
  visitor-specific consent model. The frontend resolves the actual regional
  model before starting the consent manager and fails closed if that request
  is unavailable.

## [1.0.0] - 2026-07-04

### Added

- First public release of Cookie for ProcessWire.
- GDPR/ePrivacy consent banner, preferences window and floating settings icon.
- Consent-first server-side auto-blocking of known trackers and embeds (GTM, Google Analytics, Yandex Metrika, Meta Pixel, Hotjar, Clarity, DoubleClick, TikTok, YouTube, Vimeo, Google Maps and more), gated before the page reaches the browser.
- Opt-in (GDPR/ePrivacy, UK GDPR/PECR, LGPD, Law 25, POPIA, KVKK) and opt-out (CCPA/CPRA and other US state laws) consent models, plus Global Privacy Control support.
- Geo mode for automatic consent model selection by visitor country.
- Category-based blocking of scripts, iframes, images and video, including multi-category requirements and placeholders with "Load once" / "Always allow" actions.
- Custom categories on top of the built-in five (necessary, functional, statistics, marketing, external media).
- A curated services catalog (23 known services) with a one-click picker that fills the services list per category.
- Cookie policy generator that builds a ready policy document from configured services.
- Optional consent log with salted IP hashing, an admin viewer and CSV export.
- Google Consent Mode v2 with denied-by-default signals and configurable category mapping.
- Consent expiry and consent versioning to re-prompt visitors.
- Body classes, a JavaScript API, CustomEvents and a MutationObserver for AJAX-loaded content.
- Video preview posters: YouTube/Vimeo thumbnails cached server-side so a visitor's IP never reaches the video host before consent.
- Settings export/import as a single JSON blob.
- Consent statistics dashboard with acceptance breakdowns and a 30-day volume chart.
- A hookable API for every decision point: block or restrict categories, the banner, gating rules and gated markup.
- Multi-language texts using ProcessWire's native language fields, with ready-made presets for 8 languages and per-language targeting for countries with multiple official languages.
- Bundled admin-interface translations (German, French, Italian, Spanish, Dutch) for the Design Studio UI.
- An interactive two-pane visual builder (Design Studio, Setup > Cookie) with a live preview.
- Layouts (box / bar / modal), an 8-point position picker, dim overlay, corner radius, shadows and spacing, all editable live.
- A floating settings icon with 7 built-in choices, adjustable shape, size, position, color and shadow, including a transparent/icon-only mode.
- 50 one-click color presets (including football, hockey and basketball club palettes), 25 icon color presets and 18 dark-theme presets.
- A dark theme (`prefers-color-scheme: dark`) with its own color set, edited live with a dark-preview toggle.
- Desktop/mobile preview toggle in the builder.
- Ad-blocker resilience: all CSS classes and ids derive from a configurable prefix.
- Accessibility support: dialog roles, focus trap, ESC handling, `aria-live` toast, visible focus and `prefers-reduced-motion`.
- Template overrides via a copyable `banner.php`.
- `TextformatterCookie`, an embed-blocking text formatter for gating iframes/scripts inside formatted text fields.
