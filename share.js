/* n0gym - share.js
 * Compartir rutinas sueltas y abrir cualquier cosa de n0gym con un solo importador.
 * No toca la interfaz (salvo el menú Compartir del sistema y la descarga).
 *
 * Dos formas de compartir una rutina:
 *   - Archivo «.n0r» con la rutina, sus ejercicios y sus fotos:
 *       { format: 'n0gym-routine', version: 1, appVersion, exportedAt,
 *         routine: { name, items: [{ ex: índice, sets, reps, weight }] },
 *         exercises: [{ name, muscle, notes, images: [{ createdAt, blobType, blob: base64, thumbType?, thumb? }] }] }
 *   - Enlace rápido sin fotos: https://n0gym.n0shell.es/#/r/<código>
 *       El código es { f: 'n0r', v: 1, n: nombre, e: [[ejercicio, músculo, series, reps, peso], ...] }
 *       en JSON, comprimido (deflate-raw) y en Base64 URL. Va detrás del «#», así que nunca llega
 *       a ningún servidor. Primer carácter: '1' comprimido, '0' sin comprimir.
 *
 * Importar NUNCA borra nada: la rutina se suma y los ejercicios se reutilizan por nombre.
 * Solo una copia de seguridad completa (.n0gym o .json antiguo) reemplaza los datos, y eso lo
 * decide app.js con su propio aviso.
 */
