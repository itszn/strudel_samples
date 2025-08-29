import { h } from 'preact';
import { html } from 'htm/preact';
import SamplePackViewer from '../components/SamplePackViewer.js';
import { useLocation } from 'preact-iso';
import { getSamplePacks } from '../utils/storage.js';

export default function PackView({ params }) {
  const location = useLocation();
  const packId = decodeURIComponent(params.id);
  const packs = getSamplePacks();
  const pack = packs.find(p => p.id === packId);

  const handleBack = () => {
    location.route('/');
  };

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