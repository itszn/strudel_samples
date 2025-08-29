import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import reload from 'reload';
import watch from 'watch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 8081;

app.disable('x-powered-by');

const distDir = path.resolve(__dirname, '../dist');
const staticDir = path.join(distDir, 'static');

// Serve static assets under /static from ./dist/static
app.use(
  '/static',
  express.static(staticDir, {
    immutable: false,
    maxAge: '5s',
  })
);


reload(app).then(function (reloadReturned) {
  watch.watchTree(`${__dirname}/../dist`, function (f, curr, prev) {
    console.log('Reloading...')
    // Fire server-side reload event
    reloadReturned.reload();
  });
  // For all other URLs, serve the SPA index.html. This is registered last
  // so that any routes added by `reload` or other middleware take precedence.
  // Use a terminal middleware (no path) to avoid path-to-regexp issues on Express 5
  app.use((req, res) => {
    if (req.path.startsWith('/static')) {
      res.status(404).send('Not Found');
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}).catch(function (err) {
  console.error('Reload could not start, could not start server/sample app', err)
})


