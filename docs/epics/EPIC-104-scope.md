# EPIC-104 — Scanner Form Placeholder Unification (reopened scope)

PR re-opened because the prior pass (PR #147) did not fully resolve the Epic.
Two child bugs remain open and are tracked here.

## Open work

### #142 — Start Camera button requires 2 taps to activate  (Sev-2)
- **Status:** Reopened. Previous fix did not hold.
- **Precise repro (user, 2026-05-31):** The 2-tap behavior **only occurs when
  Start Camera is tapped before the page has fully loaded**. If the user waits
  for full page load, a single tap activates the camera correctly.
- **Expected:** First tap on **Start Camera** activates the camera and begins
  scanning, regardless of how early it is tapped during page load.
- **Likely root cause:** race condition during init — the button is rendered and
  tappable before its click handler / camera-init dependency is wired up. The
  first early tap is dropped (handler not yet bound or camera subsystem not
  ready), so a second tap is needed. Fix should either (a) defer enabling the
  button until init is complete, or (b) queue/replay the first tap once the
  camera pipeline is ready.
- **Chosen fix (a):** defer enabling the button until init is complete. The
  button ships `disabled` in `index.html`; `js/ui/scan.js` re-enables it at the
  end of `bind()` once `window.Scanner` is ready (polls 100ms, ~5s cap), so the
  first real tap always activates the camera.
- **Regression UAT:** assert single-tap activation when the button is tapped
  immediately on load (simulate tap before full init). See
  `docs/epics/EPIC-104-uat.yaml` (UAT-EPIC-104-001).

### #143 — Find Printings enabled outside manual name/set-code entry  (Sev-2)
- **Status:** Open.
- **Agreed gate rule (user decision, 2026-05-31):** **Manual / set-code only.**
  Find Printings is **disabled** unless the user has typed text into the
  **Manual Name** field OR the **Set Code** field. A scanned name alone does
  NOT enable the button.
- **Implementation:** wire the button `disabled` binding to
  `manualName.trim().isEmpty == false || setCode.trim().isEmpty == false`.
  Implemented in `js/ui/lookup.js` via `findPrintingsInputsReady()` +
  `updateFindPrintingsGate()`, kept in sync with `input` listeners on both
  fields, plus a defense-in-depth guard on the button's click handler.
- **Scan-pipeline interaction (critical):** the scan auto-resolve pipeline
  previously triggered printings lookup by programmatically clicking the
  Find Printings button at three sites in `js/ui/scan.js`. Because a scanned
  name lands in `#ocrName` (not the manual fields), the new gate would block
  those clicks and break the scan flow. Resolved by extracting the lookup body
  into a standalone `runLookup()` (exposed on `window.UI.lookup.runLookup`).
  The scan pipeline now calls `runLookup()` directly to bypass the user-facing
  gate, while the gate guard remains on the button's own click handler only.
- **Regression UAT:** assert the button is disabled with only a scanned name
  present, and enabled once manual name/set code is entered; also assert the
  scan auto-resolve pipeline still populates Set/Rarity. See
  `docs/epics/EPIC-104-uat.yaml` (UAT-EPIC-104-002).

## Definition of Done (Epic #104)
- [x] #142 fixed: single-tap camera start even when tapped before full load
- [x] #143 fixed: gate rule = manual/set-code only
- [x] Regression UAT cases added for both (docs/epics/EPIC-104-uat.yaml)
- [ ] CI green
- [ ] Leroy + CodeRabbit review after final commit
