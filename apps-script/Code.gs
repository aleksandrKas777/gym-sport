/**
 * GYM — Apps Script Web App.
 *
 * Скрипт может быть standalone: таблица задаётся через SPREADSHEET_ID.
 */

var APP_ID = 'gym-sport';
var SCHEMA_VERSION = 3;
var TOKEN_PROPERTY = 'SYNC_TOKEN';

var TABLES = {
  _meta: ['key', 'value'],
  MuscleGroups: [
    'id',
    'name',
    'position',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'rev',
  ],
  Exercises: [
    'id',
    'name',
    'muscle',
    'muscleGroupId',
    'loadType',
    'comment',
    'isRecord',
    'delta',
    'recent',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'rev',
  ],
  Workouts: [
    'id',
    'title',
    'status',
    'startedAt',
    'finishedAt',
    'durationSec',
    'volumeKg',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'rev',
  ],
  WorkoutExercises: [
    'id',
    'workoutId',
    'exerciseId',
    'name',
    'muscle',
    'position',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'rev',
  ],
  Sets: [
    'id',
    'workoutExerciseId',
    'position',
    'weight',
    'reps',
    'done',
    'previous',
    'createdAt',
    'updatedAt',
    'deletedAt',
    'rev',
  ],
};

var CHANGE_KEYS = {
  MuscleGroups: 'muscleGroups',
  Exercises: 'exercises',
  Workouts: 'workouts',
  WorkoutExercises: 'workoutExercises',
  Sets: 'sets',
};

function reset() {
  var spreadsheet = getSpreadsheet_();
  Object.keys(TABLES).forEach(function (name) {
    var sheet = spreadsheet.getSheetByName(name);
    if (sheet) spreadsheet.deleteSheet(sheet);
  });

  initSheets_();

  Logger.log(
    'Все листы GYM удалены и созданы заново. Теперь задеплой новую версию Web App.',
  );
}

function setup() {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty(TOKEN_PROPERTY);
  if (!token) {
    token = generateToken_();
    props.setProperty(TOKEN_PROPERTY, token);
  }

  initSheets_();

  var url = '';
  try {
    url = ScriptApp.getService().getUrl() || '';
  } catch (error) {
    url = '';
  }

  Logger.log('Web App URL: ' + (url || 'сначала задеплой как Web App'));
  Logger.log('SYNC_TOKEN: ' + token);
  return { url: url, token: token };
}

function generateToken_() {
  return (
    Utilities.getUuid().replace(/-/g, '') +
    Utilities.getUuid().replace(/-/g, '')
  );
}

function doGet() {
  return json_({
    ok: true,
    data: { appId: APP_ID, status: 'ok' },
  });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (!tokenValid_(body.token)) {
      return json_({ ok: false, error: 'Неверный токен' });
    }

    if (body.action === 'bootstrap') {
      return withLock_(function () {
        return json_({ ok: true, data: bootstrap_() });
      });
    }

    if (body.action === 'init') {
      return withLock_(function () {
        return json_({ ok: true, data: init_() });
      });
    }

    if (body.action === 'push') {
      return withLock_(function () {
        return json_({ ok: true, data: push_(body.changes) });
      });
    }

    if (body.action === 'pull') {
      return withLock_(function () {
        return json_({
          ok: true,
          data: pull_(Number(body.sinceRev) || 0),
        });
      });
    }

    return json_({ ok: false, error: 'Неизвестное действие' });
  } catch (error) {
    return json_({
      ok: false,
      error: String((error && error.message) || error),
    });
  }
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function tokenValid_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty(
    TOKEN_PROPERTY,
  );
  return Boolean(expected) && token === expected;
}

function withLock_(callback) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}
