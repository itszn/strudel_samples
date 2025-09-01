import { h, Component } from 'preact';
import { html } from 'htm/preact';
import { getAllFavoriteSamples, isSampleFavorite, toggleSampleFavorite } from '../utils/sampleFavorites.js';
import { generateSamplesCode, getAllPacksMerged } from '../utils/packs.js';
import { loadSamplePackFromUrl, copyTextToClipboard } from '../utils/sampleUtils.js';

export default class FavoriteSamples extends Component {
  constructor(props) {
    super(props);
    this.state = {
      items: [], // { name, packName, packId, packUrl }
      loadedPacks: {},
      loadingSample: null,
      currentlyPlaying: null
    };
  }

  componentDidMount() {
    this.loadFavoritesList();
  }

  async loadFavoritesList() {
    const favs = getAllFavoriteSamples();
    const packs = await getAllPacksMerged();
    const packById = new Map(packs.map(p => [p.id, p]));
    const items = [];
    for (const { packId, sampleName } of favs) {
      const pack = packById.get(packId);
      if (!pack) continue;
      items.push({
        name: sampleName,
        pack: pack,
        packName: pack.name,
        packId: pack.id,
        packUrl: pack.fetch_url || pack.url
      });
    }
    // sort by pack then sample
    items.sort((a, b) => a.packName.localeCompare(b.packName) || a.name.localeCompare(b.name));
    this.setState({ items });
  }

  handleViewSample = (item) => {
    this.props.onViewSample(item.packId, item.name);
  }

  handleLoadSample = async (item) => {
    const { loadedPacks } = this.state;
    if (loadedPacks[item.packUrl]) {
      this.setState({ loadingSample: null });
      return;
    }
    this.setState({ loadingSample: item.name });
    try {
      const packData = await loadSamplePackFromUrl(item.packUrl);
      this.setState(prev => ({
        loadedPacks: { ...prev.loadedPacks, [item.packUrl]: packData },
        loadingSample: null
      }));
    } catch (e) {
      console.error('failed to load pack:', e);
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
      audio.addEventListener('ended', () => this.setState({ currentlyPlaying: null }));
      audio.addEventListener('error', () => this.setState({ currentlyPlaying: null }));
      await audio.play();
      this.setState({ currentlyPlaying: audio });
    } catch (e) {
      console.error('failed to play sample:', e);
    }
  }

  handlePlayClick = (e, fileUrl, packUrl, sampleName, index) => {
    if (e && e.ctrlKey) {
      try { window.open(fileUrl, '_blank', 'noopener,noreferrer'); } catch (_) {}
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

  handleToggleFavorite = (item) => {
    toggleSampleFavorite(item.packId, item.name);
    this.loadFavoritesList();
  }

  render() {
    const { items, loadedPacks, loadingSample, currentlyPlaying } = this.state;

    return html`
      <div class="global-search-container">
        <div class="search-header">
          <h1>favorite samples</h1>
        </div>

        <div class="controls">
          ${currentlyPlaying && html`
            <button onClick=${this.stopSample} class="stop-btn-fixed">⏹ stop</button>
          `}
        </div>

        ${items.length === 0 && html`
          <div class="empty-state"><p>no favorite samples yet</p></div>
        `}

        ${items.length > 0 && html`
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
              ${items.map((item, i) => {
                const packData = loadedPacks[item.packUrl];
                const sampleData = packData?.samples.find(s => s.name === item.name);
                return html`
                  <tr key=${i}>
                    <td>
                      <button 
                        onClick=${() => this.handleToggleFavorite(item)}
                        class=${`star-btn ${isSampleFavorite(item.packId, item.name) ? 'starred' : ''}`}
                        title=${isSampleFavorite(item.packId, item.name) ? 'unfavorite' : 'favorite'}
                      >★</button>
                    </td>
                    <td class="sample-name">
                      <button 
                        onClick=${() => copyTextToClipboard(item.name)}
                        class="copy-btn"
                        title="copy sample name"
                      >📋</button>
                      ${item.name}
                    </td>
                    <td class="pack-name">${item.packName}<br/><code>${generateSamplesCode(item.pack)}</code></td>
                    <td class="sample-link">
                      <button onClick=${() => this.handleViewSample(item)} class="view-sample-btn">view in pack</button>
                    </td>
                    <td class="sample-actions">
                      ${!packData ? html`
                        <button 
                          onClick=${() => this.handleLoadSample(item)}
                          class="load-sample-btn"
                          disabled=${loadingSample === item.name}
                        >
                          ${loadingSample === item.name ? 'loading...' : 'load samples'}
                        </button>
                      ` : html`
                        <div class="play-buttons">
                          ${sampleData?.files.map((file, index) => html`
                            <button 
                              key=${index}
                              onClick=${(e) => this.handlePlayClick(e, file, item.packUrl, item.name, index)}
                              class="index-btn"
                            >${index}</button>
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


