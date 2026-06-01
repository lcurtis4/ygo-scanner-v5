// js/ui/theme.js (EPIC-94 / #99) — theme controller + header toggle
//
// Responsibilities
//   • Resolve the active theme: a saved user override (localStorage) wins;
//     otherwise we defer to the OS via prefers-color-scheme (AC-001).
//   • Apply the choice by setting `data-theme` on <html> (AC-003). The CSS in
//     style.css keys its dark overrides off [data-theme="dark"] and the system
//     media query, so flipping this one attribute themes every surface.
//   • Render a keyboard-accessible toggle button in .app-header__meta, next to
//     the branch/version badge, with an aria-label reflecting current state
//     (AC-002, AC-005).
//   • Persist the user's explicit choice to localStorage and keep following the
//     system if they never choose (a live media-query listener handles that).
//
// Exposed as window.UI.theme = { init, get, set, toggle }.
(function () {
  "use strict";

  var STORAGE_KEY = "ygo.theme";          // "light" | "dark" | (absent = follow system)
  var DARK = "dark", LIGHT = "light";

  var mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function systemTheme() {
    return mql && mql.matches ? DARK : LIGHT;
  }

  function savedTheme() {
    try {
      var v = localStorage.getItem(STORAGE_KEY);
      return v === DARK || v === LIGHT ? v : null;
    } catch (e) {
      return null; // private mode / storage disabled
    }
  }

  // The theme actually shown right now: explicit override, else system.
  function activeTheme() {
    return savedTheme() || systemTheme();
  }

  // Apply to <html>. When there is no saved override we REMOVE the attribute so
  // the CSS system media-query (:root:not([data-theme="light"])) stays in charge
  // and the app keeps tracking the OS live.
  function apply() {
    var saved = savedTheme();
    var root = document.documentElement;
    if (saved) {
      root.setAttribute("data-theme", saved);
    } else {
      root.removeAttribute("data-theme");
    }
    syncButton();
  }

  function set(theme) {
    if (theme !== DARK && theme !== LIGHT) return;
    try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
    apply();
  }

  function toggle() {
    set(activeTheme() === DARK ? LIGHT : DARK);
  }

  // ---- Toggle button -----------------------------------------------------

  var btn = null;

  function iconFor(theme) {
    // Show the icon for what a click WILL switch to (moon when light, sun when dark).
    return theme === DARK
      ? // currently dark → offer sun
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="4"/>' +
          '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
      : // currently light → offer moon
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  }

  function syncButton() {
    if (!btn) return;
    var active = activeTheme();
    var next = active === DARK ? LIGHT : DARK;
    btn.innerHTML = iconFor(active);
    btn.setAttribute("aria-label", "Switch to " + next + " theme (current: " + active + ")");
    btn.setAttribute("title", "Theme: " + active + " — click for " + next);
    btn.setAttribute("aria-pressed", String(active === DARK));
  }

  function mountButton() {
    var meta = document.querySelector(".app-header__meta");
    if (!meta || document.getElementById("themeToggleBtn")) return;

    btn = document.createElement("button");
    btn.id = "themeToggleBtn";
    btn.type = "button";
    btn.className = "theme-toggle";
    btn.addEventListener("click", toggle);

    // Place it first in the meta cluster, before the version badge.
    meta.insertBefore(btn, meta.firstChild);
    syncButton();
  }

  function init() {
    apply();        // re-assert (the inline head bootstrap already applied once)
    mountButton();

    // If the user has NOT chosen an override, follow the system live.
    if (mql) {
      var onChange = function () { if (!savedTheme()) apply(); };
      if (mql.addEventListener) mql.addEventListener("change", onChange);
      else if (mql.addListener) mql.addListener(onChange); // Safari < 14
    }
  }

  window.UI = window.UI || {};
  window.UI.theme = { init: init, get: activeTheme, set: set, toggle: toggle };
})();
