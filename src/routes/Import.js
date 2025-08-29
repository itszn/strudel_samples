import { h, Component } from 'preact';
import { html } from 'htm/preact';
import ImportPackDialog from '../components/ImportPackDialog.js';
import { useLocation } from 'preact-iso';

export default function Import() {
  const location = useLocation();

  const handleImportComplete = (pack) => {
    location.route(`/pack/${encodeURIComponent(pack.id).replace(/%2F/gi, '/')}`);
  }

  const handleCancel = () => {
    location.route('/');
  }

  return html`
    <${ImportPackDialog}
      onImportComplete=${handleImportComplete}
      onCancel=${handleCancel}
    />
  `;
}