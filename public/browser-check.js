/*
 * Old-browser notice. Owns: telling a person their browser is too old for
 * the app's styles. Does not own: any fallback styling; the app stays as is.
 *
 * The styles need color-mix() and container queries (Tailwind v4): Chrome and
 * Edge 111+, Safari 16.4+, Firefox 128+. Without them the menu and the cards
 * draw broken, with no error. A classic script in plain ES5, because a browser
 * that old may not run the app's own code at all. A separate file, because the
 * CSP allows no inline script. System colours (Canvas, CanvasText), because
 * the app's colour tokens are what an old browser cannot read.
 */
(function () {
  var ok = window.CSS && CSS.supports &&
    CSS.supports('color', 'color-mix(in srgb, red, blue)') &&
    CSS.supports('container-type', 'inline-size')
  if (ok) return
  function show() {
    var box = document.createElement('div')
    box.setAttribute('role', 'alert')
    box.style.cssText = 'position:sticky;top:0;z-index:9999;padding:12px 16px;font:16px/1.4 system-ui,sans-serif;background:Canvas;color:CanvasText;border-bottom:2px solid CanvasText'
    box.textContent = 'This browser is too old for Cadence, so menus and pages may look broken. Update it (Chrome or Edge 111, Safari 16.4, Firefox 128 or newer). Your journal stays on this device.'
    document.body.insertBefore(box, document.body.firstChild)
  }
  if (document.body) show()
  else document.addEventListener('DOMContentLoaded', show)
})()
