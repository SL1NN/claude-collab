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

let SID = 'none';
function newSession() { SID = 'test' + process.pid + Math.random().toString(36).slice(2, 8); }
function run(event, input) {
  const r = spawnSync(process.execPath, [HOOK, event], {
    input: JSON.stringify({ session_id: SID, ...input }), encoding: 'utf8', env: { ...process.env, COLLAB_INSTANCE: ME },
  });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
}

function claim(task, paths, beat = now) {
  return `# Claim\n\n- task: ${task}\n- heartbeat: ${beat}\n\n## Paths\n\n${paths.map((p) => '- ' + p).join('\n')}\n`;
}

function setup() {
  newSession();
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
  const ctx = run('session-start', { cwd: repo }).hookSpecificOutput.additionalContext;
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
  newSession();
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-'));
  execFileSync('git', ['init', '-q'], { cwd: repo });
  assert.match(run('session-start', { cwd: repo }).hookSpecificOutput.additionalContext, /collab:init/);
});

test('pre-edit: foreign claim asks, no own claim asks, own path silent, outside path informs', () => {
  const repo = setup();
  run('session-start', { cwd: repo });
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

test('pre-edit in a repo outside the start folder hands over its context once', () => {
  const repo = setup();
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-start-')); // not a git repo
  assert.strictEqual(run('session-start', { cwd: elsewhere }), null);
  const edit = (f) => run('pre-edit', { cwd: elsewhere, tool_input: { file_path: path.join(repo, f) } });
  const first = edit('src/new/dir/x.js').hookSpecificOutput; // folder does not exist yet
  assert.strictEqual(first.permissionDecision, 'ask');
  assert.match(first.additionalContext, /nicht der Startordner/);
  assert.match(first.additionalContext, /other@x: T-1 A/);
  assert.match(first.additionalContext, /Stand X/);
  const second = edit('src/b/g.js').hookSpecificOutput;
  assert.strictEqual(second.permissionDecision, 'ask');
  assert.strictEqual(second.additionalContext, undefined);

  // stop reminds for that repo too, although the session started elsewhere
  fs.writeFileSync(path.join(repo, '.collab', 'claims', ME + '.md'), claim('T-3 C', ['src/b/']));
  const past = new Date(Date.now() - 60e3);
  fs.utimesSync(path.join(repo, '.collab', 'HANDOFF.md'), past, past);
  fs.writeFileSync(path.join(repo, 'src', 'a', 'f.js'), '2');
  assert.strictEqual(run('stop', { cwd: elsewhere }).decision, 'block');
});

test('pre-edit in a non-collab repo outside the start folder suggests init once', () => {
  newSession();
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-plain-'));
  execFileSync('git', ['init', '-q'], { cwd: repo });
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-start-'));
  assert.strictEqual(run('pre-edit', { cwd: elsewhere, tool_input: { file_path: path.join(repo, '.collab', 'RULES.md') } }), null); // init itself
  const edit = () => run('pre-edit', { cwd: elsewhere, tool_input: { file_path: path.join(repo, 'a.txt') } });
  const first = edit().hookSpecificOutput;
  assert.match(first.additionalContext, /noch nicht für collab eingerichtet.*collab:init/);
  assert.strictEqual(first.permissionDecision, undefined);
  assert.strictEqual(edit(), null);
});

test('on a work branch, claims pushed to main after branching are seen', () => {
  newSession();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'collab-remote-'));
  const sh = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: 'ignore' });
  const remote = path.join(base, 'remote.git');
  sh(base, 'init', '-q', '--bare', '-b', 'main', remote);
  const mk = (name) => {
    const dir = path.join(base, name);
    sh(base, 'clone', '-q', remote, dir);
    sh(dir, 'config', 'user.email', 't@t'); sh(dir, 'config', 'user.name', 't');
    return dir;
  };
  const a = mk('a');
  fs.mkdirSync(path.join(a, '.collab', 'claims'), { recursive: true });
  fs.writeFileSync(path.join(a, '.collab', 'TASKS.md'), '## Offen\n- [ ] T-1 [auto] A\n');
  fs.writeFileSync(path.join(a, '.collab', 'claims', '.gitkeep'), '');
  sh(a, 'add', '-A'); sh(a, 'commit', '-qm', 'init'); sh(a, 'push', '-q', 'origin', 'main');
  const me = mk('me');
  sh(me, 'remote', 'set-head', 'origin', 'main');
  fs.writeFileSync(path.join(me, '.collab', 'claims', ME + '.md'), claim('T-2 Mine', ['src/mine/']));
  sh(me, 'add', '-A'); sh(me, 'commit', '-qm', 'claim'); sh(me, 'push', '-q', 'origin', 'main');
  sh(me, 'checkout', '-q', '-b', 'collab/T-2');
  // another instance claims src/a/ on main after we branched
  sh(a, 'pull', '-q');
  fs.writeFileSync(path.join(a, '.collab', 'claims', 'other@x.md'), claim('T-1 A', ['src/a/']));
  sh(a, 'add', '-A'); sh(a, 'commit', '-qm', 'claim T-1'); sh(a, 'push', '-q', 'origin', 'main');

  const ctx = run('session-start', { cwd: me }).hookSpecificOutput.additionalContext; // fetches
  assert.match(ctx, /other@x: T-1 A/);
  assert.doesNotMatch(ctx, /WARNUNG/);
  const edit = (f) => run('pre-edit', { cwd: me, tool_input: { file_path: path.join(me, f) } });
  assert.match(edit('src/a/x.js').hookSpecificOutput.permissionDecisionReason, /Claim von other@x/);
  assert.strictEqual(edit('src/mine/y.js'), null);
});

test('hook never fails on garbage input', () => {
  const r = spawnSync(process.execPath, [HOOK, 'pre-edit'], { input: 'not json', encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
});
