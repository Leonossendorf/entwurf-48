# Website Schophuis (Entwurf)

Von Leon Oßendorf für die Schophuis GmbH & Co. KG, Zimmerei und Dachdeckerei in Neuenkirchen.

- `quelle/`: hier wird gearbeitet (Seiten, Stile, Skripte, Originalbilder).
- `tools/`: Bau-Stufe. `seiten.py` enthält Titel und Beschreibungen für Google, `nach.css` die Regeln der fertigen Fassung, `worker.mjs` den Cloudflare-Dienst.
- Alles andere im Hauptordner ist gebaut. Nicht von Hand ändern.

## Bauen und veröffentlichen

1. Einmalig in einem Ordner außerhalb von OneDrive: `npm i purgecss lightningcss esbuild`. Dazu Python mit `beautifulsoup4`, `Pillow`, `fonttools`, `brotli`.
2. `python -X utf8 tools/bauen.py C:/Users/Leon/.schophuis-bau/fertig <ordner>/node_modules --adresse https://schophuis.leon-ossendorf.workers.dev`
3. `python -X utf8 tools/uebernehmen.py C:/Users/Leon/.schophuis-bau/fertig` (kopiert die gebauten Dateien in den Hauptordner)
4. Commit und Push. GitHub Pages braucht etwa eine Minute, Cloudflare danach höchstens zwei.

Ändert sich etwas an einem Startbild (Höhe, Lage) oder an der Breite von Bildern, vorher `tools/helden.json` und `tools/masse.json` neu messen (Skripte `tools/helden.py`, `tools/masse.py`).

Beim Umzug auf schophuis-dach.de: mit `--adresse https://schophuis-dach.de` bauen und im Worker `OFFEN` prüfen.
