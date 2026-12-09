# So richtest du das Starter-Paket ein

1. Neues Repo anlegen (z. B. `battle-games`) und klonen.
2. Den Inhalt dieses Pakets ins Repo kopieren (auch den versteckten Ordner `.claude`).
3. `arena-engine.js` aus dem Claude-Projekt „Theee Hungerr games“ nach `engine/arena-engine.js` legen.
4. Ordner anlegen: `server/`, `client/`, `tools/`.
5. Committen und pushen.
6. Im Repo-Ordner `claude` starten.

## Erster Auftrag an Claude Code
> Lies CLAUDE.md. Game-Director: Plane Woche 1 (Mehrspieler-Server mit Colyseus). Tech-Lead: Lege zuerst tools/sim.js an und miss den Ist-Stand mit balancing-sim, dann baue den Raum mit Lobby und Raum-Code.

## Was drin ist
- `CLAUDE.md` – Ziel, Umfang, Technik, Regeln
- `.claude/agents/` – game-director, design-lead, tech-lead
- `.claude/skills/` – multiplayer-sync, balancing-sim, onboarding-ladder, deploy-vps
- `docs/entscheidungen.md` – was entschieden ist und was offen ist
