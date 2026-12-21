# Licht aus! (aufgehoben)

War für Tag 22 gebaut und fertig, ist aber in keinem Tag eingebaut. Zum Aktivieren: Dateien nach `tage/`, `tage/scripts/` und `tests/` zurücklegen, `tokens-licht.css` an `tokens.css` anhängen, in `licht.js` DAY anpassen und den Chat-Text des Tages darauf verlinken (Text und `22.js` stehen im Git-Commit 716cfac).

Zehn Wichtel spielen im Dunkeln Verstecken. Auf `tage/licht.html` steuert man Rudolf von oben durch drei Räume, seine Nase ist die Taschenlampe, Möbel werfen Schatten. Bleibt das Licht lange genug auf einem Wichtel (gelber Ring), gibt er auf. Am Handy setzt man den Daumen irgendwo auf und zieht, am Computer gehen Pfeiltasten oder WASD. Ein kleiner Ausschlag dreht Rudolf nur.

- Räume: Geschenkelager (3 Wichtel sitzen still), Schlittenhalle (3 rennen weg), Dachboden (4 rennen weg und wechseln auch im Dunkeln das Versteck, dazu eine Katze). Die Verstecke sind jedes Mal andere.
- Finden: Augen blitzen im Dunkeln auf, und die Wichtel kichern aus der richtigen Richtung.
- Licht: 45, 50 und 60 Sekunden. Danach entweder ein Keks (`COOKIE_COST`, 1 Stern, 40 Sekunden mehr, Gefundene bleiben gefunden) oder den Raum gratis neu starten. Alle zehn geben 10 Sterne.
- `tage/scripts/licht-rules.js`: Räume als Textzeichnung, Licht, Flucht, Zeiten und Spielstand (`advent_state.licht`). Zu schwer? `seconds` erhöhen oder `speed` senken.
- `tage/licht.html`, `tage/licht.css`, `tage/scripts/licht.js`: Seite, Bild, Ton und Steuerung. Farben: `--licht-*` in `tokens.css`.
- Hinweise gibt es keine (`data-no-hints` in `tage/content/22.html`).
- `tests/licht.cjs`: Räume, Schatten, Schaffbarkeit, Keks und Spielstand.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/licht.html`.
