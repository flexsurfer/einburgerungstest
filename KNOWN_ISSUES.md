# Known issues in the website and web app

**Severity** describes the impact on an affected learner. **Likelihood**
estimates how often a typical learner might encounter the issue, assuming
they usually use an up-to-date browser with JavaScript and site storage enabled.
The ratings are qualitative judgments from manual testing. We have no measured
incidence rates for these issues.

The startup guard covers WEB-01 in browsers with Web Locks and the tested
storage denial in WEB-02. WEB-03 remains deferred.

| ID     | What learners see                                                                                        | Severity | Likelihood in everyday use                                                                        | Mitigation or suggested fix                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| WEB-01 | One practice tab can overwrite answers saved in another.                                                 | High     | Low — The remaining risk is practicing in multiple tabs without Web Locks.                        | Implemented an exclusive Web Lock before app startup. A second app tab shows a blocking dialog with **Try again**. |
| WEB-02 | Denied storage access used to leave the app blank on startup.                                            | High     | Low — The browser must deny access to site storage.                                               | The startup guard now releases the lock and offers a retry if opening local storage fails.                         |
| WEB-03 | A save fails silently. New progress disappears on reload.                                                | High     | Very low — The site's storage quota must be full.                                                 | Report failed writes, keep unsaved answers in memory and offer a retry.                                            |
| WEB-04 | The website omits Ukrainian from the list of study languages.                                            | Low      | Very low — This list appears only when JavaScript is disabled.                                    | Add Ukrainian to the `<noscript>` text and check it against the language selector.                                 |
| WEB-05 | The dashboard and dialogs extend off the phone screen, hiding controls.                                  | High     | Low — Older mobile browsers such as Chrome 101 ignore the layout queries.                         | Preserve `min-width` and `max-width` media queries in the production CSS.                                          |
| WEB-06 | Practice links lose their parameters. Reloading can open the wrong question.                             | High     | Very low — This happens when reloading a direct link in a browser without `URLSearchParams.size`. | Check the serialized query string in `appHref` instead of `params.size`.                                           |
| WEB-07 | Unselected states appear black on the onboarding map.                                                    | Low      | Low — Browsers without `color-mix()` show it during state selection.                              | Set a fallback SVG fill before applying `color-mix()`.                                                             |
| WEB-08 | In dark mode, the answer review card and bottom navigation stay white. The heading is almost unreadable. | Medium   | Very low — Seen when reviewing a mock exam in dark mode on Chrome 101 or its WebView.             | Apply the dark palette directly on `html` without relying on `:has()`.                                             |

## Reproduction and verification

### Desktop Chromium

- **WEB-01** — Each tab used to save its own copy of the full answer history.
  The web app now requests an exclusive lock before reading saved data. Open
  questions 1 and 2 in separate tabs in the same browser profile. The second
  tab should stay blocked even after pressing Escape or **Try again**. Answer
  question 1, close the first tab and choose **Try again** in the second.
  Question 2 should open with the latest progress. Answer it and reload to
  verify both answers survived. Switching tabs keeps the lock. Closing the
  active tab or leaving the app releases it. Public website pages remain
  available in any tab. Browsers without Web Locks can still open the app,
  so learners there should use one app tab at a time.
- **WEB-02** — Make access to `localStorage` throw `SecurityError` and open
  `/app/`. Verify that the tab shows a recovery message and another tab with
  storage access can start. After restoring access, **Try again** must check
  for an active tab before loading saved progress.
- **WEB-03** — Fill the site's `localStorage` quota and answer the first question.
  The dashboard shows 1 of 300, then 0 of 300 after reload. Handle failed writes
  through `persistenceOptions.onError`. Verify that the warning stays visible
  until the save succeeds and that the answer survives reload after freeing
  space and retrying.
- **WEB-04** — Disable JavaScript and open `/app/`. The fallback in
  `website/app/index.html` lists five languages. Verify that the rendered
  fallback lists all six, including Ukrainian.

### Android browser

WEB-05 through WEB-08 reproduced in Chrome 101 on a Samsung Galaxy S8+ running
Android 9. WEB-08 also appeared in Android System WebView on the same device.
These findings concern the web app. On this browser, the affected screens can
show the defects on every visit even when the overall likelihood is low.

- **WEB-05** — Open `/app/` in portrait. The dashboard spans about 807 CSS pixels
  in a 412-pixel viewport. Chrome 101 ignored the production query
  `(width <= 700px)`. Substituting `(max-width: 700px)` restored the intended
  width. Configure Vite's `build.cssTarget` to include Chrome 101 and verify
  that the built dashboard, state picker and exam dialog fit without horizontal
  scrolling.
- **WEB-06** — Practice question 2 under All questions, then open
  `/app/practice/?lang=en&category=Berlin&question=325`. The app shows Berlin
  question 325 but rewrites the URL to `/app/practice/`. Reloading returns to
  question 2. In `packages/web-app/src/routes.ts`, append `?` and the result of
  `params.toString()` only when that string is nonempty. Verify that the language,
  state and question survive reload.
- **WEB-07** — Open the state picker. The map turns black but Berlin can still
  be selected and saved. In `LandOnboardingDialog.css`, give `.germany-map path`
  a base fill of `var(--primary-pale)`. Verify that selected and unselected
  states are distinguishable in both themes.
- **WEB-08** — Enable dark mode, finish a mock exam and open **Answer review**.
  The heading's contrast against the background was about 1.07:1 in the Chrome
  screenshot. The background gradient uses `body.dark .app-container`, while
  the palette in `website/src/styles/index.css` depends on `:root:has(body.dark)`.
  Set `data-theme` on `html` when switching themes and use
  `:root[data-theme="dark"]` for the palette. Keep the body class for the
  gradient. Check the heading, question card and bottom navigation in both
  themes in Chrome and WebView.
