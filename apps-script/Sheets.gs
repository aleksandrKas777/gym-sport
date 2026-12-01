function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;

  var value = PropertiesService.getScriptProperties().getProperty(
    'SPREADSHEET_ID',
  );
  var id = normalizeSpreadsheetId_(value);
  if (id) return SpreadsheetApp.openById(id);

  throw new Error(
    'Задай SPREADSHEET_ID в Script Properties — ID таблицы или полную ссылку на неё.',
  );
}

function normalizeSpreadsheetId_(value) {
  var text = String(value || '').trim();
  if (!text) return '';
  var match = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : text;
}

function getSheet_(name) {
  var spreadsheet = getSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(name);
  if (sheet) return sheet;
  return spreadsheet.insertSheet(name);
}

function initSheets_() {
  Object.keys(TABLES).forEach(function (name) {
    var sheet = getSheet_(name);
    var headers = TABLES[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      return;
    }

    var firstRow = sheet
      .getRange(1, 1, 1, headers.length)
      .getValues()[0]
      .map(String);
    if (firstRow.join('|') !== headers.join('|')) {
      throw new Error(
        'Лист "' +
          name +
          '" уже существует, но шапка не совпадает с ожидаемой. ' +
          'Выполни reset() или создай новую таблицу.',
      );
    }
  });

  var meta = readMeta_();
  if (meta.appId && meta.appId !== APP_ID) {
    throw new Error('Таблица принадлежит другому приложению: ' + meta.appId);
  }
  if (Number(meta.schemaVersion || 0) > SCHEMA_VERSION) {
    throw new Error(
      'Несовместимая версия схемы: ' +
        meta.schemaVersion +
        '. Приложение поддерживает до ' +
        SCHEMA_VERSION +
        '.',
    );
  }

  if (!meta.appId) setMeta_('appId', APP_ID);
  if (Number(meta.schemaVersion || 0) !== SCHEMA_VERSION) {
    setMeta_('schemaVersion', SCHEMA_VERSION);
  }
  if (!meta.lastRev) setMeta_('lastRev', 0);
}

function bootstrap_() {
  initSheets_();
  var meta = readMeta_();
  var counts = countRecords_();

  return {
    appId: meta.appId || null,
    schemaVersion: meta.schemaVersion
      ? Number(meta.schemaVersion)
      : null,
    initialized: meta.appId === APP_ID,
    empty:
      counts.exercises +
        counts.workouts +
        counts.workoutExercises +
        counts.sets ===
      0,
    lastRev: Number(meta.lastRev || 0),
    counts: counts,
  };
}

function init_() {
  initSheets_();
  return {
    lastRev: Number(readMeta_().lastRev || 0),
    counts: countRecords_(),
  };
}

function countRecords_() {
  return {
    exercises: countRows_('Exercises'),
    workouts: countRows_('Workouts'),
    workoutExercises: countRows_('WorkoutExercises'),
    sets: countRows_('Sets'),
  };
}

function countRows_(name) {
  var sheet = getSheet_(name);
  return Math.max(0, sheet.getLastRow() - 1);
}

function readMeta_() {
  var data = readSheet_('_meta');
  var map = {};
  data.rows.forEach(function (row) {
    map[String(row.key)] = row.value;
  });
  return map;
}

function setMeta_(key, value) {
  var data = readSheet_('_meta');
  var found = false;
  data.rows.forEach(function (row) {
    if (String(row.key) === key) {
      row.value = value;
      found = true;
    }
  });
  if (!found) data.rows.push({ key: key, value: value });
  writeSheet_('_meta', data.rows);
}

function readSheet_(name) {
  var sheet = getSheet_(name);
  var values = sheet.getDataRange().getValues();
  var headers = TABLES[name];

  if (values.length === 0) {
    return { headers: headers, rows: [] };
  }

  var actualHeaders = values[0].map(String);
  var rows = [];
  for (var index = 1; index < values.length; index += 1) {
    var raw = values[index];
    var isEmpty = raw.every(function (cell) {
      return cell === '' || cell === null;
    });
    if (isEmpty) continue;

    var row = {};
    for (var column = 0; column < headers.length; column += 1) {
      row[headers[column]] = raw[column];
    }
    rows.push(row);
  }

  return { headers: actualHeaders, rows: rows };
}

function writeSheet_(name, rows) {
  var sheet = getSheet_(name);
  var headers = TABLES[name];
  var values = [headers].concat(
    rows.map(function (row) {
      return headers.map(function (header) {
        return toCell_(row[header]);
      });
    }),
  );

  sheet.clearContents();
  sheet.getRange(1, 1, values.length, headers.length).setValues(values);
  sheet.setFrozenRows(1);
}

function toCell_(value) {
  if (value === undefined || value === null) return '';
  return value;
}

function normalizeNumber_(value) {
  if (value === '' || value === null || value === undefined) return null;
  var number = Number(value);
  return isNaN(number) ? null : number;
}

function normalizeBoolean_(value) {
  if (value === '' || value === null || value === undefined) return null;
  if (value === true || value === 'TRUE' || value === 'true') return true;
  if (value === false || value === 'FALSE' || value === 'false') return false;
  return null;
}

function normalizeString_(value) {
  if (value === '' || value === null || value === undefined) return null;
  return String(value);
}

function normalizeRecord_(name, row) {
  if (name === '_meta') {
    return { key: String(row.key), value: row.value };
  }

  var record = {};
  TABLES[name].forEach(function (header) {
    record[header] = row[header];
  });

  record.id = String(record.id);
  record.createdAt = normalizeString_(record.createdAt) || new Date().toISOString();
  record.updatedAt = normalizeString_(record.updatedAt) || record.createdAt;
  record.deletedAt = normalizeString_(record.deletedAt);
  record.rev = normalizeNumber_(record.rev) || 0;

  if (name === 'MuscleGroups') {
    record.position = normalizeNumber_(record.position) || 0;
  }

  if (name === 'Exercises') {
    record.muscleGroupId = normalizeString_(record.muscleGroupId) || '';
    record.loadType = normalizeString_(record.loadType) || 'weighted';
    record.comment = normalizeString_(record.comment);
    record.isRecord = normalizeBoolean_(record.isRecord);
    record.delta = normalizeNumber_(record.delta);
    record.recent = normalizeBoolean_(record.recent);
  }

  if (name === 'Workouts') {
    record.finishedAt = normalizeString_(record.finishedAt);
    record.durationSec = normalizeNumber_(record.durationSec) || 0;
    record.volumeKg = normalizeNumber_(record.volumeKg) || 0;
  }

  if (name === 'WorkoutExercises') {
    record.position = normalizeNumber_(record.position) || 0;
  }

  if (name === 'Sets') {
    record.position = normalizeNumber_(record.position) || 0;
    record.weight = normalizeNumber_(record.weight) || 0;
    record.reps = normalizeNumber_(record.reps) || 0;
    record.done = normalizeBoolean_(record.done) || false;
    record.previous = normalizeString_(record.previous);
  }

  return record;
}
