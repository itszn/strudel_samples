import { h } from 'preact';
import { html } from 'htm/preact';
import GlobalSampleSearch from '../components/GlobalSampleSearch.js';
import { useLocation } from 'preact-iso';

export default function Search() {
  const location = useLocation();

  const handleViewSample = (packId, sampleName) => {
    window.location = `/pack/${encodeURIComponent(packId).replace(/%2F/gi, '/')}#${sampleName}`;
  };

  return html`
    <${GlobalSampleSearch}
      onViewSample=${handleViewSample}
    />
  `;
}