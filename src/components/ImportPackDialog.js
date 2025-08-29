import { h, Component } from 'preact';
import { html } from 'htm/preact';
import { saveSamplePack } from '../utils/storage.js';

export default class ImportPackDialog extends Component {
  constructor(props) {
    super(props);
    this.state = {
      jsonUrl: '',
      loading: false,
      error: null
    };
  }

  handleUrlChange = (e) => {
    this.setState({ jsonUrl: e.target.value });
  }

  handleImport = async (e) => {
    e.preventDefault();
    const { jsonUrl } = this.state;
    if (!jsonUrl.trim()) return;

    this.setState({ loading: true, error: null });

    try {
      const response = await fetch(jsonUrl);
      if (!response.ok) {
        throw new Error(`http ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      const baseUrl = data._base || '';
      const samples = [];

      // parse sample definitions - one entry per sample set
      for (const [sampleName, sampleDef] of Object.entries(data)) {
        if (sampleName === '_base') continue;

        if (typeof sampleDef === 'string') {
          // single file
          samples.push({
            name: sampleName,
            files: [baseUrl + sampleDef]
          });
        } else if (Array.isArray(sampleDef)) {
          // multiple files
          samples.push({
            name: sampleName,
            files: sampleDef.map(file => baseUrl + file)
          });
        }
      }

      // create pack metadata
      const sampleNames = Object.keys(data).filter(key => key !== '_base');
      const pack = {
        url: jsonUrl,
        name: this.extractPackName(jsonUrl),
        baseUrl,
        samples,
        sampleCount: samples.length,
        sampleNames // save sample names for search
      };

      // save to localStorage
      const saved = saveSamplePack(pack);
      if (saved) {
        this.props.onImportComplete(pack); // pass pack to view it immediately
      } else {
        throw new Error('failed to save pack to localStorage');
      }

    } catch (error) {
      console.error('failed to import pack:', error);
      this.setState({ error: error.message, loading: false });
    }
  }

  extractPackName = (url) => {
    try {
      if (url.includes('raw.githubusercontent.com')) {
        // parse github raw urls: https://raw.githubusercontent.com/user/repo/branch-or-ref/path
        const parts = url.split('/');
        const userIndex = parts.findIndex(p => p === 'raw.githubusercontent.com') + 1;
        if (userIndex < parts.length - 2) {
          const user = parts[userIndex];
          const repo = parts[userIndex + 1];
          // skip branch/ref part (could be 'main', 'refs/heads/main', etc)
          const pathParts = parts.slice(userIndex + 3);
          
          // remove filename
          const filename = pathParts[pathParts.length - 1];
          if (filename && filename.includes('.json')) {
            pathParts.pop();
          }
          
          // filter out branch references like 'refs', 'heads'
          const cleanPathParts = pathParts.filter(part => 
            part !== 'refs' && part !== 'heads' && part !== 'main' && 
            part !== 'master' && !part.match(/^[a-f0-9]{40}$/)
          );
          
          if (cleanPathParts.length > 0) {
            return `${user}/${repo}/${cleanPathParts.join('/')}`;
          } else {
            return `${user}/${repo}`;
          }
        }
      }
      
      // fallback: extract filename
      const urlParts = url.split('/');
      const filename = urlParts[urlParts.length - 1];
      return filename.replace('.json', '') || 'unnamed pack';
    } catch {
      return 'unnamed pack';
    }
  }

  render() {
    const { onCancel } = this.props;
    const { jsonUrl, loading, error } = this.state;

    return html`
      <div class="dialog-overlay">
        <div class="dialog">
          <div class="dialog-header">
            <h2>import sample pack</h2>
            <button onClick=${onCancel} class="close-btn">×</button>
          </div>

          <form onSubmit=${this.handleImport} class="import-form">
            <label>
              json url:
              <input 
                type="url" 
                value=${jsonUrl}
                onChange=${this.handleUrlChange}
                placeholder="enter json url..."
                class="url-input"
                required
              />
            </label>

            ${error && html`
              <div class="error">
                error: ${error}
              </div>
            `}

            <div class="dialog-actions">
              <button type="button" onClick=${onCancel} class="cancel-btn">
                cancel
              </button>
              <button type="submit" disabled=${loading} class="import-btn">
                ${loading ? 'importing...' : 'import pack'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }
}