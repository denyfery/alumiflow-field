const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, mocks = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name in mocks) return mocks[name];
    throw new Error(`Unexpected dependency: ${name}`);
  }, module, module.exports);
  return module.exports;
}
test('Android resolves development storage URLs through configured API host only', () => {
  const { resolveServerAssetUrl } = load('src/api/assets.ts', { '@/config/env': { env: { apiBaseUrl: 'http://10.0.2.2:8000/api/mobile/v1' } } });
  assert.equal(resolveServerAssetUrl('http://localhost:8000/storage/a.jpg'), 'http://10.0.2.2:8000/storage/a.jpg');
  assert.equal(resolveServerAssetUrl('/storage/a.jpg'), 'http://10.0.2.2:8000/storage/a.jpg');
  assert.equal(resolveServerAssetUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
});
test('synced photos retain a durable local preview, including repeated offline sync', async () => {
  const files = new Set(); let downloads = 0;
  const { cacheServerPhotos } = load('src/sync/photo-cache.ts', {
    'expo-file-system/legacy': { documentDirectory: 'file:///data/', makeDirectoryAsync: async()=>{}, getInfoAsync: async p=>({exists:files.has(p)}), downloadAsync: async(url,p)=>{ downloads++; files.add(p); return {status:200,uri:p}; }, deleteAsync:async p=>files.delete(p) },
    '@/api/assets': { resolveServerAssetUrl: u=>u },
  });
  const profile={company:{id:129},user:{id:3}};
  const photo={id:25,mobile_uuid:'uat-photo',url:'http://10.0.2.2:8000/storage/a.jpg'};
  const first=await cacheServerPhotos(profile,'installations',25,[photo]);
  assert.match(first[0].local_uri,/129\/3\/installations\/25\//);
  const second=await cacheServerPhotos(profile,'installations',25,[photo]);
  assert.equal(second[0].local_uri,first[0].local_uri); assert.equal(downloads,1);
});
test('past assignments are overdue, past in-progress work stays overdue, future stays upcoming', () => {
  const { groupAssignments } = load('src/utils/assignments.ts', {'@/ui/field-tasks':load('src/ui/field-tasks.ts')});
  const items=[{id:1,status:'scheduled',date:'2026-09-29'},{id:2,status:'scheduled',date:'2026-11-11'},{id:3,status:'scheduled',date:'2026-11-12'},{id:4,status:'in_progress',date:'2026-09-29'},{id:5,status:'completed',date:'2026-09-29'}];
  const groups=groupAssignments(items,i=>i.date,'2026-11-11');
  assert.deepEqual(groups.overdue.map(i=>i.id),[1,4]); assert.deepEqual(groups.today.map(i=>i.id),[2]); assert.deepEqual(groups.upcoming.map(i=>i.id),[3]);
});
test('field groups local calendar days exactly once and grades overdue active work', () => {
  const { calendarKey, formatFieldTime, groupFieldTasks, overdueDays, overdueTone, scheduleDate } = load('src/ui/field-tasks.ts');
  const task = (id, date, status = 'scheduled', time = '08.00', extra = {}) => ({ id, date, status, time, ...extra });
  const today = '2026-11-19';
  const items = [
    task(1, '2026-11-08', 'in_progress'), task(2, today), task(3, '2026-11-18', 'on_hold'),
    task(4, '2026-11-08', 'completed'), task(5, '2026-11-08', 'cancelled'),
    task(6, '2026-11-20'), task(7, ''), task(8, today, 'in_progress', '10.00'),
    task(9, today, 'completed', '06.00'), task(10, today, 'cancelled'), task(11, ''),
    task(12, '2026-11-21'), task(13, '2026-11-20', 'scheduled', '07.00'),
  ];
  const groups = groupFieldTasks(items, today);
  assert.deepEqual(groups.overdue.map(t => t.id), [1, 3]);
  assert.deepEqual(groups.today.map(t => t.id), [8, 2, 9, 10]);
  assert.deepEqual(groups.upcoming.map(t => t.id), [13, 6, 12]);
  assert.deepEqual(groups.unscheduled.map(t => t.id), [11, 7]);
  assert.deepEqual(groups.done.map(t => t.id), [5, 4]);
  assert.equal(Object.values(groups).flat().length, items.length);
  assert.equal(overdueDays(items[0], today), 11);
  assert.equal(overdueDays(items[1], today), 0);
  assert.equal(overdueDays(items[3], today), 0);
  assert.equal(overdueDays(items[6], today), 0);
  assert.equal(overdueTone(1), 'warning');
  assert.equal(overdueTone(2), 'warning');
  assert.equal(overdueTone(3), 'danger');
  assert.equal(formatFieldTime('08:00:00'), '08.00');
  assert.equal(scheduleDate('2026-11-19', 'America/New_York'), today);
  assert.equal(scheduleDate('2026-11-18T18:30:00Z', 'Asia/Jakarta'), today);
  const beforeMidnight = calendarKey(new Date('2026-11-19T16:59:59Z'), 'Asia/Jakarta');
  const afterMidnight = calendarKey(new Date('2026-11-19T17:00:00Z'), 'Asia/Jakarta');
  assert.equal(groupFieldTasks(items, beforeMidnight).today.some(t => t.id === 2), true);
  assert.equal(groupFieldTasks(items, afterMidnight).overdue.some(t => t.id === 2), true);
  assert.equal(overdueDays(task(90, '2026-03-07'), '2026-03-09'), 2);
});

test('combined field tasks keep both workspaces without truncating their counts', () => {
  const { buildFieldTasks }=load('src/ui/field-tasks.ts');
  const result=buildFieldTasks([{id:2,status:'scheduled',survey_date:'2026-11-11',scheduled_time:'09:00',survey_number:'SRV-2',customer:{name:'Andi'}}], [{id:4,status:'in_progress',scheduled_date:'2026-11-10',start_time:'13:00',job_number:'JOB-4',customer:{name:'Rina'}}]);
  assert.deepEqual(result.map(t=>t.key),['survey:2','installation:4']);
  assert.equal(result[1].kind,'installation');
  const surveys = Array.from({length:15}, (_, id) => ({id, status:'scheduled', survey_date:'2026-11-11', survey_number:String(id)}));
  assert.equal(buildFieldTasks(surveys, []).length, 15);
});
test('area preview respects schema units and remains absent for custom or incomplete data', () => {
  const {measurementArea}=load('src/ui/measurement-preview.ts');
  const product={calculation_type:'area',measurement_schema:[{key:'w',role:'width',unit:'cm'},{key:'h',role:'height',unit:'mm'}]};
  assert.equal(measurementArea(product,{w:'205',h:'2100'},'2'),8.61);
  assert.equal(measurementArea(product,{w:'205',h:''},'2'),null);
  assert.equal(measurementArea(null,{width_mm:'2050',height_mm:'2100'},'2'),null);
});

test('local storage counts documents, cache and database sidecars without counting nested roots twice', async () => {
  const entries = {
    'file:///app/files': ['SQLite', 'photos'],
    'file:///app/files/SQLite': ['alumiflow-field.db', 'alumiflow-field.db-wal', 'alumiflow-field.db-shm'],
    'file:///app/files/photos': ['site.jpg'],
    'file:///app/cache': ['preview.jpg'],
  };
  const sizes = {
    'file:///app/files/SQLite/alumiflow-field.db': 400,
    'file:///app/files/SQLite/alumiflow-field.db-wal': 100,
    'file:///app/files/SQLite/alumiflow-field.db-shm': 50,
    'file:///app/files/photos/site.jpg': 1000,
    'file:///app/cache/preview.jpg': 200,
  };
  const calls = [];
  const { getLocalStorageBytes } = load('src/support/local-storage.ts', {
    'expo-file-system/legacy': {
      documentDirectory: 'file:///app/files/', cacheDirectory: 'file:///app/cache/',
      getInfoAsync: async uri => { calls.push(uri); return uri in entries ? {exists:true,isDirectory:true,size:9999} : uri in sizes ? {exists:true,isDirectory:false,size:sizes[uri]} : {exists:false}; },
      readDirectoryAsync: async uri => entries[uri],
    },
    'expo-sqlite': { defaultDatabaseDirectory: 'file:///app/files/SQLite/' },
  });
  assert.equal(await getLocalStorageBytes(), 1750);
  assert.equal(calls.filter(uri=>uri==='file:///app/files/SQLite/alumiflow-field.db').length, 1);
});
test('storage includes SQLite outside documents and exposes a readable localized total', async () => {
  const { getLocalStorageBytes, formatStorageBytes } = load('src/support/local-storage.ts', {
    'expo-file-system/legacy': { documentDirectory:null,cacheDirectory:null,
      getInfoAsync: async uri=> uri==='file:///library/SQLite'?{exists:true,isDirectory:true,size:0}:{exists:true,isDirectory:false,size:1500000},
      readDirectoryAsync: async()=>['alumiflow-field.db'] },
    'expo-sqlite': { defaultDatabaseDirectory:'file:///library/SQLite' },
  });
  assert.equal(await getLocalStorageBytes(),1500000);
  assert.equal(formatStorageBytes(1500000,'id'),'1,5 MB');
  assert.equal(formatStorageBytes(1500000,'en'),'1.5 MB');
  assert.equal(formatStorageBytes(0,'id'),'0 B');
});
test('an unreadable storage folder does not produce a misleading zero total', async () => {
  const { getLocalStorageBytes } = load('src/support/local-storage.ts', {
    'expo-file-system/legacy': {documentDirectory:'file:///app',cacheDirectory:null,getInfoAsync:async()=>{throw new Error('unreadable');}},
    'expo-sqlite': {defaultDatabaseDirectory:null},
  });
  await assert.rejects(getLocalStorageBytes(),/unreadable/);
});

test('guide search respects field workspaces before matching categories and text', () => {
  const { guideArticles, findGuideArticles }=load('src/support/field-guide.ts');
  assert.equal(findGuideArticles(guideArticles,['installations'],'','survey','id').length,0);
  assert.ok(findGuideArticles(guideArticles,['surveys'],'ukuran','all','id').some(a=>a.id==='survey-measurements'));
  assert.ok(findGuideArticles(guideArticles,['installations'],'signature','all','en').some(a=>a.id==='handover'));
  assert.ok(findGuideArticles(guideArticles,[],'offline','all','id').some(a=>a.id==='offline'));
  assert.equal(findGuideArticles(guideArticles,['surveys'],'nonsense-no-match','all','id').length,0);
});
test('page motion is subtle on main menus, contextual on forms, and off when reduced', () => {
  const { fieldNavigationMotion }=load('src/ui/navigation-motion.ts');
  assert.equal(fieldNavigationMotion('guide',false),'none');
  assert.equal(fieldNavigationMotion('survey-item',false),'fade_from_bottom');
  assert.equal(fieldNavigationMotion('surveys/index',false),'fade');
  assert.equal(fieldNavigationMotion('installations/[id]',true),'none');
  assert.equal(fieldNavigationMotion('guide',null),'none');
});


test('survey item save waits for camera-resume sync and reads the current local version', async () => {
  const order=[];
  let release;
  const wait=new Promise(resolve=>{release=resolve;});
  const { withSurveyWriteLock }=load('src/database/survey-write-lock.ts');
  const sync=withSurveyWriteLock(async()=>{ order.push('snapshot-start'); await wait; order.push('snapshot-end'); });
  const {withSurveyMutation}=load('src/database/survey-mutation.ts', { '@/database/db':{getDatabase:async()=>({withTransactionAsync:async fn=>fn()})}, '@/database/survey-write-lock':{withSurveyWriteLock} });
  const {saveSurveyItemLocal}=load('src/surveys/actions.ts',{
    '@/database/survey-mutation':{withSurveyMutation},
    'expo-crypto':{randomUUID:()=> 'item-two'},
    '@/database/db':{getDatabase:async()=>({withTransactionAsync:async fn=>fn()})},
    '@/database/survey-write-lock':{withSurveyWriteLock},
    '@/surveys/field-events':{},
    '@/sync/queue':{enqueueOperation:async(profile,op)=>{order.push('queue');assert.equal(op.payload.version,8);}},
    '@/database/repositories/surveys':{
      getSurvey:async()=>({id:1,status:'in_progress',version:8,items:[]}),
      upsertSurveyItemLocal:async()=>{order.push('item');},
      updateSurveyLocal:async()=>{},
    },
  });
  const saving=saveSurveyItemLocal({user:{id:1},company:{id:1}},{id:1,status:'in_progress',version:7},null,{productName:'Jendela',measurements:{},quantity:1});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(order,['snapshot-start']);
  release();await Promise.all([sync,saving]);
  assert.deepEqual(order,['snapshot-start','snapshot-end','queue','item']);
});

test('survey write lock recovers after a rejected task', async()=>{
  const {withSurveyWriteLock}=load('src/database/survey-write-lock.ts');
  await assert.rejects(withSurveyWriteLock(async()=>{throw new Error('failed');}),/failed/);
  assert.equal(await withSurveyWriteLock(async()=>42),42);
});


async function surveyFixture() {
  const {DatabaseSync}=require('node:sqlite');
  const sqlite=new DatabaseSync(':memory:');
  const db={
    execAsync:async sql=>sqlite.exec(sql),
    runAsync:async(sql,...args)=>sqlite.prepare(sql).run(...args),
    getFirstAsync:async(sql,...args)=>sqlite.prepare(sql).get(...args)??null,
    getAllAsync:async(sql,...args)=>sqlite.prepare(sql).all(...args),
    withTransactionAsync:async work=>{sqlite.exec('BEGIN');try{await work();sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}},
  };
  const database=load('src/database/db.ts',{'expo-sqlite':{openDatabaseAsync:async()=>db}});
  await database.initializeDatabase();
  const lock=load('src/database/survey-write-lock.ts');
  const mutation=load('src/database/survey-mutation.ts',{'@/database/db':database,'@/database/survey-write-lock':lock});
  const photos=load('src/database/repositories/survey-photos.ts',{'@/database/db':database});
  const events=load('src/database/repositories/field-events.ts',{'@/database/db':database});
  const surveys=load('src/database/repositories/surveys.ts',{'@/database/db':database,'@/database/repositories/survey-photos':photos,'@/database/repositories/field-events':events});
  let uuid=0;
  const crypto={randomUUID:()=>`uuid-${++uuid}`};
  const queue=load('src/sync/queue.ts',{'expo-crypto':crypto,'@/database/db':database});
  const profile={user:{id:1},company:{id:1}};
  const survey={id:1,public_id:'survey-one',survey_number:'SRV-ONE',survey_date:'2026-11-11',scheduled_time:null,address:null,notes:null,status:'in_progress',version:2,started_at:null,completed_at:null,updated_at:null,customer:null,items:[],photos:[],field_events:[]};
  await surveys.replaceSurveySnapshot(profile,[survey]);
  return {sqlite,db,database,lock,mutation,photos,events,surveys,queue,profile,survey,crypto};
}

test('real SQLite: camera-resume snapshot and second item/photo serialize without FK loss or duplicate retry', async()=>{
  const f=await surveyFixture();
  try {
    const actions=load('src/surveys/actions.ts',{
      'expo-crypto':f.crypto,'@/database/survey-mutation':f.mutation,
      '@/sync/queue':f.queue,'@/surveys/field-events':{},'@/database/repositories/surveys':f.surveys,
    });
    await actions.saveSurveyItemLocal(f.profile,f.survey,null,{localUuid:'item-one',productName:'Pintu',measurements:{},quantity:1});
    const first=await f.surveys.getSurvey(f.profile,1);
    const server={...first,photos:[],version:first.version};
    // Represent the first item already uploaded, then camera resume begins a snapshot.
    await f.db.runAsync('DELETE FROM sync_queue');
    const sync=f.lock.withSurveyWriteLock(()=>f.surveys.replaceSurveySnapshot(f.profile,[server]));
    const capture=f.mutation.withSurveyMutation(async()=>{
      await f.photos.insertQueuedSurveyPhoto({localUuid:'photo-two',surveyId:1,category:'location',originalName:'two.jpg',localUri:'file:///two.jpg',mime:'image/jpeg'});
      await f.queue.enqueueOperation(f.profile,{resourceType:'survey_photo',resourceUuid:'photo-two',action:'survey.photo.upload',payload:{surveyId:1,mobileUuid:'photo-two'}});
    });
    const input={localUuid:'item-two',productName:'Jendela',measurements:{width_mm:1200},quantity:4};
    await Promise.all([sync,capture,actions.saveSurveyItemLocal(f.profile,f.survey,null,input)]);
    await actions.saveSurveyItemLocal(f.profile,f.survey,null,input);
    const actual=await f.surveys.getSurvey(f.profile,1);
    assert.equal(actual.items.length,2);assert.equal(actual.photos.length,1);
    assert.equal(actual.items.find(item=>item.mobile_uuid==='item-two').quantity,4);
    assert.equal(f.sqlite.prepare('PRAGMA foreign_key_check').all().length,0);
    assert.equal((await f.queue.listQueuedOperations(f.profile)).filter(op=>op.action==='survey.photo.upload').length,1);
  } finally {f.sqlite.close();}
});

test('real SQLite: item failure rolls its replay queue back atomically',async()=>{
  const f=await surveyFixture();
  try {
    const actions=load('src/surveys/actions.ts',{'expo-crypto':f.crypto,'@/database/survey-mutation':f.mutation,'@/sync/queue':f.queue,'@/surveys/field-events':{},
      '@/database/repositories/surveys':{...f.surveys,upsertSurveyItemLocal:async()=>{throw new Error('disk full');}}});
    await assert.rejects(actions.saveSurveyItemLocal(f.profile,f.survey,null,{productName:'Pintu',quantity:1,measurements:{}}),/disk full/);
    assert.equal((await f.queue.listQueuedOperations(f.profile)).length,0);
    assert.equal((await f.surveys.getSurvey(f.profile,1)).version,2);
  } finally {f.sqlite.close();}
});

test('real SQLite: deleting an unsynced photo cancels upload but queues remote cleanup for a lost response',async()=>{
  const f=await surveyFixture();let removedFile=null;
  try {
    const fileSystem={deleteAsync:async uri=>{removedFile=uri;}};
    const photoActions=load('src/surveys/photos.ts',{
      'expo-crypto':f.crypto,'expo-file-system/legacy':fileSystem,'expo-image-manipulator':{},'expo-image-picker':{},
      '@/database/survey-mutation':f.mutation,'@/database/repositories/surveys':f.surveys,
      '@/database/repositories/survey-photos':f.photos,'@/sync/queue':f.queue,
    });
    for(const id of ['keep','remove']) {
      await f.photos.insertQueuedSurveyPhoto({localUuid:id,surveyId:1,category:'location',originalName:`${id}.jpg`,localUri:`file:///${id}.jpg`,mime:'image/jpeg'});
      await f.queue.enqueueOperation(f.profile,{resourceType:'survey_photo',resourceUuid:id,action:'survey.photo.upload',payload:{surveyId:1,mobileUuid:id}});
    }
    await photoActions.removeSurveyPhoto(f.profile,1,'remove');
    assert.equal(removedFile,'file:///remove.jpg');
    assert.deepEqual((await f.photos.listSurveyPhotos(1)).map(p=>p.mobile_uuid),['keep']);
    const ops=await f.queue.listQueuedOperations(f.profile);
    assert.equal(ops.filter(op=>op.action==='survey.photo.upload').length,1);
    const deletion=ops.find(op=>op.action==='survey.photo.delete');
    assert.equal(JSON.parse(deletion.payload_json).photoKey,'remove');
    // Uploaded legacy photos have no mobile UUID but can be deleted by their server ID.
    await f.photos.markSurveyPhotoUploaded({localUuid:'keep',serverId:42,remoteUrl:'/keep.jpg'});
    await photoActions.removeSurveyPhoto(f.profile,1,'keep');
    const last=(await f.queue.listQueuedOperations(f.profile)).at(-1);
    assert.equal(JSON.parse(last.payload_json).photoKey,42);
    assert.equal((await f.photos.listSurveyPhotos(1)).length,0);
  } finally {f.sqlite.close();}
});


const { createSyncScheduler, isTransientStatus } = load('src/sync/scheduler.ts');
const settle = () => new Promise(resolve => setImmediate(resolve));

test('reconnect during an upload coalesces resume, push and manual sync into one follow-up', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  let calls = 0;
  const worker = createSyncScheduler(async () => {
    if (++calls === 1) { await wait; return 'retry'; }
    return 'done';
  });
  worker.setActive(true);
  await settle();
  worker.setActive(false);
  worker.setActive(true);
  const requests = [worker.request(), worker.request()];
  assert.equal(calls, 1);
  release();
  await Promise.all(requests);
  assert.equal(calls, 2);
  worker.dispose();
});

test('retry delay grows to one minute, pauses in background and cancels on logout', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0;
  const worker = createSyncScheduler(async () => { calls++; return 'retry'; });
  worker.setActive(true);
  await settle();
  for (const delay of [3000, 6000, 12000, 24000, 48000, 60000, 60000]) {
    const before = calls;
    t.mock.timers.tick(delay - 1);
    await settle();
    assert.equal(calls, before);
    t.mock.timers.tick(1);
    await settle();
    assert.equal(calls, before + 1);
  }
  worker.setActive(false);
  t.mock.timers.tick(120000);
  await settle();
  assert.equal(calls, 8);
  worker.setActive(true);
  await settle();
  assert.equal(calls, 9);
  worker.dispose();
  t.mock.timers.tick(120000);
  worker.setActive(true);
  await worker.request();
  assert.equal(calls, 9);
});

