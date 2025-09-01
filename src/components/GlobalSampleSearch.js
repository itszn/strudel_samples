import { h, Component } from 'preact';
import { html } from 'htm/preact';
import { isSampleFavorite, toggleSampleFavorite } from '../utils/sampleFavorites.js';
import { generateSamplesCode, getAllPacksMerged } from '../utils/packs.js';
import { getAllSamplesFromPacks, loadSamplePackFromUrl, copyTextToClipboard } from '../utils/sampleUtils.js';

export default class GlobalSampleSearch extends Component {
  constructor(props) {
    super(props);
    this.state = {
      searchQuery: '',
      allSamples: [],
      filteredSamples: [],
      loadedPacks: {}, // cache loaded pack data
      loadingSample: null,
      currentlyPlaying: null
    };
  }

  componentDidMount() {
    this.loadAllSamples();
  }

  loadAllSamples = async () => {
    const packs = await getAllPacksMerged();
    const allSamples = getAllSamplesFromPacks(packs);
    this.setState({ allSamples }, () => {
      this.filterSamples();
    });
  }

  filterSamples = () => {
    const { allSamples, searchQuery } = this.state;
    
    if (!searchQuery.trim()) {
      this.setState({ filteredSamples: [] });
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = allSamples.filter(sample => 
      sample.name.toLowerCase().includes(query) ||
      sample.packName.toLowerCase().includes(query)
    );

    this.setState({ filteredSamples: filtered });
  }

  handleSearchChange = (e) => {
    const searchQuery = e.target.value;
    this.setState({ searchQuery }, () => {
      this.filterSamples();
    });
  }

  handleViewSample = (sample) => {
    this.props.onViewSample(sample.packId, sample.name);
  }

  handleLoadSample = async (sample) => {
    const { loadedPacks } = this.state;
    
    // check if pack is already loaded
    if (loadedPacks[sample.packUrl]) {
      this.setState({ loadingSample: null });
      return;
    }

    this.setState({ loadingSample: sample.name });

    try {
      const packData = await loadSamplePackFromUrl(sample.pack.fetch_url || sample.pack.url);
      this.setState(prevState => ({
        loadedPacks: {
          ...prevState.loadedPacks,
          [sample.packUrl]: packData
        },
        loadingSample: null
      }));
    } catch (error) {
      console.error('failed to load pack:', error);
      this.setState({ loadingSample: null });
    }
  }

  playSample = async (packUrl, sampleName, index) => {
    const { loadedPacks } = this.state;
    const packData = loadedPacks[packUrl];
    
    if (!packData) return;
    
    const sample = packData.samples.find(s => s.name === sampleName);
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

  handlePlayClick = (e, fileUrl, packUrl, sampleName, index) => {
    if (e && e.ctrlKey) {
      try {
        window.open(fileUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        // no-op
      }
      return;
    }
    this.playSample(packUrl, sampleName, index);
  }

  stopSample = () => {
    if (this.state.currentlyPlaying) {
      this.state.currentlyPlaying.pause();
      this.setState({ currentlyPlaying: null });
    }
  }

  render() {
    const { searchQuery, filteredSamples, loadedPacks, loadingSample, currentlyPlaying } = this.state;

    return html`
      <div class="global-search-container">
        <div class="search-header">
          <h1>search all samples</h1>
        </div>

        <div class="search-section">
          <input
            type="text"
            value=${searchQuery}
            onInput=${this.handleSearchChange}
            placeholder="search samples across all packs..."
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

        ${!searchQuery && html`
          <div class="empty-state">
            <p>enter a search term to find samples across all imported packs</p>
          </div>
        `}

        ${searchQuery && filteredSamples.length === 0 && html`
          <div class="empty-state">
            <p>no samples match "${searchQuery}"</p>
          </div>
        `}

        ${filteredSamples.length > 0 && html`
          <table class="global-samples-table">
            <thead>
              <tr>
                <th>fav</th>
                <th>sample</th>
                <th>pack</th>
                <th>link</th>
                <th>load & play</th>
              </tr>
            </thead>
            <tbody>
              ${filteredSamples.map((sample, i) => {
                const packData = loadedPacks[sample.packUrl];
                const sampleData = packData?.samples.find(s => s.name === sample.name);
                
                return html`
                  <tr key=${i}>
                    <td>
                      <button 
                        onClick=${() => { toggleSampleFavorite(sample.packId, sample.name); this.setState({}); }}
                        class=${`star-btn ${isSampleFavorite(sample.packId, sample.name) ? 'starred' : ''}`}
                        title=${isSampleFavorite(sample.packId, sample.name) ? 'unfavorite' : 'favorite'}
                      >
                        ★
                      </button>
                    </td>
                    <td class="sample-name">
                      <button 
                        onClick=${() => copyTextToClipboard(sample.name)}
                        class="copy-btn"
                        title="copy sample name"
                      >📋</button>
                      ${sample.name}
                    </td>
                    <td class="pack-name">${sample.packName}<br/><code>${generateSamplesCode(sample.pack)}</code></td>
                    <td class="sample-link">
                      <button 
                        onClick=${() => this.handleViewSample(sample)}
                        class="view-sample-btn"
                      >
                        view in pack
                      </button>
                    </td>
                    <td class="sample-actions">
                      ${!packData ? html`
                        <button 
                          onClick=${() => this.handleLoadSample(sample)}
                          class="load-sample-btn"
                          disabled=${loadingSample === sample.name}
                        >
                          ${loadingSample === sample.name ? 'loading...' : 'load samples'}
                        </button>
                      ` : html`
                        <div class="play-buttons">
                          ${sampleData?.files.map((file, index) => html`
                            <button 
                              key=${index}
                              onClick=${(e) => this.handlePlayClick(e, file, sample.packUrl, sample.name, index)}
                              class="index-btn"
                            >
                              ${index}
                            </button>
                          `)}
                        </div>
                      `}
                    </td>
                  </tr>
                `;
              })}
            </tbody>
          </table>
        `}
      </div>
    `;
  }
}