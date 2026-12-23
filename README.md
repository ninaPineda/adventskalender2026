# Adventskalender weiterentwickeln

Das Projekt besteht aus HTML, CSS und JavaScript. Es braucht kein Framework und keinen Build-Schritt.

## Lokal starten

Im Projektordner `python3 scripts/serve.py` ausführen und im Browser `http://127.0.0.1:8000` öffnen. Beenden mit Strg+C.

## Testmodus: beliebige Tage ausprobieren

Im Profil als Namen `test` speichern (Groß- und Kleinschreibung egal). Dann gilt:

- Alle Tage sind sofort offen, egal welches Datum ist. Auch noch nicht fertige Platzhalter-Tage erscheinen im Chat mit dem Weihnachtsmann.
- Oben in den Chats gibt es einen Kasten mit einem Knopf für jeden Tag und einen Knopf „Test-Spielstand zurücksetzen“.
- Nichts wird an die Bestenliste geschickt. Ein Eintrag namens „test“ wird in der Bestenliste auch nie angezeigt.
- Dein echter Spielstand wird beiseitegelegt. Wenn du im Profil wieder deinen echten Namen speicherst, ist er unverändert zurück.

Das funktioniert lokal und auf der veröffentlichten Seite gleich.

## Neuen Tag veröffentlichen

1. Tag fertig bauen und im Testmodus ausprobieren.
2. Tagesnummer in `CHAT_DAYS` ganz oben in `app.js` beim passenden Kontakt eintragen.
3. Alle Dateien hochladen. Spieler sehen den Tag automatisch ab Mitternacht (Berliner Zeit) an seinem Datum.
4. Vor dem Hochladen überall die Versionsnummer `?v=2026-12-14` durch das heutige Datum ersetzen (Suchen und Ersetzen im ganzen Ordner). Dann laden die Browser der Spieler sicher die neuen Dateien.

## Wo ändere ich was?

| Aufgabe | Datei |
| --- | --- |
| Texte, Fotos und Rätsel eines Tages | `tage/content/1.html` bis `24.html` |
| Akzeptierte Antworten | `solutions.json` |
| Drei Hinweise je Tag (Tag 13, 17, 22 und 24 haben absichtlich keine) | `hints.json` |
| Sterne nach Zeit an Tag 14 (3:30 Minuten = 5 Sterne) | `starsForTime` in `tage/scripts/stall-rules.js` |
| Tempo, Trefferfenster und Sterne der Teddy-Linie an Tag 17 | `tage/scripts/werkstatt-rules.js` |
| Fotos, Texte und Punkte an Tag 22 | `tage/scripts/jahre-rules.js` |
| Fragen und Startkommando an Tag 24 | `tage/scripts/lichter-rules.js` |
| Persönlicher Gruß am Schluss von Tag 24 | `GREETING` in `tage/scripts/lichter.js` |
| Preise der Hinweise (1, 3 und 5 Sterne) | `HINT_COSTS` in `tage/gamey.js` |
| Eigenes Verhalten eines Rätsels | `tage/scripts/<Tag>.js` |
| Chat, Nachrichten, Hinweise und Bildergalerie | `tage/gamey.js` |
| Welche Tage in welchem Chat stehen (`CHAT_DAYS`) | `app.js` (ganz oben) |
| Profil, Punkte, Bestenliste, Testmodus und Chat-Übersicht | `app.js` |
| Spielstand speichern, Testmodus-Ablage, alte Daten übernehmen | `storage.js` |
| Aussehen und mobile Darstellung | `style.css` |
| Automatischer Nachtmodus | `theme.js` |
| Darstellung der Bestenliste (Podium und Sterne pro Spiel) | `highscores.html` |
| Berechnung der Sterne pro Spiel aus den Kontoständen | `starsPerDay` in `app.js` |

## Nur ein gespeicherter Spielstand

Im Local Storage steht der eigene Eintrag `advent_state`. Nur während des Testmodus kommt `advent_state_before_test` dazu (der beiseitegelegte echte Spielstand). Andere Anwendungen dürfen ihre Einträge behalten. Der Spielstand enthält:

```js
{
  name: "Nina",
  points: 25,
  opened: [1, 2],
  hintCounts: { "2": 1 },
  wrongAttempts: {},
  quest: {},
  chats: { "1": { messages: [], pendingHint: false } }
}
```

