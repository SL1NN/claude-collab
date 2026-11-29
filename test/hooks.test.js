// Run: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { pathMatches } = require('../hooks/collab.js');

const HOOK = path.join(__dirname, '..', 'hooks', 'collab.js');
const ME = 'me@test-host';
const now = new Date().toISOString();
const old = new Date(Date.now() - 48 * 3600e3).toISOString();

function run(event, input) {
  const r = spawnSync(process.execPath, [HOOK, event], {
    input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, COLLAB_INSTANCE: ME },
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
}

function claim(task, paths, beat = now) {
  return `# Claim\n\n- task: ${task}\n- heartbeat: ${beat}\n\n## Paths\n\n${paths.map((p) => '- ' + p).join('\n')}\n`;
}

function setup() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-'));
  const g = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'ignore' });
  g('init', '-q');
  g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  fs.mkdirSync(path.join(repo, '.collab', 'claims'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'src', 'a'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.collab', 'TASKS.md'), '## Offen\n- [ ] T-1 [auto] A\n- [ ] T-2 [ask] B\n## Erledigt\n- [x] T-0 done\n');
  fs.writeFileSync(path.join(repo, '.collab', 'HANDOFF.md'), '# Handoff\nStand X\n');
  fs.writeFileSync(path.join(repo, '.collab', 'claims', 'other@x.md'), claim('T-1 A', ['src/a/']));
  fs.writeFileSync(path.join(repo, '.collab', 'claims', 'ghost@x.md'), claim('T-9 G', ['src/ghost/'], old));
  fs.writeFileSync(path.join(repo, 'src', 'a', 'f.js'), '1');
  g('add', '-A'); g('commit', '-qm', 'init');
  return repo;
}

test('pathMatches', () => {
  assert.ok(pathMatches('src/a/f.js', 'src/a/'));
  assert.ok(pathMatches('src/a', 'src/a'));
  assert.ok(!pathMatches('src/ab/f.js', 'src/a/'));
  assert.ok(pathMatches('src/x.test.js', 'src/*.test.js'));
  assert.ok(!pathMatches('src/d/x.test.js', 'src/*.test.js'));
});

test('session-start lists claims, open tasks and handoff', () => {
  const repo = setup();
  const ctx = run('session-start', { cwd: repo, session_id: 's' }).hookSpecificOutput.additionalContext;
  assert.match(ctx, /`me@test-host`/);
  assert.match(ctx, /other@x: T-1 A/);
  assert.match(ctx, /ghost@x \(VERWAIST/);
  assert.match(ctx, /T-1 \[auto\] A {2}← bereits geclaimt/);
  assert.match(ctx, /T-2 \[ask\] B$/m);
  assert.doesNotMatch(ctx, /T-0/);
  assert.match(ctx, /Stand X/);
  assert.match(ctx, /NICHT direkt coden/);
});

test('session-start suggests init in repo without .collab', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-'));
  execFileSync('git', ['init', '-q'], { cwd: repo });
  assert.match(run('session-start', { cwd: repo }).hookSpecificOutput.additionalContext, /collab:init/);
});

test('pre-edit: foreign claim asks, no own claim asks, own path silent, outside path informs', () => {
  const repo = setup();
  const edit = (f) => run('pre-edit', { cwd: repo, tool_input: { file_path: path.join(repo, f) } });
  assert.strictEqual(edit('src/a/f.js').hookSpecificOutput.permissionDecision, 'ask');
  assert.match(edit('src/b/g.js').hookSpecificOutput.permissionDecisionReason, /keinen Claim/);
  // stale foreign claim does not protect its paths
  assert.match(edit('src/ghost/x.js').hookSpecificOutput.permissionDecisionReason, /keinen Claim/);
  assert.strictEqual(edit('.collab/TASKS.md'), null);
  assert.strictEqual(edit('CLAUDE.md'), null);

  fs.writeFileSync(path.join(repo, '.collab', 'claims', ME + '.md'), claim('T-3 C', ['src/b/']));
  assert.strictEqual(edit('src/b/g.js'), null);
  assert.match(edit('README.md').hookSpecificOutput.additionalContext, /nicht in deinem Claim/);
  assert.strictEqual(edit('src/a/f.js').hookSpecificOutput.permissionDecision, 'ask');
});

test('stop: reminds once when code is newer than HANDOFF.md', () => {
  const repo = setup();
  assert.strictEqual(run('stop', { cwd: repo }), null); // no own claim
  fs.writeFileSync(path.join(repo, '.collab', 'claims', ME + '.md'), claim('T-3 C', ['src/b/']));
  assert.strictEqual(run('stop', { cwd: repo }), null); // nothing changed
  const past = new Date(Date.now() - 60e3);
  fs.utimesSync(path.join(repo, '.collab', 'HANDOFF.md'), past, past);
  fs.writeFileSync(path.join(repo, 'src', 'a', 'f.js'), '2');
  assert.strictEqual(run('stop', { cwd: repo }).decision, 'block');
  assert.strictEqual(run('stop', { cwd: repo, stop_hook_active: true }), null);
  fs.appendFileSync(path.join(repo, '.collab', 'HANDOFF.md'), 'neu\n');
  assert.strictEqual(run('stop', { cwd: repo }), null);
});

test('hook never fails on garbage input', () => {
  const r = spawnSync(process.execPath, [HOOK, 'pre-edit'], { input: 'not json', encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
});
