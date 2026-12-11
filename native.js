/* n0gym - native.js
 * Puente opcional con la app Android (Capacitor). En la web todo devuelve "no disponible"
 * y la app sigue funcionando igual. Los plugins nativos se usan a través de
 * window.Capacitor.Plugins, sin empaquetador.
 */
(function (global) {
  'use strict';

  var Forge = (global.Forge = global.Forge || {});

  function cap() { return global.Capacitor || null; }

  function isNative() {
    var c = cap();
    try { return !!(c && c.isNativePlatform && c.isNativePlatform()); } catch (e) { return false; }
  }

  /* Devuelve el plugin solo si está instalado en el APK (si no, null). */
  function plugin(name) {
    var c = cap();
    if (!isNative() || !c.Plugins) return null;
    try {
      if (c.isPluginAvailable && !c.isPluginAvailable(name)) return null;
    } catch (e) { return null; }
    return c.Plugins[name] || null;
  }

  Forge.native = {
    isNative: isNative,
    plugin: plugin
  };
})(window);