`chats` enthält einen Verlauf je Tag. Nur Tag 6 und Tag 13 brauchen zwei Verläufe: `6` für Nikolaus, `13` für Freddi und `6_santa` bzw. `13_santa` für den Weihnachtsmann (`SPLIT_DAYS` in `app.js`). Gekaufte Hinweise werden ausschließlich in `hintCounts` gezählt; eine zusätzliche Liste ist nicht nötig.

- `store.read()` liest den aktuellen Spielstand.
- `store.update({ name: "Neuer Name" })` ersetzt die angegebenen Felder und behält den Rest.
- `store.saveChat(id, chatLog)` speichert einen Chat und behält die anderen Verläufe.
- In der Spiellogik verändert `updatePoints(amount)` das Guthaben und aktualisiert die Anzeige. `opened`, `hintCounts` und `wrongAttempts` werden mit `save()` gespeichert.
- Tagesmodule erhalten `saveChat`, `saveQuest`, `appendBubble`, `complete` usw. über `setupDay(...)`. Dort ist kein direkter Speicherzugriff nötig.

Die alten Einträge werden einmalig übernommen und erst nach erfolgreichem Speichern entfernt. Der alte automatische Punkte-Reset entfällt, damit bestehende Spielstände erhalten bleiben. Fehlende `points` oder `opened` bedeuten, dass eine Wiederherstellung aus der Bestenliste noch nötig sein kann; ein Guthaben von `0` ist dagegen ein gültiger Spielstand.

## Einen Tag bearbeiten

1. Texte und Bilder in `tage/content/<Tag>.html` ändern.
2. Antworten in `solutions.json` und Hinweise in `hints.json` anpassen.
3. Für normale Textantworten reicht `data-answer-mode="text"` im Tagesinhalt. Mehrstufige Antworten stehen als Liste von Listen in `solutions.json`: jede innere Liste enthält die akzeptierten Varianten eines Schritts.
4. Nur bei besonderem Verhalten ein Tagesmodul mit `export function setupDay(...)` anlegen und im Tagesinhalt `data-day-script` setzen.
5. Die Zuordnung zu Weihnachtsmann, Rudolf, Nikolaus oder Hauptwichtel Freddi steht in `CHAT_DAYS` ganz oben in `app.js`.

`releasedChatDay()` prüft das Berliner Datum. Nur im Testmodus (Name `test`) sind alle Tage sofort offen.

## Prüfen

Alle Tests ohne zusätzliche Installation ausführen:

```sh
for test in tests/*.cjs; do node "$test" || exit 1; done
```

Die Tests prüfen Rätsel, Hinweise, Chatverläufe, Wiederherstellung, Speicherübernahme, Testmodus und Nachtmodus. Eine Sichtprüfung im Browser ergänzt diese Logiktests, besonders bei Änderungen an HTML oder CSS.

## Design anpassen

`tokens.css` ist die zentrale Design-Datei. Farben stehen ausschließlich dort – einschließlich Nachtpalette und Papier-Icons. `style.css` definiert die Komponenten und verwendet die Variablen.

- `--primary`, `--sage`, `--berry`, `--gold`: Weihnachtsfarben.
- `--surface`, `--canvas`, `--text`, `--muted`, `--border`: Oberflächen und Text.
- `--shadow-x`, `--shadow-y`, `--shadow-blur`, `--shadow-color`: gemeinsame Kartenschatten.
- `--shadow-paper`, `--paper-shadow-color`: Papier-Icons.
- `--radius-card`, `--radius-bubble`, `--radius-pill`: Rundungen.
- `--font-family`, `--text-*`, `--space-*`: Schrift und Abstände.
- `--nav-size`, `--icon-size`, `--avatar-size`: Navigation und Bilder.

„Advent Pro“ liegt inklusive OFL-Lizenz in `assets/fonts/` und wird lokal geladen. Es gibt keinen externen Schriftabruf. Die Navigation enthält Chats, Bestenliste, Profil und Hilfe. Der bestehende automatische Nachtmodus überschreibt nur zentrale Farbvariablen.

## Tag 7: Weihnachtsmann im Sanitärlabyrinth

