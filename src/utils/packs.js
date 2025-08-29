// utilities to load and merge preloaded packs with user-imported packs
import { getSamplePacks } from './storage.js';
import { getFavoriteIds } from './favorites.js';

async function loadPreloadedPacks() {
  try {
    const response = await fetch('/static/strudel_index.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`http ${response.status}`);
    }
    const data = await response.json();
    if (!Array.isArray(data)) return [];

    return data
      .filter((item) => !item.broken && item.samples && item.samples.length > 0)
      .map((item) => {
        const sampleNames = Array.isArray(item.samples) ? item.samples : [];
        const id = item.name;
        return {
          id,
          name: item.name,
          url: item.url,
          sampleNames,
          sampleCount: sampleNames.length,
          favorite: false,
          source: 'preloaded',
        };
      });
    } catch (error) {
    console.error('failed to load preloaded packs:', error);
    return [];
  }
}

function mergePacks(importedPacks, preloadedPacks) {
  const map = new Map();

  // start with preloaded
  for (const pack of preloadedPacks) {
    map.set(pack.id, pack);
  }

  // overlay imported (wins on conflicts and brings metadata like dates/favorites)
  for (const pack of importedPacks) {
    map.set(pack.id, { ...map.get(pack.id), ...pack, source: 'imported' });
  }

  return Array.from(map.values());
}

export async function getAllPacksMerged() {
  const imported = getSamplePacks();
  const preloaded = await loadPreloadedPacks();
  const merged = mergePacks(imported, preloaded);
  const favIds = getFavoriteIds();
  // apply favorites from unified favorites store
  for (const pack of merged) {
    pack.favorite = favIds.has(pack.id);
  }
  // sort by favorite first at the source level for convenience where needed
  merged.sort((a, b) => {
    if (a.favorite !== b.favorite) return Number(b.favorite) - Number(a.favorite);
    return a.name.localeCompare(b.name);
  });
  return merged;
}


