---
name: merge
description: Merged auf Anweisung des Nutzers einen oder mehrere PRs und erhöht danach die Release-Dateien (Version, Changelog) auf dem Haupt-Branch, je PR ein Commit. Nur auf ausdrücklichen Wunsch des Nutzers, z. B. /collab:merge 4 5 oder "merge PR 4".
argument-hint: "<PR-Nummer> [<PR-Nummer> ...]"
disable-model-invocation: true
---

# PRs mergen: $ARGUMENTS

Nur ausführen, wenn der Nutzer das Mergen genau dieser PRs selbst verlangt hat.

Für jeden PR nacheinander:

1. `gh pr view <n> --json state,mergeable,statusCheckRollup,body,headRefName`. Nicht mergen und melden, wenn der PR
   nicht offen ist, Konflikte hat oder Checks rot sind bzw. noch laufen (dann fragen, ob warten oder trotzdem).
2. Ändert der PR Release-Dateien aus `.collab/RULES.md`: melden und nicht mergen (gehört nicht auf den Branch).
3. `gh pr merge <n> --merge --delete-branch`.
4. `git checkout <haupt-branch>`, `git pull --ff-only`.
5. Release-Dateien nach RULES.md und der `Version:`-Angabe im PR erhöhen (fehlt sie: aus der Projektregel ableiten,
   im Zweifel fragen). Ein Commit "version <neu> (#<n>)", pushen. Gibt es keine Release-Dateien: Schritt entfällt.

Am Ende melden: gemergte PRs mit neuer Version, übersprungene PRs mit Grund.