Der Chat verlinkt auf `tage/santa-call.html`. Der simulierte Videoanruf benötigt weder Kamera noch Mikrofon und lädt keine 3D-Bibliothek nach. Ein Canvas-Raycaster zeichnet die zusammenhängenden Gänge, Fliesen, Deckenlichter und Orientierungspunkte. Links/rechts drehen die Kamera und gehen bis zur nächsten Abzweigung; geradeaus läuft bis zur nächsten Entscheidung. Umdrehen ist jederzeit möglich. Sackgassen kosten keine Sterne. Der kürzeste Weg braucht 18 Richtungsanweisungen; zusätzliche Schleifen und Sackgassen erschweren die Orientierung. Wandbilder und Türen sind perspektivisch fest auf den Wandflächen angebracht. Am Ausgang öffnet man die Tür über einen eigenen Button.

- `tage/scripts/maze-world.js`: fester Grundriss, Start, Ausgang und Orientierungspunkte.
- `tage/scripts/santa-maze.js`: Darstellung, Bewegungsanimation, Speicherstand und Abschluss.
- `tage/santa-call.css`: mobile und große Anrufansicht; Farben in `tokens.css`.
- `advent_state.santaMaze`: Position, Blickrichtung, Schritte und Abschluss. Der überarbeitete Grundriss verwendet Speicherversion 2 und startet ältere Labyrinthpositionen am Eingang neu. Ein erneuter Durchlauf vergibt keine zusätzlichen Sterne. Bereits früher gelöste Tage bleiben gelöst.
- `tests/maze.cjs` und `tests/maze-call.cjs`: Erreichbarkeit, Kollisionen, Lösungsweg, Fortsetzen und einmalige Belohnung.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/santa-call.html`.

## Tag 12: Wunschzettel-Globus

Drei matschige Wunschzettel (Eva, Ben, Alice) müssen ihrem Land zugeordnet werden, nach den Regeln von Globle: Man rät ein Land, der Globus färbt es nach der Entfernung zum gesuchten Land ein (blassgelb weit weg, dunkelrot ganz nah) und nennt den kürzesten Abstand der Grenzen in km. Lösungen: Schweden, Hongkong, Südafrika. Falsche Tipps kosten nichts; alle drei Zettel geben zusammen 10 Sterne.

- `tage/globus.html`, `tage/globus.css`, `tage/scripts/globus.js`: Seite mit Globus (Drehen, Zoomen), Eingabe und Tippliste. Der Chat (`tage/content/12.html`) verlinkt darauf.
- `tage/scripts/globle-rules.js`: Zettel, Ziel-Länder, Namenssuche und Spielstand (`advent_state.globle`).
- `tage/scripts/globle-data.js`: Ländergrenzen und vorberechnete Entfernungen. Wird mit `scripts/build_globle_data.py` aus Natural Earth erzeugt, nicht von Hand ändern. Anderes Ziel-Land: in beiden Dateien eintragen und neu erzeugen.
- `tage/scripts/vendor/d3-geo.min.js`: Kartenprojektion (d3-geo, ISC-Lizenz), lokal statt aus dem Netz.
- `tests/globle.cjs`: Daten, Entfernungen, Namen, Spielablauf und Chat.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/globus.html`.

## Tag 13: Flugticket für den Weihnachtsmann

Hauptwichtel Freddi (eigener Chat) braucht den Weihnachtsmann dringend in Stockholm und schickt eine Liste mit Bedingungen. Auf der Buchungsseite der erfundenen Airline WichtelAir stellt man Flug, Tarif, Gepäck, Sitzplatz und Extras zusammen. Nur eine Kombination erfüllt alles: WA 731, Tarif Rentier, Gepäck bis 23 kg, Sitz 17D, Vorrang und Kakao für genau 149 €. Jede abgelehnte Buchung kostet 1 Stern (`WRONG_BOOKING_COST` in `flug-rules.js`) und verrät nicht, welcher Punkt nicht passt. Dieselbe Buchung kostet nicht doppelt, und unter 0 Sterne geht es nicht. Hinweise gibt es an diesem Tag keine: `data-no-hints` in den beiden Chat-Dateien enthält die Antwort auf „Hilfe“. Danach schickt man das Ticket im Chat mit dem Weihnachtsmann über den Knopf 🎫 ab. Erst dann ist der Tag gelöst.

