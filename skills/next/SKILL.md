---
name: next
description: Sucht die nächste autonom bearbeitbare [auto]-Aufgabe ohne Pfad-Überschneidung mit fremden Claims, claimt sie und arbeitet sie ab. Für /collab:next, "nimm dir die nächste Aufgabe", "arbeite autonom weiter".
argument-hint: "[loop]"
---

# Nächste Aufgabe autonom abarbeiten ($ARGUMENTS)

1. `git pull --ff-only`. Hast du schon einen eigenen Claim: zuerst den fertig machen (weiter bei 4).
2. In `.collab/TASKS.md` unter "Offen" die erste `[auto]`-Aufgabe wählen, die
   - von keinem aktiven Claim belegt ist (verwaiste Claims mit Heartbeat älter als 24h zählen nicht),
   - mit ihrem "Bereich" keinen Pfad eines aktiven fremden Claims überschneidet,
   - deren `— Nach: T-<n>`-Vorgänger erledigt **und im Haupt-Branch angekommen** sind (PR gemergt). Steht der
     Vorgänger unter "Erledigt", sein PR ist aber noch offen: Aufgabe überspringen. Bereiche, die sich nur mit
     Vorgängern überschneiden, sind dadurch kein Problem.
   Keine passende Aufgabe: melden, welche `[ask]`-Fragen offen sind, und stoppen.
3. Aufgabe claimen genau wie im Skill `/collab:claim`, Schritte 1–6 (Claim pushen, bevor Code geändert wird).
   Dessen Schlussbericht entfällt, direkt weiter mit 4.
4. Aufgabe erledigen, bis das "Fertig wenn"-Kriterium erfüllt und geprüft ist (Tests/Build laufen lassen).
   Heartbeat nach `.collab/RULES.md` (bei langer Arbeit alle ~8 h auf dem Haupt-Branch), nicht bei jedem Commit.
   Taucht eine echte Entscheidungsfrage auf, die Code und Regeln nicht beantworten: nicht raten.
   Frage in die Aufgabe schreiben, auf `[ask]` setzen, `/collab:handoff` ausführen, Claim löschen, pushen, stoppen.
5. Abschließen genau wie im Skill `/collab:done` beschrieben.
6. Mit Argument `loop`: wieder bei 1 beginnen, bis keine passende `[auto]`-Aufgabe mehr übrig ist.
