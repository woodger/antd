import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import TableColumnsFixture from './TableColumnsFixture.svelte';
import TableColumnDeclarationFixtures from './TableColumnDeclarationFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing server-rendered table columns');
}

// Postpones the hydration so that the test enters the text and establishes the selection on the server node.
target.addEventListener('hydrate-table-columns', () => {
  const useDeclarations = new URLSearchParams(window.location.search).has('declarations');
  if (useDeclarations) {
    hydrate(TableColumnDeclarationFixtures, { target, props: { editor: true }, recover: false });
  }
  else {
    hydrate(TableColumnsFixture, {
      target, props: { profileId: 'responsive', editor: true }, recover: false
    });
  }
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