- `tage/content/13.html` und `tage/content/13-santa.html`: Texte in den beiden Chats.
- `tage/scripts/flug-rules.js`: Flugplan, Preise, Sitzplan und Freddis Bedingungen. Wer hier etwas ändert, passt auch Freddis Liste und die Reiseinfos in `tage/flug.html` an.
- `tage/flug.html`, `tage/flug.css`, `tage/scripts/flug.js`: Buchungsseite.
- `tage/scripts/13.js`: Ticket senden im Chat. Die Bordkarte baut `createTicketCard` in `app.js`.
- `assets/avatars/freddi.svg`: Freddis Profilbild (gezeichnet). Für ein Foto wie bei Rudolf den Pfad in `app.js` und `tage/gamey.js` ändern.
- `advent_state.flug`: Auswahl und ob gebucht wurde.
- `tests/flug.cjs`: probiert alle Kombinationen durch und prüft, dass genau eine passt.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/flug.html`.

## Tag 17: Teddy-Linie in der Werkstatt

Der Weihnachtsmann ist zurück, die Elfen (Vorarbeiter) haben gebummelt, und die Teddys stehen ohne Jacken da. Er schickt einen Link zum Remote-Arbeitsplatz `tage/werkstatt.html`. Dort fahren 100 Teddys auf vier Bändern heran (Rot, Gelb, Grün, Blau). Man drückt die Farbe des Bandes, wenn der Teddy an der Düse steht: am Handy die vier Knöpfe oder das Band selbst, am Computer D, F, J, K (oder 1 bis 4). Jeder Teddy kommt etwas schneller (Abstand 0,8 s bis 0,34 s, Fahrzeit 2,4 s bis 1,15 s), die Reihenfolge ist für alle gleich. Treffer zählen bis ±0,12 s; wer bis 0,26 s zu früh drückt, verdirbt die Jacke, damit wildes Hämmern nichts bringt. Jeder Treffer spielt den nächsten Ton von „Jingle Bells“.

- Nur ein Versuch: Beim dritten Fehler (verpasst oder zu früh, `MAX_MISTAKES`) schaltet der Roboter ab, die übrigen Teddys kommen nicht mehr dran (`o` im Spielstand). Chat und Startseite sagen das vorher deutlich.
- Sterne: `starsFor` in `tage/scripts/werkstatt-rules.js`, 100 Teddys = 10 Sterne, sonst auf Zehner abgerundet.
- Aussehen: Farben, Schrift und Nachtmodus wie im Chat (`theme.js`, `tokens.css`); das Werkstattbild (Holzwand, Girlande, Klappe, Zuckerstangen-Geländer) malt `werkstatt.js` mit den `--teddy-*`-Farben.
- Pause (⏸, Esc, Tab wechseln) oder Neuladen: Es geht beim ersten offenen Teddy mit Countdown weiter. Stand in `advent_state.werkstatt`.
- Kein Zoom beim schnellen Tippen: Viewport ohne Skalierung, `touch-action`, Touch- und Doppeltipp-Ereignisse werden auf der Spielfläche abgefangen.
- Hinweise gibt es keine (`data-no-hints` in `tage/content/17.html`).
- `tests/werkstatt.cjs`: Tempo, Schaffbarkeit, Wertung, Sterne, Pause und Zoom-Schutz.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/werkstatt.html`.

## Tag 19: Holzbestellung im Sägewerk

Freddi lässt auf `tage/saegewerk.html` 12 schiefe Kisten auf drei Schlitten laden, vier pro Schlitten und ohne Lücke. Kiste antippen wählt sie aus, nochmal antippen dreht sie, ein Tipp auf den Schlitten legt sie ab. Ziehen geht auch. Ausprobieren kostet nichts, es gibt keine Uhr; alle drei Schlitten geben 10 Sterne. Es passen immer alle vier Kisten, auf Schlitten 3 sitzt Wichtel Knut im Weg. Die 12 Kisten sind die Lieferung aus dem Lagerbuch an Tag 20.

