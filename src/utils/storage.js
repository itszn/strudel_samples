// localStorage utilities for sample packs
const STORAGE_KEY = 'strudel-sample-packs';

export function getSamplePacks() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('failed to load sample packs from storage:', error);
    return [];
  }
}

export function saveSamplePack(pack) {
  try {
    const packs = getSamplePacks();
    const packId = pack.name; // use name as ID
    const existing = packs.findIndex(p => p.id === packId);
    
    if (existing !== -1) {
      // update existing pack
      packs[existing] = { ...packs[existing], ...pack, id: packId, updatedAt: Date.now() };
    } else {
      // add new pack
      packs.push({
        ...pack,
        id: packId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        favorite: false
      });
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packs));
    return true;
  } catch (error) {
    console.error('failed to save sample pack:', error);
    return false;
  }
}

export function toggleFavorite(packId) {
  try {
    const packs = getSamplePacks();
    const pack = packs.find(p => p.id === packId);
    if (pack) {
      pack.favorite = !pack.favorite;
      pack.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(packs));
    }
    return true;
  } catch (error) {
    console.error('failed to toggle favorite:', error);
    return false;
  }
}

export function deleteSamplePack(packId) {
  try {
    const packs = getSamplePacks();
    const filtered = packs.filter(p => p.id !== packId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error('failed to delete sample pack:', error);
    return false;
  }
}