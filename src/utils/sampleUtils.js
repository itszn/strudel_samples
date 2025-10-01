// shared utilities for loading and parsing sample packs

export async function loadSamplePackFromUrl(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`http ${response.status}: ${response.statusText}`);
  }
  
  const data = await response.json();
  const baseUrl = data._base || '';
  const samples = [];

  // parse sample definitions - one entry per sample set
  for (let [sampleName, sampleDef] of Object.entries(data)) {
    if (sampleName === '_base') continue;

    if (!(typeof sampleDef === 'string' || Array.isArray(sampleDef))) {
      // Only support one note atm
      sampleDef = sampleDef[Object.keys(sampleDef)[0]];
    }

    if (typeof sampleDef === 'string') {
      // single file
      samples.push({
        name: sampleName,
        files: [baseUrl + sampleDef]
      });
    } else if (Array.isArray(sampleDef)) {
      // multiple files
      samples.push({
        name: sampleName,
        files: sampleDef.map(file => baseUrl + file)
      });
    } else {
      console.warn(`Skipping sample ${sampleName} because it's not a string or array`, sampleDef);
    }
  }

  return {
    baseUrl,
    samples,
    sampleNames: Object.keys(data).filter(key => key !== '_base')
  };
}

export function getAllSamplesFromPacks(packs) {
  const allSamples = [];
  
  for (const pack of packs) {
    if (pack.sampleNames) {
      for (const sampleName of pack.sampleNames) {
        allSamples.push({
          name: sampleName,
          pack: pack,
          packName: pack.name,
          packId: pack.id,
          packUrl: pack.url
        });
      }
    }
  }
  
  return allSamples;
}

// Copy arbitrary text to the clipboard with a fallback for older browsers
export async function copyTextToClipboard(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch (_) {
    // fall back to legacy method
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (!successful) {
      throw new Error('execCommand copy failed');
    }
  } catch (error) {
    console.error('failed to copy text:', error);
  }
}


export async function downloadAllSamples(pack) {
  let name = pack.name.replace(/[^a-z0-9-]/g, '-');

  const dirHandle = await window.showDirectoryPicker();
  const subDirHandle = await dirHandle.getDirectoryHandle(name, { 
    create: true 
  });



}