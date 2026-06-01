// js/ui/state.js  — v7: localStorage persistence for last-used condition and quantity
(function(){
  window.UI = window.UI || {};
  const $ = (id) => document.getElementById(id);

  // ---- localStorage helpers ------------------------------------------------
  const LS_CONDITION_KEY = "ygo_last_condition";
  const LS_QTY_KEY       = "ygo_last_qty";

  function loadPersistedCondition() {
    try { return localStorage.getItem(LS_CONDITION_KEY) || ""; } catch { return ""; }
  }
  function savePersistedCondition(val) {
    try { if (val) localStorage.setItem(LS_CONDITION_KEY, val); } catch {}
  }
  function loadPersistedQty() {
    try { const v = parseInt(localStorage.getItem(LS_QTY_KEY) || "1", 10); return (v >= 1 ? v : 1); } catch { return 1; }
  }
  function savePersistedQty(val) {
    try { const n = parseInt(val, 10); if (n >= 1) localStorage.setItem(LS_QTY_KEY, String(n)); } catch {}
  }

  // v24 (#24): on fresh page load, show the unified "please select" placeholder
  // for Condition (matching Set/Rarity) instead of auto-restoring last-used value.
  // Persistence still happens on `change` so the user's last pick is saved —
  // it just no longer pre-fills the field at startup. The user must actively
  // choose a condition each session.
  function restoreCondition() {
    const sel = $("conditionSelect");
    if (sel) sel.value = "";
  }

  // Apply last-used quantity to the qty field on page load
  function restoreQty() {
    const qty = $("qty");
    if (qty) qty.value = String(loadPersistedQty());
  }

  // ---- State object --------------------------------------------------------
  const State = {
    selectedCard: null,
    selectionConfirmed: false,
    selectedSetName: null,
    selectedRarity: null,
    selectedPrinting: null,
    selectedCondition: null,
    rows: [],
    MIN_ACCURACY: 55,
    // Persistence helpers exposed on State for confirm.js / other modules
    savePersistedCondition,
    savePersistedQty,
    loadPersistedCondition,
    loadPersistedQty,
  };

  function setConfirmButtonLabel(toAddMode){
    const btn = $("confirmBtn");
    if(!btn) return;
    btn.textContent = toAddMode ? "Add to Sheet" : "Post to Sheet";
    btn.classList.toggle("primary", toAddMode);
    btn.classList.toggle("secondary", !toAddMode);
  }

  function enableQtyIfReady(){
    // Fix 4 (v14.1): Post button now requires name + set + rarity + condition + qty.
    // Set and Rarity are only required when their dropdowns have been populated
    // (options.length > 1 means the placeholder + at least one real option).
    // This prevents posting a card with only Condition filled.
    const qty = $("qty");
    const btn = $("confirmBtn");
    if(!qty || !btn) return;

    const manualName  = ($("manualName")?.value || "").trim();
    const scannedName = ($("ocrName")?.value    || "").trim();
    const haveName    = !!(manualName || scannedName);
    const haveCondition = !!State.selectedCondition;

    // Require Set / Rarity only when their dropdowns have been populated
    const setSel    = $("setSelect");
    const rarSel    = $("raritySelect");
    const setPopulated    = setSel  && setSel.options.length  > 1;
    const rarityPopulated = rarSel  && rarSel.options.length  > 1;
    const haveSet    = !setPopulated    || !!(State.selectedSetName);
    const haveRarity = !rarityPopulated || !!(State.selectedRarity);

    const minReady = haveName && haveCondition && haveSet && haveRarity;

    qty.disabled = !minReady;
    const qtyVal = parseInt(qty.value || "0", 10);
    if (!State.selectionConfirmed) btn.disabled = !(minReady && qtyVal >= 1);
    else btn.disabled = !(qtyVal >= 1);

    // EPIC-93 (UAT Bug 3): drive the green "ready" cue off the SAME readiness
    // check that enables the Post button. fireReady() previously only ran once
    // at code-match time (before condition/qty were filled), so the button
    // never turned green. enableQtyIfReady() runs on every field change
    // (qty/name/condition/set/rarity), so the cue now tracks button state live.
    //
    // EPIC-93 v15.1 (UAT follow-up): when NOT yet postable we must NOT blanket
    // clearCues() — that wiped the amber "needs-input" rings off every still-
    // empty field the moment the card name locked (Find Printings fires change
    // events that re-enter this function). The amber must persist on each
    // unfilled field until the user picks an option from THAT dropdown. So we
    // now recompute the missing fields and re-highlight them via the shared
    // highlightMissingFields helper (its per-field change/input listeners clear
    // each ring as the user fills it). Only when fully ready do we go green.
    try {
      const cue = window.UI && window.UI.cue;
      if (cue) {
        if (!btn.disabled) {
          cue.fireReady();                    // postable now → green ring
        } else {
          // Recompute which required fields are still missing (live DOM values)
          const setVal  = setSel ? (setSel.value || "")  : "";
          const rarVal  = rarSel ? (rarSel.value || "")  : "";
          const condVal = $("conditionSelect")?.value || "";
          const qtyNow  = parseInt(qty.value || "0", 10);
          const missing = [];
          // EPIC-93 v15.3 (UAT follow-up): glow EVERY still-empty required field
          // together — including Set and Rarity — regardless of whether their
          // dropdowns are populated yet. On the name-scan path the Rarity <select>
          // is empty (set-dependent) until a Set is picked, so the old
          // `rarityPopulated && !rarVal` guard skipped it and it never glowed.
          // The user's directive: "until after we selected the set, they should
          // all fire at the same time until its selected." An empty value (no
          // real option chosen) is the only condition that matters for the amber
          // cue. The Post-button gate logic (haveSet/haveRarity above) is
          // unchanged — an empty dropdown still can't be "selected", so the
          // button stays disabled correctly; this only affects the visual cue.
          if (setSel && !setVal)  missing.push("set");
          if (rarSel && !rarVal)  missing.push("rarity");
          if (!condVal)                    missing.push("condition");
          if (!(qtyNow >= 1))              missing.push("qty");
          // Drop any stale green "ready" classes (button + form) WITHOUT wiping
          // the amber needs-input rings we're about to (re)apply.
          btn.classList.remove("cue-ready");
          document.querySelectorAll(".cue-form-ready").forEach(el => el.classList.remove("cue-form-ready"));
          // #140 (EPIC-94, AC-011): GATE the amber needs-input cue on having a
          // card name. enableQtyIfReady() runs on every field change — including
          // the synthetic change events fired while RESETTING the form after a
          // successful post (resetSelect → lookup change handler → here, and
          // clearFormAndState → here). On that fresh, card-less form every
          // dropdown is empty, so `missing` was full and we lit gold rings on
          // Set/Rarity/Condition even though the user hadn't scanned anything
          // yet. The cue must only prompt the user once they're actually working
          // a card. No card name (manual or scanned) → clear, don't highlight.
          if (haveName && missing.length && typeof window.UI.highlightMissingFields === "function") {
            window.UI.highlightMissingFields(missing); // amber rings persist per-field
          } else {
            cue.clearCues();                  // no card yet (or nothing missing) → clear
          }
        }
      }
    } catch (_) {}
  }

  function resetFlowForNewPick(){
    State.selectionConfirmed = false;
    setConfirmButtonLabel(false);
    const btn = $("confirmBtn"); if(btn) btn.disabled = true;
    // v7: restore persisted qty instead of always resetting to 1
    const qty = $("qty");
    if(qty){
      qty.value = String(loadPersistedQty());
      qty.disabled = true;
    }
  }

  // Wire up condition select to persist on change
  window.addEventListener("DOMContentLoaded", function() {
    const condSel = $("conditionSelect");
    if (condSel) {
      condSel.addEventListener("change", function() {
        savePersistedCondition(this.value);
      });
    }
    const qtyEl = $("qty");
    if (qtyEl) {
      qtyEl.addEventListener("change", function() {
        savePersistedQty(this.value);
      });
    }

    // Restore persisted values
    restoreCondition();
    restoreQty();
  });

  window.UI.State = State;
  window.UI.setConfirmButtonLabel = setConfirmButtonLabel;
  window.UI.enableQtyIfReady = enableQtyIfReady;
  window.UI.resetFlowForNewPick = resetFlowForNewPick;
})();
