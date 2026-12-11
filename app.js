/* n0gym - app.js
 * Controlador: rutas, carga de datos, acciones del usuario y guardado automático.
 */
(function () {
  'use strict';

  var Forge = window.Forge;
  var db = Forge.db;
  var L = Forge.logic;
  var ui = Forge.ui;
  var views = Forge.views;
  var imgs = Forge.imgs;
  var backup = Forge.backup;
  var timer = Forge.timer;
  var I18N = Forge.i18n;
  var t = I18N.t;
  var PL = Forge.plates;

  var main = document.getElementById('main');

  var state = {
    draft: null,   // rutina que se está editando (en memoria hasta pulsar Guardar)
    draftBase: '', // cómo estaba la rutina al abrirla (para saber si hay cambios sin guardar)
    plates: null,  // configuración de la calculadora de discos
    session: null, // sesión activa
    prev: {}       // último resultado de cada ejercicio
  };

  var renderToken = 0;
  var busy = false;
  var saveTimer = null;
  var dirty = false;

  /* ---------- utilidades ---------- */

  function byName(a, b) { return a.name.localeCompare(b.name, Forge.i18n.locale()); }
  function byCreated(a, b) { return a.createdAt - b.createdAt; }
  function indexById(list) {
    var map = {};
    list.forEach(function (item) { map[item.id] = item; });
    return map;
  }
  function onlyDone(sessions) {
    return sessions.filter(function (s) { return s.status === 'done'; });
  }
  function norm(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function fail(err) {
    console.error(err);
    ui.toast(db.errorMessage(err), 'error');
  }
  function navigate(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ---------- borrador de rutina: avisar antes de perder cambios ---------- */

  function draftSnapshot(d) {
    return JSON.stringify({ name: (d.name || '').trim(), items: d.items.map(L.cleanRoutineItem) });
  }

  function setDraft(d) {
    state.draft = d;
    state.draftBase = d ? draftSnapshot(d) : '';
  }

  function draftDirty() {
    return !!state.draft && draftSnapshot(state.draft) !== state.draftBase;
  }

  /* ---------- guardado automático de la sesión activa ---------- */

  function scheduleSave() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSession, 300);
  }

  function flushSession() {
    clearTimeout(saveTimer);
    if (!dirty || !state.session) return Promise.resolve();
    dirty = false;
    return db.saveActiveSession(state.session).then(
      function (ok) {
        if (!ok) {
          state.session = null;
          ui.toast(t('This workout is no longer active.'), 'error');
        }
      },
      function (err) {
        dirty = true;
        fail(err);
      }
    );
  }

  function dropSessionState() {
    timer.dismiss(); // la sesión termina o cambia: el descanso ya no tiene sentido
    clearTimeout(saveTimer);
    dirty = false;
    state.session = null;
  }

  /* ---------- carga de datos y vistas ---------- */

  /* Miniaturas: { byEx: { exerciseId: [imageId...] }, urls: { imageId: URL } }.
   * Se leen del almacén ligero "thumbs" (nunca las fotos grandes) y se guardan en memoria
   * hasta que cambia alguna foto, así repintar (p. ej. «Añadir serie») no vuelve a leerlas. */
  var thumbCache = null; // promesa

  function loadImages() {
    if (!thumbCache) {
      thumbCache = db.getAll('thumbs').then(function (all) {
        all.sort(function (a, b) { return a.createdAt - b.createdAt; });
        var result = { byEx: {}, urls: {}, bucket: [] };
        all.forEach(function (img) {
          (result.byEx[img.exerciseId] = result.byEx[img.exerciseId] || []).push(img.id);
          if (img.thumb instanceof Blob) result.urls[img.id] = imgs.url(img.thumb, result.bucket);
        });
        return result;
      });
      thumbCache.catch(function () { thumbCache = null; });
    }
    return thumbCache;
  }

  /* Llamar después de guardar, borrar o restaurar fotos. */
  function invalidateThumbs() {
    var old = thumbCache;
    thumbCache = null;
    if (old) old.then(function (r) { imgs.revoke(r.bucket); }, function () { /* nada que liberar */ });
  }

  function hydrateThumbs(root, urls) {
    var list = root.querySelectorAll('img[data-thumb]');
    for (var i = 0; i < list.length; i++) {
      var url = urls[list[i].getAttribute('data-thumb')];
      if (url) list[i].src = url;
    }
  }

  function renderTab(tab) {
    var links = document.querySelectorAll('.nav a');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('data-tab') === tab) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  async function render(options) {
    var keepScroll = options && options.keepScroll;
    var scrollY = window.scrollY;
    var token = ++renderToken;

    await flushSession();

    var parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    var route = parts[0] || '';
    var arg = parts[1];
    if (route !== 'routine') setDraft(null);

    var html;
    var tab = 'home';
    var thumbs = {};
    var onWorkout = false;

    try {
      if (route === '') {
        var h = await Promise.all([db.getAll('routines'), db.getAll('exercises'), db.getAll('sessions'), db.getActiveSession()]);
        var doneAll = onlyDone(h[2]);
        var routinesAll = h[0].sort(byCreated);
        html = views.home({
          routines: routinesAll,
          exById: indexById(h[1]),
          recent: doneAll.slice().sort(L.byFinishedDesc).slice(0, 3),
          stats: L.homeStats(doneAll),
          next: L.nextRoutine(routinesAll, doneAll),
          active: h[3]
        });
      } else if (route === 'routines') {
        tab = 'routines';
        var r = await Promise.all([db.getAll('routines'), db.getAll('exercises')]);
        html = views.routines({ routines: r[0].sort(byCreated), exById: indexById(r[1]) });
      } else if (route === 'routine') {
        tab = 'routines';
        if (!arg) { navigate('#/routines'); return; }
        var stored = await db.get('routines', arg);
        if (!state.draft || state.draft.id !== arg) {
          if (!stored) { navigate('#/routines'); return; }
          setDraft(L.clone(stored));
        }
        var re = await Promise.all([db.getAll('exercises'), loadImages()]);
        thumbs = re[1].urls;
        html = views.routineEditor({ draft: state.draft, exById: indexById(re[0]), imgs: re[1].byEx, isNew: !stored });
      } else if (route === 'exercises') {
        tab = 'routines';
        var ex = await Promise.all([db.getAll('exercises'), loadImages()]);
        thumbs = ex[1].urls;
        html = views.exercises({ exercises: ex[0].sort(byName), imgs: ex[1].byEx });
      } else if (route === 'exercise') {
        tab = 'routines';
        if (!arg) { navigate('#/exercises'); return; }
        var e = await Promise.all([db.get('exercises', arg), db.getAll('sessions')]);
        var entries = L.exerciseHistory(onlyDone(e[1]), arg);
        if (!e[0] && !entries.length) { navigate('#/exercises'); return; }
        html = views.exerciseHistory({ exercise: e[0] || null, exerciseId: arg, entries: entries, metric: parts[2] });
      } else if (route === 'history') {
        tab = 'history';
        if (arg) {
          var hs = await Promise.all([db.get('sessions', arg), db.getAll('sessions')]);
          var session = hs[0];
          if (!session || session.status !== 'done') { navigate('#/history'); return; }
          html = views.sessionDetail(session, L.sessionRecords(session, onlyDone(hs[1])));
        } else {
          html = views.history({ sessions: onlyDone(await db.getAll('sessions')).sort(L.byFinishedDesc) });
        }
      } else if (route === 'body') {
        tab = 'history';
        html = views.body({ entries: (await db.getAll('body')).sort(L.byDateDesc), metric: arg });
      } else if (route === 'workout') {
        var w = await Promise.all([db.getActiveSession(), db.getAll('sessions'), loadImages()]);
        state.session = w[0] || null;
        if (!state.session) {
          html = views.noWorkout();
        } else {
          state.prev = L.lastSetsByExercise(onlyDone(w[1]));
          thumbs = w[2].urls;
          html = views.workout({ session: state.session, prev: state.prev, imgs: w[2].byEx });
          onWorkout = true;
        }
      } else if (route === 'plates') {
        tab = 'plates';
        state.plates = PL.load(L.unit());
        var cfg = state.plates;
        html = views.plates({ cfg: cfg, unit: L.unit(), result: PL.solve(cfg.target, cfg.bar, cfg.plates, L.unit()), active: await db.getActiveSession() });
      } else if (route === 'settings') {
        tab = 'settings';
        var c = await Promise.all([db.getAll('routines'), db.getAll('exercises'), db.getAll('sessions'), db.getAll('body')]);
        html = views.settings({ routines: c[0].length, exercises: c[1].length, sessions: onlyDone(c[2]).length, body: c[3].length });
      } else {
        navigate('#/');
        return;
      }
    } catch (err) {
      console.error(err);
      html = views.fatal(db.errorMessage(err));
    }

    if (token !== renderToken) return; // llegó una navegación más reciente
    main.innerHTML = html;
    hydrateThumbs(main, thumbs);
    renderTab(tab);
    timer.setContext(onWorkout);
    window.scrollTo(0, keepScroll ? scrollY : 0);
  }

  /* ---------- diálogos que usan datos ---------- */

  function exerciseDialog(existing) {
    var bucket = [];   // URLs temporales de las miniaturas del formulario
    var photos = [];   // { id, thumb, blob, isNew }
    var removed = [];  // ids de fotos guardadas que se quitarán al pulsar Guardar
    var processing = false;

    return ui.openDialog(views.exerciseForm(existing), function (dlg, close) {
      var form = dlg.querySelector('#ex-form');
      var errorBox = dlg.querySelector('#ex-error');
      var grid = dlg.querySelector('#ex-photos');
      var fileInput = dlg.querySelector('#ex-file');
      var addButton = dlg.querySelector('#ex-add-photo');
      var help = dlg.querySelector('#ex-photo-help');

      function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
      }

      function renderPhotos() {
        imgs.revoke(bucket);
        grid.innerHTML = views.photoGrid(photos.map(function (p) { return { id: p.id }; }));
        var list = grid.querySelectorAll('img[data-photo]');
        for (var i = 0; i < list.length; i++) {
          var id = list[i].getAttribute('data-photo');
          var p = photos.filter(function (x) { return x.id === id; })[0];
          if (p) list[i].src = imgs.url(p.thumb, bucket);
        }
        addButton.disabled = processing || photos.length >= imgs.MAX_PHOTOS;
        addButton.textContent = photos.length ? t('Add another photo') : t('Add photo');
        if (processing) help.textContent = t('Processing photos…');
        else if (photos.length >= imgs.MAX_PHOTOS) help.textContent = t('You have reached the maximum of {n} photos.', { n: imgs.MAX_PHOTOS });
      }

      if (existing) {
        db.getImagesFor(existing.id).then(function (list) {
          photos = list.map(function (img) { return { id: img.id, thumb: img.thumb || img.blob, isNew: false }; });
          renderPhotos();
        }, function (err) { showError(t('Could not load the photos: {error}', { error: db.errorMessage(err) })); });
      }

      dlg.querySelector('[data-close]').addEventListener('click', function () { close(null); });

      addButton.addEventListener('click', function () { fileInput.click(); });

      fileInput.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(fileInput.files);
        fileInput.value = '';
        if (!files.length) return;
        errorBox.hidden = true;
        processing = true;
        renderPhotos();
        for (var i = 0; i < files.length; i++) {
          if (photos.length >= imgs.MAX_PHOTOS) {
            showError(t('Maximum {n} photos per exercise.', { n: imgs.MAX_PHOTOS }));
            break;
          }
          try {
            var result = await imgs.compress(files[i]);
            photos.push({ id: L.uid(), thumb: result.thumb, blob: result.blob, isNew: true });
          } catch (err) {
            showError(err.message || t('Could not process the image.'));
          }
        }
        processing = false;
        help.textContent = t('Upload a photo to remember how the exercise is done. You can use the camera or the gallery.');
        renderPhotos();
      });

      grid.addEventListener('click', function (e) {
        var button = e.target.closest('[data-rm]');
        if (!button) return;
        var id = button.getAttribute('data-rm');
        var p = photos.filter(function (x) { return x.id === id; })[0];
        if (p && !p.isNew) removed.push(id);
        photos = photos.filter(function (x) { return x.id !== id; });
        renderPhotos();
      });

      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (processing) { showError(t('Wait for the photos to finish processing.')); return; }
        var name = dlg.querySelector('#ex-name').value.trim();
        if (!name) { showError(t('Enter a name for the exercise.')); return; }
        try {
          var all = await db.getAll('exercises');
          var duplicated = all.some(function (x) {
            return norm(x.name) === norm(name) && (!existing || x.id !== existing.id);
          });
          if (duplicated) { showError(t('An exercise with that name already exists.')); return; }
          var now = Date.now();
          var exercise = {
            id: existing ? existing.id : L.uid(),
            name: name,
            muscle: dlg.querySelector('#ex-muscle').value.trim(),
            notes: dlg.querySelector('#ex-notes').value.trim(),
            createdAt: existing ? existing.createdAt : now,
            updatedAt: now
          };
          var added = photos.filter(function (p) { return p.isNew; }).map(function (p, i) {
            return { id: p.id, exerciseId: exercise.id, blob: p.blob, thumb: p.thumb, createdAt: now + i };
          });
          await db.saveExercise(exercise, added, removed);
          if (added.length || removed.length) invalidateThumbs();
          close(exercise);
        } catch (err) {
          console.error(err);
          showError(t('Could not save: {error}', { error: db.errorMessage(err) }));
        }
      });
    }).then(function (result) {
      imgs.revoke(bucket);
      return result;
    });
  }

  /* Elige un ejercicio existente o crea uno nuevo. Devuelve el ejercicio o null. */
  async function pickExercise() {
    var list = (await db.getAll('exercises')).sort(byName);
    var picked = await ui.openDialog(views.exercisePicker(list), function (dlg, close) {
      var search = dlg.querySelector('#pick-search');
      if (search) {
        search.addEventListener('input', function () {
          var q = norm(search.value.trim());
          var shown = 0;
          dlg.querySelectorAll('[data-pick]').forEach(function (b) {
            var match = norm(b.getAttribute('data-name')).indexOf(q) !== -1;
            b.hidden = !match;
            if (match) shown++;
          });
          dlg.querySelector('#pick-none').hidden = shown !== 0;
        });
      }
      dlg.addEventListener('click', function (e) {
        var pick = e.target.closest('[data-pick]');
        if (pick) { close({ id: pick.getAttribute('data-pick') }); return; }
        if (e.target.closest('[data-new]')) { close({ create: true }); return; }
        if (e.target.closest('[data-close]')) close(null);
      });
    });
    if (!picked) return null;
    if (picked.create) return exerciseDialog(null);
    return list.find(function (x) { return x.id === picked.id; }) || null;
  }

  /* ---------- peso corporal y medidas ---------- */

  function bodyDialog(existing) {
    return ui.openDialog(views.bodyForm(existing), function (dlg, close) {
      var form = dlg.querySelector('#body-form');
      var errorBox = dlg.querySelector('#body-error');
      dlg.querySelector('[data-close]').addEventListener('click', function () { close(null); });
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var date = L.parseDateInput(dlg.querySelector('#body-date').value);
        if (date === null) {
          errorBox.textContent = t('Choose a valid date.');
          errorBox.hidden = false;
          return;
        }
        var now = Date.now();
        var entry = {
          id: existing ? existing.id : L.uid(),
          date: date,
          note: dlg.querySelector('#body-note').value.trim(),
          createdAt: existing ? existing.createdAt : now,
          updatedAt: now
        };
        var any = false;
        L.BODY_FIELDS.forEach(function (field) {
          var v = L.toNumber(dlg.querySelector('[data-body="' + field + '"]').value);
          if (v !== null && v > 0) any = true;
          else v = null;
          entry[field] = v === null ? null : field === 'weight' ? L.fromUnit(v) : field === 'fat' ? v : L.fromLength(v);
        });
        if (!any) {
          errorBox.textContent = t('Enter at least one value.');
          errorBox.hidden = false;
          return;
        }
        try {
          await db.put('body', entry);
          close(entry);
        } catch (err) {
          console.error(err);
          errorBox.textContent = t('Could not save: {error}', { error: db.errorMessage(err) });
          errorBox.hidden = false;
        }
      });
    });
  }

  /* ---------- sesiones ---------- */

  async function beginSession(routine) {
    await flushSession();
    var data = await Promise.all([db.getAll('exercises'), db.getAll('sessions')]);
    var prev = L.lastSetsByExercise(onlyDone(data[1]));
    var session = L.buildSession(routine, indexById(data[0]), prev);
    var result = await db.startSession(session);
    if (!result.created) ui.toast(t('You already had a workout in progress. Continue with that one.'));
    dropSessionState();
    navigate('#/workout');
  }

  async function discardSession(session) {
    dropSessionState();
    await db.remove('sessions', session.id);
    ui.toast(t('Workout discarded'));
    navigate('#/');
  }

  function updateProgress() {
    var el = document.getElementById('w-progress');
    if (!el || !state.session) return;
    var c = L.countSets(state.session);
    el.textContent = t('{done}/{total} sets', { done: c.done, total: c.total });
  }

  /* ---------- copia de seguridad ---------- */

  async function importBackup(file) {
    ui.toast(t('Reading backup…'));
    var parsed = await backup.read(file); // valida todo antes de tocar nada
    var s = parsed.summary;
    var ok = await ui.confirm({
      title: t('Restore backup?'),
      message: (s.date ? t('Backup from {date}:', { date: s.date }) : t('Backup:')) + ' ' +
        t('{routines}, {exercises}, {workouts} and {photos}.', {
          routines: t('{n} routines', { n: s.routines }),
          exercises: t('{n} exercises', { n: s.exercises }),
          workouts: t('{n} workouts', { n: s.sessions }),
          photos: t('{n} photos', { n: s.images })
        }) + ' ' +
        t('ALL current data on this device will be REPLACED by the backup: anything you saved after that backup will be lost. This cannot be undone.'),
      confirmText: t('Restore backup'),
      danger: true
    });
    if (!ok) return;
    dropSessionState();
    setDraft(null);
    var langBefore = I18N.lang();
    await backup.restore(parsed);
    invalidateThumbs();
    if (I18N.saved() !== langBefore) {
      location.reload(); // la copia traía otro idioma: se recarga para aplicarlo
      return;
    }
    ui.toast(t('Backup restored successfully'));
    await render();
  }

  /* ---------- calculadora de discos ---------- */

  function refreshPlates() {
    var c = state.plates;
    if (!c) return;
    PL.save(c, L.unit());
    var box = document.getElementById('plates-result');
    if (box) box.innerHTML = views.platesResult(PL.solve(c.target, c.bar, c.plates, L.unit()), L.unit());
  }

  function refreshPlatesList() {
    var list = document.getElementById('plates-list');
    if (list && state.plates) list.innerHTML = views.platesList(state.plates.plates, L.unit());
    refreshPlates();
  }

  function setPlatesField(id, key, value) {
    state.plates[key] = value;
    var input = document.getElementById(id);
    if (input) input.value = value === null ? '' : String(value);
    refreshPlates();
  }

  /* ---------- acciones (botones con data-action) ---------- */

  var actions = {
    reload: function () { location.reload(); },

    /* rutinas */
    'new-routine': function () {
      setDraft(L.newRoutine());
      navigate('#/routine/' + state.draft.id);
    },

    'start-routine': async function (el) {
      var routine = await db.get('routines', el.getAttribute('data-id'));
      if (!routine) {
        ui.toast(t('That routine no longer exists.'), 'error');
        return render();
      }
      await beginSession(routine);
    },

    'start-free': function () { return beginSession(null); },

    'duplicate-routine': async function (el) {
      var routine = await db.get('routines', el.getAttribute('data-id'));
      if (!routine) return render();
      await db.put('routines', L.duplicateRoutine(routine));
      ui.toast(t('Routine duplicated'));
      await render({ keepScroll: true });
    },

    'delete-routine': async function (el) {
      var routine = await db.get('routines', el.getAttribute('data-id'));
      if (!routine) return render();
      var ok = await ui.confirm({
        title: t('Delete routine?'),
        message: t('Routine “{name}” will be deleted. Your saved workouts are not deleted.', { name: routine.name }),
        confirmText: t('Delete'),
        danger: true
      });
      if (!ok) return;
      await db.remove('routines', routine.id);
      ui.toast(t('Routine deleted'));
      await render({ keepScroll: true });
    },

    'save-routine': async function () {
      var d = state.draft;
      if (!d) return;
      var name = (d.name || '').trim();
      if (!name) {
        ui.toast(t('Give the routine a name.'), 'error');
        var field = document.getElementById('r-name');
        if (field) field.focus();
        return;
      }
      if (!d.items.length) {
        ui.toast(t('Add at least one exercise.'), 'error');
        return;
      }
      var now = Date.now();
      await db.put('routines', {
        id: d.id,
        name: name,
        createdAt: d.createdAt || now,
        updatedAt: now,
        items: d.items.map(L.cleanRoutineItem)
      });
      setDraft(null);
      ui.toast(t('Routine saved'));
      navigate('#/routines');
    },

    'add-routine-exercise': async function () {
      var exercise = await pickExercise();
      if (!exercise || !state.draft) return;
      state.draft.items.push(L.newRoutineItem(exercise.id));
      await render({ keepScroll: true });
    },

    'move-item-up': function (el) {
      L.moveItem(state.draft.items, parseInt(el.getAttribute('data-index'), 10), -1);
      return render({ keepScroll: true });
    },

    'move-item-down': function (el) {
      L.moveItem(state.draft.items, parseInt(el.getAttribute('data-index'), 10), 1);
      return render({ keepScroll: true });
    },

    'remove-item': function (el) {
      state.draft.items.splice(parseInt(el.getAttribute('data-index'), 10), 1);
      return render({ keepScroll: true });
    },

    /* ejercicios */
    'new-exercise': async function () {
      var exercise = await exerciseDialog(null);
      if (!exercise) return;
      ui.toast(t('Exercise saved'));
      await render({ keepScroll: true });
    },

    'edit-exercise': async function (el) {
      var existing = await db.get('exercises', el.getAttribute('data-id'));
      if (!existing) return render();
      var exercise = await exerciseDialog(existing);
      if (!exercise) return;
      ui.toast(t('Exercise saved'));
      await render({ keepScroll: true });
    },

    'delete-exercise': async function (el) {
      var id = el.getAttribute('data-id');
      var data = await Promise.all([db.get('exercises', id), db.getAll('routines')]);
      var exercise = data[0];
      if (!exercise) return render();
      var used = data[1].filter(function (r) {
        return r.items.some(function (it) { return it.exerciseId === id; });
      }).length;
      var extra = used ? ' ' + t('It will be removed from {routines}.', { routines: t('{n} routines', { n: used }) }) : '';
      var ok = await ui.confirm({
        title: t('Delete exercise?'),
        message: t('Exercise “{name}” will be deleted.', { name: exercise.name }) + extra + ' ' + t('Your workout history is kept.'),
        confirmText: t('Delete'),
        danger: true
      });
      if (!ok) return;
      await db.deleteExercise(id);
      invalidateThumbs();
      ui.toast(t('Exercise deleted'));
      await render({ keepScroll: true });
    },

    'view-photos': async function (el) {
      var list = await db.getImagesFor(el.getAttribute('data-id'));
      if (!list.length) return;
      var index = parseInt(el.getAttribute('data-index') || '0', 10);
      var bucket = [];
      await ui.openDialog(views.photoViewer(el.getAttribute('data-name'), list.map(function (i) { return i.id; })), function (dlg, close) {
        var images = dlg.querySelectorAll('img[data-full]');
        for (var i = 0; i < images.length; i++) images[i].src = imgs.url(list[i].blob, bucket);
        dlg.addEventListener('click', function (e) {
          if (e.target.closest('[data-close]')) close(null);
        });
        if (images[index]) images[index].scrollIntoView({ block: 'nearest', inline: 'center' });
      });
      imgs.revoke(bucket);
    },

    /* entrenamiento activo */
    'toggle-set': function (el) {
      var s = state.session;
      if (!s) return;
      var set = s.exercises[parseInt(el.getAttribute('data-ei'), 10)].sets[parseInt(el.getAttribute('data-si'), 10)];
      set.done = !set.done;
      if (set.done) timer.start(); // un único contador: marcar otra serie lo reinicia
      el.setAttribute('aria-pressed', set.done ? 'true' : 'false');
      el.closest('.set').classList.toggle('done', set.done);
      el.classList.toggle('pop', set.done);
      updateProgress();
      scheduleSave();
    },

    'add-set': function (el) {
      if (!state.session) return;
      var ex = state.session.exercises[parseInt(el.getAttribute('data-ei'), 10)];
      var last = ex.sets[ex.sets.length - 1];
      ex.sets.push({
        weight: last ? last.weight : null,
        reps: last ? last.reps : null,
        done: false
      });
      scheduleSave();
      return render({ keepScroll: true });
    },

    'remove-set': function (el) {
      if (!state.session) return;
      var ex = state.session.exercises[parseInt(el.getAttribute('data-ei'), 10)];
      ex.sets.splice(parseInt(el.getAttribute('data-si'), 10), 1);
      scheduleSave();
      return render({ keepScroll: true });
    },

    'remove-ex': async function (el) {
      if (!state.session) return;
      var index = parseInt(el.getAttribute('data-ei'), 10);
      var ex = state.session.exercises[index];
      var ok = await ui.confirm({
        title: t('Remove exercise?'),
        message: t('“{name}” will be removed from this session along with its sets.', { name: ex.name }),
        confirmText: t('Remove'),
        danger: true
      });
      if (!ok || !state.session) return;
      state.session.exercises.splice(index, 1);
      scheduleSave();
      await render({ keepScroll: true });
    },

    'add-session-exercise': async function () {
      var exercise = await pickExercise();
      if (!exercise || !state.session) return;
      state.session.exercises.push(L.buildSessionExercise(exercise, state.prev[exercise.id], null));
      scheduleSave();
      await render({ keepScroll: true });
    },

    'finish-session': async function () {
      await flushSession();
      var session = state.session;
      if (!session) return;
      var c = L.countSets(session);

      if (c.done === 0) {
        var discard = await ui.confirm({
          title: t('You have not completed any set'),
          message: t('If you finish now nothing will be saved. Do you want to discard this workout?'),
          confirmText: t('Discard workout'),
          danger: true
        });
        if (discard) await discardSession(session);
        return;
      }

      if (c.done < c.total) {
        var ok = await ui.confirm({
          title: t('Finish workout?'),
          message: t('Unmarked sets: {unmarked}. Completed sets that will be saved: {done}.', { unmarked: c.total - c.done, done: c.done }),
          confirmText: t('Finish and save')
        });
        if (!ok) return;
      }

      var cleaned = L.finalizeSession(session);
      dropSessionState();
      var saved;
      try {
        saved = await db.finishSession(cleaned);
      } catch (err) {
        await render({ keepScroll: true });
        throw err;
      }
      ui.toast(t('Workout saved'));
      navigate('#/history/' + saved.id);
    },

    'cancel-session': async function () {
      var session = state.session;
      if (!session) return;
      var ok = await ui.confirm({
        title: t('Cancel workout?'),
        message: t('Everything recorded in this session will be lost.'),
        confirmText: t('Cancel workout'),
        danger: true
      });
      if (ok) await discardSession(session);
    },

    /* peso corporal y medidas */
    'new-body': async function () {
      var entry = await bodyDialog(null);
      if (!entry) return;
      ui.toast(t('Entry saved'));
      await render({ keepScroll: true });
    },

    'edit-body': async function (el) {
      var existing = await db.get('body', el.getAttribute('data-id'));
      if (!existing) return render();
      var entry = await bodyDialog(existing);
      if (!entry) return;
      ui.toast(t('Entry saved'));
      await render({ keepScroll: true });
    },

    'delete-body': async function (el) {
      var ok = await ui.confirm({
        title: t('Delete entry?'),
        message: t('This body entry will be deleted. This cannot be undone.'),
        confirmText: t('Delete'),
        danger: true
      });
      if (!ok) return;
      await db.remove('body', el.getAttribute('data-id'));
      ui.toast(t('Entry deleted'));
      await render({ keepScroll: true });
    },

    /* historial */
    'delete-session': async function (el) {
      var id = el.getAttribute('data-id');
      var ok = await ui.confirm({
        title: t('Delete session?'),
        message: t('This workout will be deleted from the history. This cannot be undone.'),
        confirmText: t('Delete'),
        danger: true
      });
      if (!ok) return;
      await db.remove('sessions', id);
      ui.toast(t('Session deleted'));
      navigate('#/history');
    },

    /* calculadora de discos */
    'plates-adjust': function (el) {
      var base = state.plates.target === null ? 0 : state.plates.target;
      var next = PL.round2(base + parseFloat(el.getAttribute('data-delta')));
      setPlatesField('p-target', 'target', Math.max(0, Math.min(PL.spec(L.unit()).maxTarget, next)));
    },
    'plates-use': function (el) { setPlatesField('p-target', 'target', parseFloat(el.getAttribute('data-v'))); },
    'plates-bar-set': function (el) { setPlatesField('p-bar', 'bar', parseFloat(el.getAttribute('data-v'))); },
    'plates-toggle': function (el) {
      var p = state.plates.plates[parseInt(el.getAttribute('data-i'), 10)];
      if (!p) return;
      p.on = !p.on;
      refreshPlatesList();
    },
    'plates-add': function () {
      if (state.plates.plates.length >= PL.MAX_PLATES) {
        ui.toast(t('Maximum {n} plate types.', { n: PL.MAX_PLATES }), 'error');
        return;
      }
      state.plates.plates.push({ w: null, count: 10, on: true });
      refreshPlatesList();
      var inputs = document.querySelectorAll('#plates-list [data-field="plates-w"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    },
    'plates-remove': function (el) {
      state.plates.plates.splice(parseInt(el.getAttribute('data-i'), 10), 1);
      refreshPlatesList();
    },
    'plates-reset': async function () {
      var ok = await ui.confirm({
        title: t('Reset plates?'),
        message: t('The default plates and quantities are restored. The target weight and the bar do not change.'),
        confirmText: t('Reset')
      });
      if (!ok) return;
      state.plates.plates = PL.defaults(L.unit()).plates;
      refreshPlatesList();
    },

    /* ajustes */
    'export-backup': async function () {
      ui.toast(t('Preparing backup…'));
      var result = await backup.exportToFile();
      var size = (result.size / 1048576).toLocaleString(I18N.locale(), { maximumFractionDigits: 1 });
      if (result.mode === 'cancelled') ui.toast(t('Export cancelled. Nothing was saved.'));
      else if (result.mode === 'shared') ui.toast(t('Backup ready ({size} MB): {file}', { size: size, file: result.filename }));
      else ui.toast(t('Backup exported ({size} MB): {file}', { size: size, file: result.filename }));
    },

    /* debe abrir el selector dentro del propio toque (sin await antes) */
    'import-backup': function () {
      var input = document.getElementById('backup-file');
      if (input) input.click();
    },

    'delete-all': async function () {
      var first = await ui.confirm({
        title: t('Delete all data?'),
        message: t('Routines, exercises, photos and history will be deleted from this device. This cannot be undone.'),
        confirmText: t('Continue'),
        danger: true
      });
      if (!first) return;
      var second = await ui.confirm({
        title: t('Last confirmation'),
        message: t('You are about to delete all of n0gym from this device. Are you sure?'),
        confirmText: t('Delete everything'),
        danger: true
      });
      if (!second) return;
      dropSessionState();
      setDraft(null);
      await db.clearAll();
      invalidateThumbs();
      ui.toast(t('Data deleted'));
      await render();
    }
  };

  /* Acciones que no deben ejecutarse dos veces seguidas por un doble toque. */
  var GUARDED = {
    'add-set': true,
    'remove-set': true,
    'add-session-exercise': true,
    'add-routine-exercise': true,
    'new-body': true,
    'edit-body': true,
    'delete-body': true,
    'start-routine': true,
    'start-free': true,
    'save-routine': true,
    'finish-session': true,
    'cancel-session': true,
    'delete-session': true,
    'delete-all': true,
    'export-backup': true
  };

  /* ---------- eventos ---------- */

  document.addEventListener('click', async function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var name = el.getAttribute('data-action');
    var handler = actions[name];
    if (!handler) return;
    e.preventDefault();

    var guarded = GUARDED[name] === true;
    if (guarded) {
      if (busy) return;
      busy = true;
    }
    try {
      await handler(el);
    } catch (err) {
      fail(err);
    } finally {
      if (guarded) busy = false;
    }
  });

  /* Los campos actualizan el estado en memoria sin repintar (no se pierde el foco). */
  document.addEventListener('input', function (e) {
    var target = e.target;
    var field = target.getAttribute && target.getAttribute('data-field');
    if (!field) return;
    var value = target.value;

    if (field === 'routine-name') {
      if (state.draft) state.draft.name = value;
    } else if (field === 'item-sets' || field === 'item-reps' || field === 'item-weight') {
      var item = state.draft && state.draft.items[parseInt(target.getAttribute('data-index'), 10)];
      if (item) item[field.slice(5)] = field === 'item-weight' ? L.fromUnit(L.toNumber(value)) : L.toNumber(value);
    } else if (field === 'set-weight' || field === 'set-reps') {
      var ex = state.session && state.session.exercises[parseInt(target.getAttribute('data-ei'), 10)];
      var set = ex && ex.sets[parseInt(target.getAttribute('data-si'), 10)];
      if (!set) return;
      if (field === 'set-weight') set.weight = L.fromUnit(L.toNumber(value));
      else set.reps = L.toInt(value);
      scheduleSave();
    } else if (field === 'plates-target' || field === 'plates-bar') {
      if (!state.plates) return;
      state.plates[field === 'plates-target' ? 'target' : 'bar'] = L.toNumber(value);
      refreshPlates();
    } else if (field === 'plates-w' || field === 'plates-n') {
      var plate = state.plates && state.plates.plates[parseInt(target.getAttribute('data-i'), 10)];
      if (!plate) return;
      if (field === 'plates-w') plate.w = L.toNumber(value);
      else plate.count = L.toInt(value);
      refreshPlates();
    } else if (field === 'session-note') {
      if (state.session) {
        state.session.note = value;
        scheduleSave();
      }
    }
  });

  document.addEventListener('change', async function (e) {
    var input = e.target;
    if (input && input.id === 'lang-select') {
      await flushSession();   // el idioma se aplica recargando: antes se guarda el entrenamiento en curso
      I18N.set(input.value);
      return;
    }
    if (input && input.id === 'unit-select') {
      L.setUnit(input.value);
      ui.toast(t('Units changed. Your data has not changed.'));
      return;
    }
    if (input && input.id === 'sound-toggle') {
      timer.setSound(input.checked);
      return;
    }
    if (!input || input.id !== 'backup-file') return;
    var file = input.files && input.files[0];
    input.value = '';
    if (!file || busy) return;
    busy = true;
    try {
      await importBackup(file);
    } catch (err) {
      fail(err);
    } finally {
      busy = false;
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushSession();
  });
  window.addEventListener('pagehide', function () { flushSession(); });

  /* Si se sale de una rutina con cambios sin guardar (pestaña, botón atrás, Cancelar...),
   * se vuelve a la rutina y se pregunta. El cambio de hash no se puede cancelar, así que se
   * deshace con replaceState (no repinta) y, si se confirma, se navega de nuevo. */
  var currentHash = location.hash;
  var asking = false;
  window.addEventListener('hashchange', async function () {
    var target = location.hash;
    if (asking) return;
    if (draftDirty() && target !== '#/routine/' + encodeURIComponent(state.draft.id) && target !== '#/routine/' + state.draft.id) {
      asking = true;
      history.replaceState(null, '', currentHash || location.pathname + location.search);
      var leave = await ui.confirm({
        title: t('Discard changes?'),
        message: t('The routine has unsaved changes. If you leave now, they will be lost.'),
        confirmText: t('Discard changes'),
        danger: true
      });
      asking = false;
      if (!leave) return;
      setDraft(null);
      location.hash = target;
      return;
    }
    currentHash = target;
    render();
  });
  window.addEventListener('beforeunload', function (e) {
    if (!draftDirty()) return;
    e.preventDefault();
    e.returnValue = '';
  });
  window.addEventListener('unhandledrejection', function (e) { fail(e.reason); });

  /* ---------- arranque ---------- */

  /* ---------- avisos de versión nueva ---------- */

  async function reloadApp() {
    await flushSession();
    location.reload();
  }

  /* Service worker: solo en contexto seguro (HTTPS o localhost). Ruta relativa: vale bajo /n0gym/.
   * Cuando se activa una versión nueva del service worker con la app abierta, se avisa para
   * recargar (la página abierta sigue con los archivos con los que arrancó). */
  function registerWorker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    // En la app Android (Capacitor) los archivos ya van dentro del APK: no hace falta caché offline.
    if (Forge.native.isNative()) return;
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; } // primera instalación: no hay nada que recargar
      ui.notice(t('A new version of n0gym is available.'), [
        { label: t('Reload'), primary: true, run: reloadApp },
        { label: t('Later') }
      ]);
    });
    window.addEventListener('load', function () {
      /* updateViaCache 'none': al buscar versión nueva, ni sw.js ni config.js salen de la caché HTTP */
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        var lastCheck = Date.now();
        /* una PWA puede quedarse abierta días: al volver a ella, busca versión nueva (como mucho cada hora) */
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible' && Date.now() - lastCheck > 3600000) {
            lastCheck = Date.now();
            reg.update().catch(function () { /* sin conexión */ });
          }
        });
      }).catch(function (err) {
        console.warn('Could not register the service worker:', err);
      });
    });
  }

  /* APK: los archivos web van dentro de la app, así que no se actualiza con la web.
   * Al arrancar (como mucho una vez al día) se consulta la última release de GitHub y,
   * si es más nueva que Forge.config.version, se ofrece descargar el .apk.
   * Estado propio del dispositivo (no entra en las copias): localStorage "n0gym-update". */
  var UPDATE_KEY = 'n0gym-update';
  var RELEASES_URL = 'https://api.github.com/repos/n0shell/n0gym/releases/latest';
  var DAY_MS = 86400000;

  function versionParts(v) {
    return String(v || '').replace(/^[^0-9]*/, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
  }

  function isNewer(candidate, current) {
    var a = versionParts(candidate);
    var b = versionParts(current);
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return false;
  }

  function readUpdateInfo() {
    try { return JSON.parse(localStorage.getItem(UPDATE_KEY) || 'null') || {}; } catch (e) { return {}; }
  }
  function writeUpdateInfo(info) {
    try { localStorage.setItem(UPDATE_KEY, JSON.stringify(info)); } catch (e) { /* no es crítico */ }
  }

  function offerUpdate(info) {
    var latest = info.latest;
    if (!latest || !isNewer(latest.tag, Forge.config.version) || info.ignored === latest.tag) return;
    ui.notice(t('New version {version} available.', { version: latest.tag.replace(/^v/i, '') }), [
      { label: t('Download'), primary: true, href: latest.url },
      {
        label: t('Ignore this version'),
        run: function () {
          var current = readUpdateInfo();
          current.ignored = latest.tag;
          writeUpdateInfo(current);
        }
      }
    ]);
  }

  async function checkApkUpdate() {
    if (!Forge.native.isNative() || navigator.onLine === false || !window.fetch) return;
    var info = readUpdateInfo();
    if (info.checked && Date.now() - info.checked < DAY_MS) { offerUpdate(info); return; }
    try {
      var ctrl = window.AbortController ? new AbortController() : null;
      var timeout = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
      var res = await fetch(RELEASES_URL, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      clearTimeout(timeout);
      info.checked = Date.now(); // también si falla: no se insiste más de una vez al día
      if (res.ok) {
        var rel = await res.json();
        var assets = Array.isArray(rel.assets) ? rel.assets : [];
        var apk = assets.filter(function (a) { return a.name === 'n0gym.apk'; })[0] ||
          assets.filter(function (a) { return /\.apk$/i.test(a.name || ''); })[0];
        if (rel.tag_name && apk && /^https:\/\/github\.com\//.test(apk.browser_download_url || '')) {
          info.latest = { tag: String(rel.tag_name), url: apk.browser_download_url };
        }
      }
      writeUpdateInfo(info);
      offerUpdate(info);
    } catch (e) { /* sin conexión o GitHub no responde: en silencio */ }
  }

  async function init() {
    await I18N.init();
    registerWorker();
    try {
      await db.open();
    } catch (err) {
      console.error(err);
      main.innerHTML = views.fatal(db.errorMessage(err));
      return;
    }
    timer.init();
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(function () { /* no es crítico */ });
    }
    await render();
    checkApkUpdate();
  }

  init();
})();
