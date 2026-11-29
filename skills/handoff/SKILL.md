---
name: handoff
description: Aktualisiert .collab/HANDOFF.md und den eigenen Claim mit dem aktuellen Stand, damit eine andere Instanz nahtlos übernehmen kann, und pusht. Für /collab:handoff, beim Unterbrechen oder am Sitzungsende.
---

# Handoff aktualisieren

1. In `.collab/HANDOFF.md` oben unter "Letzte Übergaben" einen Eintrag einfügen:
   `### <UTC-Datum Uhrzeit> · <instanz-id> · T-<n>`, darunter knapp:
   - **Stand:** was fertig ist, was nicht (mit Dateipfaden)
   - **Nächster Schritt:** so konkret, dass eine fremde Instanz sofort weitermachen kann
   - **Achtung:** Stolperfallen, kaputte Tests, getroffene Entscheidungen und warum (nur falls vorhanden)
   - **Branch:** Name und ob gepusht
   "Projektstand" anpassen, wenn sich Build, Tests oder Architektur geändert haben.
   Mehr als ~10 Einträge: die ältesten zusammenfassen.
2. Eigenen Claim aktualisieren: `heartbeat` = jetzt, `## Paths` an die tatsächlich berührten Pfade anpassen.
3. Arbeits-Branch committen und pushen (WIP-Commit ist ok).
4. Die `.collab/`-Änderungen auf dem Haupt-Branch committen ("collab: handoff T-<n>") und pushen, damit andere
   Instanzen den Stand sehen, ohne deinen Branch zu kennen. Bei Konflikt: `git pull --rebase`, Konflikte in
   `.collab/` zusammenführen (beide Einträge behalten), erneut pushen.
