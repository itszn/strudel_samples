import { h, Component } from 'preact';
import { html } from 'htm/preact';
import { getSamplePacks, toggleFavorite, deleteSamplePack } from '../utils/storage.js';

export default class SamplePackList extends Component {
  constructor(props) {
    super(props);
    this.state = {
      packs: [],
      searchQuery: '',
      filteredPacks: []
    };
  }

  componentDidMount() {
    this.loadPacks();
  }

  loadPacks = () => {
    const packs = getSamplePacks();
    // sort: favorites first, then by name
    packs.sort((a, b) => {
      if (a.favorite !== b.favorite) {
        return b.favorite - a.favorite; // favorites first
      }
      return a.name.localeCompare(b.name);
    });
    this.setState({ packs }, () => {
      this.filterPacks();
    });
  }

  filterPacks = () => {
    const { packs, searchQuery } = this.state;
    
    if (!searchQuery.trim()) {
      this.setState({ filteredPacks: packs });
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = packs.filter(pack => {
      // search pack name
      if (pack.name.toLowerCase().includes(query)) {
        return true;
      }
      // search sample names within pack
      if (pack.sampleNames && pack.sampleNames.some(sampleName => 
        sampleName.toLowerCase().includes(query)
      )) {
        return true;
      }
      return false;
    });

    this.setState({ filteredPacks: filtered });
  }

  handleSearchChange = (e) => {
    const searchQuery = e.target.value;
    this.setState({ searchQuery }, () => {
      this.filterPacks();
    });
  }

  handleToggleFavorite = (packId) => {
    toggleFavorite(packId);
    this.loadPacks(); // reload to update sorting
  }

  handleDelete = (packId, packName) => {
    if (confirm(`delete sample pack "${packName}"?`)) {
      deleteSamplePack(packId);
      this.loadPacks();
    }
  }

  handleViewPack = (pack) => {
    this.props.onViewPack(pack);
  }

  render() {
    const { filteredPacks, searchQuery } = this.state;
    const { onImportNew, onGlobalSearch } = this.props;

    return html`
      <div class="pack-list-container">
        <div class="pack-list-header">
          <h1>sample packs</h1>
          <div class="header-buttons">
            <button onClick=${onGlobalSearch} class="search-btn">
              search all samples
            </button>
            <button onClick=${onImportNew} class="import-btn">
              import new pack
            </button>
          </div>
        </div>

        <div class="search-section">
          <input
            type="text"
            value=${searchQuery}
            onChange=${this.handleSearchChange}
            placeholder="search packs or samples..."
            class="search-input"
          />
        </div>

        ${filteredPacks.length === 0 && !searchQuery && html`
          <div class="empty-state">
            <p>no sample packs imported yet</p>
            <button onClick=${onImportNew} class="import-btn">
              import your first pack
            </button>
          </div>
        `}

        ${filteredPacks.length === 0 && searchQuery && html`
          <div class="empty-state">
            <p>no packs match "${searchQuery}"</p>
          </div>
        `}

        ${filteredPacks.length > 0 && html`
          <table class="packs-table">
            <thead>
              <tr>
                <th>fav</th>
                <th>name</th>
                <th>samples</th>
                <th>imported</th>
                <th>actions</th>
              </tr>
            </thead>
            <tbody>
              ${filteredPacks.map(pack => html`
                <tr key=${pack.id} class=${pack.favorite ? 'favorite' : ''}>
                  <td>
                    <button 
                      onClick=${() => this.handleToggleFavorite(pack.id)}
                      class=${`star-btn ${pack.favorite ? 'starred' : ''}`}
                    >
                      ★
                    </button>
                  </td>
                  <td class="pack-name">
                    <button 
                      onClick=${() => this.handleViewPack(pack)}
                      class="pack-name-btn"
                    >
                      ${pack.name}
                    </button>
                  </td>
                  <td class="pack-count">${pack.sampleCount}</td>
                  <td class="pack-date">
                    ${new Date(pack.createdAt).toLocaleDateString()}
                  </td>
                  <td class="pack-actions">
                    <button 
                      onClick=${() => this.handleViewPack(pack)}
                      class="view-btn"
                    >
                      view
                    </button>
                    <button 
                      onClick=${() => this.handleDelete(pack.id, pack.name)}
                      class="delete-btn"
                    >
                      delete
                    </button>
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