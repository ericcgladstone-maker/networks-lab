// Files made under the app's earlier name (before 2026-12-21) still open, and new files carry the new one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../../src/builders/share.js';
import { isProjectInput, readProject, projectText } from '../../src/ui/views/data/project.js';
import * as E from '../../src/builders/ego.js';
import { fromJSON } from '../../src/core/model.js';

const dir = new URL('../ui-build/fixtures/a4-roster/', import.meta.url);
const input = (text) => ({ kind: 'file', files: [new File([text], 'p.json')] });

test('earlier response files are recognized and pass their checksum', () => {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  assert.ok(files.length > 5);
  for (const f of files) {
    const text = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.match(text, /"orgsignal-response"/);
    assert.equal(S.sniffShared(text), 'response', f);
    const out = S.parseResponses(text, f);
    assert.equal(out.errors.length, 0, f);
    assert.ok(out.responses.length === 1 && out.responses[0].ok, f);
  }
});

test('an earlier pasted email block is read, and so is the same block under the new name', () => {
  const old = fs.readFileSync(new URL('sam_email_response.txt', dir), 'utf8');
  for (const text of [old, old.replaceAll('ORG SIGNAL', 'NETWORKS LAB')]) {
    assert.equal(S.sniffShared(text), 'response');
    const out = S.parseResponses(text, 'mail.txt');
    assert.ok(out.responses.length >= 1 && out.responses.every(r => r.ok));
  }
});

test('an earlier survey definition validates; an unknown one does not', () => {
  const text = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => fs.readFileSync(new URL(f, dir), 'utf8'))[0];
  const def = JSON.parse(text).survey;
  if (def?.format) { assert.equal(def.format, 'orgsignal-survey'); S.validateSurvey(def); }
  assert.throws(() => S.validateSurvey({ format: 'other-survey' }), /not a Networks Lab survey/);
});

test('projects: written under the new name, read under both', async () => {
  const dataset = fromJSON(fs.readFileSync(new URL('../../data/classic/' + fs.readdirSync(new URL('../../data/classic/', import.meta.url)).find(f => /karate.*\.json$/.test(f)), import.meta.url), 'utf8'));
  const text = projectText({ dataset, settings: {} });
  assert.match(text.slice(0, 60), /"networks-lab-project"/);
  const old = text.replace('"networks-lab-project"', '"org-signal-project"');
  for (const t of [text, old]) {
    assert.equal(await isProjectInput(input(t)), true);
    assert.equal((await readProject(new File([t], 'p.json'))).dataset.nodes.id?.length ?? 1, (await readProject(new File([text], 'p.json'))).dataset.nodes.id?.length ?? 1);
  }
  await assert.rejects(readProject(new File([text.replace('"networks-lab-project"', '"x"')], 'p.json')), /not a Networks Lab project/);
});

test('an ego session saved under the earlier name resumes', () => {
  const text = E.sessionToJSON(E.newSession({ egoLabel: 'Ana' }));
  assert.match(text, /"networkslab-ego-session"/);
  assert.equal(E.sessionFromJSON(text.replace('networkslab-ego-session', 'orgsignal-ego-session')).egoLabel, 'Ana');
  assert.throws(() => E.sessionFromJSON(text.replace('networkslab-ego-session', 'x')), /not an ego session/);
});
