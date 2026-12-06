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

## Messen
Für jeden Schritt ein Statistik-Ereignis (`tutorial_step`, Schrittnummer). So sieht man, wo Spieler aussteigen.
