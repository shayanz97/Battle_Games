---
name: onboarding-ladder
description: Reihenfolge, in der neue Spieler die Systeme von Battle Games kennenlernen, und wie Erklärungen im Spiel gebaut werden. Nutzen beim Bauen von Tutorial, Hinweisen, ersten Matches oder Texten für neue Spieler.
---

# Freischalt-Leiter für neue Spieler

Ziel: Neue Spieler sind nie überfordert. Jedes System wird erst erklärt, wenn es zum ersten Mal wichtig wird.

## Reihenfolge (Entwurf, durch Playtests anpassen)
1. **Match 1:** Karten wählen, Aufstellung, Tageskampf ansehen. Nacht automatisch (Bot-Befehle als Vorschlag).
2. **Erste Nacht mit verletzter Figur:** Heilung und Heilgrenze.
3. **Erste Figur unter 10 %:** 10-%-Regel, kritisch, gefallen.
4. **Ab Match 2:** Mentor.
5. **Ab Match 3:** Bündnisse und Verrat.
6. **Wenn Gunst zum ersten Mal reicht:** Geschenke.
7. **Danach:** Klassisch-Modus freischalten (vorher nur Schnell).

## Regeln für Erklärungen
- Höchstens ein Hinweis gleichzeitig, maximal 2 kurze Sätze.
- Zeigen statt erklären: Hinweis zeigt auf das Element im Bild.
- Jeder Hinweis lässt sich wegtippen und taucht nicht wieder auf.
- Ein Regel-Lexikon ist jederzeit erreichbar.

## Umsetzung (Schritt 2.5)
- Der Client merkt sich gespielte Matches und gesehene Hinweise in `localStorage` (`client/src/progress.js`, kein Login) und schickt beim Beitritt `level` = gespielte Matches.
- Der Server legt fest, was ab welchem Level gilt: `LEVEL` in `server/arena-room.js` (Match 1: Betreuer · ab Match 2: eigene Nacht, Mentor, Training, Rückzug und Spezial · ab Match 3: Bündnisse, Verrat und Haltungen · ab Match 4: Klassisch). Er schickt die Stufen als Nachricht `levels`, der Client blendet danach ein und aus.
- Erstes Match: Nacht-Befehle des Neulings werden ignoriert, er folgt dem Partner (oder dem Bot), und die Nacht wartet nicht auf ihn. Sind nur Neulinge im Raum, ist die Nacht kurz.
- Wer Bündnisse noch nicht sieht, übernimmt die Bündniswahl seines Partners (sonst würde die Einigungsregel jedes Bündnis blockieren).
- Hinweise: `tip(id, text, wann, lex)` in `client/src/ui.js`; höchstens einer pro Bildschirm, wegtippbar, kommt nicht wieder. Ein Satz mit etwa 8 Wörtern; `lex` ist der Regel-Eintrag, den der Link „Mehr“ öffnet (Jason, 29.12.). Texte nennen nur Werte aus `E.CFG`.
- Auswahl: Karten zeigen zuerst nur Name, Rolle, ❤ und ⚔; Details erst, wenn die Karte gewählt ist. Im ersten Match markiert „Empfohlen“ die Bot-Wahl (`suggest` in der Nachricht `offers`).
- Kampf: Rückzug und Spezial ab Match 2 (`LEVEL.taktik`), Haltungen ab Match 3 (`LEVEL.haltung`); der Server ignoriert frühere Eingaben.
- Der nächste Knopf (Bereit, Fertig, Match starten) leuchtet (`button.primary.go`).
- Regel-Lexikon: Knopf „?“ oben rechts und „Regeln“ auf dem Startbildschirm.
- „Aufstellung“ ist derzeit die Kartenwahl (die Engine kennt keine Positionswahl).
- Tests: `tests/onboarding.test.js`, `npm run e2e` (Match 1 mit Betreuer, Match 2 mit eigener Nacht).

## Messen
Für jeden Schritt ein Statistik-Ereignis (`tutorial_step`, Schrittnummer). So sieht man, wo Spieler aussteigen.
