// Applies the saved settings before the first paint, so the page never flashes the wrong theme or
// size. It repeats readSettings and settingsAttributes from src/lib/settings.ts without imports;
// tests/unit/settings.test.ts checks that the two agree. A page that shows again after being hidden, or
// is brought back by Back, applies them again if they were changed meanwhile on another page. A choice
// that couldn't be saved holds on its page.
(function () {
  var applied;
  function apply(again) {
    var attributes = { "data-size": "m", "data-theme": "system", "data-face": "church" };
    try {
      var saved = localStorage.getItem("iskoni.settings") || "null";
      if (saved === applied) return;
      applied = saved;
      var s = JSON.parse(saved);
      if (s && typeof s === "object" && s.v === 1) {
        if (["s", "m", "l", "xl"].indexOf(s.size) >= 0) attributes["data-size"] = s.size;
        if (["system", "light", "dark"].indexOf(s.theme) >= 0) attributes["data-theme"] = s.theme;
        if (["church", "plain"].indexOf(s.face) >= 0) attributes["data-face"] = s.face;
      }
    } catch (e) {
      // Storage refused or the saved value is broken: the defaults stand.
      if (again) return;
    }
    for (var name in attributes) document.documentElement.setAttribute(name, attributes[name]);
  }
  apply();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") apply(true);
  });
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) apply(true);
  });
})();
