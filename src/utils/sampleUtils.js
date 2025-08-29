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
          packName: pack.name,
          packId: pack.id,
          packUrl: pack.url
        });
      }
    }
  }
  
  return allSamples;
}