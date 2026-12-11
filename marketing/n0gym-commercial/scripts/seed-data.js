// Demo dataset injected into the browser's IndexedDB via the app's own Forge.db.replaceAll.
// It never touches the application source code. Generates ~10 weeks of plausible training history.
module.exports = function buildSeed(now) {
  const DAY = 86400000;
  const ex = [
    ['ex-bench', 'Press banca', 'Pecho'],
    ['ex-squat', 'Sentadilla', 'Piernas'],
    ['ex-dead', 'Peso muerto', 'Espalda'],
    ['ex-ohp', 'Press militar', 'Hombros'],
    ['ex-row', 'Remo con barra', 'Espalda'],
    ['ex-pull', 'Dominadas', 'Espalda'],
    ['ex-curl', 'Curl de bíceps', 'Brazos'],
    ['ex-lunge', 'Zancadas', 'Piernas'],
  ].map(([id, name, muscle]) => ({ id, name, muscle, notes: '', createdAt: now - 80 * DAY, updatedAt: now - 80 * DAY }));
  const routines = [
    { id: 'r-push', name: 'Empuje', items: [['ex-bench', 4, 6, 80], ['ex-ohp', 3, 8, 45], ['ex-curl', 3, 12, 14]] },
    { id: 'r-legs', name: 'Pierna', items: [['ex-squat', 4, 6, 100], ['ex-lunge', 3, 10, 20]] },
    { id: 'r-pull', name: 'Tirón', items: [['ex-dead', 3, 5, 130], ['ex-row', 4, 8, 60], ['ex-pull', 3, 8, null]] },
  ].map(r => ({ id: r.id, name: r.name, createdAt: now - 80 * DAY, updatedAt: now - 80 * DAY,
    items: r.items.map(([exerciseId, sets, reps, weight]) => ({ exerciseId, sets, reps, weight })) }));
  const byId = Object.fromEntries(ex.map(e => [e.id, e]));
  const base = { 'ex-bench': 62.5, 'ex-ohp': 37.5, 'ex-curl': 10, 'ex-squat': 80, 'ex-lunge': 14, 'ex-dead': 105, 'ex-row': 50, 'ex-pull': 0 };
  const step = { 'ex-bench': 2.5, 'ex-ohp': 1.25, 'ex-curl': 0.5, 'ex-squat': 2.5, 'ex-lunge': 1, 'ex-dead': 3.75, 'ex-row': 1.25, 'ex-pull': 0 };
  const sessions = [];
  let n = 0;
  for (let d = 70; d >= 1; d--) {
    const dow = new Date(now - d * DAY).getDay();
    if (![1, 3, 5].includes(dow)) continue; // Lunes, miércoles, viernes
    const r = routines[n % 3];
    const k = Math.floor(n / 3);
    const start = now - d * DAY + 18 * 3600000 - ((now - d * DAY) % DAY);
    sessions.push({
      id: 's-' + n, routineId: r.id, routineName: r.name, status: 'done', note: '',
      startedAt: start, finishedAt: start + (52 + (n % 4) * 6) * 60000,
      exercises: r.items.map(it => {
        const w = base[it.exerciseId] ? +(base[it.exerciseId] + step[it.exerciseId] * k).toFixed(2) : null;
        return { exerciseId: it.exerciseId, name: byId[it.exerciseId].name, muscle: byId[it.exerciseId].muscle, notes: '',
          sets: Array.from({ length: it.sets }, (_, i) => ({ weight: w, reps: it.reps - (i === it.sets - 1 ? 1 : 0), done: true })) };
      }),
    });
    n++;
  }
  return { exercises: ex, routines, images: [], sessions };
};
