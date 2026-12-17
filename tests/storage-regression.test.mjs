import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

// Transpile the actual storage modules; no browser or existing browser data is used.
const dir = mkdtempSync(join(tmpdir(), 'talentbridge-storage-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const names = ['userScopedStorage', 'jobListingsData', 'jobSeekerProfileData', 'employerVacanciesData', 'sharedApplicationsData'];
for (const name of names) {
  const source = readFileSync(new URL(`../src/data/${name}.ts`, import.meta.url), 'utf8');
  writeFileSync(join(dir, `${name}.js`), ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
}
const modules = await Promise.all(names.map(n => import(pathToFileURL(join(dir, `${n}.js`)).href)));
const [keys, jobs, profiles, vacancies, applications] = modules;
const memory = new Map();
globalThis.window = { sessionStorage: { getItem:k=>memory.get(k) ?? null, setItem:(k,v)=>memory.set(k,v), removeItem:k=>memory.delete(k) } };
assert.equal(keys.getUserScopedStorageKey('test', 42), keys.getUserScopedStorageKey('test', '42'));
for (const id of [undefined, null, '', ' ', 'undefined', 'null', NaN, Infinity, 0, -1]) assert.equal(keys.getUserScopedStorageKey('test', id), null);
assert.notEqual(keys.getUserScopedStorageKey('test', 'a:b'), keys.getUserScopedStorageKey('test', 'a%3Ab'));
const stores = [
  [jobs.saveStoredSavedJobIds, jobs.loadStoredSavedJobIds, ['job-1'], []],
  [vacancies.saveStoredEmployerVacancies, vacancies.loadStoredEmployerVacancies, [{id:'vac-1'}], []],
  [vacancies.saveStoredJobListings, vacancies.loadStoredJobListings, [{id:'job-1'}], []],
  [applications.saveStoredSharedApplications, applications.loadStoredSharedApplications, [{id:'app-1'}], []],
  [profiles.saveStoredCvSummary, profiles.loadStoredCvSummary, {fileName:'Synthetic.pdf'}, null],
];
for (const [save, load, value, empty] of stores) {
  memory.clear(); save(value, 42); assert.deepEqual(load('42'), value); assert.deepEqual(load(43), empty);
  const before = memory.size; save(value); assert.equal(memory.size, before); assert.deepEqual(load(), empty);
}
console.log('PASS numeric/string IDs, invalid IDs, and isolation of all five list/CV caches');
for (const preference of [true, false, undefined, 'true']) {
  const value = structuredClone(profiles.INITIAL_JOB_SEEKER_PROFILE);
  if (preference === undefined) delete value.isDiscoverable; else value.isDiscoverable = preference;
  profiles.saveStoredSeekerProfile(value, 42);
  assert.equal(profiles.loadStoredSeekerProfile('42').isDiscoverable, preference === true);
  assert.equal(profiles.loadStoredSeekerProfile(43).isDiscoverable, false);
}
const profileKey = keys.getUserScopedStorageKey(profiles.SEEKER_PROFILE_STORAGE_KEY, 42);
memory.set(profileKey, '{malformed');
assert.equal(profiles.loadStoredSeekerProfile(42).isDiscoverable, false);
console.log('PASS profile isolation, preserved true/false preferences, private legacy/malformed cache defaults');
jobs.saveStoredJobFilters({...jobs.DEFAULT_JOB_SEARCH_FILTERS,keyword:'private account search'},42);
assert.equal(jobs.loadStoredJobFilters('42').keyword,'private account search');
assert.equal(jobs.loadStoredJobFilters(43).keyword,'');
assert.equal(jobs.loadStoredJobFilters().keyword,'');
console.log('PASS account-specific search filters');
