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
      // parse github url to shorthand format
      const parts = url.split('/');
      const userIndex = parts.findIndex(p => p === 'raw.githubusercontent.com') + 1;
      if (userIndex < parts.length - 2) {
        const user = parts[userIndex].toLowerCase();
        const repo = parts[userIndex + 1].toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const branchPart = parts[userIndex + 2];
        
        // determine actual branch name (skip refs/heads/ if present)
        let branch = 'main';
        if (branchPart === 'refs' && parts[userIndex + 3] === 'heads') {
          branch = parts[userIndex + 4] || 'main';
        } else if (branchPart !== 'main' && branchPart !== 'refs') {
          branch = branchPart;
        }
        
        // only include branch if not main
        if (branch === 'main') {
          return `samples("github:${user}/${repo}")`;
        } else {
          return `samples("github:${user}/${repo}/${branch}")`;
        }
      }
    }
    
    // fallback to full url
    return `samples("${url}")`;
  }

  handleCopyCode = async () => {
    const { pack } = this.props;
    const code = this.generateSamplesCode(pack);
    try {
      await navigator.clipboard.writeText(code);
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
                        onClick=${() => this.playSample(sample.name, index)}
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