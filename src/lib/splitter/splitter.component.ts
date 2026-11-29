import SplitterRoot from './SplitterRoot.svelte';
import Panel from './SplitterPanelDeclaration.svelte';

const Splitter: typeof SplitterRoot & { Panel: typeof Panel; } = Object.assign(SplitterRoot, {
  Panel
});
type Splitter = SplitterRoot;

export default Splitter;
