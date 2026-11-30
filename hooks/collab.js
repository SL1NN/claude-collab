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

// Claims, tasks and handoff live on the main branch. On a work branch the checkout holds a stale copy,
// so read them from the last fetched origin main instead (origin/HEAD).
function mainRef(root) {
  const ref = git(root, ['rev-parse', '--abbrev-ref', 'origin/HEAD']);
  if (!ref || ref === 'origin/HEAD') return null;
  return ref === 'origin/' + git(root, ['rev-parse', '--abbrev-ref', 'HEAD']) ? null : ref;
}

function readCollab(root, rel) {
  const ref = mainRef(root);
  if (!ref) return read(path.join(root, '.collab', rel));
  return git(root, ['show', `${ref}:.collab/${rel}`]);
}

function loadClaims(root) {
  const ref = mainRef(root);
  let names = [];
  if (ref) {
    names = (git(root, ['ls-tree', '--name-only', ref, '--', '.collab/claims/']) || '').split(/\r?\n/)
      .filter((n) => n.endsWith('.md')).map((n) => path.basename(n));
  } else {
    try { names = fs.readdirSync(path.join(root, '.collab', 'claims')).filter((n) => n.endsWith('.md')); } catch { return []; }
  }
  return names.map((n) => parseClaim(readCollab(root, 'claims/' + n) || '', path.join(root, '.collab', 'claims', n)));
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

// Repos this session already got context for: its start folder plus any repo it edited in later.
// shortcut: one tiny file per session in the OS temp dir, never deleted; OS temp cleanup is enough.
function seenFile(input) {
  return path.join(os.tmpdir(), `collab-seen-${String(input.session_id || 'nosession').replace(/[^\w-]/g, '')}.json`);
}
function normRoot(root) {
  const r = path.resolve(root);
  return process.platform === 'win32' ? r.toLowerCase() : r;
}
function loadSeen(input) {
  try { return JSON.parse(fs.readFileSync(seenFile(input), 'utf8')); } catch { return []; }
}
function markSeen(input, root) {
  const seen = loadSeen(input);
  if (seen.includes(normRoot(root))) return false;
  seen.push(normRoot(root));
  try { fs.writeFileSync(seenFile(input), JSON.stringify(seen)); } catch {}
  return true;
}

// Context for one repo: init hint without .collab, else pull + rules, claims, tasks, handoff.
function repoContext(root, input, foreign) {
  const where = foreign ? ` (\`${root}\`, nicht der Startordner der Sitzung)` : '';
  const collab = path.join(root, '.collab');
  if (!fs.existsSync(collab)) {
    return `collab: Dieses Repo${where} ist noch nicht für collab eingerichtet. Wenn hier mehrere Claude-Instanzen zusammenarbeiten sollen, schlage dem Nutzer /collab:init vor.`;
  }

  // Fetch other instances' claims first; ff-only so local work is never rewritten.
  // On main: pull. On a work branch: fetch only, claims are then read from origin main (see mainRef).
  const pulled = git(root, mainRef(root) ? ['fetch', '--quiet'] : ['pull', '--ff-only', '--quiet'], 20000) !== null;

  const me = instanceId(root, input.session_id);
  const claims = loadClaims(root);
  const mine = claims.filter((c) => c.id === me || c.instance === me);
  const others = claims.filter((c) => !mine.includes(c));
  const tasks = openTasks(readCollab(root, 'TASKS.md'));
  const claimedTasks = new Set(claims.filter((c) => !c.stale).map((c) => (c.task || '').split(/\s/)[0]));

  const lines = [];
  lines.push(`# collab: Mehrinstanz-Projekt${where}`);
  if (foreign) lines.push(`Git- und collab-Befehle für dieses Repo in \`${root}\` ausführen.`);
  lines.push(`Deine Instanz-ID: \`${me}\`. Deine Claim-Datei: \`.collab/claims/${me}.md\`.`);
  if (!pulled) lines.push('WARNUNG: `git pull --ff-only` bzw. `git fetch` ist fehlgeschlagen (offline, leeres Repo oder divergiert). Claims anderer Instanzen sind evtl. nicht aktuell. Vor dem Claimen manuell synchronisieren.');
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
    lines.push('## Dein offener Claim (diese Sitzung oder eine frühere mit gleicher ID)');
    for (const c of mine) lines.push(`- ${c.task || '?'} | Pfade: ${c.paths.join(', ')}`);
  }
  lines.push('');
  lines.push('## Offene Aufgaben');
  if (!tasks.length) lines.push('- keine');
  for (const t of tasks) {
    const id = (t.match(/\b(T-\d+)\b/) || [])[1];
    lines.push(t + (id && claimedTasks.has(id) ? '  ← bereits geclaimt' : ''));
  }
  const handoff = readCollab(root, 'HANDOFF.md');
  if (handoff) {
    lines.push('');
    lines.push('## HANDOFF.md');
    lines.push(handoff.trim().slice(0, 6000));
  }
  return lines.join('\n');
}

