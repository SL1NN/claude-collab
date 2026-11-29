---
name: init
description: Richtet collab in einem neuen oder bestehenden Git-Repo ein (.collab/ mit Regeln, Aufgaben, Handoff, Claims; Abschnitt in CLAUDE.md) und leitet erste Aufgaben aus dem Projekt ab. Für /collab:init oder "Repo für mehrere Claude-Instanzen vorbereiten".
argument-hint: "[optional: Hinweise zu Projektregeln]"
---

# collab einrichten

Die Vorlagen liegen im Ordner `templates/` neben dieser Datei (Basisverzeichnis des Skills).
Hinweise des Nutzers: $ARGUMENTS

1. **Prüfen:** Ist das Arbeitsverzeichnis ein Git-Repo mit Remote? Wenn nein: dem Nutzer sagen und stoppen.
   Existiert `.collab/` schon: nichts überschreiben, nur fehlende Dateien ergänzen und berichten.
   Uncommittete Änderungen vorhanden: dem Nutzer melden und fragen, ob trotzdem weiter.
   Keine Git-Identität (`git config user.email` leer): dem Nutzer melden und fragen, welche er nutzen will.
   Läuft die Sitzung ohne Nutzer, für den einen Commit `git -c user.name=… -c user.email=…` mit dem Autor des
   letzten Commits nutzen und die Config nicht ändern.
2. **Projekt verstehen** (bei bestehenden Projekten): README, Build-/Test-Konfiguration, Ordnerstruktur,
   vorhandene `CLAUDE.md`/`AGENTS.md`/`CONTRIBUTING.md`, offene GitHub-Issues (`gh issue list`, falls verfügbar),
   `TODO`/`FIXME` im Code. Nur so tief wie nötig.
3. **Dateien anlegen:**
   - `.collab/RULES.md` aus `templates/RULES.md`. Den Abschnitt "Merge-Regeln" mit dem Nutzer klären, oder
     (ohne Nutzer) den Default lassen und das im Bericht sagen. Den `<!-- Anpassbar … -->`-Kommentar entfernen,
     sobald die Regel feststeht; sonst stehen lassen.
   - Abschnitt "Release-Dateien" in RULES.md: Verlangen die Projektregeln (CLAUDE.md, CONTRIBUTING) bei jeder
     Änderung eine Versionserhöhung oder einen Changelog-Eintrag, diese Dateien samt Regel dort eintragen
     (z. B. "`gradle.properties` → `mod_version`: Feature = minor, Fix = patch") und in CLAUDE.md bei der
     Versionsregel ergänzen: "Erhöht wird erst nach dem Merge, siehe `.collab/RULES.md` → Release-Dateien."
   - `.collab/TASKS.md` aus `templates/TASKS.md`, gefüllt mit den gefundenen Aufgaben (Schritt 4).
   - `.collab/HANDOFF.md` aus `templates/HANDOFF.md`, "Projektstand" mit dem füllen, was du in Schritt 2
     gelernt hast (Build, Tests, bekannte Baustellen). Kurz.
   - `.collab/claims/.gitkeep` (leer).
   - `CLAUDE.md`: Abschnitt aus `templates/CLAUDE-section.md` anhängen (Datei anlegen, falls nicht vorhanden).
     Gibt es noch keine Projektregeln, kurze echte Regeln aus dem Code ableiten (Sprache, Build-/Test-Befehl,
     Konventionen). Nichts erfinden, was der Code nicht zeigt.
4. **Aufgaben ableiten:** fortlaufende IDs `T-1`, `T-2`, ... im Format aus `TASKS.md`.
   `[auto]` nur, wenn Ziel, betroffene Pfade und Abnahmekriterium ohne Rückfrage klar sind.
   Sonst `[ask]` mit konkreter offener Frage. Lieber wenige gute Aufgaben als viele vage.
   Bereiche so schneiden, dass Aufgaben parallel bearbeitbar sind (wenig Pfad-Überschneidung).
5. **Commit & Push:** `git add .collab CLAUDE.md`, Commit "collab: init", pushen. Ist Push nach `main` nicht
   erlaubt: Branch `collab/init` und PR.
6. **Bericht:** angelegte Dateien, Anzahl Aufgaben [auto]/[ask], offene Fragen an den Nutzer, und dass jeder
   weitere Account das Plugin installieren muss:
   `/plugin marketplace add SL1NN/claude-collab`, dann `/plugin install collab@collab`.
