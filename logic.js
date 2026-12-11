/* n0gym - logic.js
 * Lógica de la aplicación: funciones puras, sin DOM ni almacenamiento.
 */
(function (global) {
  'use strict';

  var Forge = (global.Forge = global.Forge || {});
  var t = Forge.i18n.t;

  /* ---------- utilidades ---------- */

  function uid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /* Convierte texto de un input en número >= 0, o null si está vacío o es inválido. */
  function toNumber(value) {
    if (value === null || value === undefined) return null;
    var n = parseFloat(String(value).trim().replace(',', '.'));
    return isFinite(n) && n >= 0 ? n : null;
  }

  function toInt(value) {
    var n = toNumber(value);
    return n === null ? null : Math.round(n);
  }

  function clampInt(value, min, max, fallback) {
    var n = toInt(value);
    if (n === null) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  /* Nombre de una sesión para mostrar: los entrenamientos libres se muestran en el idioma actual. */
  function sessionName(session) {
    return session.routineId ? session.routineName : t('Free workout');
  }

  function byFinishedDesc(a, b) {
    return b.finishedAt - a.finishedAt;
  }

  function moveItem(list, index, direction) {
    var target = index + direction;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) return;
    var tmp = list[index];
    list[index] = list[target];
    list[target] = tmp;
  }

  /* ---------- unidades ----------
   * Los pesos se guardan SIEMPRE en kg y las medidas en cm. La preferencia "n0gym.unit"
   * ('kg' o 'lb', entra en las copias) solo cambia cómo se muestran y se escriben:
   * con 'lb' los pesos van en libras y las medidas en pulgadas. */

  var UNIT_KEY = 'n0gym.unit';
  var KG_PER_LB = 0.45359237;
  var CM_PER_IN = 2.54;

  function unit() {
    try { return global.localStorage.getItem(UNIT_KEY) === 'lb' ? 'lb' : 'kg'; } catch (e) { return 'kg'; }
  }

  function setUnit(u) {
    try { global.localStorage.setItem(UNIT_KEY, u === 'lb' ? 'lb' : 'kg'); } catch (e) { /* no es crítico */ }
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  /* kg -> unidad elegida (sin redondear) y al revés. null se conserva. */
  function toUnit(kg) {
    if (kg === null || kg === undefined) return null;
    return unit() === 'lb' ? kg / KG_PER_LB : kg;
  }
  function fromUnit(value) {
    if (value === null || value === undefined) return null;
    return unit() === 'lb' ? value * KG_PER_LB : value;
  }
  /* Valor para un campo de texto: en la unidad elegida y con 2 decimales como mucho. */
  function inputWeight(kg) {
    var v = toUnit(kg);
    return v === null ? null : round2(v);
  }
  function weightLabel() { return t(unit()); }

  function lengthUnit() { return unit() === 'lb' ? 'in' : 'cm'; }
  function toLength(cm) {
    if (cm === null || cm === undefined) return null;
    return unit() === 'lb' ? cm / CM_PER_IN : cm;
  }
  function fromLength(value) {
    if (value === null || value === undefined) return null;
    return unit() === 'lb' ? value * CM_PER_IN : value;
  }
  function inputLength(cm) {
    var v = toLength(cm);
    return v === null ? null : Math.round(v * 10) / 10;
  }
  function lengthLabel() { return t(lengthUnit()); }

  /* ---------- formato ---------- */

  function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function fmtDay(ts) {
    return capitalize(new Date(ts).toLocaleDateString(Forge.i18n.locale(), { weekday: 'long', day: 'numeric', month: 'long' }));
  }

  function fmtShortDate(ts) {
    return new Date(ts).toLocaleDateString(Forge.i18n.locale(), { day: 'numeric', month: 'short' });
  }

  function fmtTime(ts) {
    return new Date(ts).toLocaleTimeString(Forge.i18n.locale(), { hour: '2-digit', minute: '2-digit' });
  }

  function dayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function fmtDuration(ms) {
    var minutes = Math.max(1, Math.round(ms / 60000));
    if (minutes < 60) return t('{n} min', { n: minutes });
    return t('{h} h {m} min', { h: Math.floor(minutes / 60), m: minutes % 60 });
  }

  function fmtNum(n) {
    if (n === null || n === undefined) return '–';
    try {
      return new Intl.NumberFormat(Forge.i18n.locale(), { maximumFractionDigits: 2 }).format(Math.round(n * 100) / 100);
    } catch (e) {
      return String(Math.round(n * 100) / 100);
    }
  }

  /* Peso guardado en kg, mostrado en la unidad elegida: «100 kg» o «220,46 lb». */
  function fmtWeight(kg) {
    return fmtNum(toUnit(kg)) + ' ' + weightLabel();
  }

  function fmtSet(set) {
    var hasWeight = set.weight !== null && set.weight !== undefined;
    var hasReps = set.reps !== null && set.reps !== undefined;
    if (hasWeight && hasReps) return fmtWeight(set.weight) + ' × ' + set.reps;
    if (hasWeight) return fmtWeight(set.weight);
    if (hasReps) return t('{n} reps', { n: set.reps });
    return t('No data');
  }

  /* ---------- rutinas ---------- */

  function newRoutine() {
    var now = Date.now();
    return { id: uid(), name: '', items: [], createdAt: now, updatedAt: now };
  }

  function newRoutineItem(exerciseId) {
    return { exerciseId: exerciseId, sets: 3, reps: 10, weight: null };
  }

  /* Normaliza lo que el usuario ha escrito antes de guardar. */
  function cleanRoutineItem(item) {
    return {
      exerciseId: item.exerciseId,
      sets: clampInt(item.sets, 1, 20, 3),
      reps: clampInt(item.reps, 1, 999, 10),
      weight: toNumber(item.weight)
    };
  }

  function duplicateRoutine(routine) {
    var now = Date.now();
    var copy = clone(routine);
    copy.id = uid();
    copy.name = t('{name} (copy)', { name: routine.name });
    copy.createdAt = now;
    copy.updatedAt = now;
    return copy;
  }

  /* ---------- sesiones ---------- */

  /* Último resultado de cada ejercicio: { [exerciseId]: { sets, date } } */
  function lastSetsByExercise(doneSessions) {
    var sorted = doneSessions.slice().sort(function (a, b) { return a.finishedAt - b.finishedAt; });
    var map = {};
    sorted.forEach(function (session) {
      session.exercises.forEach(function (ex) {
        if (ex.sets.length) map[ex.exerciseId] = { sets: ex.sets, date: session.finishedAt };
      });
    });
    return map;
  }

  /* Ejercicio dentro de una sesión. `target` es el objetivo de la rutina (o null si se añade en la sesión).
   * Cada serie se rellena con el resultado anterior si existe; si no, con el objetivo. */
  function buildSessionExercise(exercise, prev, target) {
    var count = target ? target.sets : prev ? prev.sets.length : 3;
    var sets = [];
    for (var i = 0; i < count; i++) {
      var p = prev && prev.sets[i];
      sets.push({
        weight: p ? p.weight : target ? target.weight : null,
        reps: p ? p.reps : target ? target.reps : null,
        done: false
      });
    }
    return {
      exerciseId: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle || '',
      notes: exercise.notes || '',
      sets: sets
    };
  }

  function buildSession(routine, exercisesById, prevMap) {
    var exercises = [];
    if (routine) {
      routine.items.forEach(function (item) {
        var exercise = exercisesById[item.exerciseId];
        if (exercise) exercises.push(buildSessionExercise(exercise, prevMap[exercise.id], item));
      });
    }
    return {
      id: uid(),
      routineId: routine ? routine.id : null,
      routineName: routine ? routine.name : t('Free workout'),
      status: 'active',
      startedAt: Date.now(),
      finishedAt: null,
      note: '',
      exercises: exercises
    };
  }

  function countSets(session) {
    var total = 0;
    var done = 0;
    session.exercises.forEach(function (ex) {
      ex.sets.forEach(function (set) {
        total++;
        if (set.done) done++;
      });
    });
    return { total: total, done: done };
  }

  /* Al finalizar solo se guardan las series completadas. */
  function finalizeSession(session) {
    var exercises = session.exercises
      .map(function (ex) {
        return Object.assign({}, ex, {
          sets: ex.sets
            .filter(function (s) { return s.done; })
            .map(function (s) { return { weight: s.weight, reps: s.reps, done: true }; })
        });
      })
      .filter(function (ex) { return ex.sets.length > 0; });
    return Object.assign({}, session, { exercises: exercises, note: (session.note || '').trim() });
  }

  function sessionStats(session) {
    var sets = 0;
    var volume = 0;
    session.exercises.forEach(function (ex) {
      ex.sets.forEach(function (s) {
        sets++;
        if (s.weight && s.reps) volume += s.weight * s.reps;
      });
    });
    var end = session.finishedAt || Date.now();
    return {
      exercises: session.exercises.length,
      sets: sets,
      volume: Math.round(volume),
      durationMs: end - session.startedAt
    };
  }

  /* Lunes 00:00 de la semana de ts (hora local). */
  function weekStart(ts) {
    var d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }

  /* Resumen para Inicio: racha de semanas, sesiones del mes y volumen de la semana. */
  function homeStats(doneSessions, now) {
    now = now || Date.now();
    var thisWeek = weekStart(now);
    var month = new Date(now);
    var monthStart = new Date(month.getFullYear(), month.getMonth(), 1).getTime();
    var weeks = {};
    var monthCount = 0;
    var weekVolume = 0;
    doneSessions.forEach(function (s) {
      var ts = s.finishedAt || s.startedAt;
      weeks[weekStart(ts)] = true;
      if (ts >= monthStart) monthCount++;
      if (ts >= thisWeek) weekVolume += sessionStats(s).volume;
    });
    // La semana actual cuenta si ya hay sesión; si no, la racha sigue viva desde la anterior.
    var streak = 0;
    var cursor = weeks[thisWeek] ? thisWeek : weekStart(thisWeek - 1);
    while (weeks[cursor]) {
      streak++;
      cursor = weekStart(cursor - 1);
    }
    return { streak: streak, month: monthCount, weekVolume: weekVolume };
  }

  /* La rutina que hace más tiempo que no se entrena (o nunca). */
  function nextRoutine(routines, doneSessions) {
    if (!routines.length) return null;
    var last = {};
    doneSessions.forEach(function (s) {
      if (s.routineId && (!last[s.routineId] || s.finishedAt > last[s.routineId])) last[s.routineId] = s.finishedAt;
    });
    return routines.slice().sort(function (a, b) { return (last[a.id] || 0) - (last[b.id] || 0); })[0];
  }

  /* Historial de un ejercicio: sesiones (más recientes primero) donde aparece. */
  function exerciseHistory(doneSessions, exerciseId) {
    return doneSessions
      .slice()
      .sort(byFinishedDesc)
      .map(function (session) {
        var matches = session.exercises.filter(function (ex) { return ex.exerciseId === exerciseId; });
        var sets = [];
        matches.forEach(function (ex) { sets = sets.concat(ex.sets); });
        return { session: session, name: matches.length ? matches[0].name : '', sets: sets };
      })
      .filter(function (entry) { return entry.sets.length > 0; });
  }

  /* 1RM estimado (Epley). */
  function estimate1rm(weight, reps) {
    if (!weight || !reps) return 0;
    return reps === 1 ? weight : weight * (1 + reps / 30);
  }

  var RECORD_TYPES = ['weight', 'e1rm', 'volume', 'reps'];

  /* Progreso de un ejercicio a partir de exerciseHistory(). Para cada sesión (en orden
   * cronológico): peso máximo, 1RM estimado, volumen (kg × reps) y repeticiones máximas
   * en una serie. Una sesión es récord de un tipo si supera a TODAS las anteriores
   * (la primera sesión no cuenta: no hay nada que batir).
   *   points: [{ ts, sessionId, weight, e1rm, volume, reps }]
   *   prs:    { sessionId: ['weight', 'e1rm', ...] }
   *   best:   { weight, e1rm, volume, reps } */
  function exerciseProgress(entries) {
    var points = [];
    var prs = {};
    var best = { weight: 0, e1rm: 0, volume: 0, reps: 0 };
    entries.slice().reverse().forEach(function (entry, index) {
      var pt = { ts: entry.session.finishedAt, sessionId: entry.session.id, weight: 0, e1rm: 0, volume: 0, reps: 0 };
      entry.sets.forEach(function (s) {
        var w = toNumber(s.weight) || 0;
        var r = toInt(s.reps) || 0;
        if (w > pt.weight) pt.weight = w;
        if (r > pt.reps) pt.reps = r;
        pt.e1rm = Math.max(pt.e1rm, estimate1rm(w, r));
        pt.volume += w * r;
      });
      pt.e1rm = Math.round(pt.e1rm * 10) / 10;
      if (!pt.weight && !pt.reps) return;
      var beaten = [];
      RECORD_TYPES.forEach(function (type) {
        if (pt[type] > best[type]) {
          if (index > 0 && best[type] > 0) beaten.push(type);
          best[type] = pt[type];
        }
      });
      if (beaten.length) prs[entry.session.id] = beaten;
      points.push(pt);
    });
    return { points: points, prs: prs, best: best };
  }

  /* Récords batidos en una sesión: { exerciseId: ['weight', ...] } */
  function sessionRecords(session, doneSessions) {
    var out = {};
    session.exercises.forEach(function (ex) {
      if (out[ex.exerciseId]) return;
      var p = exerciseProgress(exerciseHistory(doneSessions, ex.exerciseId));
      if (p.prs[session.id]) out[ex.exerciseId] = p.prs[session.id];
    });
    return out;
  }

  /* ---------- peso corporal y medidas ----------
   * Registro: { id, date (ms), weight (kg), fat (%), waist, chest, arms, thighs, hips (cm), note } */

  var BODY_FIELDS = ['weight', 'fat', 'waist', 'chest', 'arms', 'thighs', 'hips'];

  function byDateDesc(a, b) { return b.date - a.date || b.createdAt - a.createdAt; }

  /* Último valor de cada campo y diferencia con el valor anterior de ese mismo campo. */
  function bodyLatest(entries) {
    var sorted = entries.slice().sort(byDateDesc);
    var out = {};
    BODY_FIELDS.forEach(function (field) {
      var found = [];
      for (var i = 0; i < sorted.length && found.length < 2; i++) {
        var v = sorted[i][field];
        if (v !== null && v !== undefined) found.push({ v: v, date: sorted[i].date });
      }
      if (found.length) out[field] = { value: found[0].v, date: found[0].date, diff: found.length > 1 ? found[0].v - found[1].v : null };
    });
    return out;
  }

  /* Fecha local "YYYY-MM-DD" <-> marca de tiempo a mediodía (evita saltos por zona horaria). */
  function dateInput(ts) {
    var d = new Date(ts);
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function parseDateInput(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0, 0);
    return isNaN(d.getTime()) ? null : d.getTime();
  }

  Forge.logic = {
    exerciseProgress: exerciseProgress,
    sessionRecords: sessionRecords,
    estimate1rm: estimate1rm,
    RECORD_TYPES: RECORD_TYPES,
    BODY_FIELDS: BODY_FIELDS,
    bodyLatest: bodyLatest,
    byDateDesc: byDateDesc,
    dateInput: dateInput,
    parseDateInput: parseDateInput,
    unit: unit,
    setUnit: setUnit,
    toUnit: toUnit,
    fromUnit: fromUnit,
    inputWeight: inputWeight,
    weightLabel: weightLabel,
    fmtWeight: fmtWeight,
    lengthUnit: lengthUnit,
    toLength: toLength,
    fromLength: fromLength,
    inputLength: inputLength,
    lengthLabel: lengthLabel,
    uid: uid,
    clone: clone,
    toNumber: toNumber,
    toInt: toInt,
    plural: plural,
    sessionName: sessionName,
    byFinishedDesc: byFinishedDesc,
    moveItem: moveItem,
    fmtDay: fmtDay,
    fmtShortDate: fmtShortDate,
    fmtTime: fmtTime,
    dayKey: dayKey,
    fmtDuration: fmtDuration,
    fmtNum: fmtNum,
    fmtSet: fmtSet,
    newRoutine: newRoutine,
    newRoutineItem: newRoutineItem,
    cleanRoutineItem: cleanRoutineItem,
    duplicateRoutine: duplicateRoutine,
    lastSetsByExercise: lastSetsByExercise,
    buildSessionExercise: buildSessionExercise,
    buildSession: buildSession,
    countSets: countSets,
    finalizeSession: finalizeSession,
    sessionStats: sessionStats,
    homeStats: homeStats,
    nextRoutine: nextRoutine,
    exerciseHistory: exerciseHistory
  };
})(window);
