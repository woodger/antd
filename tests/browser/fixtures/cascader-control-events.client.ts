import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CascaderControlEventsFixture.svelte';
import QueryOwner from './CascaderQueryOwnerFixture.svelte';
import SelectionOwner from './CascaderSelectionOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('The Cascader control fixture requires a mount target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'default';
const scenario = query.get('scenario');
if (scenario === 'selection-owner') {
  mount(SelectionOwner, { target, props: { profile } });
}
else if (scenario === 'query-owner') {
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
  mount(Fixture, { target, props: { profile } });
}
