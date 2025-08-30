import { h } from 'preact';
import { html } from 'htm/preact';
import { LocationProvider, ErrorBoundary, Router, Route } from 'preact-iso';
import Home from './routes/Home.js';
import PackView from './routes/PackView.js';
import Import from './routes/Import.js';
import Search from './routes/Search.js';
import Favorites from './routes/Favorites.js';
import NotFound from './routes/NotFound.js';

export default function App() {
  return html`
    <${LocationProvider}>
      <${ErrorBoundary}>
        <div class="app">
          <${Router}>
            <${Home} path="/" />
            <${Route} path="/pack/:id*" component=${PackView} />
            <${Import} path="/import" />
            <${Search} path="/search" />
            <${Favorites} path="/favorites" />
            <${NotFound} default />
          </>
        </div>
      <//>
    <//>
  `;
}