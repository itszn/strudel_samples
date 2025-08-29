import { h, Component } from 'preact';
import { html } from 'htm/preact';

export default class SamplePackViewer extends Component {
  constructor(props) {
    super(props);
    this.state = {
      currentlyPlaying: null,
      searchQuery: '',
      filteredSamples: []
    };
  }

  componentDidMount() {
    this.filterSamples();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.pack !== this.props.pack) {
      this.setState({ searchQuery: '' }, () => {
        this.filterSamples();
      });
    }
  }

  filterSamples = () => {
    const { pack } = this.props;
    const { searchQuery } = this.state;
    
    if (!searchQuery.trim()) {
      this.setState({ filteredSamples: pack.samples });
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = pack.samples.filter(sample => 
      sample.name.toLowerCase().includes(query)
    );

    this.setState({ filteredSamples: filtered });
  }

  handleSearchChange = (e) => {
    const searchQuery = e.target.value;
    this.setState({ searchQuery }, () => {
      this.filterSamples();
    });
  }

  handleSampleClick = async (sampleName, e) => {
    e.preventDefault(); // prevent navigation
    
    // copy to clipboard if available
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(sampleName);
      } catch (error) {
        console.error('failed to copy to clipboard:', error);
      }
    }
    
    // set anchor manually since we prevented default
    window.location.hash = sampleName;
  }

  generateSamplesCode = (pack) => {
    const { url } = pack;
    
    if (url.includes('raw.githubusercontent.com')) {
      // parse GitHub raw URL
      const parts = url.split('/');
      const hostIndex = parts.findIndex(p => p === 'raw.githubusercontent.com');
      if (hostIndex !== -1) {
        const user = parts[hostIndex + 1];
        const repo = parts[hostIndex + 2];
        const branchOrRefs = parts[hostIndex + 3];

        if (user && repo && branchOrRefs) {
          let branch = 'main';
          let pathStartIndex;
          if (branchOrRefs === 'refs' && parts[hostIndex + 4] === 'heads') {
            branch = parts[hostIndex + 5] || 'main';
            pathStartIndex = hostIndex + 6;
          } else {
            branch = branchOrRefs;
            pathStartIndex = hostIndex + 4;
          }

          const filePath = parts.slice(pathStartIndex).join('/');
          const isAtRepoRoot = filePath && !filePath.includes('/');

          if (isAtRepoRoot) {
            const userSlug = user.toLowerCase();
            const repoSlug = repo.toLowerCase().replace(/[^a-z0-9-]/g, '-');
            if (branch === 'main') {
              return `samples('github:${userSlug}/${repoSlug}')`;
            } else {
              return `samples('github:${userSlug}/${repoSlug}/${branch}')`;
            }
          }
        }
      }
    }
    
    // fallback to full url
    return `samples('${url}')`;
  }

  getGithubViewUrl = (url) => {
    if (!url || typeof url !== 'string') return null;
    if (!url.includes('raw.githubusercontent.com')) return null;

    const parts = url.split('/');
    const hostIndex = parts.findIndex(p => p === 'raw.githubusercontent.com');
    if (hostIndex === -1) return null;

    const user = parts[hostIndex + 1];
    const repo = parts[hostIndex + 2];
    const branchOrRefs = parts[hostIndex + 3];

    if (!user || !repo || !branchOrRefs) return null;

    let branch = 'main';
    let pathStartIndex;
    if (branchOrRefs === 'refs' && parts[hostIndex + 4] === 'heads') {
      branch = parts[hostIndex + 5] || 'main';
      pathStartIndex = hostIndex + 6;
    } else {
      branch = branchOrRefs;
      pathStartIndex = hostIndex + 4;
    }

    const filePath = parts.slice(pathStartIndex).join('/');
    if (!filePath) return null;

    return `https://github.com/${user}/${repo}/blob/${branch}/${filePath}`;
  }

  handleCopyCode = async () => {
    const { pack } = this.props;
    const code = this.generateSamplesCode(pack);
    // Try modern clipboard API first
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
        return;
      }
    } catch (error) {
      // fall back to legacy copy method below
    }

    // Fallback: use a hidden textarea and execCommand('copy')
    try {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '0';
      textarea.style.left = '0';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (!successful) {
        throw new Error('execCommand copy failed');
      }
    } catch (error) {
      console.error('failed to copy code:', error);
    }
  }

  playSample = async (sampleName, index) => {
    const { pack } = this.props;
    const sample = pack.samples.find(s => s.name === sampleName);
    if (!sample || !sample.files[index]) return;

    const url = sample.files[index];

    if (this.state.currentlyPlaying) {
      this.state.currentlyPlaying.pause();
    }

    try {
      const audio = new Audio(url);
      audio.crossOrigin = 'anonymous';
      
      audio.addEventListener('ended', () => {
        this.setState({ currentlyPlaying: null });
      });

      audio.addEventListener('error', (e) => {
        console.error('audio load failed:', e);
        this.setState({ currentlyPlaying: null });
      });

      await audio.play();
      this.setState({ currentlyPlaying: audio });
    } catch (error) {
      console.error('failed to play sample:', error);
    }
  }

  handlePlayClick = (e, fileUrl, sampleName, index) => {
    if (e && e.ctrlKey) {
      try {
        window.open(fileUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        // no-op
      }
      return;
    }
    this.playSample(sampleName, index);
  }

  stopSample = () => {
    if (this.state.currentlyPlaying) {
      this.state.currentlyPlaying.pause();
      this.setState({ currentlyPlaying: null });
    }
  }

  render() {
    const { pack, onBack } = this.props;
    const { currentlyPlaying, searchQuery, filteredSamples } = this.state;

    return html`
      <div class="pack-viewer-container">
        <div class="pack-viewer-header">
          <button onClick=${onBack} class="back-btn">
            ← back to packs
          </button>
          <h1>${pack.name}</h1>
          <div class="pack-info">
          <span class="pack-url">${pack.url}</span>
          <span class="pack-meta">${pack.samples.length} samples</span>
          ${this.getGithubViewUrl(pack.url) && html`<a href=${this.getGithubViewUrl(pack.url)} target="_blank" rel="noopener noreferrer" class="github-file-link">view on github</a>`}
          </div>

        <div class="code-block">
          <div class="code-header">
            <span>strudel code:</span>
            <button onClick=${this.handleCopyCode} class="copy-code-btn">
              copy
            </button>
          </div>
          <pre class="code-content"><code>${this.generateSamplesCode(pack)}</code></pre>
        </div>
        </div>

        <div class="search-section">
          <input
            type="text"
            value=${searchQuery}
            onChange=${this.handleSearchChange}
            placeholder="search samples in this pack..."
            class="search-input"
          />
        </div>

        <div class="controls">
          ${currentlyPlaying && html`
            <button onClick=${this.stopSample} class="stop-btn-fixed">
              ⏹ stop
            </button>
          `}
        </div>

        ${filteredSamples.length === 0 && searchQuery && html`
          <div class="empty-state">
            <p>no samples match "${searchQuery}"</p>
          </div>
        `}

        ${filteredSamples.length > 0 && html`
          <table class="samples-table">
            <thead>
              <tr>
                <th>sample</th>
                <th>files</th>
                <th>actions</th>
              </tr>
            </thead>
            <tbody>
              ${filteredSamples.map((sample, i) => html`
                <tr key=${i} id=${sample.name}>
                  <td class="sample-name">
                    <a 
                      href=${`#${sample.name}`}
                      onClick=${(e) => this.handleSampleClick(sample.name, e)}
                      class="sample-name-link"
                      title="click to copy name"
                    >
                      ${sample.name}
                    </a>
                  </td>
                  <td class="sample-count">${sample.files.length}</td>
                  <td class="sample-actions">
                    ${sample.files.map((file, index) => html`
                      <button 
                        key=${index}
                        onClick=${(e) => this.handlePlayClick(e, file, sample.name, index)}
                        class="index-btn"
                      >
                        ${index}
                      </button>
                    `)}
                  </td>
                </tr>
              `)}
            </tbody>
          </table>
        `}
      </div>
    `;
  }
}