import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './cloud-config.js';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(resolve(root, '.env')); }
catch (error) { if (error.code !== 'ENOENT') throw new Error('Unable to load backend environment.'); }
export const config = readConfig(process.env, root);
