# Plan Web-Beta (Stand 2026-12-08)

Ziel aus `CLAUDE.md`: Freunde spielen bis **24.12.2026** über einen Link online im Browser (Variante B „Arena“).

## Stand
- **12 von 16 Schritten fertig, einer gebaut** (3.1, Handy-Test fehlt). Geplant war der Stand von 2.6 erst für den 19.12.: **rund 11 Tage Vorsprung**.
- Was schon geht: Mehrspieler mit Raum-Code und Partnerwahl, Bots auf freien Plätzen, Wiedereinstieg, Einstieg für neue Spieler, Feedback und Statistik, Kampf in Low-Poly-3D (2D als Ersatz).
- Tests: `npm test` 62 grün, `npm run e2e` (2 Browser, 2 Matches) grün, `npm audit` 0 Warnungen. Balancing unverändert seit dem Ist-Stand.
- Super Gun ist im Spiel aus (der Server startet Matches ohne `fuellhorn`), wie in `CLAUDE.md` verlangt.
- **Engpass ab jetzt:** nicht mehr die Programmierung, sondern Dinge, die nur Jason erledigen kann: Domain, VPS-Prüfung und -Zugang, Test auf echten Handys, Freunde einladen.

## 0. Blocker (Jason)
- [x] `engine/arena-engine.js` liegt im Repo (2026-12-06)
- [x] Grafik: Low-Poly-3D mit three.js (2026-12-06)
- [x] Beta-Adresse `battlegames.tennis-shop24.com`, A-Record bei Cloudflare gesetzt (09.12.)
- [x] VPS geprüft (09.12.): Debian 13, 1,1 GB RAM und 14 GB frei; Port 443 = nginx, Port 80 = xray. Entscheidung: vorhandener VPS hinter vorhandenem nginx, xray wird abgeschaltet
- [x] nginx-Einstellungen angesehen (09.12.): Port 443 ist eine Weiche (stream/ssl_preread) zu ocserv (zweites VPN, bleibt) und nginx 9443; Spiel hängt sich an 9443 an, Weiche bleibt unverändert. DNS liegt bei Cloudflare. nginx-Seite angepasst und lokal hinter nachgebauter Weiche getestet
- [ ] Arbeitsweise für den VPS: Befehle per Chat oder Rechner per Remote Control verbinden — **bis Do 10.12.**

## 1. Grundlage ✅ (fertig 06.12., geplant 07.–13.12.)
| # | Schritt | Fertig, wenn … |
|---|---|---|
| 1.1 | ✅ `package.json` im Root anlegen, Node LTS festlegen | `npm ci` läuft |
| 1.2 | ✅ `tools/sim.js` laut Skill `balancing-sim` anlegen | `node tools/sim.js 2000 classic` und `… quick` laufen |
| 1.3 | ✅ Ist-Stand messen und als Tabelle in `docs/balancing.md` festhalten | Siegquote je Distrikt, Ø Tage, Ø/max Minuten für beide Modi stehen drin |
| 1.4 | ✅ Engine für Mehrspieler erweitern | `sim.js` liefert für Bot-Matches exakt dieselben Werte wie in 1.3 |
| 1.5 | ✅ Colyseus-Server: Raum mit Code, Lobby, Plätze, Host startet, Bots | 4 Test-Clients können einem Raum beitreten und starten |
| 1.6 | ✅ Phasen im Raum | Ein ganzes Match läuft mit Bots auf dem Server durch |

## 2. Mehrspieler ✅ (fertig 06.12., geplant 14.–19.12.)
| # | Schritt | Fertig, wenn … |
|---|---|---|
| 2.1 | ✅ Snapshots (100 ms) + Phasen-Daten an Clients | Client erhält kompakte Daten, nie das ganze `m` |
| 2.2 | ✅ Eingaben prüfen | Test mit ungültigen Eingaben grün |
| 2.3 | ✅ Verbindungsabbruch → Bot; Wiedereinstieg | Test „trennt im Tag, kommt in der Nacht zurück“ grün |
| 2.4 | ✅ Browser-Client | 2 Browser spielen ein Match zusammen |
| 2.5 | ✅ Einstieg für neue Spieler (Freischalt-Leiter, Hinweise, Lexikon) | Erstes Match nur Auswahl + Aufstellung + Kampf |
| 2.6 | ✅ Feedback-Knopf + Statistik | Ereignisse landen im Server-Log |

