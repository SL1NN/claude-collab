---
name: done
description: Schließt die eigene geclaimte Aufgabe ab – Abnahmekriterium und Tests prüfen, TASKS.md abhaken, HANDOFF.md aktualisieren, Claim löschen, pushen, PR öffnen. Für /collab:done oder wenn die Aufgabe fertig ist.
---

# Aufgabe abschließen

1. Prüfen, dass das "Fertig wenn"-Kriterium erfüllt ist und Build/Tests laufen. Wenn nicht: nicht abschließen,
   stattdessen `/collab:handoff`.
2. Release-Dateien (siehe `.collab/RULES.md`) dürfen im Branch nicht geändert sein, sonst zurücksetzen.
   Arbeits-Branch committen und pushen. PR öffnen (`gh pr create`), außer `.collab/RULES.md` erlaubt direktes
   Mergen. Die PR-Beschreibung nennt `T-<n>` und, falls es Release-Dateien gibt, `Version: patch|minor|major`
   nach der Projektregel.
3. Auf dem Haupt-Branch (vorher `git pull --ff-only`):
   - `.collab/TASKS.md`: Aufgabe von "Offen" nach "Erledigt" verschieben, `[x]` setzen, PR-Link oder Commit anhängen.
     Entdeckte Folgearbeiten als neue Aufgaben eintragen (nächste freie ID, `[auto]` oder `[ask]` mit Frage).
   - `.collab/HANDOFF.md`: Eintrag wie in `/collab:handoff`, mit "Stand: erledigt".
   - Eigene Claim-Datei löschen.
   - Commit "collab: done T-<n>", pushen. Bei Konflikt: rebase, `.collab/` zusammenführen, erneut pushen.
4. Kurz melden: Ergebnis, PR-Link, neue Aufgaben.
