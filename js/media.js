(function (root) {
  "use strict";

  var activeHost = null;
  var documentKeyBound = false;
  var gallerySequence = 0;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // Media URLs originate in the item bank, but treating them as trusted would
  // turn a future authoring mistake into an active-content injection. Permit
  // ordinary web/relative/blob URLs and narrowly-scoped media data URLs only.
  function safeSrc(value) {
    var src = String(value == null ? "" : value).trim();
    if (!src) return "";
    if (/^(?:https?:|blob:)/i.test(src)) return src;
    if (/^data:(?:image\/(?:png|jpeg|gif|webp)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+)(?:;[^,]*)?,/i.test(src)) return src;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(src) && !/^\/\//.test(src)) return src;
    return "";
  }

  function kindOf(item) {
    var declared = String(item && (item.kind || item.type || item.mediaType) || "").toLowerCase();
    if (declared.indexOf("audio") !== -1) return "audio";
    if (declared.indexOf("video") !== -1) return "video";
    if (declared.indexOf("image") !== -1) return "image";
    var src = String(item && item.src || "").split(/[?#]/)[0].toLowerCase();
    if (/\.(?:mp3|m4a|aac|wav|ogg|oga)$/.test(src) || /^data:audio\//.test(src)) return "audio";
    if (/\.(?:mp4|m4v|webm|ogv|mov)$/.test(src) || /^data:video\//.test(src)) return "video";
    return "image";
  }

  function normalize(spec) {
    var raw;
    if (Array.isArray(spec)) raw = spec;
    else if (spec && Array.isArray(spec.items)) raw = spec.items;
    else raw = spec ? [spec] : [];

    return raw.map(function (item, index) {
      if (typeof item === "string") item = { src: item };
      item = item || {};
      return {
        src: safeSrc(item.src || item.url),
        poster: safeSrc(item.poster),
        alt: String(item.alt || item.description || ""),
        title: String(item.title || item.label || (raw.length > 1 ? "Figure " + (index + 1) : "Exhibit")),
        kind: kindOf(item),
        transcript: String(item.transcript || "")
      };
    }).filter(function (item) { return !!item.src; });
  }

  function mediaElement(item, index, galleryId, tabbed) {
    var common = ' class="s1-media-content s1-media-content--' + item.kind + '"' +
      ' data-media-index="' + index + '"' +
      (tabbed ? ' id="' + galleryId + '-panel-' + index + '" role="tabpanel"' +
        ' aria-labelledby="' + galleryId + '-tab-' + index + '"' : '') +
      (index ? " hidden" : "");
    if (item.kind === "audio") {
      return '<section' + common + '>' +
        '<div class="s1-media-audio-art" aria-hidden="true">&#9835;</div>' +
        '<audio controls preload="metadata" src="' + esc(item.src) + '"></audio>' +
        (item.transcript ? '<details class="s1-media-transcript"><summary>Transcript</summary><p>' +
          esc(item.transcript) + '</p></details>' : '') +
        '</section>';
    }
    if (item.kind === "video") {
      return '<section' + common + '><video controls preload="metadata" src="' + esc(item.src) + '"' +
        (item.poster ? ' poster="' + esc(item.poster) + '"' : '') +
        ' aria-label="' + esc(item.alt || item.title) + '"></video>' +
        (item.transcript ? '<details class="s1-media-transcript"><summary>Transcript</summary><p>' +
          esc(item.transcript) + '</p></details>' : '') +
        '</section>';
    }
    return '<section' + common + '><img class="s1-media-image" src="' + esc(item.src) +
      '" alt="' + esc(item.alt) + '" draggable="false"></section>';
  }

  function tool(action, label, iconClass, extra) {
    return '<button type="button" class="s1-media-tool s1-media-tool--' + action + '" ' +
      'data-media-action="' + action + '" aria-label="' + label + '" title="' + label + '"' +
      (extra || '') + '><span class="s1-media-tool__icon ' + iconClass + '" aria-hidden="true"></span>' +
      '<span class="s1-media-tool__label">' + label + '</span></button>';
  }

  function markup(spec) {
    var items = normalize(spec);
    if (!items.length) return "";
    var galleryId = "s1-media-gallery-" + (++gallerySequence);
    var tabs = items.length > 1
      ? '<div class="s1-media-tabs" role="tablist" aria-label="Exhibits">' + items.map(function (item, i) {
          return '<button type="button" role="tab" id="' + galleryId + '-tab-' + i +
            '" aria-controls="' + galleryId + '-panel-' + i + '" data-media-tab="' + i + '" aria-selected="' +
            (i === 0 ? "true" : "false") + '" tabindex="' + (i === 0 ? "0" : "-1") + '">' +
            esc(item.title) + '</button>';
        }).join("") + '</div>'
      : '';

    return '<button type="button" class="s1-media-open" data-media-action="open" hidden>Open Exhibit</button>' +
      '<div class="s1-media-viewer" role="dialog" aria-modal="false" aria-label="Media Gallery">' +
        '<div class="s1-media-drag-handle" data-media-drag-handle>' +
          '<span class="its-item-visually-hidden">Drag media viewer</span>' +
          '<button type="button" class="s1-media-close" data-media-action="close" aria-label="Close media viewer" title="Close">&times;</button>' +
        '</div>' +
        tabs +
        '<div class="s1-media-viewer__body">' +
          '<div class="s1-media-toolbar" aria-label="Image controls">' +
            tool("invert", "Invert", "s1-media-icon--invert", ' aria-pressed="false"') +
            tool("contrast", "Contrast", "s1-media-icon--contrast", ' aria-expanded="false"') +
            '<div class="s1-media-contrast-popover" hidden>' +
              '<label>Contrast <input type="range" min="50" max="200" step="10" value="100" data-media-contrast></label>' +
              '<button type="button" data-media-action="contrast-reset">Reset</button>' +
            '</div>' +
            tool("zoom", "Zoom", "s1-media-icon--zoom", ' aria-pressed="false"') +
          '</div>' +
          '<div class="s1-media-stage">' + items.map(function (item, index) {
            return mediaElement(item, index, galleryId, items.length > 1);
          }).join("") + '</div>' +
        '</div>' +
      '</div>';
  }

  function selectedContent(host) {
    return host.querySelector('.s1-media-content:not([hidden])');
  }

  function pauseAll(host) {
    host.querySelectorAll("audio, video").forEach(function (el) {
      if (typeof el.pause === "function") el.pause();
    });
  }

  function applyFilter(host) {
    var viewer = host.querySelector(".s1-media-viewer");
    if (!viewer) return;
    var image = selectedContent(host);
    image = image && image.querySelector(".s1-media-image");
    if (!image) return;
    var invert = viewer.dataset.inverted === "true" ? 1 : 0;
    var contrast = Number(viewer.dataset.contrast || 100);
    if (!isFinite(contrast)) contrast = 100;
    image.style.filter = "invert(" + invert + ") contrast(" + contrast + "%)";
  }

  function fitViewer(host) {
    var viewer = host && host.querySelector(".s1-media-viewer");
    if (!viewer || viewer.hidden || !root.innerWidth) return;
    // Study sizes its exhibit against the live question column. A viewport
    // measurement taken on opening would become stale when Labs opens or
    // text size changes.
    if (host.closest && host.closest("html.study-session")) return;
    viewer.style.maxWidth = Math.max(320, root.innerWidth - viewer.getBoundingClientRect().left - 6) + "px";
  }

  function select(host, index) {
    var panels = host.querySelectorAll(".s1-media-content");
    if (!panels.length) return;
    index = Math.max(0, Math.min(panels.length - 1, Number(index) || 0));
    pauseAll(host);
    panels.forEach(function (panel, i) { panel.hidden = i !== index; });
    host.querySelectorAll("[data-media-tab]").forEach(function (tab, i) {
      tab.setAttribute("aria-selected", i === index ? "true" : "false");
      tab.tabIndex = i === index ? 0 : -1;
    });
    var viewer = host.querySelector(".s1-media-viewer");
    if (viewer) viewer.dataset.kind = panels[index].classList.contains("s1-media-content--image") ? "image" : "av";
    applyFilter(host);
  }

  function close(host, restoreFocus) {
    if (!host) return false;
    var viewer = host.querySelector(".s1-media-viewer");
    var opener = host.querySelector(".s1-media-open");
    if (!viewer || viewer.hidden) return false;
    pauseAll(host);
    viewer.hidden = true;
    viewer.classList.remove("s1-media-viewer--fullscreen");
    if (opener) {
      opener.hidden = false;
      if (restoreFocus !== false) opener.focus();
    }
    if (activeHost === host) activeHost = null;
    return true;
  }

  function open(host) {
    var viewer = host && host.querySelector(".s1-media-viewer");
    var opener = host && host.querySelector(".s1-media-open");
    if (!viewer) return false;
    viewer.hidden = false;
    if (opener) opener.hidden = true;
    activeHost = host;
    var closeButton = viewer.querySelector(".s1-media-close");
    if (closeButton) closeButton.focus();
    return true;
  }

  // Screen changes can remove the item that owns a playing clip without the
  // viewer's own Close button being used. Give the app one safe transition
  // hook that pauses native media and closes the current gallery if present.
  function closeActive(restoreFocus) {
    var host = activeHost;
    if (!host) return false;
    var viewer = host.querySelector && host.querySelector(".s1-media-viewer");
    if (viewer && !viewer.hidden) return close(host, restoreFocus);
    pauseAll(host);
    activeHost = null;
    return false;
  }

  function bindDrag(host) {
    var viewer = host.querySelector(".s1-media-viewer");
    var handle = host.querySelector("[data-media-drag-handle]");
    if (!viewer || !handle) return;

    handle.addEventListener("pointerdown", function (event) {
      if (event.target.closest && event.target.closest("button")) return;
      if (viewer.classList.contains("s1-media-viewer--fullscreen")) return;
      var startX = event.clientX;
      var startY = event.clientY;
      var originX = Number(viewer.dataset.dragX || 0);
      var originY = Number(viewer.dataset.dragY || 0);
      viewer.classList.add("s1-media-viewer--dragging");
      if (handle.setPointerCapture) handle.setPointerCapture(event.pointerId);

      function move(moveEvent) {
        var x = originX + moveEvent.clientX - startX;
        var y = originY + moveEvent.clientY - startY;
        // Leave enough of the panel visible to recover it after an eager drag.
        x = Math.max(-viewer.offsetWidth + 80, Math.min(root.innerWidth - 80, x));
        y = Math.max(-20, Math.min(root.innerHeight - 80, y));
        viewer.dataset.dragX = x;
        viewer.dataset.dragY = y;
        viewer.style.transform = "translate(" + x + "px," + y + "px)";
      }

      function up(upEvent) {
        viewer.classList.remove("s1-media-viewer--dragging");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        if (handle.releasePointerCapture && handle.hasPointerCapture && handle.hasPointerCapture(upEvent.pointerId)) {
          handle.releasePointerCapture(upEvent.pointerId);
        }
      }

      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
      event.preventDefault();
    });
  }

  function bindDocumentKey() {
    if (documentKeyBound || !root.document) return;
    documentKeyBound = true;
    root.document.addEventListener("keydown", function (event) {
      // A full item render can detach the old host before the key arrives.
      // close() still owns the media node through activeHost and can pause it;
      // connectivity must not turn Escape into a no-op for orphaned playback.
      if (event.key !== "Escape" || !activeHost || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      // A focused Study Labs panel handles its own Escape. An explicitly
      // enlarged exhibit still owns Escape while it is above the panel.
      var inLabs = event.target && event.target.closest && event.target.closest("html.study-session #labsPane");
      if (inLabs && !activeHost.querySelector(".s1-media-viewer--fullscreen")) return;
      if (close(activeHost)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }

  function bind(host) {
    if (!host) return;
    if (activeHost && activeHost !== host) closeActive(false);
    if (host.__s1MediaBound) return;
    host.__s1MediaBound = true;
    bindDocumentKey();
    bindDrag(host);
    select(host, 0);
    activeHost = host;
    fitViewer(host);

    host.addEventListener("click", function (event) {
      var tab = event.target.closest && event.target.closest("[data-media-tab]");
      if (tab) {
        select(host, tab.dataset.mediaTab);
        tab.focus();
        return;
      }
      var control = event.target.closest && event.target.closest("[data-media-action]");
      if (!control) return;
      var action = control.dataset.mediaAction;
      var viewer = host.querySelector(".s1-media-viewer");
      if (action === "close") close(host);
      else if (action === "open") { open(host); fitViewer(host); }
      else if (action === "invert") {
        var on = viewer.dataset.inverted !== "true";
        viewer.dataset.inverted = on ? "true" : "false";
        control.setAttribute("aria-pressed", on ? "true" : "false");
        applyFilter(host);
      } else if (action === "contrast") {
        var pop = host.querySelector(".s1-media-contrast-popover");
        var showing = !!(pop && pop.hidden);
        if (pop) pop.hidden = !showing;
        control.setAttribute("aria-expanded", showing ? "true" : "false");
      } else if (action === "contrast-reset") {
        var slider = host.querySelector("[data-media-contrast]");
        if (slider) slider.value = "100";
        viewer.dataset.contrast = "100";
        applyFilter(host);
      } else if (action === "zoom") {
        var full = !viewer.classList.contains("s1-media-viewer--fullscreen");
        viewer.classList.toggle("s1-media-viewer--fullscreen", full);
        control.setAttribute("aria-pressed", full ? "true" : "false");
      }
    });

    var slider = host.querySelector("[data-media-contrast]");
    if (slider) slider.addEventListener("input", function () {
      var viewer = host.querySelector(".s1-media-viewer");
      viewer.dataset.contrast = slider.value;
      applyFilter(host);
    });

    host.addEventListener("keydown", function (event) {
      var tab = event.target.closest && event.target.closest("[data-media-tab]");
      if (!tab || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      var tabs = Array.prototype.slice.call(host.querySelectorAll("[data-media-tab]"));
      var index = tabs.indexOf(tab) + (event.key === "ArrowRight" ? 1 : -1);
      index = (index + tabs.length) % tabs.length;
      select(host, index);
      tabs[index].focus();
      event.preventDefault();
    });
  }

  var api = {
    markup: markup, bind: bind, open: open, close: close, closeActive: closeActive, select: select,
    normalize: normalize, safeSrc: safeSrc, kindOf: kindOf
  };
  root.S1 = root.S1 || {};
  root.S1.media = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
