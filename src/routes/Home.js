import { h } from 'preact';
import { html } from 'htm/preact';
import SamplePackList from '../components/SamplePackList.js';
import { useLocation } from 'preact-iso';

export default function Home() {
  const location = useLocation();

  const handleViewPack = (pack) => {
    location.route(`/pack/${encodeURIComponent(pack.id).replace(/%2F/gi, '/')}`);
  };

  const handleImportNew = () => {
    location.route('/import');
  };

  const handleGlobalSearch = () => {
    location.route('/search');
  };

  const handleFavorites = () => {
    location.route('/favorites');
  };

  return html`
    <${SamplePackList}
      onViewPack=${handleViewPack}
      onImportNew=${handleImportNew}
      onGlobalSearch=${handleGlobalSearch}
      onFavorites=${handleFavorites}
    />
  `;
}