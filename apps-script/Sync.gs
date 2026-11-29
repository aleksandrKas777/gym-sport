function push_(changes) {
  if (!changes || typeof changes !== 'object') {
    throw new Error('Нет изменений для отправки');
  }

  initSheets_();

  var meta = readMeta_();
  var rev = Number(meta.lastRev || 0);
  var applied = [];

  Object.keys(CHANGE_KEYS).forEach(function (table) {
    var key = CHANGE_KEYS[table];
    var incoming = changes[key] || [];
    if (!incoming.length) return;

    var data = readSheet_(table);
    var byId = {};
    data.rows.forEach(function (row) {
      byId[String(row.id)] = row;
    });

    incoming.forEach(function (record) {
      if (!record || !record.id) {
        throw new Error('Запись без id в ' + key);
      }

      rev += 1;
      var normalized = normalizeRecord_(table, record);
      normalized.rev = rev;
      byId[String(record.id)] = normalized;

      applied.push({
        entity: key,
        id: String(record.id),
        rev: rev,
      });
    });

    var rows = Object.keys(byId).map(function (id) {
      return byId[id];
    });
    rows.sort(function (left, right) {
      return Number(left.rev || 0) - Number(right.rev || 0);
    });
    writeSheet_(table, rows);
  });

  setMeta_('lastRev', rev);
  return { applied: applied, lastRev: rev };
}

function pull_(sinceRev) {
  initSheets_();

  var meta = readMeta_();
  var lastRev = Number(meta.lastRev || 0);
  var changes = {
    muscleGroups: [],
    exercises: [],
    workouts: [],
    workoutExercises: [],
    sets: [],
  };

  Object.keys(CHANGE_KEYS).forEach(function (table) {
    var key = CHANGE_KEYS[table];
    var data = readSheet_(table);

    data.rows.forEach(function (row) {
      var rowRev = Number(row.rev || 0);
      if (rowRev <= sinceRev) return;
      changes[key].push(normalizeRecord_(table, row));
    });

    changes[key].sort(function (left, right) {
      return Number(left.rev || 0) - Number(right.rev || 0);
    });
  });

  return {
    changes: changes,
    lastRev: lastRev,
    hasMore: false,
  };
}
