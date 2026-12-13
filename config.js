/* n0gym - config.js
 * Datos fijos de la aplicación: versión, comunidad y patrocinio. Cámbialos aquí, en un solo sitio.
 *
 * `version` es la ÚNICA fuente de la versión:
 *   - la web la muestra en Ajustes y la guarda en las copias de seguridad;
 *   - sw.js la usa como nombre de su caché (importScripts), así que cambiarla publica una versión nueva;
 *   - el APK la lee al compilar (android-app/android/app/build.gradle) para versionName y versionCode;
 *   - el aviso de APK nuevo la compara con el tag de la última release de GitHub,
 *     así que el tag de cada release debe ser exactamente esta versión (p. ej. "3.0").
 */
(function (global) {
  'use strict';

  var Forge = (global.Forge = global.Forge || {});

  Forge.config = {
    version: '3.1.1',
    /* Dirección pública de la web: los enlaces de rutina apuntan aquí (también desde el APK). */
    webUrl: 'https://n0gym.n0shell.es/',
    discord: 'https://discord.gg/rECDwZdgbp',
    sponsor: 'https://github.com/sponsors/n0shell'
  };
})(typeof window !== 'undefined' ? window : self);