## 3. Online und erste Testrunde (neu: 09.–14.12., vorher 20.–23.12.)
| # | Schritt | Wann | Fertig, wenn … |
|---|---|---|---|
| 3.3 | ✅ Pflicht-Tests: ganzes Match mit 1, 4 und 8 Clients (8 in beiden Modi), Abbruch, Determinismus | 08.12. | Alle grün (64 Tests) |
| 3.2a | ✅ Server-Schutz: höchstens 3 offene und 10 neue Räume pro IP in 10 Minuten; Dienst- und nginx-Dateien in `deploy/` | 09.12. | Test grün (68 Tests) |
| 3.2 | ✅ Deploy auf VPS: xray aus, Node 22, systemd-Dienst, nginx-Seite, certbot (HTTPS), Datenordner. Online unter https://battlegames.tennis-shop24.com | 10.12. | Seite über Beta-Domain erreichbar; **jeder Schritt an Systemdiensten nach Jasons Okay** |
| 3.2b | ✅ Automatisches Update (Weg A): VPS holt neuen Stand von `main` alle 2 Min., testet, baut, wartet auf Matchende, schaltet um, bei Fehler zurück; Tests auf GitHub bei jedem PR | 10.12. | lokal geprüft (4 Fälle), 70 Tests |
| 3.1 | Handy-Test der 3D-Ansicht auf echtem Mittelklasse-Handy (Jason), dann nachbessern | Fr 11.–Sa 12.12. | Läuft flüssig; sonst Auflösung/Details senken oder 2D als Standard |
| 3.4 | Testrunde 1 mit 2–3 Freunden | Sa 12.–So 13.12. | Link funktioniert, Feedback gesammelt (`npm run stats`) |

## 4. Verbessern aus echtem Feedback (neu: 14.–22.12.)
Der Vorsprung geht in Qualität, nicht in neue Systeme (Liste „Nicht drin“ in `CLAUDE.md` gilt weiter).
| # | Schritt | Wann | Fertig, wenn … |
|---|---|---|---|
| 4.1 | Feedback und Statistik aus Testrunde 1 auswerten (`npm run stats`), Liste der Probleme nach Schwere | Mo 14.12. | Liste steht, Jason hat priorisiert |
| 4.2 | Fehler und Hürden aus 4.1 beheben (z. B. Verständlichkeit, Handy-Bedienung, Verbindung im Mobilfunknetz, Leistung) | 14.–18.12. | Jede Änderung mit Tests; Regeländerungen nur in der Engine und mit `balancing-sim` |
| 4.3 | Testrunde 2 mit mehr Leuten (Ziel: volle 8er-Räume) | Sa 19.–So 20.12. | Mindestens ein volles Match ohne Abbruch |
| 4.4 | Letzte Korrekturen, danach **Code-Stopp** | Mo 21.–Di 22.12. | Nur noch Fehlerbehebungen |
| 4.5 | Generalprobe: Update-Ablauf auf dem VPS einmal durchspielen, Link prüfen | Mi 23.12. | Zwei Browser auf zwei Handys spielen ein Match über die Beta-Domain |

**Do 24.12.: Link an Freunde.**

## Prognose
- **Technisch fertig für die Beta: ca. 11.12.**, wenn die drei Blocker bis 10.12. erledigt sind. Die Programmierarbeit für 3.2/3.3 ist klein (Stunden, nicht Tage); 1.1–3.1 wurden in einer Sitzung gebaut.
- **24.12. ist sehr wahrscheinlich zu halten**, mit etwa 10 Tagen Puffer für zwei Testrunden.
- Jeder Tag, den ein Blocker länger offen ist, schiebt 3.2–3.4 um einen Tag. Spätester Start für 3.2, damit noch eine Testrunde und Korrekturen passen: **17.12.** (das war der alte Plan ohne Puffer).

### Risiken
| Risiko | Wahrscheinlichkeit | Folge | Gegenmittel |
|---|---|---|---|
| nginx-Weiche auf 443 (eingetreten, geklärt 09.12.) | niedrig | Spiel-Seite hängt sich nur per Name an, Weiche bleibt | Sicherung von `/etc/nginx`, `nginx -t` vor jedem reload, jeder Schritt mit Jasons Okay |
| 3D auf älteren Handys ruckelt | mittel | schlechter erster Eindruck | Auflösung sinkt schon automatisch; sonst Details senken oder 2D als Standard (`?view=2d`) |
| Verbindung im Mobilfunknetz bricht öfter ab | mittel | Bots übernehmen oft | Wiedereinstieg ist da; in Testrunde 1 gezielt im Mobilfunk testen |
| Freunde haben vor Weihnachten wenig Zeit | mittel | wenig Feedback | Testrunde 1 schon am 12./13.12. |
| Regeln für Neulinge unklar | mittel | Abbrüche im ersten Match | Statistik zeigt, bei welchem Hinweis Spieler aussteigen; Texte nachschärfen |

## Wenn die Zeit knapp wird (streichen statt anbauen)
1. Grafik: 2D als Standard, 3D im Januar verbessern
2. Testrunde 2 streichen, Testrunde 1 reicht
3. Statistik nur Match-Start/-Ende
