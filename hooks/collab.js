#!/usr/bin/env node
// claude-collab hooks: one script, event name as argv[2] (session-start | pre-edit | stop).
// Reads the hook JSON from stdin, never throws: a broken hook must not break the session.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const STALE_HOURS = 24;

function git(cwd, args, timeout = 10000) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd(); // keep leading space: porcelain status columns
  } catch {
    return null;
  }
}

function repoRoot(cwd) {
  return git(cwd, ['rev-parse', '--show-toplevel']);
}

function read(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
}

// Stable per session, readable for humans: <git user>@<host>-<session prefix>.
function instanceId(root, sessionId) {
  if (process.env.COLLAB_INSTANCE) return process.env.COLLAB_INSTANCE;
  const user = (git(root, ['config', 'user.name']) || os.userInfo().username || 'claude')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const host = os.hostname().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${user}@${host}-${String(sessionId || 'nosession').slice(0, 8)}`;
}

// Claim file: "- key: value" lines plus a "## Paths" list. See templates/claim.md.
function parseClaim(text, file) {
  const claim = { file, id: path.basename(file, '.md'), paths: [] };
  let inPaths = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^##\s+/.test(line)) { inPaths = /^##\s+paths/i.test(line); continue; }
    const m = line.match(/^-\s+(.*)$/);
    if (!m) continue;
    if (inPaths) {
      const p = m[1].replace(/`/g, '').trim();
      if (p) claim.paths.push(p.replace(/\\/g, '/'));
    } else {
      const kv = m[1].match(/^(\w+):\s*(.*)$/);
      if (kv) claim[kv[1].toLowerCase()] = kv[2].trim();
    }
  }
  const beat = Date.parse(claim.heartbeat || claim.started || '');
  claim.stale = !Number.isFinite(beat) || Date.now() - beat > STALE_HOURS * 3600e3;
  return claim;
}

function loadClaims(root) {
  const dir = path.join(root, '.collab', 'claims');
  let names = [];
  try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.md')); } catch { return []; }
  return names.map((n) => parseClaim(read(path.join(dir, n)) || '', path.join(dir, n)));
}

// Path entries are repo-relative files or folders; "*" inside an entry matches within one segment.
function pathMatches(rel, entry) {
  const e = entry.replace(/^\.\//, '').replace(/\/+$/, '');
  if (!e) return false;
  if (e.includes('*')) {
    const re = new RegExp('^' + e.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '(/|$)');
    return re.test(rel);
  }
  return rel === e || rel.startsWith(e + '/');
}

function openTasks(tasksText) {
  if (!tasksText) return [];
  return tasksText.split(/\r?\n/).filter((l) => /^\s*-\s+\[ \]\s+/.test(l)).map((l) => l.trim());
}

function out(obj) {
  process.stdout.write(JSON.stringify(obj));
}

function sessionStart(input) {
  const root = repoRoot(input.cwd || process.cwd());
  if (!root) return;
  const collab = path.join(root, '.collab');
  if (!fs.existsSync(collab)) {
    out({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext:
      'collab: Dieses Repo ist noch nicht eingerichtet. Wenn hier mehrere Claude-Instanzen zusammenarbeiten sollen, schlage dem Nutzer /collab:init vor.' } });
    return;
  }

  // Fetch other instances' claims first; ff-only so local work is never rewritten.
  const pulled = git(root, ['pull', '--ff-only', '--quiet'], 20000) !== null;

  const me = instanceId(root, input.session_id);
  const claims = loadClaims(root);
  const mine = claims.filter((c) => c.id === me || c.instance === me);
  const others = claims.filter((c) => !mine.includes(c));
  const tasks = openTasks(read(path.join(collab, 'TASKS.md')));
  const claimedTasks = new Set(claims.filter((c) => !c.stale).map((c) => (c.task || '').split(/\s/)[0]));

  const lines = [];
  lines.push('# collab: Mehrinstanz-Projekt');
  lines.push(`Deine Instanz-ID: \`${me}\`. Deine Claim-Datei: \`.collab/claims/${me}.md\`.`);
  if (!pulled) lines.push('WARNUNG: `git pull --ff-only` ist fehlgeschlagen (offline oder divergiert). Claims anderer Instanzen sind evtl. nicht aktuell. Vor dem Claimen manuell synchronisieren.');
  lines.push('Halte dich an `.collab/RULES.md`. Vor jeder Code-Änderung: Aufgabe claimen (/collab:claim oder /collab:next). Vor dem Aufhören: /collab:handoff oder /collab:done.');
  lines.push('Neue Arbeitswünsche des Nutzers ("lass uns X einbauen", "als Nächstes Y", "mach Z"), die nicht schon als Aufgabe in TASKS.md stehen: NICHT direkt coden. Erst mit /collab:task als Aufgabe(n) eintragen, in unabhängige Aufgaben zerlegt, und pushen. Will der Nutzer sofort loslegen, danach die erste Aufgabe claimen und bearbeiten.');
  lines.push('');
  lines.push('## Aktive Claims anderer Instanzen');
  if (!others.length) lines.push('- keine');
  for (const c of others) {
    lines.push(`- ${c.id}${c.stale ? ' (VERWAIST, Heartbeat > ' + STALE_HOURS + 'h, darf übernommen werden)' : ''}: ${c.task || '?'} | Pfade: ${c.paths.join(', ') || '?'}`);
  }
  if (mine.length) {
    lines.push('');
    lines.push('## Dein eigener offener Claim (aus früherer Sitzung mit gleicher ID)');
    for (const c of mine) lines.push(`- ${c.task || '?'} | Pfade: ${c.paths.join(', ')}`);
  }
  lines.push('');
  lines.push('## Offene Aufgaben');
  if (!tasks.length) lines.push('- keine');
  for (const t of tasks) {
    const id = (t.match(/\b(T-\d+)\b/) || [])[1];
    lines.push(t + (id && claimedTasks.has(id) ? '  ← bereits geclaimt' : ''));
  }
  const handoff = read(path.join(collab, 'HANDOFF.md'));
  if (handoff) {
    lines.push('');
    lines.push('## HANDOFF.md');
    lines.push(handoff.trim().slice(0, 6000));
  }
  out({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join('\n') } });
}

