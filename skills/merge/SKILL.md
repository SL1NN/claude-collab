---
name: merge
description: Merged auf Anweisung des Nutzers einen oder mehrere PRs und erhöht dabei die Release-Dateien (Version, Changelog) auf dem Haupt-Branch, je PR ein Merge plus Versions-Commit in einem einzigen Push. Nur auf ausdrücklichen Wunsch des Nutzers, z. B. /collab:merge 4 5 oder "merge PR 4".
argument-hint: "<PR-Nummer> [<PR-Nummer> ...]"
disable-model-invocation: true
---

# PRs mergen: $ARGUMENTS

Nur ausführen, wenn der Nutzer das Mergen genau dieser PRs selbst verlangt hat. PRs in der genannten Reihenfolge.

Für jeden PR nacheinander:

1. `gh pr view <n> --json state,mergeable,statusCheckRollup,body,title,headRefName`. Nicht mergen und melden, wenn
   der PR nicht offen ist, Konflikte hat oder Checks rot sind. Laufen Checks noch: `gh pr checks <n> --watch` abwarten.
2. Ändert der PR Release-Dateien aus `.collab/RULES.md`: melden und nicht mergen (gehört nicht auf den Branch).
3. **Lokal mergen, nicht über GitHub:** `git checkout <haupt-branch>`, `git pull --ff-only`, `git fetch origin <branch>`,
   `git merge --no-ff origin/<branch> -m "Merge pull request #<n> from <owner>/<branch>" -m "<PR-Titel>"`.
   Konflikt: `git merge --abort`, melden, PR überspringen.
4. Release-Dateien nach RULES.md und der `Version:`-Angabe im PR erhöhen (fehlt sie: aus der Projektregel ableiten,
   im Zweifel fragen). Commit "version <neu> (#<n>)". Keine Release-Dateien: Schritt entfällt.
5. **Ein Push** für Merge und Versions-Commit: `git push origin <haupt-branch>`. Ein Build pro Push sieht so nie
   neuen Code mit alter Version. GitHub markiert den PR dadurch selbst als gemergt.
   Danach `git push origin --delete <branch>`.

Am Ende melden: gemergte PRs mit neuer Version, übersprungene PRs mit Grund.
