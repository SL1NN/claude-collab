---
name: task
description: Trägt neue Aufgaben in .collab/TASKS.md ein und klassifiziert sie als [auto] oder [ask], oder übernimmt die Antwort auf eine offene [ask]-Frage. Für /collab:task, "füg eine Aufgabe hinzu", "Antwort auf T-<n>".
argument-hint: "<Beschreibung> | T-<n> <Antwort>"
---

# Aufgaben pflegen: $ARGUMENTS

1. `git pull --ff-only`.
2. **Neue Aufgabe:** nächste freie ID (höchste `T-<n>` in der Datei + 1). Betroffene Pfade im Code nachsehen.
   Format: `- [ ] T-<n> [auto|ask] Titel — Bereich: <pfade> — Fertig wenn: <kriterium>`.
   `[auto]` nur, wenn Ziel, Bereich und Abnahmekriterium eindeutig sind. Sonst `[ask]` mit `— Offen: <konkrete Frage>`.
   Große Wünsche in mehrere unabhängige Aufgaben mit getrennten Bereichen aufteilen, damit Instanzen parallel
   arbeiten können.
3. **Antwort auf `[ask]`:** Antwort in die Aufgabe übernehmen, "Offen" entfernen, auf `[auto]` setzen, wenn
   damit alles klar ist.
4. Commit "collab: tasks" und pushen (bei Konflikt rebase, beide Änderungen behalten).
