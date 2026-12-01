// Mounts the selected Statistic or Timer reference case at the fixture boundary.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './StatisticContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Statistic content root');
}

const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: query.get('profile') ?? 'formatter-ltr' } });