- `tage/scripts/saegewerk-rules.js`: Schlitten und Kisten als Textzeichnung, Regeln und Spielstand (`advent_state.saegewerk`). Wer hier etwas ändert, passt auch die Hinweise an. `node tests/saegewerk.cjs --show` zeigt die Lösungen.
- `tage/saegewerk.html`, `tage/saegewerk.css`, `tage/scripts/saegewerk.js`: Seite und Bedienung (auch mit Tastatur).
- `tests/saegewerk.cjs`: prüft, dass jeder Schlitten genau eine Lösung hat.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/saegewerk.html`.

## Tag 21: Bücherliste

Halbes Holz, also Plan B: Der Weihnachtsmann bestellt Bücher. Auf `tage/buecher.html` errät man die fünf meistgegoogelten Kinder- und Jugendbücher 2026 (Harry Potter, Bibi und Tina, Die drei ???, Pinocchio, Der Grüffelo). Man sieht nur Kästchen pro Wort. Jeder Tipp deckt alle Wörter auf, die darin vorkommen; falsche Tipps kosten nichts. Großzügig (`allowedTypos` in `buecher-rules.js`): ab 4 Buchstaben 1 Tippfehler, ab 7 zwei, ab 10 drei; Doppelbuchstaben, ph/f, ck/k, y/i und vertauschte Buchstaben sind egal; zusammengeschriebene Titel zählen; DIE, DER und UND kommen von selbst dazu.

- Joker (`COSTS` in `tage/scripts/buecher-rules.js`): Buchstabe 1 Stern (in allen Titeln aufgedeckt), Cover 3 Sterne, Wort lösen 5 Sterne. Alle 5 Titel geben 10 Sterne.
- `assets/day-21/cover-1.png` bis `cover-5.png`: Buchcover (von Nina ausgesucht), Titel und Autor geschwärzt, 480 px breit. Die Originale sind nicht im Projekt.
- `advent_state.buecher`: gekaufte Buchstaben, Wörter, Cover, falsche Tipps und ob die Anleitung schon gezeigt wurde (`seen`). Die Anleitung mit kleiner Vorführung kommt beim ersten Öffnen und über den Knopf „?“.
- `tests/buecher.cjs`: Schreibweisen, Joker, Speicherstand, Chat und Hinweise.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/buecher.html`.

## Tag 22: Welches Jahr war das?

Rudolf hat alte Fotos ohne Datum gefunden. Auf `tage/jahre.html` schätzt man zu zehn Fotos von 1973 bis 2020 das Jahr, mit Schieberegler oder − und +. Foto antippen macht es groß. Danach kommen das richtige Jahr und ein Satz dazu. Kein Zeitdruck, jedes Foto zählt einmal, Pause geht jederzeit.

- Punkte (`pointsFor` in `tage/scripts/jahre-rules.js`): 100 je Foto, ein Jahr daneben ist geschenkt, jedes weitere kostet 6. 1000 Punkte sind 10 Sterne, mindestens gibt es 1 Stern.
- Fotos, Texte, Urheber und Lizenzen stehen in `PHOTOS` in derselben Datei. Alle Fotos sind frei (Wikimedia Commons). Der Bildnachweis steht nach dem Raten unter dem Foto und muss bleiben.
- Eigenes Foto: `N.jpg` in `assets/day-22/` legen (N = Platz in der Liste) und den Eintrag in `PHOTOS` anpassen. Liegt dort keins, lädt die Seite das Foto von Wikimedia. `node scripts/hole_fotos.mjs` holt alle zehn in den Ordner.
- Hinweise gibt es keine (`data-no-hints` in `tage/content/22.html`). Stand in `advent_state.jahre`.
- `tests/jahre.cjs`: Fotos, Punkte, Spielstand, Seite und Chat.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/jahre.html`.

## Tag 23: Schaltkasten am Hallentor

Das Hallentor geht nicht auf, weil Mäuse zwei von zwölf Kabeln durchgebissen haben (2 und 7). Auf `tage/tor.html` legt man sechs Umschalter um, beobachtet die zwei Lampen und schließt daraus, welche Kabel kaputt sind. Kräftige Kabel sind eingeschaltet, blasse nicht; ob Strom fließt, zeigen nur die Lampen. Getauscht wird mit Schere und zwei neuen Kabeln: abschneiden (mit Rückfrage, nicht rückgängig zu machen), dann ein neues einsetzen. Schalten und Notizen (heil, verdächtig) kosten nichts. War das Kabel heil, kostet der Ersatz 1 Stern (`WRONG_COST`), es bleiben also immer genug neue Kabel. Beide kaputten Kabel getauscht gibt 10 Sterne.

- `tage/scripts/tor-rules.js`: Schaltplan, kaputte Kabel (`BROKEN`), Anfangsstellung und Spielstand (`advent_state.tor`). Wer die Kabel ändert, passt auch Hinweise, `solutions.json` und den Schlusstext in `tor.js` an. Nicht jedes Paar ist eindeutig (z. B. 1+3 und 5+7 sehen gleich aus), das prüft der Test.
- `tage/tor.html`, `tage/tor.css`, `tage/scripts/tor.js`: Seite, Bedienung (auch mit Tastatur) und Schlussbild.
- `tests/tor.cjs`: eindeutige Lösung, Kosten, Spielstand, Chat und Hinweise.

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/tor.html`.

