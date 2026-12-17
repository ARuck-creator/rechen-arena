# Rechen-Arena

Kopfrechnen üben mit Leitner-System und maßlos übertriebenen Effekten.
Läuft als Web-App (PWA) in Safari auf iPad und iPhone, offline, ohne Server.

## Version 1: Grundschul-Training

- Module: Einmaleins, Geteilt, Plus & Minus bis 20, Plus & Minus bis 100, Ergänzen auf 100
- Leitner-System mit 5 Fächern (`src/lib/leitner.ts`):
  richtig und schnell = ein Fach höher, richtig aber langsam = bleibt, falsch = zurück in Fach 1
- Combos, Konfetti, Ansager-Stimme, XP, Level, Abzeichen, tägliche Serie mit Wochen-Joker
- Spielerprofile mit Avatar und Spitzname, gespeichert nur auf dem Gerät (IndexedDB)
- Sicherung als Datei (Einstellungen)

## Auf dem iPad installieren

1. Seite in Safari öffnen
2. Teilen-Symbol → „Zum Home-Bildschirm“

## Entwickeln

```sh
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests für Leitner, Aufgaben und Spiel-Logik
npm run build    # Produktions-Build nach dist/
```

Jeder Push auf `main` baut die App und veröffentlicht sie über GitHub Pages.
