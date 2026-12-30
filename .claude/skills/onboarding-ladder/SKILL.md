---
name: onboarding-ladder
description: Reihenfolge, in der neue Spieler die Systeme von Battle Games kennenlernen, und wie Erklärungen im Spiel gebaut werden. Nutzen beim Bauen von Tutorial, Hinweisen, ersten Matches oder Texten für neue Spieler.
---

# Freischalt-Leiter für neue Spieler

Ziel: Neue Spieler sind nie überfordert. Jedes System wird erst erklärt, wenn es zum ersten Mal wichtig wird.

## Reihenfolge (Jason, 29.12.; durch Playtests anpassen)
Grundsatz: am Anfang fast kein Text. Jeder Schritt im Ablauf wird beim ersten Mal in einem Satz erklärt, neue Knöpfe kommen einzeln, Runde für Runde. Was der Spieler noch nicht selbst macht, macht sichtbar der Betreuer.
1. **Match 1:** Auswahl nur mit Überschrift „Wähle 2 Figuren“ und ❤/⚔, Antippen zeigt keinen Text, „Empfohlen“ auf der Bot-Wahl. Schritt-Leiste Auswahl › Einkauf › Kampf › Punkte › Nacht › Morgen, je Schritt ein Satz. Einkauf und Nacht macht der Betreuer, man sieht seine Wahl.
2. **Match 2:** Tag 1 Rückzug · Nacht 1 selbst heilen · ab Einkauf vor Tag 2 selbst kaufen · Tag 2 Spezial · Nacht 2 Aktion der Figur und Mentor.
3. **Wenn es passiert:** Heilgrenze, 10-%-Regel, kritisch, Retten, Gongschlag.
4. **Match 3:** Haltungen, Ziel-Distrikt, Bündnis.
5. **Match 4:** Verrat, Geschenke, Training, Klassisch.
6. **Bots** nutzen nur, was der Raum schon kennt (`m.feat` in der Engine).

## Regeln für Erklärungen
- Höchstens ein Hinweis gleichzeitig, ein kurzer Satz (etwa 8 Wörter). Neue Knöpfe beginnen mit „Neu:“.
- Jeder Hinweis ist ein Fenster in der Mitte (Hintergrund abgedunkelt) mit „Verstanden“ und dem Satz „Tippe auf Verstanden, um weiterzumachen.“ (Jason, 30.12.). Dahinter ist nichts antippbar.
- Allein-Spielen: Solange ein Fenster offen ist, stehen Uhr und Kampf (Client meldet `hold`, Server `pauseClock`/`runClock`, Kampf-Ticks warten). Erste Runde im ersten Match (Auswahl bis Punkte) ohne Zeitdruck: Uhr sichtbar, steht still, weiter mit „Bereit“/„Weiter“ (`next`). In der ersten Nacht erklärt das Fenster `uhr` die Uhr, danach läuft sie. Mit Freunden läuft alles weiter (Jasons Wahl).
- Zeigen statt erklären: Hinweis zeigt auf das Element im Bild.
- Jeder Hinweis lässt sich wegtippen und taucht nicht wieder auf.
- Ein Regel-Lexikon ist jederzeit erreichbar.

## Umsetzung (Schritt 2.5)
- Der Client merkt sich gespielte Matches und gesehene Hinweise in `localStorage` (`client/src/progress.js`, kein Login) und schickt beim Beitritt `level` = gespielte Matches.
- Der Server legt fest, was ab wann gilt: `LEVEL` (ab Match, 0 = erstes) und `LEVEL_DAY` (ab Tag in diesem Match) in `server/arena-room.js`, geprüft mit `has(p, k)`. Tag = Tag des Matches: Kampf n, Nacht n danach, Einkauf vor Tag n+1. Er schickt die Stufen als Nachricht `levels` (`{ ...LEVEL, day, room }`), der Client prüft mit `can(k)` in `state.js`.
- `ROOM_WIDE` (Taktik, Haltung, Ziel, Bündnis, Verrat, Geschenke, Training) gilt für den ganzen Raum nach dem Spieler mit den wenigsten Matches (`state.level`). Bots bekommen dasselbe als `m.feat` (`feat()` im Server).
- Wer noch nicht selbst entscheidet: Nacht-Befehle werden ignoriert, Betreuer ist der erfahrene Partner oder der Bot, und die Nacht wartet nicht auf ihn. Teil-Freigabe (z. B. heilen ja, Aktion nein): der Server entfernt, was der Spieler noch nicht kennt; die Figur wählt dann wie ein Bot (`mergeOrders`).
- Einkauf: Für Neulinge kauft der Betreuer gleich zu Beginn der Vorbereitung (`betreuerShop`), der Client zeigt es mit `guidedBuys`.
- Hinweise: `tip(id, text, wann, lex)` in `client/src/ui.js`; höchstens einer pro Bildschirm, wegtippbar, kommt nicht wieder. Ein Satz mit etwa 8 Wörtern; `lex` ist der Regel-Eintrag, den der Link „Mehr“ öffnet (Jason, 29.12.). Texte nennen nur Werte aus `E.CFG`.
- Auswahl: Karten zeigen zuerst nur Name, Rolle, ❤ und ⚔; Details ab Match 2, wenn die Karte gewählt ist. Im ersten Match markiert „Empfohlen“ die Bot-Wahl (`suggest` in der Nachricht `offers`).
- Erstes Match: Schritt-Leiste `flowBar()` in `ui.js`, keine Karten-Details (`firstMatch()`).
- Der nächste Knopf (Bereit, Fertig, Match starten) leuchtet (`button.primary.go`).
- Regel-Lexikon: Knopf „?“ oben rechts und „Regeln“ auf dem Startbildschirm.
- „Aufstellung“ ist derzeit die Kartenwahl (die Engine kennt keine Positionswahl).
- Tests: `tests/onboarding.test.js`, `npm run e2e` (Match 1 mit Betreuer, Match 2 mit eigener Nacht).

## Messen
Für jeden Schritt ein Statistik-Ereignis (`tutorial_step`, Schrittnummer). So sieht man, wo Spieler aussteigen.
