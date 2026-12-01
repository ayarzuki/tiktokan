import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createInitialData } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'workspace-data');
export const LIBRARY_DIR = path.join(DATA_DIR, 'library');
export const RENDERS_DIR = path.join(DATA_DIR, 'renders');
export const RESEARCH_DIR = path.join(DATA_DIR, 'research');
export const DATA_FILE = path.join(DATA_DIR, 'data.json');

export function ensureWorkspaceDirs() {
  for (const dir of [DATA_DIR, LIBRARY_DIR, RENDERS_DIR, RESEARCH_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

let cachedData = null;

export function loadData() {
  ensureWorkspaceDirs();
  if (cachedData) return cachedData;

  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialData();
    saveData(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    cachedData = JSON.parse(raw);
    // Backfill any newly introduced collections
    const defaults = createInitialData();
    for (const key of Object.keys(defaults)) {
      if (cachedData[key] === undefined) {
        cachedData[key] = defaults[key];
      }
    }
    if (!cachedData.settings?.mcpToken) {
      cachedData.settings = {
        ...defaults.settings,
        ...cachedData.settings,
        mcpToken: `ss_${crypto.randomBytes(18).toString('hex')}`,
      };
      saveData(cachedData);
    }
    return cachedData;
  } catch (err) {
    console.error('Failed to parse data.json, recreating backup:', err);
    const backupPath = path.join(DATA_DIR, `data.corrupt.${Date.now()}.json`);
    try {
      fs.copyFileSync(DATA_FILE, backupPath);
    } catch {}
    const initial = createInitialData();
    saveData(initial);
    return initial;
  }
}

export function saveData(nextData) {
  ensureWorkspaceDirs();
  cachedData = nextData;
  const tmpPath = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextData, null, 2), 'utf8');
  fs.renameSync(tmpPath, DATA_FILE);
  return cachedData;
}

export function updateData(mutator) {
  const data = loadData();
  const result = mutator(data);
  saveData(data);
  return result !== undefined ? result : data;
}

export function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function getWorkspaceSummary() {
  ensureWorkspaceDirs();
  const countFiles = (dir) => {
    if (!fs.existsSync(dir)) return 0;
    let total = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) total += countFiles(path.join(dir, entry.name));
      else total += 1;
    }
    return total;
  };
  return {
    rootPath: DATA_DIR,
    libraryPath: LIBRARY_DIR,
    rendersPath: RENDERS_DIR,
    researchPath: RESEARCH_DIR,
    dataFilePath: DATA_FILE,
    libraryFiles: countFiles(LIBRARY_DIR),
    renderFiles: countFiles(RENDERS_DIR),
    researchFiles: countFiles(RESEARCH_DIR),
  };
}
