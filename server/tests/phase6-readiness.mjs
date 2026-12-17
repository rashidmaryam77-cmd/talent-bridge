// Run from server/ after the frontend and backend builds. Node 22.13+ is needed for node:sqlite.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import {
  copyFileSync, existsSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const root = resolve('..');
const working = realpathSync(join(root, 'database/backend/database/talent_bridge_ai.db'));
const freshArgument = process.argv.find((arg) => arg.startsWith('--fresh='));
const olderArgument = process.argv.find((arg) => arg.startsWith('--older='));
assert.ok(!(freshArgument && olderArgument), 'Choose --fresh or --older.');
function resolveOlderFixture() {
  if (olderArgument) return realpathSync(olderArgument.slice('--older='.length));
  const backups = join(root, 'database/backups');
  const older = readdirSync(backups).filter((name) => /^talent_bridge_ai\.before-phase-6.*\.db$/i.test(name));
  assert.equal(older.length, 1, 'Provide --older=<pre-governance SQLite path>.');
  return realpathSync(join(backups, older[0]));
}
const sourceFile = freshArgument
  ? realpathSync(freshArgument.slice('--fresh='.length))
  : resolveOlderFixture();
assert.notEqual(sourceFile, working);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const before = sha(working);
const sourceHash = sha(sourceFile);
const sidecars = ['-wal', '-shm', '-journal'];
const noWorkingSidecars = () => assert.ok(sidecars.every((ext) => !existsSync(working + ext)));
noWorkingSidecars();
const temp = mkdtempSync(join(tmpdir(), 'talentbridge-readiness-'));
const upgradeSql = readFileSync(join(root, 'database/schema-updates/phase_6_governance_foundation.sql'), 'utf8');
const discoverabilitySql = readFileSync(join(root, 'server/prisma/migrations/20261213000000_add_candidate_discoverability/migration.sql'), 'utf8');
const savedJobsSql = readFileSync(join(root, 'server/prisma/migrations/20261214000000_add_saved_jobs/migration.sql'), 'utf8');
const readOnly = (name) => new DatabaseSync(pathToFileURL(name).href + '?mode=ro&immutable=1', { readOnly: true });
const tables = (db) => db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_prisma_migrations' ORDER BY name").all().map(({name}) => name);
const columns = (db, table) => db.prepare('SELECT * FROM pragma_table_info(?) ORDER BY cid').all(table);
const indexes = (db, table) => db.prepare('SELECT * FROM pragma_index_list(?)').all(table);
const sqlOf = (db, table) => db.prepare('SELECT sql FROM sqlite_schema WHERE name=?').get(table).sql;
function quality(db) {
  assert.deepEqual(db.prepare('PRAGMA integrity_check').all().map((row) => row.integrity_check), ['ok']);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
}
function governance(db) {
  return ['organizations', 'professional_fields'].map((table) => columns(db, table).some((col) => col.name === 'status'))
    .concat(columns(db, 'audit_events').some((col) => col.name === 'details'),
      ['ix_audit_events_created_at_audit_id', 'ix_audit_events_target_created_at_audit_id']
        .map((name) => indexes(db, 'audit_events').some((index) => index.name === name)));
}
function createUpgradeFixture(file, seedHistory) {
  assert.ok(!existsSync(file));
  const source = readOnly(sourceFile);
  const ddl = source.prepare("SELECT sql FROM sqlite_schema WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL ORDER BY type DESC,name").all();
  source.close();
  const db = new DatabaseSync(file);
  assert.equal(realpathSync(db.prepare('PRAGMA database_list').get().file), realpathSync(file));
  assert.notEqual(realpathSync(file), working);
  db.exec('PRAGMA foreign_keys=ON');
  for (const entry of ddl) db.exec(entry.sql);
  if (seedHistory) {
    db.exec("INSERT INTO users(user_id,name,email,password_hash,role,status) VALUES (1,'Synthetic Owner','old-owner@example.invalid','unused-test-fixture','EMPLOYER','ACTIVE'), (2,'Synthetic Applicant','old-seeker@example.invalid','unused-test-fixture','JOB_SEEKER','ACTIVE')");
    db.exec("INSERT INTO organizations(organization_id,owner_user_id,organization_name) VALUES (1,1,'Synthetic Existing Organization')");
    db.exec("INSERT INTO professional_fields(field_id,field_name,configured_rules) VALUES (1,'Synthetic Existing Field','Old synthetic note')");
    db.exec("INSERT INTO job_seeker_profiles(profile_id,user_id,full_name) VALUES (1,2,'Synthetic Applicant')");
    db.exec("INSERT INTO vacancies(vacancy_id,organization_id,field_id,title,job_type,description,status) VALUES (1,1,1,'Synthetic vacancy','Full-time','Synthetic description','PUBLISHED')");
    db.exec("INSERT INTO applications(application_id,profile_id,vacancy_id,current_status) VALUES (1,1,1,'Submitted')");
    db.exec("INSERT INTO application_status_history(history_id,application_id,new_status,changed_by_user_id) VALUES (1,1,'Submitted',2)");
    db.exec("INSERT INTO audit_events(audit_id,actor_type,actor_user_id,action,target_type,target_id) VALUES (1,'USER',2,'SYNTHETIC_PRE_GOVERNANCE','application',1)");
  }
  const beforeTables = tables(db);
  const originalColumns = beforeTables.map((table) => columns(db, table).map(({name}) => '"' + name + '"').join(','));
  const retainedRows = () => beforeTables.map((table, i) => db.prepare('SELECT ' + originalColumns[i] + ' FROM "' + table + '" ORDER BY rowid').all());
  const rows = retainedRows();
  assert.deepEqual(governance(db), Array(5).fill(false));
  db.exec(upgradeSql);
  assert.deepEqual(governance(db), Array(5).fill(true));
  assert.deepEqual(retainedRows(), rows);
  assert.deepEqual(tables(db), beforeTables);
  for (const table of ['organizations','professional_fields']) {
    const status = columns(db, table).find((column) => column.name === 'status');
    assert.equal(status.notnull, 1);
    assert.match(status.dflt_value, /ACTIVE/);
    assert.match(sqlOf(db,table), /CHECK\s*\(\s*status IN \('ACTIVE', 'INACTIVE'\)/i);
    if (seedHistory) {
      assert.equal(db.prepare('SELECT status FROM ' + table).get().status, 'ACTIVE');
      assert.throws(() => db.exec("UPDATE " + table + " SET status='WRONG'"), /CHECK/);
    }
  }
  assert.ok(columns(db,'professional_fields').some(({name}) => name==='configured_rules'));
  if (seedHistory) {
    assert.throws(() => db.exec(upgradeSql), /duplicate column name/i);
    db.exec('ROLLBACK');
    assert.deepEqual(retainedRows(), rows);
    assert.deepEqual(governance(db), Array(5).fill(true));
  }
  db.exec(discoverabilitySql);
  db.exec(savedJobsSql);
  const upgradedTables = tables(db);
  assert.equal(upgradedTables.length, 21);
  assert.deepEqual(retainedRows(), rows);
  if (seedHistory) {
    assert.equal(db.prepare('SELECT isDiscoverable FROM job_seeker_profiles').get().isDiscoverable, 0);
  }
  const original = readOnly(working);
  try {
    assert.deepEqual(upgradedTables, tables(original));
    for (const table of upgradedTables) {
      const info = (connection) => columns(connection,table).map(({name,type,notnull,dflt_value,pk}) => ({name,type,notnull,dflt_value,pk})).sort((x,y) => x.name.localeCompare(y.name));
      const fk = (connection) => connection.prepare('SELECT * FROM pragma_foreign_key_list(?) ORDER BY id, seq').all(table);
      const unique = (connection) => indexes(connection,table).filter((index) => index.unique).map(({name}) =>
        connection.prepare('SELECT name FROM pragma_index_info(?) ORDER BY seqno').all(name).map((col) => col.name).join(',')).sort();
      assert.deepEqual(info(db),info(original), table + ' columns, keys and defaults');
      assert.deepEqual(fk(db),fk(original),table + ' foreign keys');
      assert.deepEqual(unique(db),unique(original),table + ' unique constraints');
    }
  } finally { original.close(); }
  quality(db);
  db.close();
  return upgradedTables.length;
}

const fixture = join(temp, freshArgument ? 'fresh-smoke.db' : 'upgraded-empty.db');
const browserFile = join(temp,'upgraded-browser.db');
const checkedFiles = [fixture];
if (freshArgument) {
  assert.ok(sidecars.every((ext) => !existsSync(sourceFile + ext)), 'Fresh fixture must be closed.');
  const db = readOnly(sourceFile);
  try {
    const names = tables(db);
    assert.equal(names.length, 21);
    assert.deepEqual(governance(db), Array(5).fill(true));
    for (const name of names) {
      assert.equal(db.prepare('SELECT rowid FROM "' + name.replaceAll('"', '""') + '" LIMIT 1').get(), undefined);
    }
    quality(db);
  } finally { db.close(); }
  copyFileSync(sourceFile, fixture);
  assert.equal(sha(fixture), sourceHash);
  console.log('PASS verified empty SQLAlchemy database and exact smoke-test copy');
} else {
  const historyFile = join(temp, 'upgraded-history.db');
  console.log('PASS upgrade of synthetic older records and schema comparison across ' +
    createUpgradeFixture(historyFile,true) + ' tables');
  checkedFiles.push(historyFile);
  createUpgradeFixture(fixture,false);
}
const serve = process.argv.includes('--serve');
if (serve) {
  assert.ok(!existsSync(browserFile));
  copyFileSync(fixture,browserFile);
  checkedFiles.push(browserFile);
}
const adminPassword = process.env.PHASE6_QA_PASSWORD ?? randomBytes(24).toString('base64url');
const adminEmail = 'phase6-readiness-admin@example.invalid';
const categories = ['Healthcare','Education','Engineering','Technology','Business'];
const origin = 'http://localhost:4173';
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = origin;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.AUTH_COOKIE_NAME = 'tb_auth_token';
process.env.CSRF_COOKIE_NAME = 'tb_csrf_token';
process.env.ADMIN_EMAIL = adminEmail;
process.env.ADMIN_NAME = 'Synthetic Readiness Administrator';
process.env.ADMIN_PASSWORD = adminPassword;
process.env.RATE_LIMIT_MAX = '500';
process.env.AUTH_LOGIN_RATE_LIMIT_MAX = '40';
const setDatabase = (file) => {
  assert.notEqual(realpathSync(file),working);
  process.env.DATABASE_URL='file:'+realpathSync(file).replaceAll('\\','/');
};
setDatabase(serve ? browserFile : fixture);
const { prisma } = await import('../dist/config/prisma.js');
const { createApp } = await import('../dist/app.js');
async function confirmTarget(file) {
  const db = (await prisma.$queryRawUnsafe('PRAGMA database_list')).find((row) => row.name === 'main');
  assert.equal(realpathSync(db.file), realpathSync(file));
  assert.notEqual(realpathSync(db.file), working);
}
function bootstrap() {
  const result = spawnSync(process.execPath,['dist/scripts/seedAdmin.js'],{env:process.env,encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,'Existing admin bootstrap exited unsuccessfully');
}
let server;
let preview;
let failOverview = false;
let delayedPostCount = 0;
let delayField = false;
const app = createApp();
function start(port) {
  return createServer((req,res) => {
    const pathname = req.url?.split('?')[0];
    if (failOverview && pathname === '/api/admin/overview') {
      res.writeHead(503,{'Content-Type':'application/json','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'});
      res.end(JSON.stringify({status:'error',message:'Synthetic overview outage. Use Refresh to try again.'}));
      return;
    }
    if (delayField && req.method === 'POST' && pathname === '/api/admin/fields') {
      delayedPostCount++;
      setTimeout(() => app(req,res),2200);
      return;
    }
    app(req,res);
  }).listen(port,'127.0.0.1');
}
function stopServer() {
  return server ? new Promise((resolveClose) => server.close(resolveClose)) : Promise.resolve();
}
async function request(method,route,body,session,status) {
  const port = server.address().port;
  const response = await fetch('http://127.0.0.1:'+port+'/api'+route,{
    method,
    headers:{'Content-Type':'application/json',...(session ? {Cookie:session.cookie,'X-CSRF-Token':session.csrf} : {})},
    body:body===undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status,status,method+' '+route+' '+(data.message ?? ''));
  return { data,cookies:response.headers.getSetCookie() };
}
async function signIn(email,status=200) {
  const { cookies } = await request('POST','/auth/login',{email,password:adminPassword},undefined,status);
  if (status!==200) return;
  const values=cookies.map((cookie) => cookie.split(';')[0]);
  const csrf=values.find((value) => value.startsWith('tb_csrf_token='));
  assert.ok(csrf && values.some((value) => value.startsWith('tb_auth_token=')));
  return { cookie: values.join('; '), csrf: csrf.split('=')[1] };
}
const call = (method,route,body,session,status=200) => request(method,route,body,session,status).then((reply) => reply.data);
const get = (route,session,status=200) => call('GET',route,undefined,session,status);
const identity = (name,email,role='JOB_SEEKER') => ({fullName:name,email,role,password:adminPassword,confirmPassword:adminPassword});
const createField = (admin,name) => call('POST','/admin/fields',{name},admin,201).then(({field}) => field);
const register = (role,email,extra={}) => call('POST','/auth/register',{...identity('Synthetic '+role,email,role),...extra},undefined,201);
const vacancy = (field) => ({title:'Synthetic Readiness Vacancy',department:'Synthetic',location:'Test City',
  employmentType:'Full-time',professionalField:field,openings:1,experienceLevel:'Entry Level',mode:'publish',
  description:'Synthetic vacancy for database readiness acceptance only.',
  requirements:{skills:[{text:'Testing',priority:'mandatory'}],education:[],experience:[],certifications:[],otherQualifications:[]}});

try {
  if (!serve) {
    await confirmTarget(fixture);
    bootstrap();
    bootstrap();
    assert.equal(await prisma.users.count({where:{email:adminEmail,role:'ADMIN',status:'ACTIVE'}}),1);
    assert.equal(await prisma.audit_events.count({where:{action:'ADMIN_SEEDED'}}),1);
    const { Prisma } = await import('@prisma/client');
    const disk = readOnly(fixture);
    try {
      assert.equal(Prisma.dmmf.datamodel.models.length,21);
      for(const model of Prisma.dmmf.datamodel.models) {
        const cols = columns(disk,model.dbName ?? model.name).map(({name})=>name).sort();
        assert.deepEqual(model.fields.filter(({kind})=>kind==='scalar').map(({dbName,name})=>dbName ?? name).sort(),cols);
      }
    } finally { disk.close(); }
    console.log('PASS Prisma confirmed isolated target, 21 model column sets and idempotent established admin bootstrap');
    server = start(0);
    await once(server,'listening');
    assert.equal((await get('/health')).status,'ok');
    assert.equal((await get('/health/database')).status,'ok');
    const admin = await signIn(adminEmail);
    const empty = await get('/admin/overview',admin);
    assert.equal(empty.stats.totalUsers,1);
    assert.equal(empty.stats.totalFields,0);
    assert.deepEqual((await get('/professional-fields')).fields,[]);
    const fields = [];
    for (const name of categories) fields.push(await createField(admin,name));
    assert.deepEqual((await get('/professional-fields')).fields.map(({name})=>name).sort(),[...categories].sort());
    const seekerMail='phase6-readiness-seeker@example.invalid';
    const employerMail='phase6-readiness-employer@example.invalid';
    await register('JOB_SEEKER',seekerMail,{jobSeeker:{professionalField:'Healthcare',location:'Test City'}});
    await register('EMPLOYER',employerMail,{employer:{organizationName:'Synthetic Existing Employer',organizationLocation:'Test City'}});
    const seeker = await signIn(seekerMail);
    const employer = await signIn(employerMail);
    const current = (await get('/profile',seeker)).profile;
    assert.equal(current.professional.professionalField,'Healthcare');
    current.professional.professionalField='Engineering';
    current.preferences.preferredField='Engineering';
    const profile = (await call('PUT','/profile',current,seeker)).profile;
    assert.equal(profile.professional.professionalField,'Engineering');
    const createdVacancy = (await call('POST','/employer/vacancies',vacancy('Business'),employer,201)).vacancy;
    assert.equal(createdVacancy.professionalField,'Business');
    const engineering = fields.find((field)=>field.name==='Engineering');
    await call('PATCH','/admin/fields/'+engineering.id+'/status',{status:'INACTIVE'},admin);
    assert.ok(!(await get('/professional-fields')).fields.some(({name})=>name==='Engineering'));
    assert.equal((await get('/profile',seeker)).profile.professional.professionalField,'Engineering');
    assert.equal((await call('PUT','/profile',current,seeker)).profile.professional.professionalField,'Engineering');
    const { user } = await call('POST','/admin/users',identity('Synthetic Managed Account','phase6-managed@example.invalid'),admin,201);
    await call('PUT','/admin/users/'+user.id,{fullName:'Synthetic Edited Account',email:user.email},admin);
    await call('PATCH','/admin/users/'+user.id+'/status',{status:'INACTIVE'},admin);
    await signIn(user.email,403);
    const paired = (await call('POST','/admin/users',{
      ...identity('Synthetic Managed Employer','phase6-managed-employer@example.invalid','EMPLOYER'),
      employer:{organizationName:'Synthetic Managed Organization',organizationType:'Company',organizationLocation:'Test City'}
    },admin,201)).user;
    const org = (await get('/admin/overview',admin)).organizations.find(({ownerEmail})=>ownerEmail===paired.email);
    await call('PUT','/admin/organizations/'+org.id,{name:'Synthetic Edited Organization'},admin);
    await call('PATCH','/admin/organizations/'+org.id+'/status',{status:'INACTIVE'},admin);
    const orgOwner = await signIn(paired.email);
    await call('POST','/employer/vacancies',vacancy('Business'),orgOwner,409);
    await call('PUT','/admin/fields/'+fields[0].id,{name:'Healthcare',description:'Edited synthetic description'},admin);
    await call('POST','/admin/fields',{name:' '},admin,400);
    await call('POST','/admin/fields',{name:'Technology'},admin,409);
    await call('POST','/admin/fields',{name:'Denied without CSRF'},{...admin,csrf:'invalid'},403);
    for(const route of ['/admin/overview','/admin/audit-events']) {
      await get(route,undefined,401);
      for(const session of [seeker,employer,orgOwner]) await get(route,session,403);
    }
    await prisma.$disconnect();
    await confirmTarget(fixture);
    const overview = await get('/admin/overview',admin);
    assert.equal(overview.stats.totalFields,5);
    assert.ok(overview.users.some((row)=>row.id===user.id&&row.status==='INACTIVE'&&row.name==='Synthetic Edited Account'));
    assert.ok(overview.organizations.some((row)=>row.id===org.id&&row.status==='INACTIVE'&&row.name==='Synthetic Edited Organization'));
    const audit = await get('/admin/audit-events?limit=50',admin);
    for(const action of ['ADMIN_SEEDED','ADMIN_USER_CREATED','ADMIN_USER_UPDATED','ADMIN_USER_STATUS_INACTIVE',
      'ADMIN_ORGANIZATION_CREATED','ADMIN_ORGANIZATION_UPDATED','ADMIN_ORGANIZATION_STATUS_INACTIVE',
      'PROFESSIONAL_FIELD_CREATED','PROFESSIONAL_FIELD_UPDATED','PROFESSIONAL_FIELD_STATUS_INACTIVE']) {
      assert.ok(audit.events.some((row)=>row.action===action),action);
    }
    for(const response of [audit,overview]) {
      const json=JSON.stringify(response);
      assert.ok(!json.includes(adminPassword));
      assert.doesNotMatch(json,/"(?:passwordHash|password_hash|csrfToken|token|rawCv|details)"\s*:/);
    }
    console.log('PASS ' + (freshArgument ? 'fresh SQLAlchemy' : 'upgraded') +
      ' DB health, auth, full FR-46/47 smoke and audit, five-category catalog, profile/vacancy selection, inactive field history, reconnect, validation, roles and CSRF');

  } else {
    await confirmTarget(browserFile);
    bootstrap();
    server=start(5000);
    await once(server,'listening');
    const admin=await signIn(adminEmail);
    const seekerEmail='phase6-readiness-seeker@example.invalid';
    const employerEmail='phase6-readiness-employer@example.invalid';
    await register('JOB_SEEKER',seekerEmail,{jobSeeker:{location:'Test City'}});
    await register('EMPLOYER',employerEmail,{employer:{organizationName:'Synthetic Readiness Employer',organizationLocation:'Test City'}});
    const seeker=await signIn(seekerEmail);
    failOverview=true;
    preview=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{cwd:root,stdio:['ignore','inherit','inherit'],windowsHide:true});
    let front;
    const deadline=Date.now()+14000;
    while(Date.now()<deadline && preview.exitCode===null) {
      try {front=await fetch(origin); if(front.ok) break;} catch {}
      await new Promise((resume)=>setTimeout(resume,250));
    }
    assert.ok(front?.ok && (await front.text()).includes('id="root"'));
    assert.equal((await fetch('http://localhost:5000/api/health')).status,200);
    const cors=await fetch('http://localhost:5000/api/auth/login',{method:'OPTIONS',headers:{
      Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-csrf-token'
    }});
    assert.equal(cors.status,204);
    assert.equal(cors.headers.get('access-control-allow-origin'), origin);
    console.log('READY loopback frontend/API; overview starts unavailable. Commands: recover, configure, delay, verify, stop.');
    assert.ok(process.env.PHASE6_QA_PASSWORD,'Set PHASE6_QA_PASSWORD locally before opening browser fixture');
    const input=createInterface({input:process.stdin});
    try {
      for await (const line of input) {
        switch(line.trim()) {
          case 'recover':
            failOverview=false;
            console.log('PASS temporary overview outage ended');
            break;
          case 'configure': {
            const configured=[];
            for(const name of categories) configured.push(await createField(admin,name));
            const profile=(await get('/profile',seeker)).profile;
            profile.professional.professionalField='Engineering';
            profile.preferences.preferredField='Engineering';
            await call('PUT','/profile',profile,seeker);
            const engineering=configured.find(({name})=>name==='Engineering');
            await call('PATCH','/admin/fields/'+engineering.id+'/status',{status:'INACTIVE'},admin);
            console.log('PASS five categories configured, existing Engineering selection linked and then deactivated');
            break;
          }
          case 'delay':
            delayedPostCount=0;
            delayField=true;
            console.log('READY delayed field creation request');
            break;
          case 'verify': {
            assert.equal(delayedPostCount,1);
            const field=await prisma.professional_fields.findUniqueOrThrow({where:{field_name:'Synthetic Rapid Submission'}});
            assert.equal(await prisma.audit_events.count({where:{action:'PROFESSIONAL_FIELD_CREATED',target_id:field.field_id}}),1);
            delayField=false;
            console.log('PASS rapid submit: one HTTP POST, one field and one creation audit');
            break;
          }
          case 'stop': input.close(); break;
        }
        if(input.closed) break;
      }
    } finally { input.close(); }
  }
} finally {
  if(preview && !preview.killed) preview.kill();
  await stopServer();
  await prisma.$disconnect();
  for(const file of checkedFiles) {
    const db=readOnly(file);
    try { quality(db); } finally { db.close(); }
  }
  assert.equal(sha(working),before);
  assert.equal(sha(sourceFile),sourceHash);
  noWorkingSidecars();
  console.log('PASS isolated SQLite integrity, no foreign-key violations, working and fixture source files unchanged');
}

