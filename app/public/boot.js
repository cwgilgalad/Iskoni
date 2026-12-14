// Applies the saved settings before the first paint, so the page never flashes the wrong theme or
// size. It repeats readSettings and settingsAttributes from src/lib/settings.ts without imports;
// tests/unit/settings.test.ts checks that the two agree.
(function () {
  var attributes = { "data-size": "m", "data-theme": "system", "data-face": "church" };
  try {
    var s = JSON.parse(localStorage.getItem("iskoni.settings") || "null");
    if (s && typeof s === "object" && s.v === 1) {
      if (["s", "m", "l", "xl"].indexOf(s.size) >= 0) attributes["data-size"] = s.size;
      if (["system", "light", "dark"].indexOf(s.theme) >= 0) attributes["data-theme"] = s.theme;
      if (["church", "plain"].indexOf(s.face) >= 0) attributes["data-face"] = s.face;
    }
  } catch (e) {
    // Storage refused or the saved value is broken: the defaults stand.
  }
  for (var name in attributes) document.documentElement.setAttribute(name, attributes[name]);
})();
