import { h, render } from 'preact';
import { html } from 'htm/preact';
import App from './app.js';
import { lazy, LocationProvider, ErrorBoundary, Router, Route } from 'preact-iso';

render(html`<${App} />`, document.body);