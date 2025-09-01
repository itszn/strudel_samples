import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { html } from 'htm/preact';
import SamplePackViewer from '../components/SamplePackViewer.js';
import { useLocation } from 'preact-iso';
import { getAllPacksMerged } from '../utils/packs.js';
import { loadSamplePackFromUrl } from '../utils/sampleUtils.js';

export default function PackView({ params }) {
  const location = useLocation();
  const packId = decodeURIComponent(params.id);
  const [pack, setPack] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const packs = await getAllPacksMerged();
      const found = packs.find(p => p.id === packId);
      if (!found) {
        if (!cancelled) {
          setPack(null);
          setLoading(false);
        }
        return;
      }
      // if preloaded and missing samples, lazy load now
      if (!found.samples || found.samples.length === 0) {
        try {
          console.log('loading pack samples:', found.fetch_url, found.url);
          const data = await loadSamplePackFromUrl(found.fetch_url || found.url);
          found.samples = data.samples;
          found.sampleCount = data.samples.length;
        } catch (e) {
          console.error('failed to load pack samples:', e);
        }
      }
      if (!cancelled) {
        setPack(found);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [packId]);

  const handleBack = () => {
    location.route('/');
  };

  if (loading) {
    return html`
      <div class="loading-page">
        <p>loading pack...</p>
      </div>
    `;
  }

  if (!pack) {
    return html`
      <div class="error-page">
        <h1>pack not found</h1>
        <p>pack with id "${packId}" not found</p>
        <button onClick=${handleBack} class="back-btn">
          ← back to packs
        </button>
      </div>
    `;
  }

  return html`
    <${SamplePackViewer}
      pack=${pack}
      onBack=${handleBack}
    />
  `;
}