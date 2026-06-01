// js/ui/modal.js
(function(){
  window.UI = window.UI || {};
  const $ = (id) => document.getElementById(id);

  // v16 (#27 aria-hidden focus violation): shared, robust helper to move focus
  // OUT of a container BEFORE we set aria-hidden="true" on it. Chrome blocks
  // aria-hidden on an ancestor of the focused element and logs a WCAG warning.
  // Plain document.body.focus() is unreliable (body isn't focusable unless it
  // has a tabindex), so we temporarily make body focusable, move focus there,
  // then clean up. Exposed on window.UI so confirm.js reuses the SAME logic.
  function moveFocusOutOf(container) {
    try {
      const active = document.activeElement;
      if (!container || !active || !container.contains(active)) return;
      // Blur the focused descendant first.
      try { active.blur(); } catch (_) {}
      // Move focus to <body> via a temporary tabindex so screen-reader users
      // land on a neutral, non-hidden element instead of nowhere.
      const body = document.body;
      if (body) {
        const hadTabindex = body.hasAttribute("tabindex");
        if (!hadTabindex) body.setAttribute("tabindex", "-1");
        try { body.focus({ preventScroll: true }); } catch (_) { try { body.focus(); } catch (_) {} }
        if (!hadTabindex) body.removeAttribute("tabindex");
      }
    } catch (_) {}
  }
  window.UI.moveFocusOutOf = moveFocusOutOf;

  // #141 (EPIC-94, AC-012): require a MANUAL restart after the success popup.
  //
  // Previously this auto-resumed the scanner the instant the "Added to Sheet"
  // dialog closed, so the camera — still pointed at the just-added card — would
  // immediately re-scan and re-add the SAME card over and over. We now PAUSE the
  // scan monitor on close and leave the toggle in the "Resume Scanning" (paused)
  // state. The camera feed stays live for framing, but no auto-scan fires until
  // the user deliberately hits "Resume Scanning" (or "Start Camera"), which
  // gives them a beat to pull the card away first.
  function pauseScanningFromModalClose() {
    try { window.Scanner.pause(); } catch (_) {}
    // Flip the Pause/Resume toggle to "Resume Scanning" (paused state) so the
    // user must explicitly restart scanning for the next card.
    if (window.UI && typeof window.UI.showResume === "function") {
      window.UI.showResume(true);
    }
    const auto = $("autoStatus");
    if (auto) auto.textContent = "Card added. Tap “Resume Scanning” when you’re ready for the next card.";
  }

  const modal = {
    open(html){
      const m = $("successModal");
      const dialog = m?.querySelector(".modal__dialog");
      const body = $("successModalBody");
      if (!m || !dialog || !body) return;
      body.innerHTML = html || "";
      m.classList.add("is-open");
      m.setAttribute("aria-hidden", "false");
      dialog.setAttribute("tabindex", "-1");
      dialog.focus();
      document.documentElement.style.overflow = "hidden";
    },
    close(){
      const m = $("successModal");
      if (!m) return;
      // UI-7: aria-hidden focus violation fix — if focus is inside the modal
      // we are about to hide, blur it BEFORE setting aria-hidden="true".
      // Otherwise Chrome logs: "Blocked aria-hidden on an element because
      // its descendant retained focus." Move focus to <body> as a neutral
      // fallback so keyboard users don't lose their place entirely.
      // v16 (#27): move focus out BEFORE aria-hidden="true" (shared helper).
      moveFocusOutOf(m);
      m.classList.remove("is-open");
      m.setAttribute("aria-hidden", "true");
      document.documentElement.style.overflow = "";
      // #141: do NOT auto-resume — pause and wait for a manual restart so we
      // don't re-scan the same card repeatedly.
      pauseScanningFromModalClose();
    },
    init(){
      const m = $("successModal");
      if (!m) return;

      // Close button (×)
      m.querySelector(".modal__close")?.addEventListener("click", modal.close);

      // OK button
      m.querySelector(".modal__ok")?.addEventListener("click", modal.close);

      // Click backdrop to close
      m.querySelector(".modal__backdrop")?.addEventListener("click", (e) => {
        // Only if backdrop itself, not inner dialog
        if (e.target === e.currentTarget) modal.close();
      });

      // Esc to close
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && m.classList.contains("is-open")) modal.close();
      });
    }
  };

  window.UI.modal = modal;
})();