test('manual sync preempts backoff and validation, permission and version errors stop retrying', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const status of [401,402,403,409,422,429]) assert.equal(isTransientStatus(status), false);
  let calls = 0;
  const worker = createSyncScheduler(async () => ++calls === 1 ? 'retry' : 'blocked');
  worker.setActive(true);
  await settle();
  await worker.request();
  t.mock.timers.tick(60000);
  await settle();
  assert.equal(calls, 2);
  worker.dispose();
});

test('SQLite replays five queued changes in order after network and server failure without duplicating writes', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = await surveyFixture();
  class ApiError extends Error { constructor(status) { super('temporary'); this.status = status; } }
  const applied = new Map();
  const attempts = [];
  const { processSurveyQueue } = load('src/sync/survey-operations.ts', {
    '@/sync/scheduler': { isTransientStatus }, '@/api/client': { ApiError },
    'expo-file-system/legacy': {}, '@/database/repositories/survey-photos': {},
    '@/database/repositories/field-events': {}, '@/sync/queue': f.queue,
    '@/api/surveys': { upsertSurveyItemRequest: async ({mobileUuid, idempotencyKey}) => {
      attempts.push(mobileUuid);
      applied.set(idempotencyKey, mobileUuid);
      // The server accepted the write but its response was lost.
      if (attempts.length === 1) throw new ApiError(0);
      if (attempts.length === 2) throw new ApiError(503);
    } },
  });
  let finished;
  const worker = createSyncScheduler(async () => {
    try { await processSurveyQueue(f.profile); return 'done'; }
    catch (error) { return isTransientStatus(error.status) ? 'retry' : 'blocked'; }
    finally { finished(); }
  });
  try {
    for (let i = 1; i <= 5; i++) {
      await f.queue.enqueueOperation(f.profile, { resourceType: 'survey_item', resourceUuid: String(i),
        action: 'survey.item.upsert', payload: { surveyId: 1, version: i, mobileUuid: String(i), quantity: 1 } });
    }
    for (const delay of [0, 3000, 6000]) {
      const pass = new Promise(resolve => { finished = resolve; });
      if (!delay) worker.setActive(true);
      else t.mock.timers.tick(delay);
      await pass;
      await settle();
      if (delay < 6000) {
        const rows = await f.queue.listQueuedOperations(f.profile);
        assert.equal(rows.length, 5);
        assert.equal(rows[0].status, 'pending');
      }
    }
    assert.deepEqual(attempts, ['1','1','1','2','3','4','5']);
    assert.deepEqual([...applied.values()], ['1','2','3','4','5']);
    assert.equal(await f.queue.getPendingOperationCount(f.profile), 0);
  } finally { worker.dispose(); f.sqlite.close(); }
});

