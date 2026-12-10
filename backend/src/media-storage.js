import { mkdir, open, readFile, access, rm } from 'node:fs/promises';
import { join } from 'node:path';

const objectName = /^[a-f0-9-]+\.(?:webp|original)$/;

// Stable relative object names, never absolute paths in database records or URLs.
export function mediaObject(key, variant = 'full') {
  if (!/^[a-f0-9-]+\.webp$/.test(key)) throw new Error('Invalid media key');
  const id = key.slice(0, -5);
  if (variant === 'full') return key;
  if (variant === 'thumbnail') return id + '-600.webp';
  if (variant === 'original') return id + '.original';
  throw new Error('Invalid media variant');
}

// Future object storage implements these four byte-object operations. Visibility
// stays in the application; a storage adapter must never return a public URL.
export function createLocalMediaStorage(mediaDir) {
  function path(name) {
    if (!objectName.test(name)) throw new Error('Invalid media object');
    return join(mediaDir, name);
  }
  return {
    mode: 'local',
    async put(name, bytes) {
      const target = path(name);
      await mkdir(mediaDir, { recursive: true });
      // Exclusive creation protects existing artwork, including improbable ID collisions.
      const file = await open(target, 'wx');
      try {
        await file.writeFile(bytes);
      } catch (error) {
        await file.close();
        await rm(target, { force: true });
        throw error;
      }
      await file.close();
      return { key: name, size: bytes.byteLength };
    },
    async read(name) {
      const bytes = await readFile(path(name));
      return { key: name, bytes, size: bytes.byteLength };
    },
    async exists(name) {
      const target = path(name);
      try { await access(target); return true; }
      catch (error) { if (error.code === 'ENOENT') return false; throw error; }
    },
    async remove(name) { await rm(path(name), { force: true }); },
  };
}
