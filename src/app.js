import { h, Component } from 'preact';
import { html } from 'htm/preact';
import SamplePackList from './components/SamplePackList.js';
import SamplePackViewer from './components/SamplePackViewer.js';
import ImportPackDialog from './components/ImportPackDialog.js';

const VIEWS = {
  PACK_LIST: 'pack_list',
  PACK_VIEWER: 'pack_viewer',
  IMPORT_DIALOG: 'import_dialog'
};

export default class App extends Component {
  constructor(props) {
    super(props);
    this.state = {
      currentView: VIEWS.PACK_LIST,
      selectedPack: null,
      showImportDialog: false
    };
  }

  handleImportNew = () => {
    this.setState({ showImportDialog: true });
  }

  handleImportComplete = (pack) => {
    this.setState({ 
      showImportDialog: false,
      currentView: VIEWS.PACK_VIEWER,
      selectedPack: pack
    });
  }

  handleImportCancel = () => {
    this.setState({ showImportDialog: false });
  }

  handleViewPack = (pack) => {
    this.setState({ 
      selectedPack: pack,
      currentView: VIEWS.PACK_VIEWER
    });
  }

  handleBackToPacks = () => {
    this.setState({ 
      currentView: VIEWS.PACK_LIST,
      selectedPack: null
    });
  }

  render() {
    const { currentView, selectedPack, showImportDialog } = this.state;

    return html`
      <div class="app">
        ${currentView === VIEWS.PACK_LIST && html`
          <${SamplePackList}
            onViewPack=${this.handleViewPack}
            onImportNew=${this.handleImportNew}
          />
        `}

        ${currentView === VIEWS.PACK_VIEWER && selectedPack && html`
          <${SamplePackViewer}
            pack=${selectedPack}
            onBack=${this.handleBackToPacks}
          />
        `}

        ${showImportDialog && html`
          <${ImportPackDialog}
            onImportComplete=${this.handleImportComplete}
            onCancel=${this.handleImportCancel}
          />
        `}
      </div>
    `;
  }
}