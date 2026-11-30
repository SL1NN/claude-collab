# collab – mehrere Claude-Instanzen an einem Repo

Claude-Code-Plugin, mit dem mehrere Claude-Accounts oder -Sitzungen parallel an einem GitHub-Repo arbeiten,
ohne sich in die Quere zu kommen. Alles Geteilte liegt als Datei im Repo, Git ist Synchronisation und Sperre.
Kein Server, keine Datenbank.

## Installation (pro Account)

```
/plugin marketplace add SL1NN/claude-collab
/plugin install collab@collab
```

Voraussetzungen: `git` und `node` im PATH, Push-Rechte auf das Projekt-Repo, Lesezugriff auf dieses Repo.
Für PRs optional `gh`.

Einfacher: Ein mit `/collab:init` eingerichtetes Repo enthält `.claude/settings.json` mit Marktplatz und Plugin.
Wer das Repo in Claude Code öffnet, wird gefragt, ob er das Plugin installieren will.

## Im Projekt einrichten

Im Projekt-Repo (neu oder bestehend): `/collab:init`. Das legt an:

```
CLAUDE.md               ← Abschnitt mit Verweis auf .collab/ (Projektregeln bleiben hier)
.collab/RULES.md        ← Ablauf, Merge-Regeln
.collab/TASKS.md        ← Aufgaben, markiert [auto] (autonom) oder [ask] (Rückfrage nötig)
.collab/HANDOFF.md      ← aktueller Stand für die nächste Instanz
.collab/claims/<id>.md  ← wer gerade woran arbeitet + betroffene Pfade (eine Datei pro Instanz)
```

Bei bestehenden Projekten liest `/collab:init` README, Build-Konfiguration, Issues und TODOs und leitet daraus
erste Aufgaben ab.

## Befehle

| Befehl | Zweck |
|---|---|
| `/collab:init` | Repo einrichten |
| `/collab:next [loop]` | nächste freie `[auto]`-Aufgabe claimen und abarbeiten, mit `loop` bis keine mehr übrig ist |
| `/collab:claim T-<n>` | bestimmte Aufgabe übernehmen |
| `/collab:handoff` | Stand in HANDOFF.md und Claim festhalten, pushen |
| `/collab:done` | Aufgabe abschließen: TASKS abhaken, Claim löschen, PR |
| `/collab:task <text>` | Aufgabe anlegen oder `[ask]`-Frage beantworten (`T-<n> <antwort>`) |
| `/collab:merge <PR...>` | nur auf deinen Befehl: PRs mergen, danach Version/Changelog auf main erhöhen |

## Was automatisch passiert (Hooks)

- **Sitzungsstart:** `git pull --ff-only`, dann bekommt Claude Instanz-ID, aktive Claims (verwaiste markiert),
  offene Aufgaben und HANDOFF.md in den Kontext.
- **Vor jedem Edit:** Liegt die Datei in einem anderen Repo als dem Startordner, bekommt Claude beim ersten Edit dort einmalig dessen Kontext (bzw. den Hinweis auf `/collab:init`). Rückfrage, wenn die Datei im Claim einer anderen Instanz liegt oder man selbst noch keinen
  Claim hat. Hinweis, wenn die Datei nicht im eigenen Claim steht.
- **Beim Beenden:** einmalige Erinnerung, wenn Code geändert wurde, HANDOFF.md aber älter ist.

## Regeln in Kürze

- Claim pushen, **bevor** Code geändert wird. Push abgelehnt → jemand war schneller → pull, prüfen, neu wählen.
- Claims mit Heartbeat älter als 24 h gelten als verwaist und dürfen übernommen werden.
- Instanz-ID: `<git user>@<host>-<session>`, überschreibbar mit Umgebungsvariable `COLLAB_INSTANCE`.

## Entwicklung

```
node --test test/
```
