import { h, Component } from 'preact';
import { html } from 'htm/preact';
import { getSamplePacks, toggleFavorite, deleteSamplePack } from '../utils/storage.js';

export default class SamplePackList extends Component {
  constructor(props) {
    super(props);
    this.state = {
      packs: []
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
    this.setState({ packs });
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
    const { packs } = this.state;
    const { onImportNew } = this.props;

    return html`
      <div class="pack-list-container">
        <div class="pack-list-header">
          <h1>sample packs</h1>
          <button onClick=${onImportNew} class="import-btn">
            import new pack
          </button>
        </div>

        ${packs.length === 0 && html`
          <div class="empty-state">
            <p>no sample packs imported yet</p>
            <button onClick=${onImportNew} class="import-btn">
              import your first pack
            </button>
          </div>
        `}

        ${packs.length > 0 && html`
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
              ${packs.map(pack => html`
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