function preEdit(input) {
  const file = (input.tool_input && (input.tool_input.file_path || input.tool_input.notebook_path)) || '';
  if (!file) return;
  const root = repoRoot(path.dirname(path.resolve(input.cwd || process.cwd(), file))) || repoRoot(input.cwd || process.cwd());
  if (!root || !fs.existsSync(path.join(root, '.collab'))) return;
  const rel = path.relative(root, path.resolve(input.cwd || process.cwd(), file)).replace(/\\/g, '/');
  if (rel.startsWith('..')) return;
  // Shared coordination/rule files are edited by everyone through the skills (init edits CLAUDE.md without a claim).
  if (rel.startsWith('.collab/') || rel === 'CLAUDE.md') return;

  const me = instanceId(root, input.session_id);
  const claims = loadClaims(root);
  const foreign = claims.find((c) => !c.stale && c.id !== me && c.instance !== me && c.paths.some((p) => pathMatches(rel, p)));
  if (foreign) {
    out({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask',
      permissionDecisionReason: `collab: \`${rel}\` liegt im Claim von ${foreign.id} (${foreign.task || '?'}). Nur fortfahren, wenn das abgesprochen ist.` } });
    return;
  }
  const own = claims.find((c) => c.id === me || c.instance === me);
  if (!own) {
    out({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask',
      permissionDecisionReason: `collab: Du hast keinen Claim (\`.collab/claims/${me}.md\`). Erst eine Aufgabe claimen (/collab:claim), dann editieren. Steht die Arbeit noch nicht in TASKS.md: zuerst /collab:task.` } });
    return;
  }
  if (!own.paths.some((p) => pathMatches(rel, p))) {
    // Allowed, but the claim should say what is really touched so others see it.
    out({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext:
      `collab: \`${rel}\` steht nicht in deinem Claim. Ergänze den Pfad unter "## Paths" in \`.collab/claims/${me}.md\` und pushe den Claim beim nächsten Commit.` } });
  }
}

function stop(input) {
  if (input.stop_hook_active) return; // remind once, never loop
  const root = repoRoot(input.cwd || process.cwd());
  if (!root || !fs.existsSync(path.join(root, '.collab'))) return;
  const me = instanceId(root, input.session_id);
  if (!loadClaims(root).some((c) => c.id === me || c.instance === me)) return;

  // Remind only when code changed after the last HANDOFF.md update.
  const status = git(root, ['status', '--porcelain']) || '';
  const changed = status.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, ''))
    .filter((f) => !f.startsWith('.collab/'));
  if (!changed.length) return;
  const mtime = (f) => { try { return fs.statSync(path.join(root, f)).mtimeMs; } catch { return 0; } };
  const newest = Math.max(...changed.map(mtime));
  if (mtime('.collab/HANDOFF.md') >= newest) return;
  out({ decision: 'block', reason:
    'collab: Es gibt Änderungen, die noch nicht in `.collab/HANDOFF.md` stehen. Wenn du hier aufhörst oder die Aufgabe fertig ist: /collab:handoff bzw. /collab:done ausführen. Wenn du nur eine Zwischenantwort gibst und gleich weiterarbeitest, ignoriere diesen Hinweis.' });
}

const handlers = { 'session-start': sessionStart, 'pre-edit': preEdit, stop };

if (require.main === module) {
  let data = '';
  process.stdin.on('data', (c) => (data += c));
  process.stdin.on('end', () => {
    try {
      const fn = handlers[process.argv[2]];
      if (fn) fn(data ? JSON.parse(data) : {});
    } catch (e) {
      process.stderr.write('collab hook error: ' + e.message + '\n');
    }
    process.exit(0);
  });
}

module.exports = { parseClaim, pathMatches, openTasks, instanceId };
