import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import QueryOwner from './TreeSelectQueryOwnerFixture.svelte';
import Fixture from './TreeSelectSelectionOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the TreeSelect owner fixture target');
}
const query = new URLSearchParams(location.search);
if (query.get('scenario') === 'query-owner') {
  mount(QueryOwner, {
    target,
    props: {
      mode: query.get('mode') ?? 'single',
      editor: query.get('editor') ?? 'default',
      reaction: query.get('reaction') ?? 'type-ordinary'
    }
  });
}
else {
  const profile = query.get('profile') ?? 'single';
  mount(Fixture, { target, props: { profile } });
}
