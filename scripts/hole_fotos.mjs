// Lädt die zehn Fotos von Tag 22 von Wikimedia Commons nach assets/day-22/.
// Aufruf im Projektordner: node scripts/hole_fotos.mjs
// Ohne diesen Schritt zeigt die Seite die Fotos direkt von Wikimedia.
import { mkdir, writeFile } from 'node:fs/promises';
import { PHOTOS, remotePhoto } from '../tage/scripts/jahre-rules.js';

const folder = new URL('../assets/day-22/', import.meta.url);
await mkdir(folder, { recursive: true });
for (const [i, photo] of PHOTOS.entries()) {
  const response = await fetch(remotePhoto(photo), { headers: { 'User-Agent': 'adventskalender2026 (privater Adventskalender)' } });
  const type = response.headers.get('content-type') || '';
  if (!response.ok || !type.startsWith('image/')) throw new Error(`Foto ${i + 1} (${photo.file}): ${response.status} ${type}`);
  await writeFile(new URL(`${i + 1}.jpg`, folder), Buffer.from(await response.arrayBuffer()));
  console.log(`${i + 1}.jpg ✓ ${photo.file}`);
  await new Promise(resolve => setTimeout(resolve, 500));
}