test('API aborts a stalled sync and reports a retryable transport failure', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(global, 'fetch', async (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('timeout')));
  }));
  const { apiRequest } = load('src/api/client.ts', {
    '@/auth/secure-storage': {}, '@/config/env': { env: { apiBaseUrl: 'https://example.test' } },
  });
  const pending = apiRequest('/sync/bootstrap', { authenticated: false });
  t.mock.timers.tick(30000);
  await assert.rejects(pending, err => err.status === 0 && isTransientStatus(err.status));
});

async function installationFixture(t) {
  const f = await surveyFixture();
  t.after(() => f.sqlite.close());
  const mocks = { '@/database/db': f.database, '@/database/survey-mutation': f.mutation,
    '@/sync/queue': f.queue, 'expo-crypto': f.crypto };
  for (const name of ['installation-photos', 'installation-events', 'installation-issues', 'installations']) {
    mocks['@/database/repositories/' + name] = load('src/database/repositories/' + name + '.ts', mocks);
  }
  const repo = mocks['@/database/repositories/installations'];
  const job = { id: 5, public_id: 'job-five', job_id: 7, job_number: 'JOB-7', job_title: 'Sliding door',
    scheduled_date: '2026-12-30', estimated_end_date: null, start_time: null, end_time: null,
    status: 'in_progress', version: 1, notes: null, started_at: null, completed_at: null, updated_at: null,
    items: [], photos: [], issues: [], field_events: [] };
  await repo.replaceInstallationSnapshot(f.profile, [job]);
  const files = new Set();
  const camera = load('src/installations/photos.ts', {
    ...mocks,
    'expo-image-picker': { getCameraPermissionsAsync: async () => ({ granted: true }),
      launchCameraAsync: async () => ({ assets: [{ uri: 'camera.jpg' }] }) },
    'expo-image-manipulator': { SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: {
      manipulate: () => ({ resize() {}, renderAsync: async () => ({ saveAsync: async () => ({ uri: 'temp.jpg' }) }) }),
    } },
    'expo-file-system/legacy': { documentDirectory: 'file:///docs/', makeDirectoryAsync: async () => {},
      getInfoAsync: async () => ({ exists: true, size: 100 }), copyAsync: async ({to}) => files.add(to),
      deleteAsync: async uri => files.delete(uri) },
  });
  return { ...f, repo, job, camera, files, capture: () => camera.captureInstallationPhotoLocal(f.profile, job, 'before') };
}