## Tag 24: Lichter für Rudolf

Im Schneesturm sieht Rudolf die Startbahn nicht. Auf `tage/lichter.html` stehen neun Bekannte mit Laternen (Jule, Pepe, Nikolaus, Birka, Mira, Freddi, Weihnachtsmann, Knut und die Maus vom Schaltkasten). Jeder stellt eine Frage zum Jahr 2026 mit vier Antworten. Richtig: Die Laterne geht an, zeigt einen Buchstaben, und der Sturm lässt nach. Die neun Buchstaben ergeben das Startkommando START FREI. Danach kommen der Flug, der Brief vom Weihnachtsmann und die Siegerehrung.

- Sterne (`starsFor` in `tage/scripts/lichter-rules.js`): 1 je Laterne, die beim ersten Versuch angeht, und 1 für den Start, zusammen höchstens 10. Man darf weiterraten, bis die Laterne angeht. Falsche Startkommandos kosten nichts.
- Persönlicher Gruß: Text bei `GREETING` in `tage/scripts/lichter.js` eintragen, dann steht er unter dem Brief. Leer wird nichts angezeigt.
- Siegerehrung (`podium`): die ersten drei der Bestenliste. Solange von ihnen noch jemand Tag 24 offen hat, steht dort „So steht es gerade“.
- `tage/scripts/lichter-bild.js`: Startbahn, Figuren und Flug. Farben `--li-…` in `tokens.css`.
- Hinweise gibt es keine (`data-no-hints` in `tage/content/24.html`). Stand in `advent_state.lichter`.
- `tests/lichter.cjs`: Buchstaben, Sterne, Spielstand, Siegerehrung, Seite und Chat.

Quellen der Antworten (nachgeschlagen am 23.12.2026): [WM-Finale](https://www.sport1.de/news/fussball/wm/2026/07/spanien-triumphiert-messi-trauert), [ESC](https://www.srf.ch/sendungen/eurovision-song-contest/esc-finale-in-wien-bulgarien-gewinnt-den-eurovision-song-contest-2026), [Artemis 2](https://www.livescience.com/space/space-exploration/im-at-a-loss-for-words-artemis-ii-mission-comes-home-to-joy-and-cheers-after-historic-10-day-mission), [Sonnenfinsternis](https://www.zdfheute.de/panorama/sonnenfinsternis-dunkelheit-himmelsspektakel-sonne-mond-erde-100.html), [Jugendwort](https://www.berliner-zeitung.de/article/ragebait-ist-jugendwort-des-jahres-10479227), [Wort des Jahres](https://www.zdfheute.de/politik/deutschland/anpassungskrise-wort-des-jahres-2026-100.html), [Olympia](https://www.srf.ch/sport/milano-cortina-2026/blick-auf-den-medaillenspiegel-nicht-nur-bei-der-schweiz-regnete-es-edelmetall), [Handball-EM](https://www.zdfheute.de/sport/finale-deutschland-daenemark-handball-em-2026-104.html), [kuriose Meldungen](https://www.infranken.de/ueberregional/newsticker-national/panorama/darueber-schmunzelte-deutschland-2026-art-6420003).

Direkte lokale Vorschau: `http://127.0.0.1:8000/tage/lichter.html`.
