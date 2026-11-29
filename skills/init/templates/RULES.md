# Zusammenarbeitsregeln

Diese Regeln gelten für jede Claude-Instanz (und jeden Menschen), die an diesem Repo arbeitet.
Projektspezifische Regeln (Stil, Tests, Architektur) stehen in `CLAUDE.md`.

## Ablauf pro Aufgabe

1. **Synchronisieren:** `git pull --ff-only` vor dem Claimen. Der SessionStart-Hook macht das automatisch.
2. **Claimen:** Claim-Datei `.collab/claims/<instanz-id>.md` anlegen, mit Aufgabe und allen voraussichtlich
   betroffenen Dateien/Ordnern. Committen und **sofort pushen**. Erst danach Code anfassen.
   - Wird der Push abgelehnt: `git pull --rebase`, prüfen ob jemand anderes dieselbe Aufgabe oder
     überlappende Pfade geclaimt hat. Wenn ja: eigenen Claim zurückziehen und andere Aufgabe wählen.
3. **Arbeiten:** auf dem Branch aus dem Claim (`collab/<task-id>-<kurzname>`). Nur in den geclaimten Pfaden.
   Kommt ein Pfad hinzu: Claim ergänzen und pushen, bevor die Datei geändert wird.
   Pfade im Claim einer anderen Instanz nicht ändern, außer der Claim ist verwaist (siehe unten).
4. **Heartbeat:** der Claim liegt auf dem Haupt-Branch. `heartbeat:` (ISO 8601, UTC) bei jedem Handoff aktualisieren und
   bei langer Arbeit spätestens alle ~8 Stunden als eigener Mini-Commit auf dem Haupt-Branch pushen. Nicht bei jedem Arbeits-Commit.
5. **Abschließen:** Aufgabe in `TASKS.md` nach "Erledigt" verschieben, `HANDOFF.md` aktualisieren,
   Claim-Datei löschen, committen, pushen, PR öffnen (oder mergen, falls unten erlaubt).
6. **Unterbrechen:** `HANDOFF.md` aktualisieren (Stand, nächster Schritt) und pushen. Claim bleibt,
   bis die Aufgabe fertig ist oder bewusst freigegeben wird.

Commits, die nur `.collab/` ändern (Claims, Aufgaben, Handoff), sind Koordination und keine Projektänderung:
Projektregeln wie Versionserhöhung oder Changelog gelten dafür nicht.

## Aufgaben-Kennzeichnung

- `[auto]`: Ziel und Abnahmekriterium sind klar. Darf ohne Rückfrage autonom erledigt werden.
- `[ask]`: Es gibt offene Fragen (stehen direkt bei der Aufgabe). Nicht anfangen, bis ein Mensch sie beantwortet
  und die Aufgabe auf `[auto]` gesetzt hat.
- Wer während einer `[auto]`-Aufgabe auf eine echte Entscheidungsfrage stößt: Frage in die Aufgabe schreiben,
  Aufgabe auf `[ask]` setzen, Claim freigeben, Handoff aktualisieren.
- Neue Erkenntnisse/Folgearbeiten als neue Aufgabe mit nächster freier ID `T-<n>` eintragen.
- Neue Wünsche des Nutzers ("lass uns X einbauen") werden **immer zuerst** als Aufgabe(n) in `TASKS.md` eingetragen
  und gepusht, bevor jemand daran arbeitet. Sonst sehen andere Instanzen nicht, dass es die Arbeit gibt.

## Verwaiste Claims

Ein Claim, dessen `heartbeat` älter als 24 Stunden ist, gilt als verwaist. Er darf übernommen werden:
Datei umbenennen auf die eigene Instanz-ID, Felder aktualisieren, `HANDOFF.md` des Vorgängers lesen.

## Merge-Regeln

<!-- Anpassbar, z. B. "[auto]-Aufgaben dürfen nach grünen Tests direkt nach main". Bis dahin gilt verbindlich die Regel unten. -->
- Änderungen gehen per Pull Request nach `main`. Ein Mensch merged (selbst oder per `/collab:merge`).

## Release-Dateien

Dateien, die fast jede Aufgabe ändern würde (Versionsnummer, Changelog). Sie werden **nie auf einem Arbeits-Branch**
geändert und nie geclaimt, sonst blockieren sich parallele Aufgaben und jeder zweite PR hat einen Konflikt.
Stattdessen steht im PR `Version: patch|minor|major` (bzw. der Changelog-Text), und erhöht wird erst **nach dem
Merge** auf dem Haupt-Branch: Merge und Versions-Commit gehen in einem Push raus (`/collab:merge` macht das so).

<!-- Von /collab:init aus den Projektregeln befüllt. Leer = keine Release-Dateien. -->
- keine
