import { h } from 'preact';
import { html } from 'htm/preact';
import { useLocation } from 'preact-iso';

export default function NotFound() {
  const location = useLocation();

  const handleHome = () => {
    location.route('/');
  };

  return html`
    <div class="error-page">
      <h1>404 - page not found</h1>
      <p>the page you're looking for doesn't exist</p>
      <button onClick=${handleHome} class="back-btn">
        ← back to home
      </button>
    </div>
  `;
}