test('camera resume during sync preserves the photo and upload together', async t => {
  const f = await installationFixture(t);
  const sync = f.lock.withSurveyWriteLock(async () => {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.files.size, 1);
    await f.repo.replaceInstallationSnapshot(f.profile, [f.job]);
  });
  const [, uuid] = await Promise.all([sync, f.capture()]);
  await assert.rejects(f.repo.replaceInstallationSnapshot(f.profile, []), /waiting for upload/);
  const job = await f.repo.getInstallation(f.profile, 5);
  assert.deepEqual(job.photos.map(photo => photo.mobile_uuid), [uuid]);
  assert.ok(f.files.has(job.photos[0].local_uri));
  assert.deepEqual((await f.queue.listQueuedOperations(f.profile)).map(op => op.resource_uuid), [uuid]);
  await f.camera.removeUnsyncedInstallationPhoto(uuid);
  assert.equal(f.files.size, 0);
  assert.equal(await f.queue.getPendingOperationCount(f.profile), 0);
  assert.equal((await f.repo.getInstallation(f.profile, 5)).photos.length, 0);
});

test('failed enqueue rolls back photo and reassignment rejects a stale camera result', async t => {
  const f = await installationFixture(t);
  f.sqlite.exec("CREATE TRIGGER fail_upload BEFORE INSERT ON sync_queue BEGIN SELECT RAISE(ABORT, 'queue failed'); END");
  await assert.rejects(f.capture(), /queue failed/);
  assert.equal((await f.repo.getInstallation(f.profile, 5)).photos.length, 0);
  await f.repo.replaceInstallationSnapshot(f.profile, []);
  assert.equal(await f.repo.getInstallation(f.profile, 5), null);
  await assert.rejects(f.capture(), /Assignment changed/);
  assert.equal(await f.queue.getPendingOperationCount(f.profile), 0);
  assert.equal(f.files.size, 0);
});

test('an installation photo remains queued on 503 and retries with the original key', async () => {
  class ApiError extends Error { constructor(status) { super('service unavailable'); this.status = status; } }
  const calls = [];
  const states = [];
  const { processInstallationQueue } = load('src/sync/installation-operations.ts', {
    '@/sync/scheduler': { isTransientStatus }, '@/api/client': { ApiError },
    'expo-file-system/legacy': { EncodingType: { Base64: 'base64' }, readAsStringAsync: async () => 'photo' },
    '@/database/repositories/installation-events': {}, '@/database/repositories/installation-issues': {},
    '@/database/repositories/installation-photos': {
      getInstallationPhoto: async () => calls.length === 3 ? null : ({ local_uri: 'file:///test.jpg', type: 'after' }),
      markInstallationPhotoStatus: async (_, state) => states.push(state),
      markInstallationPhotoUploaded: async ({serverId}) => states.push(serverId),
    },
    '@/sync/queue': {
      markOperationFailed: async () => states.push('retained'),
      listQueuedOperations: async () => [{ action: 'installation.photo.upload', operation_uuid: 'op',
        resource_uuid: 'photo', payload_json: '{"installationId":5,"mobileUuid":"photo"}', idempotency_key: 'same' }],
      markOperationProcessing: async () => {}, resetOperationPending: async () => states.push('pending'),
      removeOperation: async () => states.push('removed'),
    },
    '@/api/installations': { uploadInstallationPhotoRequest: async data => {
      calls.push(data.idempotencyKey);
      if (calls.length === 1) throw new ApiError(503);
      if (calls.length === 3) return { photos: [] };
      return {photos:[{ mobile_uuid: 'photo', id: 9 }]};
    }},
  });
  await assert.rejects(processInstallationQueue({}), /service unavailable/);
  await processInstallationQueue({});
  assert.deepEqual(states, ['uploading', 'queued', 'pending', 'uploading', 9, 'removed']);
  assert.deepEqual(calls, ['same', 'same']);
  states.length = 0;
  await assert.rejects(processInstallationQueue({}), /did not confirm/);
  await assert.rejects(processInstallationQueue({}), /was not found/);
  assert.deepEqual(states, ['uploading', 'failed', 'retained', 'failed', 'retained']);
});

test('a late network probe cannot override a newer event and reachability recovers without a second event', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let networkEvent, appEvent, cleanup, resolveFirst;
  let reads = 0;
  const states = [];
  const { useConnectivity } = load('src/hooks/use-connectivity.ts', {
    'react': { useState: () => ['unknown', s => states.push(s)], useEffect: fn => { cleanup = fn(); } },
    'react-native': { AppState: { currentState: 'active', addEventListener: (_, fn) => {
      appEvent = fn; return { remove() {} };
    } } },
    'expo-network': {
      getNetworkStateAsync: () => ++reads === 1 ? new Promise(resolve => { resolveFirst = resolve; })
        : Promise.resolve({ isConnected: true, isInternetReachable: true }),
      addNetworkStateListener: fn => { networkEvent = fn; return { remove() {} }; },
    },
  });
  useConnectivity();
  networkEvent({ isConnected: true, isInternetReachable: false });
  resolveFirst({ isConnected: true });
  await settle();
  assert.deepEqual(states, ['offline']);
  t.mock.timers.tick(3000);
  await settle();
  assert.deepEqual(states, ['offline', 'online']);
  networkEvent({ isConnected: false });
  appEvent('background');
  t.mock.timers.tick(6000);
  assert.equal(reads, 2);
  appEvent('active');
  await settle();
  assert.equal(states.at(-1), 'online');
  cleanup();
});

test('photo delete queue replays once and survives a temporary offline error',async()=>{
  class ApiError extends Error {constructor(status){super('offline');this.status=status;}}
  const operation={operation_uuid:'delete-op',resource_uuid:'photo',action:'survey.photo.delete',payload_json:JSON.stringify({surveyId:1,photoKey:42}),idempotency_key:'fixed-key'};
  const calls=[];let offline=true;
  const {processSurveyQueue}=load('src/sync/survey-operations.ts',{
    '@/sync/scheduler':load('src/sync/scheduler.ts'),'@/api/client':{ApiError},'expo-file-system/legacy':{},
    '@/api/surveys':{deleteSurveyPhotoRequest:async payload=>{calls.push(payload);if(offline)throw new ApiError(0);}},
    '@/database/repositories/survey-photos':{},'@/database/repositories/field-events':{},
    '@/sync/queue':{listQueuedOperations:async()=>[operation],markOperationProcessing:async()=>{},
      resetOperationPending:async()=>calls.push('pending'),removeOperation:async()=>calls.push('removed'),markOperationFailed:async()=>calls.push('failed')},
  });
  await assert.rejects(processSurveyQueue({}),/offline/);
  assert.equal(calls.at(-1),'pending');assert.ok(!calls.includes('removed'));
  offline=false;await processSurveyQueue({});
  assert.equal(calls.at(-1),'removed');
  assert.deepEqual(calls[0],{surveyId:1,photoKey:'42',idempotencyKey:'fixed-key'});
});


