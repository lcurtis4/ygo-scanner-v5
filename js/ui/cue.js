// js/ui/cue.js — EPIC-93, Story #97
//
// Provides VISUAL next-step cues (highlight helpers). Implements AC-004, AC-005.
//
// EPIC-93 (UAT Bug 2): Audio was REMOVED from scope. The Web Audio tone
// synthesizer, AudioContext priming, and mute/reduced-motion audio guards were
// deleted. Only the purely-visual amber/green ring highlights remain. The
// public surface (fireNeedsInput / fireReady / clearCues) is unchanged so all
// existing callers keep working — they just no longer make sound. `primeAudio`
// and `muted` are kept as harmless no-ops for backward compatibility.
//
// Two cue types:
//   "needs-input"  — amber highlight on a field that still needs attention.
//   "ready"        — green highlight on the confirm button + form section.
//
// Exported surface (on window.UI.cue):
//   .fireNeedsInput(fieldEl)   — highlight field (amber ring).
//   .fireReady()               — highlight the confirm button + form (green ring).
//   .clearCues()               — remove all cue classes (call on reset/close).
//   .primeAudio()              — no-op (kept for backward compatibility).
//   .muted                     — retained flag; has no effect now that audio is gone.

(function () {
  "use strict";

  window.UI = window.UI || {};

  // ── CSS cue class helpers ─────────────────────────────────────────────────────
  // .cue-needs-input — amber ring on a specific field (AC-004)
  // .cue-ready       — green ring on the confirm button / form (AC-005)
  const CUE_NEEDS  = "cue-needs-input";
  const CUE_READY  = "cue-ready";
  const CUE_FORM   = "cue-form-ready";

  function clearCues() {
    document.querySelectorAll("." + CUE_NEEDS).forEach(el => el.classList.remove(CUE_NEEDS));
    document.querySelectorAll("." + CUE_READY).forEach(el => el.classList.remove(CUE_READY));
    document.querySelectorAll("." + CUE_FORM).forEach(el => el.classList.remove(CUE_FORM));
  }

  // ── Public API ────────────────────────────────────────────────────────────────

  /**
   * Highlight a specific field with the amber needs-input ring (AC-004).
   * Audio removed (EPIC-93 UAT Bug 2) — visual highlight only.
   * @param {Element|null} fieldEl  — the DOM element to highlight (optional)
   */
  function fireNeedsInput(fieldEl) {
    clearCues();
    if (fieldEl) {
      fieldEl.classList.add(CUE_NEEDS);
      // Auto-clear on interaction
      const off = () => { fieldEl.classList.remove(CUE_NEEDS); fieldEl.removeEventListener("change", off); fieldEl.removeEventListener("input", off); };
      fieldEl.addEventListener("change", off, { once: true });
      fieldEl.addEventListener("input",  off, { once: true });
    }
  }

  /**
   * Signal card-ready state: highlight the confirm button green (AC-005).
   * Audio removed (EPIC-93 UAT Bug 2) — visual highlight only.
   */
  function fireReady() {
    clearCues();
    const btn = document.getElementById("confirmBtn");
    if (btn) {
      btn.classList.add(CUE_READY);
      btn.addEventListener("click", () => btn.classList.remove(CUE_READY), { once: true });
    }
    // Also mark the overall form section so themes can add a subtle glow
    const formEl = document.querySelector(".form-section") || document.getElementById("cardForm");
    if (formEl) formEl.classList.add(CUE_FORM);
  }

  // primeAudio() is now a no-op (audio removed). Kept so any caller / gesture
  // listener referencing it does not throw.
  function primeAudio() { /* audio removed — EPIC-93 UAT Bug 2 */ }

  // ── Export ────────────────────────────────────────────────────────────────────
  const cue = {
    fireNeedsInput,
    fireReady,
    clearCues,
    primeAudio,
    muted: false, // retained for backward compat; no longer has any effect
  };
  window.UI.cue = cue;
})();
