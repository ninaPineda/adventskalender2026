// Tag 22: Welches Jahr war das? Fotos, Punkte und Spielstand, ohne Seite,
// damit tests/jahre.cjs alles direkt prüfen kann.

export const FIRST_YEAR = 1965;
export const LAST_YEAR = 2026;
export const START_YEAR = 1995;
export const FULL_POINTS = 100;
export const POINTS_PER_YEAR = 6; // Abzug je Jahr daneben; ein Jahr daneben ist geschenkt

// file: Dateiname bei Wikimedia Commons. title sieht man beim Raten, fact danach.
export const PHOTOS = [
  { year: 1989, file: 'BerlinWall-BrandenburgGate.jpg', author: 'Sue Ream', license: 'CC BY 3.0',
    title: 'Berlin, Brandenburger Tor', alt: 'Dicht an dicht stehen Menschen auf der bemalten Mauer vor dem Brandenburger Tor.',
    fact: 'Im November 1989 fällt die Mauer. Auf dem Schild steht: „Achtung! Sie verlassen jetzt West-Berlin“, und jemand hat „Wie denn?“ dazugeschrieben.' },
  { year: 2006, file: 'Wii launch queue in Hamburg.jpg', author: 'Sven Dietrich', license: 'CC BY 2.0',
    title: 'Hamburg. Alle warten auf eine Spielkonsole, bei der man die Fernbedienung schwingt', alt: 'Lange Schlange vor einem Elektronikmarkt in Hamburg.',
    fact: 'Am 8. Dezember 2006 kam die Wii nach Europa. Danach ging in so manchem Wohnzimmer beim Bowling etwas zu Bruch.' },
  { year: 1973, file: 'Picknicken op een autosnelweg, Bestanddeelnr 926-8033.jpg', author: 'Rob Mieremet / Anefo', license: 'CC0',
    title: 'Picknick auf der Autobahn, in den Niederlanden', alt: 'Schwarz-weiß: Eine Gruppe sitzt mitten auf einer leeren Autobahn und picknickt.',
    fact: 'Ölkrise! Am 4. November 1973 war in den Niederlanden der erste autofreie Sonntag, drei Wochen später auch in Deutschland.' },
  { year: 2018, file: "Elon Musk's Tesla Roadster (40143096241).jpg", author: 'SpaceX', license: 'CC0',
    title: 'Ein E-Auto im Weltall. Wirklich passiert', alt: 'Eine Puppe im Raumanzug sitzt am Steuer eines roten Cabrios, dahinter die Erde.',
    fact: 'Im Februar 2018 flog ein Tesla Roadster beim ersten Start der Rakete Falcon Heavy mit. Am Steuer sitzt eine Puppe namens Starman.' },
  { year: 1983, file: 'Parkende Autos der Strandgäste am Palisadenweg (?) (Kiel 74.755).jpg', author: 'Friedrich Magnussen / Stadtarchiv Kiel', license: 'CC BY-SA 3.0 de',
    title: 'Kiel. Alle wollen an den Strand. Schau auf die Autos!', alt: 'Schwarz-weiß: Eine Straße, links und rechts zugeparkt, in der Mitte fährt ein Käfer.',
    fact: 'Juli 1983, bestes Strandwetter in Kiel. Einen Parkplatz zu finden war schon damals kein Spaß.' },
  { year: 2003, file: 'Mislanet2003 1.jpg', author: 'Quique251', license: 'CC BY-SA 3.0',
    title: 'LAN-Party in Spanien. Jeder schleppt seinen eigenen Computer an', alt: 'Eine Turnhalle voller Tische mit Computern und Röhrenmonitoren.',
    fact: '2003: Hunderte Rechner in einer Turnhalle. Wer zusammen spielen wollte, musste den dicken Monitor eben mitbringen.' },
  { year: 1979, file: 'Eiswinter 1978-1979 (Kiel 39.516).jpg', author: 'Georg Gasch / Stadtarchiv Kiel', license: 'CC BY-SA 3.0 de',
    title: 'Schönberger Strand. Die Ostsee ist voller Eis', alt: 'Ein Mensch steht mit Hunden auf einer Eisscholle an der Ostsee.',
    fact: 'Februar 1979, der Winter der Schneekatastrophe. In Schleswig-Holstein waren ganze Dörfer von der Außenwelt abgeschnitten.' },
  { year: 2020, file: 'Hamsterkäufe während der Corona-Pandemie (1).jpg', author: 'The real Marcoman', license: 'CC0',
    title: 'Supermarkt in Niedersachsen. Was fehlt hier?', alt: 'Leeres Supermarktregal, wo sonst Klopapier und Küchenrollen liegen.',
    fact: 'März 2020, Corona fängt an, und das Klopapier ist weg. Überall.' },
  { year: 1998, file: 'Love Parade 1998 03.jpg', author: 'Ago76', license: 'CC BY-SA 4.0',
    title: 'Loveparade in Berlin. Aber welche?', alt: 'Eine riesige Menschenmenge feiert auf einer breiten Straße im Berliner Tiergarten.',
    fact: 'Juli 1998. Die Loveparade gab es ab 1989, da waren es noch rund 150 Leute.' },
  { year: 2010, file: '2010-09-15-Hamburg-Baustelle-Elbphilharmonie-01.jpg', author: 'Gunnar Klack', license: 'CC BY-SA 4.0',
    title: 'Hamburg. Die Elbphilharmonie wird gebaut, und gebaut, und gebaut', alt: 'Die Elbphilharmonie als Baustelle mit drei Kränen.',
    fact: 'September 2010. In diesem Jahr sollte sie eigentlich schon eröffnen. Das erste Konzert war dann im Januar 2017.' },
];
export const localPhoto = index => `../assets/day-22/${index + 1}.jpg`;
export const remotePhoto = ({ file }, width = 960) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
export const photoPage = ({ file }) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`;

export const clampYear = year => Math.max(FIRST_YEAR, Math.min(LAST_YEAR, Math.round(year)));
export function pointsFor(guess, year) {
  const off = Math.max(0, Math.abs(guess - year) - 1);
  return Math.max(0, FULL_POINTS - off * POINTS_PER_YEAR);
}
export const totalPoints = guesses => guesses.reduce((sum, guess, i) => sum + pointsFor(guess, PHOTOS[i].year), 0);
// 1000 Punkte sind 10 Sterne. Wer bis zum Ende rät, bekommt mindestens einen.
export const starsFor = points => Math.max(1, Math.round(points / 100));

export const isDone = state => state.guesses.length >= PHOTOS.length;
export function normalizeState(saved) {
  const guesses = [];
  if (saved?.version === 1 && Array.isArray(saved.guesses)) {
    for (const guess of saved.guesses.slice(0, PHOTOS.length)) {
      if (!Number.isInteger(guess) || guess !== clampYear(guess)) break;
      guesses.push(guess);
    }
  }
  return { version: 1, guesses };
}
