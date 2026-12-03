# GGR 2026 Windy plugin

Competitor positions and historical tracks over Windy weather maps. The plugin fetches directly from the public tracker; no backend or database is required.

This project was built using AI, with OpenAI Codex used for implementation, testing, and documentation.

![Golden Globe Race 2026 tracker showing boats, historical tracks and skipper controls on Windy](src/screenshot.jpg)

## Install the published plugin

Open [Golden Globe Race 2026 in Windy](https://www.windy.com/plugin/ggr2026), or find **Golden Globe Race 2026** in the [Windy plugin gallery](https://www.windy.com/plugins) and select **Install**. Open the tracker from Windy’s menu after installation.

The [v0.4.0 GitHub release](https://github.com/ggrwindy/windyggr/releases/tag/v0.4.0) includes the source and release archive. For version-specific installation, use the [Windy-hosted v0.4.0 bundle](https://windy-plugins.com/18061010/windy-plugin-ggr2026/0.4.0/plugin.min.js) in Windy’s **Load plugin directly from URL** dialog.

## Local development

Requires Node.js 22.18 or later.

```sh
npm ci
npm start
```

Open [Windy developer mode](https://www.windy.com/developer-mode), enter `http://localhost:9999/plugin.js`, press Tab, then select **Install & open plugin**. Review Windy's developer terms yourself if prompted.

The development server binds to `127.0.0.1:9999` and serves only the built plugin files. Keep it running when loading the local plugin. Stop it with Ctrl+C.

```sh
npm run dev    # rebuild on changes; reload the plugin in Windy
npm run check  # Svelte and TypeScript checks
npm run build  # build dist/plugin.js, plugin.min.js and plugin.json
npm test       # run the offline regression tests after building
```

## Controls

- Expand **Fleet controls** for refresh, tracks, visibility and search. It starts collapsed and remembers your choice.
- Star a skipper to move them to the top and emphasize their boat and track.
- The list shows the tracker’s recent-VMG class rank and distance to finish in nautical miles. Favorites stay first, followed by ranked skippers. Open a skipper to see distance sailed, the last 24-hour run and recent velocity made good toward the finish. These standings follow tracker updates independently of the forecast slider.
- Toggle boats individually, search, or use All/None. Fit fleet frames selected competitors, excluding reference and retired boats.
- Choose full tracks, seven days, 24 hours, or tracks off.
- Enable reference boats to show previous-race tracks.
- Click a boat or skipper for GPS coordinates, time and average navigation details. Click outside the popup to dismiss it.
- Refresh manually or enable automatic refresh every ten minutes. It defaults to on; browser preferences are saved.
- Collapse the tracker with **−** or close it with **×**.

Solid boats mark the latest GPS fixes. When Windy’s selected forecast time is later than a racing boat’s fix, a dashed line leads to a translucent boat at its estimated position for that time. The estimate continues its last measured course and speed over ground. Stationary boats and boats with more than eight hours between fixes have no estimate. Favorites, visibility and display settings stay in browser local storage.

## Data and distribution

`src/yb.ts` reads race metadata, binary position history and the leaderboard from `https://cf.yb.tl` using credential-free HTTPS requests. The tracker controls history availability. If the leaderboard is unavailable, GPS tracks still load. Failed GPS requests retain the last successful load until the page is reloaded.

Tests use a fixed public tracker capture in `tests/fixtures/`, including expected metadata and track checksums. They run without network access.

The self-contained JavaScript bundles include the plugin styles. Publish through [Windy's plugin hosting workflow](https://docs.windy-plugins.com/getting-started/publishing-plugin.html) for distribution. Configuration lives in `src/pluginConfig.ts` and enables public distribution with `private: false`. The gallery image is `src/screenshot.jpg`.

## Deploy to Windy

Deployment uploads the static bundle and gallery screenshot to Windy with `private: false`. Anyone with the installation URL can use it, without contacting a server of ours. Windy staff must review and approve the plugin before it appears in the gallery.

### One-time setup

Publishing requires Git and `tar`.

1. Sign into [Windy API keys](https://api.windy.com/keys) as `goldsmith065`. Use that account’s **Windy Plugins API** key; Map Forecast keys do not publish plugins. The Windy publishing account is `goldsmith065`; the GitHub repository account is `ggrwindy`.
2. Use the release repository [ggrwindy/windyggr](https://github.com/ggrwindy/windyggr), authenticated as `ggrwindy`. Commit and push this source, then create a release matching the version in `src/pluginConfig.ts` and `package.json`.
3. Copy `.windy-publish.env.example` to `.windy-publish.env`. Fill in `WINDY_API_KEY` and the repository HTTPS URL in `WINDY_REPOSITORY`. This local file is ignored by Git; keep it out of chat and source control.

### Publish a release

Update both version fields for subsequent releases, commit and push the changes, and create the matching GitHub release. Windy requires each upload to have a new version.

```sh
npm ci
npm run deploy:prepare  # checks, builds, tests, and creates dist/plugin.tar without uploading
npm run deploy         # repeats validation, uploads to Windy, and verifies the hosted bundle
```

The uploader uses the actual Git commit and repository metadata. It requires a clean working tree and packages only the three plugin files and gallery screenshot, with neutral archive ownership. It sends the API key only to Windy's official upload endpoint; the key is never embedded in the bundle.

The command prints the hosted installation URL and saves a receipt in `dist/publish-result.json`. Attach the resulting `dist/plugin.tar` to the matching GitHub release so its asset is the exact uploaded archive. Update the installation URL above for the new version. Install through Windy Plugins and confirm positions, tracks and favorites still work after a full reload with the local development server stopped.

### Notify Windy about updates

After uploading, reply to the [existing listing discussion](https://community.windy.com/post/234182) as `goldsmith065` with the version, hosted bundle URL and GitHub release. Verify the version offered by the gallery separately from the versioned bundle. Windy manages update notifications for installed users. See [Windy’s update guide](https://docs.windy-plugins.com/getting-started/updating-plugin.html).