(function (global) {
  'use strict';

  var Forge = (global.Forge = global.Forge || {});
  var db = Forge.db;
  var L = Forge.logic;
  var B = Forge.backup;
  var t = Forge.i18n.t;

  var FORMAT = 'n0gym-routine';
  var VERSION = 1;
  var LINK_PATH = '#/r/';
  var MAX_EXERCISES = 100;

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isStr(v) { return typeof v === 'string'; }
  function isNum(v) { return typeof v === 'number' && isFinite(v) && v >= 0; }
  function str(v, max) { return isStr(v) ? v.slice(0, max) : ''; }
  function nameKey(name) {
    return String(name).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function bad() { throw new Error(t('The routine has invalid data.')); }

  function slug(name) {
    var s = nameKey(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return s || 'rutina';
  }

  /* ---------- Base64 URL y compresión ---------- */

  function bytesToB64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlToBytes(s) {
    var b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function pipe(bytes, stream) {
    return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (buf) {
      return new Uint8Array(buf);
    });
  }

  function canCompress() {
    try { new global.CompressionStream('deflate-raw'); return true; } catch (e) { return false; }
  }

  async function encode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (canCompress()) return '1' + bytesToB64url(await pipe(bytes, new global.CompressionStream('deflate-raw')));
    return '0' + bytesToB64url(bytes);
  }

  async function decode(code) {
    var bytes;
    try { bytes = b64urlToBytes(code.slice(1)); } catch (e) { throw new Error(t('The link is incomplete or damaged.')); }
    if (code[0] === '1') {
      var ok = false;
      try { new global.DecompressionStream('deflate-raw'); ok = true; } catch (e) { /* navegador antiguo */ }
      if (!ok) throw new Error(t('Your browser cannot open this link. Update it and try again.'));
      try { bytes = await pipe(bytes, new global.DecompressionStream('deflate-raw')); } catch (e) {
        throw new Error(t('The link is incomplete or damaged.'));
      }
    } else if (code[0] !== '0') {
      throw new Error(t('The link is incomplete or damaged.'));
    }
    try { return JSON.parse(new TextDecoder().decode(bytes)); } catch (e) {
      throw new Error(t('The link is incomplete or damaged.'));
    }
  }

  /* ---------- leer una rutina guardada ---------- */

  async function collect(routineId) {
    var data = await Promise.all([db.get('routines', routineId), db.getAll('exercises')]);
    var routine = data[0];
    if (!routine) throw new Error(t('That routine no longer exists.'));
    var byId = {};
    data[1].forEach(function (e) { byId[e.id] = e; });
    var order = [];   // ids de ejercicios en el orden de la rutina, sin repetir
    var index = {};
    var items = [];
    routine.items.forEach(function (it) {
      var ex = byId[it.exerciseId];
      if (!ex) return; // ejercicio borrado: no se comparte
      if (index[ex.id] === undefined) { index[ex.id] = order.length; order.push(ex); }
      items.push({ ex: index[ex.id], sets: it.sets, reps: it.reps, weight: it.weight === undefined ? null : it.weight });
    });
    return { routine: routine, exercises: order, items: items };
  }

  /* ---------- archivo .n0r (con fotos) ---------- */

  async function buildFile(routineId) {
    var c = await collect(routineId);
    var photos = 0;
    var exercises = [];
    for (var i = 0; i < c.exercises.length; i++) {
      var ex = c.exercises[i];
      var list = await db.getImagesFor(ex.id);
      var images = [];
      for (var j = 0; j < list.length; j++) {
        var img = list[j];
        if (!(img.blob instanceof Blob)) continue;
        var entry = { createdAt: img.createdAt, blobType: img.blob.type || 'image/jpeg', blob: await B.blobToBase64(img.blob) };
        if (img.thumb instanceof Blob) {
          entry.thumbType = img.thumb.type || 'image/jpeg';
          entry.thumb = await B.blobToBase64(img.thumb);
        }
        images.push(entry);
      }
      photos += images.length;
      exercises.push({ name: ex.name, muscle: ex.muscle || '', notes: ex.notes || '', images: images });
    }
    var json = {
      format: FORMAT,
      version: VERSION,
      appVersion: Forge.config.version,
      exportedAt: new Date().toISOString(),
      routine: { name: c.routine.name, items: c.items },
      exercises: exercises
    };
    return {
      name: c.routine.name,
      filename: slug(c.routine.name) + '.n0r',
      blob: new Blob([JSON.stringify(json)], { type: 'application/json' }),
      exercises: exercises.length,
      photos: photos
    };
  }

  /* ---------- enlace rápido (sin fotos) ---------- */

  async function buildLink(routineId) {
    var c = await collect(routineId);
    var e = c.items.map(function (it) {
      var ex = c.exercises[it.ex];
      return [ex.name, ex.muscle || '', it.sets, it.reps, it.weight];
    });
    var code = await encode({ f: 'n0r', v: VERSION, n: c.routine.name, e: e });
    var base = String(Forge.config.webUrl || '').replace(/#.*$/, '');
    if (!/^https?:\/\//.test(base)) base = location.href.replace(/#.*$/, '');
    var url = base + LINK_PATH + code;
    return {
      name: c.routine.name,
      url: url,
      text: t('Routine «{name}» for n0gym', { name: c.routine.name }) + '\n' + url
    };
  }

  /* ---------- enviar ---------- */

  function isCancel(err) {
    return err && (err.name === 'AbortError' || /cancel/i.test(String(err.message || err)));
  }

  /* Archivo: APK → menú Compartir nativo; web → menú Compartir si el navegador acepta el
   * archivo, si no, descarga. Llamar desde el toque del usuario (Safari lo exige). */
  async function sendFile(file) {
    if (Forge.native.isNative()) return B.nativeSave(file.blob, file.filename, t('Send the routine'));
    var f = null;
    try { f = new File([file.blob], file.filename, { type: 'application/json' }); } catch (e) { /* navegador antiguo */ }
    if (f && navigator.canShare && navigator.share) {
      var data = { files: [f], title: file.name };
      var can = false;
      try { can = navigator.canShare(data); } catch (e) { /* no admite archivos */ }
      if (can) {
        try {
          await navigator.share(data);
          return 'shared';
        } catch (err) {
          if (isCancel(err)) return 'cancelled';
          /* otro error: se descarga */
        }
      }
    }
    B.download(file.blob, file.filename);
    return 'download';
  }

  /* Enlace: menú Compartir (APK o web) o, si no hay, se copia al portapapeles. */
  async function sendLink(link) {
    var Share = Forge.native.plugin('Share');
    try {
      if (Share) {
        await Share.share({ title: link.name, text: link.text, dialogTitle: t('Send the routine') });
        return 'shared';
      }
      if (navigator.share) {
        await navigator.share({ title: link.name, text: link.text });
        return 'shared';
      }
    } catch (err) {
      if (isCancel(err)) return 'cancelled';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(link.text);
      return 'copied';
    }
    throw new Error(t('Could not share the link.'));
  }

  /* ---------- importar: validar (no guarda nada) ---------- */

  /* Paquete interno: { name, items: [{ ex, sets, reps, weight }],
   *   exercises: [{ name, muscle, notes, images: [{ blob, thumb?, createdAt }] }], photos, fromLink } */
  function cleanItems(items, count) {
    if (!Array.isArray(items) || !items.length || items.length > 300) bad();
    return items.map(function (it) {
      if (!isObj(it) || typeof it.ex !== 'number' || it.ex < 0 || it.ex >= count || Math.floor(it.ex) !== it.ex) bad();
      var clean = L.cleanRoutineItem({ exerciseId: '', sets: it.sets, reps: it.reps, weight: it.weight });
      return { ex: it.ex, sets: clean.sets, reps: clean.reps, weight: clean.weight };
    });
  }

  function validateFile(json) {
    if (typeof json.version !== 'number' || json.version < 1) bad();
    if (json.version > VERSION) throw new Error(t('This routine was created with a newer version of n0gym. Update the app and try again.'));
    var r = json.routine;
    if (!isObj(r) || !isStr(r.name)) bad();
    if (!Array.isArray(json.exercises) || !json.exercises.length || json.exercises.length > MAX_EXERCISES) bad();
    var photos = 0;
    var exercises = json.exercises.map(function (ex) {
      if (!isObj(ex) || !isStr(ex.name) || !ex.name.trim()) bad();
      var images = [];
      (Array.isArray(ex.images) ? ex.images : []).forEach(function (im) {
        if (!isObj(im) || !isStr(im.blob) || !B.IMAGE_TYPE.test(im.blobType || '')) bad();
        var out = { createdAt: isNum(im.createdAt) ? im.createdAt : Date.now() };
        try {
          out.blob = B.base64ToBlob(im.blob, im.blobType);
          if (im.thumb !== undefined) {
            if (!isStr(im.thumb) || !B.IMAGE_TYPE.test(im.thumbType || '')) throw new Error('thumb');
            out.thumb = B.base64ToBlob(im.thumb, im.thumbType);
          }
        } catch (e) {
          throw new Error(t('A photo in the routine is damaged.'));
        }
        images.push(out);
      });
      photos += images.length;
      return { name: str(ex.name, 80).trim(), muscle: str(ex.muscle, 60), notes: str(ex.notes, 2000), images: images };
    });
    return { name: str(r.name, 60).trim() || t('Routine'), items: cleanItems(r.items, exercises.length), exercises: exercises, photos: photos, fromLink: false };
  }

  function validateLink(obj) {
    if (!isObj(obj) || obj.f !== 'n0r') throw new Error(t('The link is incomplete or damaged.'));
    if (typeof obj.v !== 'number' || obj.v > VERSION) throw new Error(t('This routine was created with a newer version of n0gym. Update the app and try again.'));
    if (!Array.isArray(obj.e) || !obj.e.length || obj.e.length > 300) bad();
    var exercises = [];
    var index = {};
    var items = obj.e.map(function (row) {
      if (!Array.isArray(row) || !isStr(row[0]) || !row[0].trim()) bad();
      var key = nameKey(row[0]);
      if (index[key] === undefined) {
        if (exercises.length >= MAX_EXERCISES) bad();
        index[key] = exercises.length;
        exercises.push({ name: str(row[0], 80).trim(), muscle: str(row[1], 60), notes: '', images: [] });
      }
      return { ex: index[key], sets: row[2], reps: row[3], weight: row[4] };
    });
    return { name: str(obj.n, 60).trim() || t('Routine'), items: cleanItems(items, exercises.length), exercises: exercises, photos: 0, fromLink: true };
  }

  /* Busca un enlace o código de n0gym en un texto (mensaje entero de WhatsApp, enlace o código suelto). */
  function findCode(text) {
    var s = String(text || '').trim();
    var m = s.match(/#\/r\/([01][A-Za-z0-9_-]+)/);
    if (m) return m[1];
    if (/^[01][A-Za-z0-9_-]{8,}$/.test(s)) return s;
    return null;
  }

  async function parseText(text) {
    var code = findCode(text);
    if (!code) throw new Error(t('There is no n0gym link or code in the text.'));
    return validateLink(await decode(code));
  }

  /* Cualquier archivo de n0gym → { kind: 'routine', pack } o { kind: 'backup', parsed }.
   * Se reconoce por dentro (campo format), no por la extensión. */
  async function readAny(file) {
    if (!file) throw new Error(t('No file was selected.'));
    if (file.size > B.MAX_FILE_BYTES) throw new Error(t('The file is too large to restore (maximum 500 MB).'));
    var text;
    try { text = await B.readText(file); } catch (e) { throw new Error(t('Could not read the file.')); }
    var json = null;
    try { json = JSON.parse(text); } catch (e) {
      if (findCode(text)) return { kind: 'routine', pack: await parseText(text) }; // un .txt con el enlace
      throw new Error(t('This file is not an n0gym routine or backup.'));
    }
    if (isObj(json) && json.format === FORMAT) return { kind: 'routine', pack: validateFile(json) };
    if (isObj(json) && json.format === B.FORMAT) return { kind: 'backup', parsed: B.validate(json) };
    throw new Error(t('This file is not an n0gym routine or backup.'));
  }

  /* ---------- importar: guardar (se suma, no reemplaza) ---------- */

  async function importPack(pack) {
    var data = await Promise.all([db.getAll('exercises'), db.getAll('thumbs'), db.getAll('routines')]);
    var byName = {};
    data[0].forEach(function (e) { byName[nameKey(e.name)] = e; });
    var hasPhotos = {};
    data[1].forEach(function (img) { hasPhotos[img.exerciseId] = true; });
    var now = Date.now();
    var newExercises = [];
    var newImages = [];
    var reused = 0;

    var ids = pack.exercises.map(function (ex) {
      var existing = byName[nameKey(ex.name)];
      var id;
      if (existing) {
        id = existing.id;
        reused++;
        if (hasPhotos[id]) return id; // ya tiene sus fotos: no se duplican
      } else {
        id = L.uid();
        var created = { id: id, name: ex.name, muscle: ex.muscle, notes: ex.notes, createdAt: now, updatedAt: now };
        newExercises.push(created);
        byName[nameKey(ex.name)] = created;
      }
      ex.images.forEach(function (im, k) {
        newImages.push({ id: L.uid(), exerciseId: id, blob: im.blob, thumb: im.thumb || im.blob, createdAt: im.createdAt + k });
      });
      hasPhotos[id] = hasPhotos[id] || ex.images.length > 0;
      return id;
    });

    /* Si ya tienes una rutina con ese nombre, la nueva se llama «Push A (2)». */
    var names = {};
    data[2].forEach(function (r) { names[nameKey(r.name)] = true; });
    var name = pack.name;
    for (var n = 2; names[nameKey(name)]; n++) name = pack.name + ' (' + n + ')';

    var routine = {
      id: L.uid(),
      name: name,
      items: pack.items.map(function (it) {
        return { exerciseId: ids[it.ex], sets: it.sets, reps: it.reps, weight: it.weight };
      }),
      createdAt: now,
      updatedAt: now
    };
    await db.importRoutine({ exercises: newExercises, images: newImages, routine: routine });
    return { routine: routine, createdExercises: newExercises.length, reusedExercises: reused, photos: newImages.length };
  }

  Forge.share = {
    FORMAT: FORMAT,
    VERSION: VERSION,
    buildFile: buildFile,
    buildLink: buildLink,
    sendFile: sendFile,
    sendLink: sendLink,
    findCode: findCode,
    parseText: parseText,
    readAny: readAny,
    importPack: importPack
  };
})(window);