test('home briefing uses local time and one priority across survey/installation roles',()=>{
  const {buildHomeBriefing,homeClock}=load('src/ui/home-briefing.ts',{'@/ui/field-tasks':load('src/ui/field-tasks.ts')});
  const now=new Date('2026-11-11T18:00:00Z');
  assert.equal(homeClock(now,'Asia/Jakarta').today,'2026-11-12');
  assert.equal(homeClock(now,'Asia/Jakarta').hour,1);
  const survey={id:1,status:'in_progress',survey_date:'2026-11-09',survey_number:'SRV-1',scheduled_time:'09:00',customer:null,address:null,notes:null};
  const install={id:2,status:'scheduled',scheduled_date:'2026-11-12',start_time:'08:00',job_number:'JOB-2',customer:null,notes:null,workers:[]};
  const board=buildHomeBriefing([survey],[install],'2026-11-12');
  assert.equal(board.priority.kind,'survey');assert.equal(board.priority.id,1);
  assert.equal(board.total,1);assert.equal(board.done,0);
  assert.equal(buildHomeBriefing([],[install],'2026-11-12').priority.kind,'installation');
});

test('home distinguishes overdue, upcoming, empty and all-completed without duplicate agenda',()=>{
  const {buildHomeBriefing}=load('src/ui/home-briefing.ts',{'@/ui/field-tasks':load('src/ui/field-tasks.ts')});
  const task=(id,date,status='scheduled')=>({id,status,scheduled_date:date,start_time:'08:00',job_number:`JOB-${id}`,customer:null,notes:null,workers:[]});
  const overdue=buildHomeBriefing([],[task(1,'2026-11-10'),task(2,'2026-11-12')],'2026-11-11');
  assert.equal(overdue.priority.id,1);assert.equal(overdue.overdueCount,1);
  const future=buildHomeBriefing([],[task(2,'2026-11-12')],'2026-11-11');
  assert.equal(future.priority.id,2);assert.equal(future.overdueCount,0);
  const complete=buildHomeBriefing([],[task(1,'2026-11-11','completed'), task(2,'2026-11-11','cancelled')],'2026-11-11');
  assert.equal(complete.allComplete,true);assert.equal(complete.done,1);assert.equal(complete.total,1);assert.equal(complete.ratio,1);assert.equal(complete.priority,null);
  const empty=buildHomeBriefing([],[],'2026-11-11');assert.equal(empty.ratio,0);assert.equal(empty.allComplete,false);
});

const fieldTranslations = load('src/i18n/index.ts');
const { fieldSyncFeedback: feedback, unsentChanges } = load('src/ui/field-sync-feedback.ts', { '@/i18n': fieldTranslations });

test('shared sync feedback keeps normal states compact and actions explicit', () => {
  const fieldSyncFeedback = state => feedback(state, 'id');
  const state = { status: 'idle', connectivity: 'online', pendingCount: 0, error: null };
  assert.deepEqual(fieldSyncFeedback(state), { kind: 'saved', text: 'Tersimpan' });
  assert.deepEqual(fieldSyncFeedback({ ...state, status: 'syncing', pendingCount: 3 }),
    { kind: 'syncing', text: 'Menyinkronkan…' });
  assert.deepEqual(fieldSyncFeedback({ ...state, pendingCount: 3 }),
    { kind: 'pending', text: '3 perubahan belum terkirim', action: 'Sinkron' });
  assert.deepEqual(fieldSyncFeedback({ ...state, status: 'error', pendingCount: 3 }),
    { kind: 'error', text: 'Gagal menyinkronkan', action: 'Coba lagi' });
  assert.deepEqual(fieldSyncFeedback({ ...state, connectivity: 'offline', status: 'error', pendingCount: 3 }),
    { kind: 'offline', text: 'Offline. Perubahan tersimpan di perangkat' });
});

test('SQLite replay after a survey version conflict clears the queue and reports recovery once', async t => {
  const f = await surveyFixture();
  t.after(() => f.sqlite.close());
  class ApiError extends Error { status = 409; }
  const attempts = [];
  const { processSurveyQueue } = load('src/sync/survey-operations.ts', {
    '@/sync/scheduler': { isTransientStatus }, '@/api/client': { ApiError },
    'expo-file-system/legacy': {}, '@/sync/queue': f.queue,
    '@/database/repositories/survey-photos': f.photos, '@/database/repositories/field-events': f.events,
    '@/api/surveys': {
      surveyDetailRequest: async () => ({ status: 'scheduled', version: 2 }),
      startSurveyRequest: async (id, version, key) => {
        attempts.push({ id, version, key });
        if (version === 1) throw new ApiError('version conflict');
      },
    },
  });
  await f.queue.enqueueOperation(f.profile, {
    resourceType: 'survey', resourceUuid: '1', action: 'survey.start', payload: { surveyId: 1, version: 1 },
  });
  const { completedSync, visibleSyncPhase } = load('src/sync/sync-phase.ts');
  const result = await processSurveyQueue(f.profile);
  assert.deepEqual(attempts.map(a => a.version), [1, 2]);
  assert.notEqual(attempts[0].key, attempts[1].key);
  const count = await f.queue.getPendingOperationCount(f.profile);
  assert.equal(count, 0);
  assert.deepEqual(visibleSyncPhase(completedSync(result), false, count), {
    status: 'idle', recovered: true, error: null,
  });
  const next = await processSurveyQueue(f.profile);
  assert.equal(visibleSyncPhase(completedSync(next), false, 0).recovered, false);
  assert.equal(attempts.length, 2);
});

test('recovered conflicts do not populate diagnostics errors or offer a retry', () => {
  const { completedSync, visibleSyncPhase } = load('src/sync/sync-phase.ts');
  const phase = completedSync({ notice: 'Server version changed. Local changes replayed.' });
  const state = (pendingCount, offline = false) => ({
    ...visibleSyncPhase(phase, offline, pendingCount), pendingCount, connectivity: offline ? 'offline' : 'online',
  });
  assert.equal(state(0).error, null);
  assert.equal(state(0).status, 'idle');
  assert.deepEqual(feedback(state(0), 'en'), { kind: 'saved', text: 'Synced with server changes' });
  assert.deepEqual(feedback(state(0), 'id'), { kind: 'saved', text: 'Tersinkron dengan perubahan di server' });
  assert.equal(state(1).recovered, false);
  assert.equal(feedback(state(1), 'en').kind, 'pending');
  assert.equal(feedback(state(0, true), 'en').kind, 'offline');
  assert.equal(visibleSyncPhase(completedSync({ notice: null }), false, 0).recovered, false);
  for (const status of ['error', 'retrying']) {
    const visible = visibleSyncPhase({ status, error: 'Upload failed' }, false, 0);
    assert.equal(visible.error, 'Upload failed');
    assert.equal(visible.recovered, false);
    const label = feedback({ ...visible, pendingCount: 0, connectivity: 'online' }, 'en');
    assert.equal(label.kind, status === 'error' ? 'error' : 'pending');
    assert.equal(label.action, status === 'error' ? 'Try again' : 'Sync');
  }
});

test('sync labels and completion summaries follow the account language and task', () => {
  const state = { status: 'idle', connectivity: 'online', pendingCount: 0, error: null };
  assert.deepEqual(feedback(state, 'en'), { kind: 'saved', text: 'Saved' });
  assert.equal(feedback({ ...state, status: 'syncing' }, 'en').text, 'Syncing…');
  assert.equal(feedback({ ...state, connectivity: 'offline' }, 'en').text, 'Offline. Changes saved on this device');
  assert.equal(unsentChanges('en', 1), '1 unsent change');
  assert.equal(unsentChanges('en', 2), '2 unsent changes');
  assert.equal(unsentChanges('id', 0), '0 perubahan belum terkirim');
  for (const [folder, key, label] of [
    ['surveys', 'Survey summary', 'Ringkasan survei'],
    ['installations', 'Installation summary', 'Ringkasan pemasangan'],
  ]) {
    const screen = fs.readFileSync(path.join(root, 'app/(field)', folder, '[id].tsx'), 'utf8');
    assert.ok(screen.includes(`t('${key}')`));
    assert.equal(fieldTranslations.t('id', key), label);
    assert.equal(fieldTranslations.t('en', key), key);
  }
});

