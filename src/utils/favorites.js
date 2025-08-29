// Manage favorite pack ids in a single localStorage key

const FAVORITES_KEY = 'strudel-sample-packs-favorites';

export function getFavoriteIds() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr);
  } catch (e) {
    console.error('failed to read favorites from storage:', e);
    return new Set();
  }
}

export function saveFavoriteIds(favoriteIdsSet) {
  try {
    const arr = Array.from(favoriteIdsSet);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(arr));
    return true;
  } catch (e) {
    console.error('failed to save favorites to storage:', e);
    return false;
  }
}

export function isFavorite(packId) {
  const ids = getFavoriteIds();
  return ids.has(packId);
}

export function setFavorite(packId, value) {
  const ids = getFavoriteIds();
  if (value) ids.add(packId); else ids.delete(packId);
  return saveFavoriteIds(ids);
}

export function toggleFavorite(packId) {
  const ids = getFavoriteIds();
  if (ids.has(packId)) {
    ids.delete(packId);
  } else {
    ids.add(packId);
  }
  saveFavoriteIds(ids);
  return ids.has(packId);
}


