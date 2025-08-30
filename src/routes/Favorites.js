import { h } from 'preact';
import { html } from 'htm/preact';
import FavoriteSamples from '../components/FavoriteSamples.js';
import { useLocation } from 'preact-iso';

export default function Favorites() {
  const location = useLocation();

  const handleViewSample = (packId, sampleName) => {
    location.route(`/pack/${encodeURIComponent(packId).replace(/%2F/gi, '/') }#${sampleName}`);
  };

  return html`
    <${FavoriteSamples}
      onViewSample=${handleViewSample}
    />
  `;
}