test('task history groups the last 30 local dates by completion or cancellation', () => {
  const { groupRecentClosedTasks } = load('src/ui/field-tasks.ts');
  const history = groupRecentClosedTasks([
    { id: 1, status: 'completed', date: '2026-08-01', closedAt: '2026-11-18T18:00:00Z' },
    { id: 2, status: 'cancelled', date: '2026-12-01', closedAt: '2026-11-19T03:00:00Z' },
    { id: 3, status: 'completed', date: '2026-10-21' },
    { id: 4, status: 'completed', date: '2026-10-20' },
    { id: 5, status: 'in_progress', date: '2026-11-19' },
    { id: 6, status: 'completed', date: '2026-11-20' },
  ], '2026-11-19', 'Asia/Jakarta');
  assert.deepEqual([...history].map(([date, items]) => [date, items.map(item => item.id)]), [
    ['2026-11-19', [2, 1]], ['2026-10-21', [3]],
  ]);
});

test('login handoff runs only after success, accepts one matching route and never replays',()=>{
  const h=load('src/ui/login-handoff-state.ts');
  assert.equal(h.holdsAuthRedirect(),false);
  assert.equal(h.readLoginArrival('true','1'),null);
  const id=h.beginLoginHandoff();assert.equal(h.holdsAuthRedirect(),true);
  assert.equal(h.readLoginArrival('true',String(id)),null);
  h.succeedLoginHandoff(id,true);h.prepareLoginArrival(id);
  assert.equal(h.readLoginArrival(undefined,String(id)),null);
  assert.equal(h.readLoginArrival('true','stale'),null);
  assert.equal(h.claimLoginArrival('true',String(id)).animate,true);
  assert.equal(h.claimLoginArrival('true',String(id)),null);
  h.finishLoginHandoff(id);assert.equal(h.holdsAuthRedirect(),false);
  assert.equal(h.readLoginArrival('true',String(id)),null);
});

test('failed, cancelled, or reduced-motion login does not leave a redirect gate behind',()=>{
  const h=load('src/ui/login-handoff-state.ts');
  let id=h.beginLoginHandoff();h.abandonLoginExit(id);assert.equal(h.holdsAuthRedirect(),false);
  id=h.beginLoginHandoff();h.succeedLoginHandoff(id,false);h.prepareLoginArrival(id);
  const entry=h.claimLoginArrival('true',String(id));assert.equal(entry.animate,false);
  h.abandonLoginExit(id);assert.equal(h.holdsAuthRedirect(),true); // Login unmount must not cancel Home.
  h.finishLoginHandoff(id);assert.equal(h.holdsAuthRedirect(),false);
  const old=h.beginLoginHandoff();const next=h.beginLoginHandoff();
  h.abandonLoginExit(old);assert.equal(h.getLoginHandoff().id,next);
  h.finishLoginHandoff(next);assert.equal(h.holdsAuthRedirect(),false);
});

test('storyboard uses a single 1200ms clock with immediate navigation and no native double fade',()=>{
  const {LOGIN_MOTION}=load('src/ui/login-handoff-state.ts');
  assert.equal(LOGIN_MOTION.exit+LOGIN_MOTION.arrival,1200);
  assert.equal(LOGIN_MOTION.nod,200);
  assert.ok(LOGIN_MOTION.exit<=250);
  assert.equal(LOGIN_MOTION.nativeFade,0);
  assert.ok(LOGIN_MOTION.navDelay+LOGIN_MOTION.navDuration<=LOGIN_MOTION.arrival);
});


function loginMotionFixture({system=false,app=false,params={},ready=true}={}) {
  const effects=[],timings=[],routeUpdates=[];
  const state=load('src/ui/login-handoff-state.ts');
  const reanimated={
    useReducedMotion:()=>system,useSharedValue:value=>({value}),
    useAnimatedStyle:fn=>fn,useAnimatedProps:fn=>fn,
    cancelAnimation:()=>{},runOnJS:fn=>fn,
    Easing:{linear:x=>x,out:fn=>fn,cubic:x=>x*x*x},
    withTiming:(value,options,callback)=>{timings.push({value,options,callback});return value;},
    withDelay:(delay,value)=>value,withSpring:value=>value,
    interpolate:()=>1,interpolateColor:(p,range,colors)=>colors[p===1?1:0],
  };
  const clock={value:params.fromLogin==='true'?0:1200};
  const hooks=load('src/ui/login-handoff-motion.ts',{
    react:{useCallback:fn=>fn,useRef:value=>({current:value}),useEffect:fn=>effects.push(fn),useSyncExternalStore:(sub,get)=>get()},
    'react-native':{AppState:{addEventListener:()=>({remove(){}})}},
    '@/ui/login-storyboard':{useLoginStoryboard:()=>({elapsed:clock,ready})},
    'expo-router':{router:{setParams:params=>routeUpdates.push(params)},useLocalSearchParams:()=>params},
    'react-native-reanimated':reanimated,
    '@/ui/use-reduced-motion':{useReducedMotion:()=>app},
    '@/ui/login-handoff-state':state,
  });
  return {effects,timings,routeUpdates,state,hooks};
}

test('login playExit skips all timers with OS or app motion disabled and calls completion only once',async()=>{
  for(const reduced of [{system:true},{app:true}]) {
    const f=loginMotionFixture(reduced);const motion=f.hooks.useLoginExitMotion(380,410);
    let navigated=0;await motion.playExit(()=>navigated++);
    assert.equal(navigated,1);assert.equal(f.timings.length,0);assert.equal(motion.canAnimate(),false);
  }
  const f=loginMotionFixture();const motion=f.hooks.useLoginExitMotion(380,410);let navigated=0;
  const pending=motion.playExit(()=>navigated++);
  assert.equal(navigated,1);assert.equal(f.timings.length,0);
  assert.equal(motion.formStyle().opacity,1);
  assert.equal(motion.heroStyle().height,undefined);
  await pending;
  assert.equal(navigated,1);
});

test('automatic Home never animates; a matching arrival cleans route params after completion',()=>{
  const auto=loginMotionFixture();const idle=auto.hooks.useLoginArrivalMotion(0.5,'green','gold');
  auto.effects.forEach(fn=>fn());assert.equal(auto.timings.length,0);assert.equal(idle.fromLogin,false);
  assert.equal(idle.ringProps().stroke,'green');assert.equal(idle.ringProps().strokeDashoffset,88);
  const params={fromLogin:'true',loginTransition:'1'};
  const f=loginMotionFixture({params});const id=f.state.beginLoginHandoff();
  f.state.succeedLoginHandoff(id,true);f.state.prepareLoginArrival(id);
  const motion=f.hooks.useLoginArrivalMotion(0,'green','gold');
  assert.equal(motion.fromLogin,true);assert.equal(motion.ringProps().stroke,'green');
  f.effects.forEach(fn=>fn());assert.equal(f.timings[0].options.duration,1200);
  f.timings[0].callback(true);
  assert.equal(f.state.holdsAuthRedirect(),false);
  assert.deepEqual(f.routeUpdates,[{fromLogin:undefined,loginTransition:undefined}]);
});


test('keyboard visibility scrolls hidden inputs into the available viewport without double-counting resize',()=>{
  const {keyboardScrollDelta}=load('src/ui/keyboard-geometry.ts');
  assert.equal(keyboardScrollDelta({inputTop:610,inputHeight:52,viewportTop:24,viewportHeight:760,keyboardTop:500}),178);
  assert.equal(keyboardScrollDelta({inputTop:460,inputHeight:52,viewportTop:24,viewportHeight:430,keyboardTop:500}),74);
  assert.equal(keyboardScrollDelta({inputTop:200,inputHeight:52,viewportTop:24,viewportHeight:430,keyboardTop:500}),0);
  assert.equal(keyboardScrollDelta({inputTop:20,inputHeight:52,viewportTop:24,viewportHeight:430,keyboardTop:500}),-20);
});

