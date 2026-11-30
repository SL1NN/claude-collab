---
name: init
description: Richtet collab in einem neuen oder bestehenden Git-Repo ein (.collab/ mit Regeln, Aufgaben, Handoff, Claims; Abschnitt in CLAUDE.md) und leitet erste Aufgaben aus dem Projekt ab. Für /collab:init oder "Repo für mehrere Claude-Instanzen vorbereiten".
argument-hint: "[optional: Hinweise zu Projektregeln]"
---

# collab einrichten

Die Vorlagen liegen im Ordner `templates/` neben dieser Datei (Basisverzeichnis des Skills).
Hinweise des Nutzers: $ARGUMENTS

1. **Prüfen:** Zielrepo ist das Repo, das der Nutzer nennt, sonst das Arbeitsverzeichnis. Alle folgenden Befehle
   dort ausführen. Ist es kein Git-Repo mit Remote: dem Nutzer sagen und stoppen (Hinweis: `git init`, Remote
   anlegen, z. B. `gh repo create`, dann erneut `/collab:init`).
   Existiert `.collab/` schon: nichts überschreiben, nur fehlende Dateien ergänzen und berichten.
   Uncommittete Änderungen vorhanden: dem Nutzer melden und fragen, ob trotzdem weiter.
   Keine Git-Identität (`git config user.email` leer): dem Nutzer melden und fragen, welche er nutzen will.
   Läuft die Sitzung ohne Nutzer, für den einen Commit `git -c user.name=… -c user.email=…` mit dem Autor des
   letzten Commits nutzen (leeres Repo: GitHub-Noreply-Adresse aus
   `gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`) und die Config nicht ändern.
2. **Projekt verstehen** (bei bestehenden Projekten): README, Build-/Test-Konfiguration, Ordnerstruktur,
   vorhandene `CLAUDE.md`/`AGENTS.md`/`CONTRIBUTING.md`, offene GitHub-Issues (`gh issue list`, falls verfügbar),
   `TODO`/`FIXME` im Code. Nur so tief wie nötig.
   **Leeres oder fast leeres Repo** (keine Commits oder nur README/LICENSE/.gitignore): Es gibt nichts abzuleiten.
   Den Nutzer fragen: Was soll das Projekt tun? Sprache/Stack/Plattform? Wie wird gebaut und getestet?
   Gibt es Vorgaben (Stil, Lizenz, Ziel-Version)? Die Antworten sind die Grundlage für `CLAUDE.md` (als
   Projektregeln, klar als "vereinbart, noch kein Code" markiert) und für die ersten Aufgaben, z. B.
   `T-1 [auto] Projektgerüst anlegen` (Build-Datei, Ordnerstruktur, ein lauffähiger Minimal-Build + Test) und
   danach die ersten Funktionen als getrennte Aufgaben mit `— Nach: T-1`.
   Angaben, die der Nutzer schon im Aufruf macht, gelten als Antworten; nur Fehlendes fragen (oder ohne erreichbaren
   Nutzer als Annahme im Bericht nennen). Gibt es gar keine Angaben und keinen Nutzer: nur
   `T-1 [ask] Projektziel und Stack festlegen` mit diesen Fragen anlegen.
   Hat das Remote noch keinen Branch: Haupt-Branch `main` nennen (`git branch -M main`) und mit `-u` pushen.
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
   - `.claude/settings.json`: damit jeder, der das Repo in Claude Code öffnet, das Plugin angeboten bekommt.
     Existiert die Datei, nur diese zwei Schlüssel ergänzen und alles andere unverändert lassen:
     ```json
     {
       "extraKnownMarketplaces": {
         "collab": { "source": { "source": "github", "repo": "SL1NN/claude-collab" } }
       },
       "enabledPlugins": { "collab@collab": true }
     }
     ```
     Wird `.claude/` von `.gitignore` ausgeschlossen: `!.claude/settings.json` ergänzen (nie `settings.local.json`).
4. **Aufgaben ableiten:** fortlaufende IDs `T-1`, `T-2`, ... im Format aus `TASKS.md`.
   `[auto]` nur, wenn Ziel, betroffene Pfade und Abnahmekriterium ohne Rückfrage klar sind.
   Sonst `[ask]` mit konkreter offener Frage. Lieber wenige gute Aufgaben als viele vage.
   Bereiche so schneiden, dass Aufgaben parallel bearbeitbar sind (wenig Pfad-Überschneidung).
5. **Commit & Push:** `git add .collab CLAUDE.md .claude/settings.json` (ggf. `.gitignore`), Commit "collab: init",
   pushen. Ist Push nach `main` nicht erlaubt: Branch `collab/init` und PR.
6. **Bericht:** angelegte Dateien, Anzahl Aufgaben [auto]/[ask], offene Fragen an den Nutzer, und dass weitere
   Accounts beim Öffnen des Repos in Claude Code gefragt werden, ob sie das Plugin installieren (Voraussetzung:
   Lesezugriff auf `SL1NN/claude-collab`). Von Hand geht es mit
   `/plugin marketplace add SL1NN/claude-collab`, dann `/plugin install collab@collab`.
