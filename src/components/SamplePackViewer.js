import { h, Component } from 'preact';
import { html } from 'htm/preact';

export default class SamplePackViewer extends Component {
  constructor(props) {
    super(props);
    this.state = {
      currentlyPlaying: null
    };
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
    const { currentlyPlaying } = this.state;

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
        </div>

        <div class="controls">
          ${currentlyPlaying && html`
            <button onClick=${this.stopSample} class="stop-btn-fixed">
              ⏹ stop
            </button>
          `}
        </div>

        <table class="samples-table">
          <thead>
            <tr>
              <th>sample</th>
              <th>files</th>
              <th>actions</th>
            </tr>
          </thead>
          <tbody>
            ${pack.samples.map((sample, i) => html`
              <tr key=${i}>
                <td class="sample-name">${sample.name}</td>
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
      </div>
    `;
  }
}