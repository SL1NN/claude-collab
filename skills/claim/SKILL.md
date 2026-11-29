---
name: claim
description: Übernimmt eine Aufgabe aus .collab/TASKS.md – legt die Claim-Datei mit den voraussichtlich betroffenen Pfaden an und pusht sie, bevor Code geändert wird. Für /collab:claim T-<n> oder wenn eine bestimmte Aufgabe übernommen werden soll.
argument-hint: "T-<n>"
---

# Aufgabe claimen: $ARGUMENTS

Deine Instanz-ID steht im SessionStart-Kontext ("Deine Instanz-ID"). Fehlt sie, nimm `<git user.name>@<hostname>`.

1. `git pull --ff-only`. Schlägt das fehl: dem Nutzer melden und stoppen.
2. Aufgabe in `.collab/TASKS.md` finden. Steht sie dort noch nicht (neuer Wunsch): erst `/collab:task`. Stoppen und melden, wenn:
   - sie nicht existiert oder schon erledigt ist,
   - sie `[ask]` ist (außer der Nutzer hat die offene Frage gerade in diesem Chat beantwortet: dann Antwort in
     die Aufgabe schreiben, auf `[auto]` setzen und weitermachen),
   - in `.collab/claims/` ein nicht verwaister Claim (Heartbeat jünger als 24h) dieselbe Aufgabe hat.
3. **Pfade bestimmen:** Code lesen, nicht raten. Alle Dateien/Ordner auflisten, die du voraussichtlich änderst
   oder anlegst, außer den Release-Dateien aus `.collab/RULES.md` (die ändert man nie auf dem Arbeits-Branch).
   Ordner mit `/` am Ende, `*` passt innerhalb eines Pfadsegments. Eng, aber vollständig.
   Überschneidung mit einem aktiven fremden Claim: dem Nutzer melden und nicht claimen, außer er sagt ja.
4. **Claim-Datei** `.collab/claims/<instanz-id>.md` genau in diesem Format (der Hook liest es):
   ```markdown
   # Claim

   - instance: <instanz-id>
   - task: T-<n> <titel>
   - branch: collab/T-<n>-<kurzname>
   - started: <jetzt, UTC, ISO 8601>
   - heartbeat: <jetzt, UTC, ISO 8601>

   ## Paths

   - <ordner/>
   - <datei.ext>
   ```
   Einen verwaisten Claim (oder deinen eigenen aus einer früheren Sitzung) übernimmst du, indem du seine
   Datei auf deine aktuelle ID umbenennst und den Handoff des Vorgängers liest.
5. **Sperre über Git:** nur die Claim-Datei committen ("collab: claim T-<n>") und auf den Haupt-Branch pushen,
   damit alle Instanzen es sehen. Push abgelehnt: `git pull --rebase`, Schritt 2 und 3 erneut prüfen, dann erneut
   pushen oder den Claim zurückziehen.
6. Arbeits-Branch `collab/T-<n>-<kurzname>` vom aktuellen Haupt-Branch anlegen und dort arbeiten.
7. Kurz melden: Aufgabe, Branch, Pfade.
