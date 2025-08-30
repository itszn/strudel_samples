// Manage favorite samples (packId + sampleName) in localStorage

const FAVORITE_SAMPLES_KEY = 'strudel-sample-favorites:v1';

function readFavoritesSet() {
  try {
    const raw = localStorage.getItem(FAVORITE_SAMPLES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr);
  } catch (e) {
    console.error('failed to read sample favorites from storage:', e);
    return new Set();
  }
}

function writeFavoritesSet(favorites) {
  try {
    const arr = Array.from(favorites);
    localStorage.setItem(FAVORITE_SAMPLES_KEY, JSON.stringify(arr));
    return true;
  } catch (e) {
    console.error('failed to save sample favorites to storage:', e);
    return false;
  }
}

function makeKey(packId, sampleName) {
  return `${packId}::${sampleName}`;
}

export function isSampleFavorite(packId, sampleName) {
  const set = readFavoritesSet();
  return set.has(makeKey(packId, sampleName));
}

export function toggleSampleFavorite(packId, sampleName) {
  const set = readFavoritesSet();
  const key = makeKey(packId, sampleName);
  if (set.has(key)) {
    set.delete(key);
  } else {
    set.add(key);
  }
  writeFavoritesSet(set);
  return set.has(key);
}

export function setSampleFavorite(packId, sampleName, value) {
  const set = readFavoritesSet();
  const key = makeKey(packId, sampleName);
  if (value) set.add(key); else set.delete(key);
  return writeFavoritesSet(set);
}

export function getAllFavoriteSamples() {
  const set = readFavoritesSet();
  // return as array of { packId, sampleName }
  const result = [];
  for (const key of set) {
    const idx = key.indexOf('::');
    if (idx === -1) continue;
    const packId = key.slice(0, idx);
    const sampleName = key.slice(idx + 2);
    result.push({ packId, sampleName });
  }
  return result;
}