test('keyboard geometry handles tall multiline fields, floating keyboard, and zero-height view safely',()=>{
  const {keyboardScrollDelta}=load('src/ui/keyboard-geometry.ts');
  assert.equal(keyboardScrollDelta({inputTop:300,inputHeight:600,viewportTop:24,viewportHeight:430,keyboardTop:500}),260);
  assert.equal(keyboardScrollDelta({inputTop:300,inputHeight:52,viewportTop:24,viewportHeight:430,keyboardTop:320}),48);
  assert.equal(keyboardScrollDelta({inputTop:300,inputHeight:52,viewportTop:24,viewportHeight:0,keyboardTop:500}),0);
  assert.equal(keyboardScrollDelta({inputTop:150,inputHeight:52,viewportTop:24,viewportHeight:700}),0);
});


test('Alu crossfade is success-only; outgoing Login stays visible until Home exists',()=>{
  const h=load('src/ui/login-handoff-state.ts');
  assert.equal(h.loginRouteAnimation(false),'none');
  const id=h.beginLoginHandoff();assert.equal(h.loginRouteAnimation(false),'none');
  h.succeedLoginHandoff(id,true);assert.equal(h.loginRouteAnimation(false),'none');
  h.prepareLoginArrival(id);assert.equal(h.loginRouteAnimation(false),'none');
  assert.equal(h.loginRouteAnimation(true),'none');
  h.finishLoginHandoff(id);assert.equal(h.loginRouteAnimation(false),'none');
});


test('storyboard flight stays continuous at delivery and lands exactly in the measured slot',()=>{
 const {storyboardGeometry,mascotAt,storyboardBeat}=load('src/ui/login-storyboard-geometry.ts');
 for(const width of [320,412,768]) {
   const slot={x:width-146,y:106,width:112,height:120};
   const g=storyboardGeometry({x:0,y:24,width,height:820},{x:24,y:340,width:width-48,height:260},slot);
   const before=mascotAt(799.999,g),after=mascotAt(800,g),end=mascotAt(1200,g);
   assert.ok(Math.abs(before.x-after.x)<0.1 && Math.abs(before.y-after.y)<0.1);
   assert.ok(Math.abs(end.x-(slot.x+slot.width/2))<0.001);
   assert.ok(Math.abs(end.y-(slot.y+slot.height/2-24))<0.001);
   assert.equal(end.size,120);
   for(let ms=0;ms<=1200;ms+=20){const p=mascotAt(ms,g);assert.ok([p.x,p.y,p.size].every(Number.isFinite));assert.ok(p.x>=0&&p.x<=width);}
 }
 assert.equal(storyboardBeat(0,250,550),0);
 assert.equal(storyboardBeat(800,250,550),1);
});


test('storyboard waits for measured targets and releasing an unmounted Home clears the pending handoff',()=>{
 const f=loginMotionFixture({params:{fromLogin:'true',loginTransition:'1'},ready:false});
 const id=f.state.beginLoginHandoff();f.state.succeedLoginHandoff(id,true);f.state.prepareLoginArrival(id);
 const motion=f.hooks.useLoginArrivalMotion(0,'green','gold');assert.equal(motion.fromLogin,true);
 const cleanup=f.effects.map(fn=>fn()).filter(fn=>typeof fn==='function');
 assert.equal(f.timings.length,0);assert.equal(f.state.holdsAuthRedirect(),true);
 cleanup.forEach(fn=>fn());assert.equal(f.state.holdsAuthRedirect(),false);
});


test('mascot rendering is explicitly bounded and delivery pauses before the measured landing',()=>{
 const {storyboardGeometry,mascotAt,mascotImageBox,loginGhostFrame}=load('src/ui/login-storyboard-geometry.ts');
 for(const width of [320,412,768]){
  const g=storyboardGeometry({x:0,y:24,width,height:820},{x:24,y:340,width:width-48,height:260},{x:width-146,y:106,width:112,height:120});
  const box=mascotImageBox(g.size);
  assert.equal(box.width,g.size);assert.equal(box.height,g.size);
  assert.ok(box.width<=150 && box.height<=150);
  assert.deepEqual(mascotAt(700,g),mascotAt(800,g));
  const frame=loginGhostFrame({x:0,y:24,width,height:820},24,20);
  assert.equal(frame.y,48);assert.equal(frame.height,776);
 }
});

test('assignment watch only refreshes changed assignments and backs off on failure', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { watchAssignments } = load('src/sync/assignment-watch.ts');
  let reads = 0, updates = 0;
  const stop = watchAssignments('old', async () => {
    reads++;
    if (reads === 2) throw new Error('network');
    return { revision: reads === 1 ? 'old' : 'new' };
  }, async () => { updates++; });
  for (const ms of [8000, 8000, 19999]) {
    t.mock.timers.tick(ms);
    await settle();
    assert.equal(updates, 0);
  }
  t.mock.timers.tick(1);
  await settle();
  assert.equal(updates, 1);
  stop();
  t.mock.timers.tick(60000);
  assert.equal(reads, 3);
});

test('assignment watch aborts late responses after logout or backgrounding', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { watchAssignments } = load('src/sync/assignment-watch.ts');
  let finish, signal, reads = 0, updates = 0;
  const stop = watchAssignments('old', current => {
    reads++;
    signal = current;
    return new Promise(resolve => { finish = resolve; });
  }, async () => { updates++; });
  t.mock.timers.tick(80000);
  assert.equal(reads, 1);
  stop();
  assert.equal(signal.aborted, true);
  finish({ revision: 'new' });
  await settle();
  assert.equal(updates, 0);
});

async function conflictFixture(t) {
  const f = await surveyFixture();
  t.after(() => f.sqlite.close());
  const profile = { ...f.profile, workspaces: ['surveys', 'installations'], permissions: [] };
  const item = { id: 26, mobile_uuid: 'panel', product_id: null, product_name: 'Panel', group_code: null,
    group_title: null, measurements: {}, quantity: 5, notes: 'server', sort_order: 0, billing_unit: 'unit', volume: null };
  const server = { ...f.survey, version: 5, items: [item] };
  const next = { ...f.survey, id: 2, public_id: 'push-10', survey_number: 'SRV-10' };
  const payload = { surveyId: 1, mobileUuid: 'panel', version: 4, quantity: 2, notes: 'phone', productName: 'Panel' };
  await f.surveys.upsertSurveyItemLocal({ ...payload, localUuid: 'panel', measurements: {}, productId: null });
  await f.queue.enqueueOperation(profile, { resourceType: 'survey_item', action: 'survey.item.upsert', payload });
  const [old] = await f.queue.listQueuedOperations(profile);
  await f.queue.markOperationFailed(old.operation_uuid, 'Survey berubah di server (server version 5, device version 4).');
  class ApiError extends Error { status = 409; }
  const calls = [];
  const api = {
    surveyDetailRequest: async () => structuredClone(server),
    surveySnapshotRequest: async () => ({ surveys: structuredClone([server, next]) }),
    upsertSurveyItemRequest: async data => {
      calls.push(data);
      if (data.surveyId !== 1) return;
      if (data.version !== server.version) throw new ApiError('version conflict');
      server.version++;
      item.quantity = data.quantity;
      item.notes = data.notes;
    },
  };
  const deps = {
    '@/database/db': f.database, '@/database/survey-write-lock': f.lock,
    '@/database/repositories/surveys': f.surveys, '@/database/repositories/survey-photos': f.photos,
    '@/database/repositories/field-events': f.events, '@/sync/queue': f.queue, '@/api/surveys': api,
    '@/sync/scheduler': { isTransientStatus }, '@/api/client': { ApiError }, 'expo-file-system/legacy': {},
  };
  deps['@/sync/survey-operations'] = load('src/sync/survey-operations.ts', deps);
  const resolver = load('src/sync/survey-conflicts.ts', deps);
  const checkpoints = [];
  const installations = [];
  const engine = load('src/sync/engine.ts', {
    ...deps, '@/device/identity': { getOrCreateDeviceUuid: async () => 'test' },
    '@/sync/photo-cache': { cacheServerPhotos: async () => [] },
    '@/api/products': { productSnapshotRequest: async () => ({ products: [] }) },
    '@/database/repositories/products': { replaceProducts: async () => {} },
    '@/database/repositories/sync-state': { getSyncState: async () => null, setSyncState: async () => {} },
    '@/database/repositories/installation-photos': {},
    '@/sync/installation-operations': { processInstallationQueue: async () => ({ notice: null }) },
    '@/api/installations': { installationSnapshotRequest: async () => ({ installations: [] }) },
    '@/database/repositories/installations': { replaceInstallationSnapshot: async () => installations.push(true) },
    '@/api/sync': {
      syncBootstrapRequest: async () => ({ profile, capabilities: { survey_sync: true, installation_sync: true }, assignment_revision: 'new' }),
      syncCheckpointRequest: async input => { checkpoints.push(input.pendingOperationsCount); return { server_time: 'now' }; },
    },
  });
  return { ...f, ...resolver, profile, server, payload, old, calls, installations, checkpoints,
    sync: () => engine.runFieldSync(profile) };
}

