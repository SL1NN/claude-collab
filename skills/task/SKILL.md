---
name: task
description: Trägt neue Arbeitswünsche als Aufgaben in .collab/TASKS.md ein (zerlegt, als [auto] oder [ask] markiert), oder übernimmt die Antwort auf eine offene [ask]-Frage. Nutzen, sobald der Nutzer in einem collab-Repo neue Arbeit nennt, die noch nicht in TASKS.md steht – "lass uns X einbauen", "als Nächstes Y", "wir brauchen Z", "füg eine Aufgabe hinzu" – BEVOR Code geändert wird. Auch für /collab:task und "Antwort auf T-<n>".
argument-hint: "<Beschreibung> | T-<n> <Antwort>"
---

# Aufgaben pflegen: $ARGUMENTS

1. `git pull --ff-only`.
2. **Abgleich:** Steht der Wunsch (ganz oder teilweise) schon in `TASKS.md`? Dann nicht doppelt eintragen,
   sondern die vorhandene Aufgabe nennen und ggf. ergänzen.
3. **Zerlegen:** Jeder eigenständige Wunsch wird eine eigene Aufgabe ("XYZ-Test und ABC-Feature" = zwei Aufgaben).
   Große Wünsche in unabhängige Teile mit möglichst getrennten Bereichen schneiden, damit Instanzen parallel
   arbeiten können. Hängt eine Aufgabe von einer anderen ab: `— Nach: T-<n>` anhängen.
4. **Eintragen:** nächste freie ID (höchste `T-<n>` in der Datei + 1). Betroffene Pfade im Code nachsehen, nicht raten.
   Format: `- [ ] T-<n> [auto|ask] Titel — Bereich: <pfade> — Fertig wenn: <kriterium>`.
   `[auto]` nur, wenn Ziel, Bereich und prüfbares Abnahmekriterium aus Wunsch + Code eindeutig sind.
   Sonst `[ask]` mit `— Offen: <konkrete Frage>`. Ist der Nutzer im Chat erreichbar, die Frage gleich stellen und
   die Antwort einarbeiten, statt `[ask]` stehen zu lassen.
5. **Antwort auf `[ask]`** (Argument `T-<n> <Antwort>`): Antwort in die Aufgabe übernehmen, "Offen" entfernen,
   auf `[auto]` setzen, wenn damit alles klar ist.
6. Commit "collab: tasks T-<n>[, T-<m>]" auf dem Haupt-Branch und pushen (bei Konflikt rebase, beide Änderungen behalten,
   bei ID-Kollision eigene IDs neu nummerieren).
7. **Weiter je nach Wunsch:**
   - "lass uns … einbauen", "mach …", "jetzt …": Nutzer will, dass gearbeitet wird. Erste eintragbare `[auto]`-Aufgabe
     mit `/collab:claim` übernehmen und bearbeiten, danach die nächste.
   - "als Nächstes", "später", "merk dir", reine Planung: nur eintragen, kurz die IDs melden, nicht anfangen.
   - Unklar: IDs melden und fragen, ob gleich losgelegt werden soll.