function sessionStart(input) {
  const root = repoRoot(input.cwd || process.cwd());
  if (!root) return;
  markSeen(input, root);
  out({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: repoContext(root, input, false) } });
}

function preEdit(input) {
  const file = (input.tool_input && (input.tool_input.file_path || input.tool_input.notebook_path)) || '';
  if (!file) return;
  const abs = path.resolve(input.cwd || process.cwd(), file);
  // Walk up to the first existing folder: a new file (and its folder) may not exist yet.
  let dir = path.dirname(abs);
  while (!fs.existsSync(dir) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  const root = repoRoot(dir);
  if (!root) return;
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  const isCollab = fs.existsSync(path.join(root, '.collab'));
  // Writing .collab/ or CLAUDE.md in a repo without .collab is /collab:init itself: no "run init" hint.
  if (!isCollab && (rel.startsWith('.collab/') || rel === 'CLAUDE.md')) return;
  // First edit in a repo the session did not start in: hand over what SessionStart would have.
  const ctx = markSeen(input, root) ? repoContext(root, input, true) : '';
  const emit = (extra) => {
    const h = { hookEventName: 'PreToolUse', ...extra };
    const text = [ctx, extra.additionalContext].filter(Boolean).join('\n\n');
    if (text) h.additionalContext = text;
    if (Object.keys(h).length > 1) out({ hookSpecificOutput: h });
  };
  // Shared coordination/rule files are edited by everyone through the skills (init edits CLAUDE.md without a claim).
  if (!isCollab || rel.startsWith('..') || rel.startsWith('.collab/') || rel === 'CLAUDE.md') return emit({});

  const me = instanceId(root, input.session_id);
  const claims = loadClaims(root);
  const foreign = claims.find((c) => !c.stale && c.id !== me && c.instance !== me && c.paths.some((p) => pathMatches(rel, p)));
  if (foreign) {
    return emit({ permissionDecision: 'ask',
      permissionDecisionReason: `collab: \`${rel}\` liegt im Claim von ${foreign.id} (${foreign.task || '?'}). Nur fortfahren, wenn das abgesprochen ist.` });
  }
  const own = claims.find((c) => c.id === me || c.instance === me);
  if (!own) {
    return emit({ permissionDecision: 'ask',
      permissionDecisionReason: `collab: Du hast keinen Claim (\`.collab/claims/${me}.md\`). Erst eine Aufgabe claimen (/collab:claim), dann editieren. Steht die Arbeit noch nicht in TASKS.md: zuerst /collab:task.` });
  }
  if (!own.paths.some((p) => pathMatches(rel, p))) {
    // Allowed, but the claim should say what is really touched so others see it.
    return emit({ additionalContext:
      `collab: \`${rel}\` steht nicht in deinem Claim. Ergänze den Pfad unter "## Paths" in \`.collab/claims/${me}.md\` und pushe den Claim beim nächsten Commit.` });
  }
  emit({});
}

function stop(input) {
  if (input.stop_hook_active) return; // remind once, never loop
  const start = repoRoot(input.cwd || process.cwd());
  const roots = [...new Set([start, ...loadSeen(input)].filter(Boolean).map(normRoot))];
  for (const root of roots) {
    const reason = stopReason(root, input);
    if (reason) return out({ decision: 'block', reason });
  }
}

function stopReason(root, input) {
  if (!fs.existsSync(path.join(root, '.collab'))) return null;
  const me = instanceId(root, input.session_id);
  if (!loadClaims(root).some((c) => c.id === me || c.instance === me)) return null;

  // Remind only when code changed after the last HANDOFF.md update.
  const status = git(root, ['status', '--porcelain']) || '';
  const changed = status.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, ''))
    .filter((f) => !f.startsWith('.collab/'));
  if (!changed.length) return null;
  const mtime = (f) => { try { return fs.statSync(path.join(root, f)).mtimeMs; } catch { return 0; } };
  const newest = Math.max(...changed.map(mtime));
  if (mtime('.collab/HANDOFF.md') >= newest) return null;
  return (`collab: In \`${root}\` gibt es Änderungen, die noch nicht in \`.collab/HANDOFF.md\` stehen. Wenn du hier aufhörst oder die Aufgabe fertig ist: /collab:handoff bzw. /collab:done ausführen. Wenn du nur eine Zwischenantwort gibst und gleich weiterarbeitest, ignoriere diesen Hinweis.`);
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