test('R02: blocked item survives snapshots while push target, other writes and installation refresh proceed', async t => {
  const f = await conflictFixture(t);
  await f.photos.insertQueuedSurveyPhoto({ localUuid: 'evidence', surveyId: 1, category: 'location',
    originalName: 'a.jpg', localUri: 'file:///a.jpg', mime: 'image/jpeg' });
  await f.queue.enqueueOperation(f.profile, { resourceType: 'survey_photo', action: 'survey.photo.upload',
    payload: { surveyId: 1, mobileUuid: 'evidence' } });
  await f.queue.enqueueOperation(f.profile, { resourceType: 'survey_item', action: 'survey.item.upsert',
    payload: { ...f.payload, surveyId: 2, mobileUuid: 'other' } });
  const result = await f.sync();
  assert.equal(result.assignmentRevision, 'new');
  assert.equal(result.conflicts.length, 1);
  assert.equal((await f.surveys.getSurveyByPublicId(f.profile, 'push-10')).id, 2);
  assert.equal((await f.surveys.getSurvey(f.profile, 1)).items[0].quantity, 2);
  assert.equal((await f.photos.getSurveyPhoto('evidence')).local_uri, 'file:///a.jpg');
  await f.sync();
  assert.deepEqual(f.calls.map(c => c.surveyId), [1, 2]);
  assert.deepEqual(f.checkpoints, [2, 2]);
  assert.equal(f.installations.length, 2);
  assert.equal(f.server.items[0].quantity, 5);
});

for (const choice of ['local', 'server']) {
  test('R02: explicit ' + choice + ' choice survives repeated sync without duplication', async t => {
    const f = await conflictFixture(t);
    const [review] = (await f.sync()).conflicts;
    const values = f.conflictValues(review);
    assert.equal(values.remote.quantity, 5);
    assert.equal(values.local.quantity, 2);
    assert.equal(await f.resolveSurveyConflict(f.profile, review, choice), true);
    assert.equal(await f.resolveSurveyConflict(f.profile, review, choice), false);
    assert.equal((await f.sync()).pendingCount, 0);
    assert.equal((await f.sync()).conflicts.length, 0);
    const saved = await f.surveys.getSurvey(f.profile, 1);
    assert.equal(saved.items.length, 1);
    assert.equal(saved.items[0].quantity, choice === 'local' ? 2 : 5);
    assert.equal(f.calls.length, choice === 'local' ? 2 : 1);
    if (choice === 'local') {
      assert.equal(f.calls[1].version, 5);
      assert.notEqual(f.calls[1].idempotencyKey, f.old.idempotency_key);
    }
  });
}

test('R02: stale review and revoked assignment cannot resolve or discard queued evidence', async t => {
  const f = await conflictFixture(t);
  const [review] = (await f.sync()).conflicts;
  f.server.version++;
  assert.equal(await f.resolveSurveyConflict(f.profile, review, 'server'), false);
  await f.surveys.replaceSurveySnapshot(f.profile, [], new Set([1]));
  assert.equal(await f.surveys.getSurveyByPublicId(f.profile, 'survey-one'), null);
  assert.equal((await f.surveys.listSurveys(f.profile)).length, 0);
  assert.equal(await f.resolveSurveyConflict(f.profile, review, 'local'), false);
  assert.equal(await f.queue.getPendingOperationCount(f.profile), 1);
  await f.sync();
  assert.equal((await f.surveys.getSurvey(f.profile, 1)).items[0].quantity, 2);
});

test('R02: queued edits require individual review even if a later version matches by coincidence', async t => {
  const f = await conflictFixture(t);
  await f.queue.enqueueOperation(f.profile, { resourceType: 'survey_item', action: 'survey.item.delete',
    payload: { surveyId: 1, mobileUuid: 'panel', version: 5 } });
  const [first] = (await f.sync()).conflicts;
  await f.resolveSurveyConflict(f.profile, first, 'server');
  const [next] = (await f.sync()).conflicts;
  assert.equal(next.operation.action, 'survey.item.delete');
  assert.equal(f.conflictValues(next).local, null);
  assert.equal(await f.resolveSurveyConflict(f.profile, next, 'server'), true);
  assert.equal((await f.sync()).pendingCount, 0);
  assert.equal(f.server.items[0].quantity, 5);
});

test('R02: failed local transaction preserves both original queue and local measurement', async t => {
  const f = await conflictFixture(t);
  const [review] = (await f.sync()).conflicts;
  f.sqlite.exec("CREATE TRIGGER fail_resolution BEFORE UPDATE ON surveys BEGIN SELECT RAISE(ABORT, 'write failed'); END");
  await assert.rejects(f.resolveSurveyConflict(f.profile, review, 'server'), /write failed/);
  assert.equal((await f.surveys.getSurvey(f.profile, 1)).items[0].quantity, 2);
  assert.equal((await f.queue.listQueuedOperations(f.profile))[0].operation_uuid, f.old.operation_uuid);
});

test('R02/S01: foreground push refreshes assignments and notification tap opens the new survey during conflict', async t => {
  const f = await conflictFixture(t);
  let receive, tap, finished;
  const routes = [];
  const notifications = {
    setNotificationHandler() {},
    addNotificationReceivedListener(handler) { receive = handler; },
    addNotificationResponseReceivedListener(handler) { tap = handler; },
    getLastNotificationResponseAsync: async () => null,
    clearLastNotificationResponseAsync: async () => {},
  };
  const react = {
    createContext: () => ({}), useMemo: fn => fn(), useCallback: fn => fn, useRef: current => ({ current }),
    useState: value => [value, () => {}], useEffect: fn => fn(),
  };
  const { PushNotificationProvider } = load('src/notifications/push-provider.tsx', {
    react, 'react/jsx-runtime': { jsx() {} }, 'expo-notifications': notifications, 'expo-secure-store': {},
    'expo-router': { router: { push: route => routes.push(route) } }, 'react-native': {},
    '@/auth/session-provider': { useSession: () => ({ status: 'authenticated', profile: f.profile }) },
    '@/database/repositories/installations': {}, '@/database/repositories/surveys': f.surveys,
    '@/i18n/use-field-i18n': { useFieldI18n: () => ({}) },
    '@/notifications/register': { registerForAssignmentPushAsync: async () => ({ status: 'registered' }) },
    '@/sync/sync-provider': { useSync: () => ({ connectivity: 'online', syncNow: () => finished = f.sync() }) },
  });
  PushNotificationProvider({});
  const notification = { request: { identifier: 'test-push', content: { data: { resource: 'survey', public_id: 'push-10' } } } };
  receive(notification);
  assert.equal((await finished).conflicts.length, 1);
  tap({ notification });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(routes, [{ pathname: '/surveys/[id]', params: { id: '2' } }]);
  assert.equal(await f.queue.getPendingOperationCount(f.profile), 1);
});

test('R02: database upgrade retains build 14 queued edits and cached survey', async t => {
  const f = await conflictFixture(t);
  f.sqlite.exec('ALTER TABLE surveys DROP COLUMN assignment_hidden; DELETE FROM schema_migrations WHERE version = 11;');
  await f.database.initializeDatabase();
  await f.database.initializeDatabase();
  assert.equal((await f.queue.listQueuedOperations(f.profile))[0].operation_uuid, f.old.operation_uuid);
  assert.equal((await f.surveys.getSurvey(f.profile, 1)).items[0].quantity, 2);
  const result = await f.sync();
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.pendingCount, 1);
});
