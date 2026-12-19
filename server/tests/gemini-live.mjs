// Opt-in live Gemini verification with synthetic text only. No credential is printed or persisted.
// Run from server/: node tests/gemini-live.mjs --credentials=<env file> --fixture=<empty SQLite file>
import assert from 'node:assert/strict';
import {readFileSync,copyFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import dotenv from 'dotenv';
import {z} from 'zod';
const argument=name=>process.argv.find(x=>x.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const credentials=argument('credentials');const fixture=argument('fixture');assert.ok(credentials&&fixture,'Explicit credential source and disposable fixture required');
const before=createHash('sha256').update(readFileSync(credentials)).digest('hex');const values=dotenv.parse(readFileSync(credentials));assert.ok(values.GEMINI_API_KEY&&values.GEMINI_API_KEY!=='YOUR_NEW_API_KEY','No usable key');
const dir=mkdtempSync(join(tmpdir(),'talentbridge-gemini-'));const db=join(dir,'synthetic.db');copyFileSync(resolve(fixture),db);console.log('DISPOSABLE DATABASE TARGET:',db);
process.env.NODE_ENV='test';process.env.DATABASE_URL='file:'+db.replaceAll('\\','/');process.env.JWT_SECRET=randomBytes(32).toString('hex');process.env.GEMINI_API_KEY=values.GEMINI_API_KEY;process.env.GEMINI_MODEL=values.GEMINI_MODEL||'gemini-3.1-flash-lite';process.env.GEMINI_ALLOW_CV_TEXT='true';process.env.GEMINI_ALLOW_MATCH_EXPLANATIONS='true';
const {generateGeminiJson}=await import('../dist/services/gemini.service.js');
const probe=await generateGeminiJson('Return JSON exactly {"verified":true}. This is a synthetic connectivity check.',z.object({verified:z.literal(true)}),'synthetic_connectivity_check');
if(!probe.ok){console.log('BLOCKED live Gemini:',probe.reason,'(HTTP status, if any, is in the sanitized diagnostic above)');process.exitCode=2;}else{
 console.log('PASS live Gemini connectivity and response-schema validation');
 const {prisma}=await import('../dist/config/prisma.js');
 try{
  const actual=(await prisma.$queryRawUnsafe('PRAGMA database_list')).find(x=>x.name==='main');assert.equal(resolve(actual.file),resolve(db));
  const seeker=await prisma.users.create({data:{name:'Synthetic Gemini Seeker',email:'gemini-seeker@example.invalid',password_hash:'unused-synthetic',role:'JOB_SEEKER',status:'ACTIVE'}});
  const employer=await prisma.users.create({data:{name:'Synthetic Gemini Employer',email:'gemini-employer@example.invalid',password_hash:'unused-synthetic',role:'EMPLOYER',status:'ACTIVE'}});
  const {uploadAndExtractCvForUser}=await import('../dist/services/cv.service.js');
  const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Length 180 >>\nstream\nBT (Synthetic Gemini Seeker Registered Nurse. Skills: Patient Care and Clinical Assessment. Four years of experience. Lahore.) Tj ET\nendstream\nendobj\n%%EOF');
  const cv=await uploadAndExtractCvForUser(seeker.user_id,{fileName:'Synthetic-Gemini.pdf',fileFormat:'PDF',fileSizeBytes:pdf.length,fileContentBase64:pdf.toString('base64'),isSamplePrototypeFile:false,extractionMode:'gemini',geminiConsent:true});assert.equal(cv.extractionSource,'gemini');console.log('PASS actual CV extraction service used Gemini with synthetic CV text');
  const {extractVacancyRequirementsFromText}=await import('../dist/services/employer.service.js');
  const vacancy=await extractVacancyRequirementsFromText(employer.user_id,{title:'Synthetic Registered Nurse',professionalField:'Healthcare',experienceLevel:'4 years',description:'Required: Patient Care and Clinical Assessment skills. Must have four years of nursing experience. Synthetic test vacancy only.'});
  assert.equal(vacancy.extractionSource,'gemini');console.log('PASS actual vacancy requirement extraction service used Gemini');
 }finally{await prisma.$disconnect();}
}
assert.equal(createHash('sha256').update(readFileSync(credentials)).digest('hex'),before,'Credential source changed');console.log('PASS original credential source unchanged; no key printed or written');
