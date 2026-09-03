(function (root) {
  "use strict";
  var ZOOMS = ["zoom100", "zoom125", "zoom150", "zoom200"];
  var THEMES = ["default", "white-on-black"];
  var ZOOM_LABEL = { zoom100: "100%", zoom125: "125%", zoom150: "150%", zoom200: "200%" };
  var THEME_LABEL = { "default": "Default", "white-on-black": "Dark Theme" };

  function classList(st) {
    var theme = THEMES.indexOf(st && st.theme) !== -1 ? st.theme : "default";
    var zoom = ZOOMS.indexOf(st && st.zoom) !== -1 ? st.zoom : "zoom100";
    return [theme, zoom];
  }

  // Swaps <html>'s theme/zoom classes for the pair classList() derives from
  // `st`, leaving any other class already on <html> untouched. This only
  // ever switches which two classes are present; css/tokens.css owns what
  // each one means (the palette and --zoom), and is never redefined here.
  function apply(st) {
    var keep = Array.prototype.filter.call(document.documentElement.classList, function (c) {
      return THEMES.indexOf(c) === -1 && ZOOMS.indexOf(c) === -1;
    });
    document.documentElement.className = keep.concat(classList(st)).join(" ");
  }

  function setZoom(z) {
    var st = root.S1.state.get();
    st.zoom = ZOOMS.indexOf(z) !== -1 ? z : "zoom100";
    apply(st);
    return st.zoom;
  }

  function setTheme(t) {
    var st = root.S1.state.get();
    st.theme = THEMES.indexOf(t) !== -1 ? t : "default";
    apply(st);
    return st.theme;
  }

  function toggleStrikeout() {
    var st = root.S1.state.get();
    st.strikeoutVisible = !st.strikeoutVisible;
    return st.strikeoutVisible;
  }

  function sub(items, current, action) {
    return '<ul id="tools-' + action + '-menu1" class="tools-menu__overlay tools-menu__items" role="menu" hidden>' +
      items.map(function (v) {
        return '<li class="tools-menu__item' + (v === current ? " active" : "") + '" ' +
               'data-action="' + action + '" data-value="' + v + '" role="menuitem" tabindex="-1">' +
               (action === "zoom" ? ZOOM_LABEL[v] : THEME_LABEL[v]) +
               (v === current ? '<span aria-hidden="true" style="font-weight:bold;vertical-align:middle">*</span>' : '') +
               '</li>';
      }).join("") + '</ul>';
  }

  function render(anchor) {
    var st = root.S1.state.get(), icons = root.S1.icons;
    var caret = '<span class="submenu-caret">' + icons.svg("caret-right-fill") + '</span>';
    var studyRestart = st && st.mode === "study"
      ? '<li class="tools-menu__item" data-action="restart" role="menuitem" tabindex="-1">Return to Start Screen</li>'
      : '';
    anchor.innerHTML =
      '<ul id="tools-menu1" class="tools-menu__overlay tools-menu__items" role="menu" hidden>' +
        '<li id="tools-zoom" class="tools-menu__item" data-submenu="zoom" role="menuitem" tabindex="0" ' +
            'aria-haspopup="true" aria-controls="tools-zoom-menu1" aria-expanded="false">Resize Text' + caret +
          sub(ZOOMS, st.zoom, "zoom") + '</li>' +
        '<li id="tools-theme" class="tools-menu__item" data-submenu="theme" role="menuitem" tabindex="-1" ' +
            'aria-haspopup="true" aria-controls="tools-theme-menu1" aria-expanded="false">Color Theme' + caret +
          sub(THEMES, st.theme, "theme") + '</li>' +
        '<li class="tools-menu__item" data-action="strikeout" role="menuitem" tabindex="-1">Show/Hide Strikeout</li>' +
        '<li class="tools-menu__item" data-action="help" role="menuitem" tabindex="-1">Help</li>' +
        studyRestart +
      '</ul>';
  }

  var api = {
    ZOOMS: ZOOMS, THEMES: THEMES,
    classList: classList, apply: apply,
    setZoom: setZoom, setTheme: setTheme, toggleStrikeout: toggleStrikeout,
    render: render
  };
  root.S1 = root.S1 || {};
  root.S1.tools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
