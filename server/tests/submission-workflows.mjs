// Local-only production regression. Run from server/ after both builds:
// node tests/submission-workflows.mjs --fixture=<absolute empty SQLite file> [--serve]
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, realpathSync, mkdtempSync, writeFileSync, createWriteStream, readFileSync, existsSync, cpSync, symlinkSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
const arg = process.argv.find(x=>x.startsWith('--fixture='));
assert.ok(arg, 'An explicit disposable empty fixture is required');
const source = realpathSync(arg.slice(10));
const sourceDb = new DatabaseSync(source, {readOnly:true});
for (const {name} of sourceDb.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()) {
  assert.equal(sourceDb.prepare(`SELECT COUNT(*) AS n FROM "${name.replaceAll('"','""')}"`).get().n, 0, 'Source must contain no data');
}
sourceDb.close();
const dir = mkdtempSync(join(tmpdir(),'talentbridge-production-'));
const target = join(dir,'production-test.db');
copyFileSync(source,target);
console.log('DISPOSABLE DATABASE TARGET:',realpathSync(target));
const port = Number(process.env.QA_PORT || 5080);
const base = `http://localhost:${port}`;
const password = randomBytes(24).toString('base64url');
const accounts = {admin:'qa-admin@example.invalid',employer:'qa-employer@example.invalid',seeker:'qa-seeker@example.invalid',other:'qa-other@example.invalid'};
const cvRoot=join(dir,'persistent-volume','cvs');
let serverCwd=process.cwd();
const env = {...process.env,CV_UPLOAD_DIR:cvRoot,NODE_ENV:'production',PORT:String(port),DATABASE_URL:'file:'+realpathSync(target).replaceAll('\\','/'),JWT_SECRET:randomBytes(32).toString('hex'),CORS_ORIGIN:base,RATE_LIMIT_MAX:'2000',AUTH_LOGIN_RATE_LIMIT_MAX:'100',ADMIN_EMAIL:accounts.admin,ADMIN_NAME:'Synthetic QA Administrator',ADMIN_PASSWORD:password,GEMINI_API_KEY:'',GEMINI_ALLOW_CV_TEXT:'false',GEMINI_ALLOW_MATCH_EXPLANATIONS:'false'};
const log = createWriteStream(join(dir,'server.log'),{flags:'a'});
function command(args) { const r=spawnSync(process.execPath,args,{env,encoding:'utf8',windowsHide:true}); assert.equal(r.status,0,r.stderr); }
function bootstrap() { command(['dist/scripts/seedProfessionalFields.js']); command(['dist/scripts/seedAdmin.js']); }
let child;
async function start() {
 child=spawn(process.execPath,['dist/server.js'],{env,cwd:serverCwd,windowsHide:true,stdio:['ignore','pipe','pipe']}); child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
 for(let i=0;i<60;i++) { if(child.exitCode!==null) throw new Error('Server exited during startup'); try {const r=await fetch(base+'/api/health'); if(r.ok) return;} catch{} await new Promise(r=>setTimeout(r,100)); }
 throw new Error('Server startup timed out');
}
async function stop() {if(child && child.exitCode===null) {const ended=once(child,'exit');child.kill();await ended;} }
async function request(method,path,body,session,status=200,extra={}) {
 const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',Origin:base,...(session?{Cookie:session.cookie,'X-CSRF-Token':session.csrf}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await r.json();assert.equal(r.status,status,`${method} ${path}: ${r.status} ${data.message??''}`);return {data,response:r};
}
const get=(path,s,status=200)=>request('GET',path,undefined,s,status);
async function login(email) {
 const {response}=await request('POST','/auth/login',{email,password}); const cookies=response.headers.getSetCookie();
 const auth=cookies.find(x=>x.startsWith('tb_auth_token='));assert.match(auth,/HttpOnly/i);assert.match(auth,/Secure/i);assert.match(auth,/SameSite=Lax/i);
 const csrf=cookies.find(x=>x.startsWith('tb_csrf_token='));assert.match(csrf,/Secure/i);assert.doesNotMatch(csrf,/HttpOnly/i);
 return {cookie:cookies.map(x=>x.split(';')[0]).join('; '),csrf:csrf.split(';')[0].split('=')[1]};
}
async function register(role,email,fullName) {await request('POST','/auth/register',{role,email,fullName,password,confirmPassword:password,...(role==='EMPLOYER'?{employer:{organizationName:'Synthetic QA Hospital',organizationLocation:'Lahore'}}:{jobSeeker:{professionalField:'Healthcare & Nursing',location:'Lahore'}})},undefined,201); return login(email);}
try {
 bootstrap();await start();
 const health=await get('/health/database'); assert.equal(health.data.database.connected,true);
 const index=await fetch(base+'/');assert.equal(index.status,200);const html=await index.text();assert.match(html,/<div id="root">/);const asset=html.match(/src="([^"]+\.js)"/)[1];const js=await (await fetch(base+asset)).text();assert.ok(js.includes('/api'));assert.ok(js.includes('"/api".replace('), 'Production API base must resolve to /api');
 const missing=await fetch(base+'/api/not-a-real-route');assert.equal(missing.status,404);assert.match(missing.headers.get('content-type'),/json/);
 console.log('PASS production static assets, same-origin API, JSON API 404, API/database health');
 const admin=await login(accounts.admin);const employer=await register('EMPLOYER',accounts.employer,'Synthetic QA Employer');const seeker=await register('JOB_SEEKER',accounts.seeker,'Synthetic QA Seeker');const other=await register('JOB_SEEKER',accounts.other,'Synthetic Other Seeker');
 await get('/admin/overview',admin);await get('/admin/overview',employer,403);await get('/admin/overview',seeker,403);await get('/employer/overview',seeker,403);await get('/profile',employer,403);await get('/auth/me',seeker);
 await request('PATCH','/profile/discoverability',{isDiscoverable:true},seeker,403,{'X-CSRF-Token':'invalid'});
 await request('PATCH','/profile/discoverability',{isDiscoverable:true},seeker,403,{Origin:'http://untrusted.invalid'});
 console.log('PASS registration/login, production cookie flags, session restoration, role denial, CSRF and origin rejection');
 await get('/employer/organization',employer);
 await request('PUT','/employer/organization',{name:'Synthetic QA Hospital',type:'Hospital',location:'Lahore',contactEmail:accounts.employer,departments:['Nursing'],summary:'Synthetic organization profile'},employer);
 const vacancy={title:'Synthetic QA Nurse',department:'Nursing',location:'Lahore',employmentType:'Full-time',professionalField:'Healthcare & Nursing',openings:1,description:'Provide patient care and clinical assessment in a synthetic QA ward.',requirements:{skills:[{text:'Patient Care',priority:'mandatory'}],education:[],experience:[],certifications:[],otherQualifications:[]},mode:'draft'};
 const created=(await request('POST','/employer/vacancies',vacancy,employer,201)).data.vacancy;
 vacancy.mode='publish';vacancy.title='Synthetic QA Nurse Published';await request('PUT',`/employer/vacancies/${created.id}`,vacancy,employer);
 let profile=(await get('/profile',seeker)).data.profile;assert.equal(profile.isDiscoverable,false);
 profile={...profile,personal:{...profile.personal,phone:'+923001234567',location:'Lahore',headline:'Synthetic nurse'},professional:{...profile.professional,currentJobTitle:'Registered Nurse',professionalField:'Healthcare & Nursing',yearsOfExperience:'4',employmentStatus:'Actively Seeking',preferredJobType:'Full-time'},skills:['Patient Care','Clinical Assessment','Testing'],preferences:{...profile.preferences,preferredField:'Healthcare & Nursing',preferredLocation:'Lahore',preferredEmploymentType:'Full-time'}};
 await request('PUT','/profile',profile,seeker);await request('PATCH','/profile/discoverability',{isDiscoverable:true},seeker);profile.isDiscoverable=true;
 const visibleCandidates=(await get('/employer/overview',employer)).data.candidates;assert.equal(visibleCandidates.length,1);assert.ok(!JSON.stringify(visibleCandidates).includes(accounts.seeker));
 assert.equal((await get('/profile',other)).data.profile.personal.fullName,'Synthetic Other Seeker');
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Length 120 >>\nstream\nBT (Synthetic QA Seeker Patient Care Clinical Assessment Registered Nurse) Tj ET\nendstream\nendobj\n%%EOF');
 await request('POST','/cv/upload',{fileName:'Synthetic-QA.pdf',fileFormat:'PDF',fileSizeBytes:pdf.length,fileContentBase64:pdf.toString('base64')},seeker,200);
 await request('POST','/cv/confirm',{profile,summary:{fileName:'Synthetic-QA.pdf',fileFormat:'PDF',fileSizeBytes:pdf.length,manuallyEditedCount:1}},seeker);
 assert.equal((await get('/profile',seeker)).data.profile.isDiscoverable,true);await get('/cv',seeker);
 const cvDb=new DatabaseSync(target,{readOnly:true});const stored=cvDb.prepare('SELECT file_path FROM cv_documents').get().file_path;cvDb.close();assert.ok(stored.startsWith(cvRoot));assert.deepEqual(readFileSync(stored),pdf);
 const download=await fetch(base+'/api/cv/download',{headers:{Cookie:seeker.cookie}});assert.equal(download.status,200);assert.deepEqual(Buffer.from(await download.arrayBuffer()),pdf);

 // Exercise legacy paths while a new persistent directory is configured.
 const otherUpload=await request('POST','/cv/upload',{fileName:'Legacy-QA.pdf',fileFormat:'PDF',fileSizeBytes:pdf.length,fileContentBase64:pdf.toString('base64')},other,200);
 const legacyName='legacy-'+randomBytes(12).toString('hex')+'.pdf';const legacyDir=resolve('uploads/cvs');mkdirSync(legacyDir,{recursive:true});const legacyFile=join(legacyDir,legacyName);writeFileSync(legacyFile,pdf,{flag:'wx'});
 const legacyDb=new DatabaseSync(target);assert.equal(realpathSync(legacyDb.prepare('PRAGMA database_list').get().file),realpathSync(target));legacyDb.prepare('UPDATE cv_documents SET file_path=? WHERE cv_id=?').run('uploads/cvs/'+legacyName,otherUpload.data.cvId);legacyDb.close();
 const oldDownload=await fetch(base+'/api/cv/download',{headers:{Cookie:other.cookie}});assert.equal(oldDownload.status,200);assert.deepEqual(Buffer.from(await oldDownload.arrayBuffer()),pdf);
 await request('DELETE','/cv',undefined,other);assert.equal(existsSync(legacyFile),false);await get('/cv/download',other,404);assert.equal(existsSync(stored),true);
 // Only a disposable uploaded file is deleted; another account's file survives.
 await request('POST','/cv/upload',{fileName:'Delete-QA.pdf',fileFormat:'PDF',fileSizeBytes:pdf.length,fileContentBase64:pdf.toString('base64')},other,200);
 const deleteDb=new DatabaseSync(target,{readOnly:true});const deletePath=deleteDb.prepare('SELECT file_path FROM cv_documents WHERE cv_id != (SELECT MIN(cv_id) FROM cv_documents)').get().file_path;deleteDb.close();assert.equal(existsSync(deletePath),true);await request('DELETE','/cv',undefined,other);assert.equal(existsSync(deletePath),false);assert.equal(existsSync(stored),true);
 console.log('PASS configured CV directory, absolute persistent paths, legacy retrieval/deletion, configured deletion and cross-account file isolation');
 await request('PATCH','/profile/discoverability',{isDiscoverable:false},seeker);profile.isDiscoverable=false;await request('PUT','/profile',profile,seeker);assert.equal((await get('/employer/overview',employer)).data.candidates.length,0);assert.equal((await get('/profile',seeker)).data.profile.isDiscoverable,false);
 console.log('PASS organization editing; draft vacancy creation/edit/publication; profile editing/isolation; discoverability true/false; PDF upload/confirmation');
 const jobs=(await get('/jobs',seeker)).data;assert.ok(jobs.jobs.some(j=>j.id===created.id));await get(`/jobs/${created.id}`,seeker);
 await request('POST',`/jobs/${created.id}/save`,{},seeker);assert.ok((await get('/jobs/saved',seeker)).data.savedJobIds.includes(created.id));assert.equal((await get('/jobs/saved',other)).data.savedJobIds.length,0);
 const applied=(await request('POST','/applications',{vacancyId:created.id},seeker,201)).data.application;
 await request('PATCH',`/employer/applications/${applied.id}/status`,{status:'Shortlisted'},employer);
 await request('POST',`/employer/applications/${applied.id}/interviews`,{scheduledAt:'2027-01-15T10:00:00.000Z',meetingLink:'https://example.invalid/synthetic-interview',notes:'Synthetic local test'},employer,201);
 assert.equal((await get('/applications',seeker)).data.applications[0].status,'Interview Scheduled');await get(`/employer/applications/${applied.id}`,employer);
 await request('POST',`/applications/${applied.id}/withdraw`,{},seeker);assert.equal((await get('/applications',seeker)).data.applications[0].status,'Withdrawn');assert.equal((await get('/applications',other)).data.applications.length,0);
 console.log('PASS recommendations, saved-job isolation, application, shortlist, interview, seeker tracking, withdrawal and application isolation');
 await stop();bootstrap();
 // Simulate a replacement application directory sharing only the volume and SQLite file.
 const redeploy=join(dir,'replacement-app');serverCwd=join(redeploy,'server');mkdirSync(serverCwd,{recursive:true});cpSync('dist',join(serverCwd,'dist'),{recursive:true});copyFileSync('package.json',join(serverCwd,'package.json'));symlinkSync(resolve('node_modules'),join(serverCwd,'node_modules'),'junction');cpSync('../dist',join(redeploy,'dist'),{recursive:true});
 await start();const afterRestart=await fetch(base+'/api/cv/download',{headers:{Cookie:seeker.cookie}});assert.equal(afterRestart.status,200);assert.deepEqual(Buffer.from(await afterRestart.arrayBuffer()),pdf);console.log('PASS CV bytes survived full server restart and replacement application directory using the same persistent volume');await get('/auth/me',seeker);assert.equal((await get('/applications',seeker)).data.applications[0].status,'Withdrawn');assert.equal((await get('/profile',seeker)).data.profile.isDiscoverable,false);assert.ok((await get('/jobs/saved',seeker)).data.savedJobIds.includes(created.id));
 const inspect=new DatabaseSync(target,{readOnly:true});assert.equal(inspect.prepare('SELECT COUNT(*) AS n FROM users WHERE email=?').get(accounts.admin).n,1);assert.equal(inspect.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.equal(inspect.prepare('PRAGMA foreign_key_check').all().length,0);inspect.close();
 console.log('PASS full server restart, repeated initialization, session/data persistence, single administrator and SQLite integrity');
 for(const s of [admin,employer,seeker,other]) {await request('POST','/auth/logout',{},s);}
 console.log('PASS logout for all roles');
 if(process.argv.includes('--serve')) {writeFileSync(join(dir,'browser-fixture.json'),JSON.stringify({base,password,accounts,target}));console.log('BROWSER FIXTURE:',join(dir,'browser-fixture.json'));console.log('READY; enter stop to close');process.stdin.setEncoding('utf8');await new Promise(r=>{process.stdin.on('data',s=>{if(s.trim()==='stop')r();});process.stdin.once('end',r);child.once('exit',r);});process.stdin.pause();}
} finally {await stop();log.end();}
