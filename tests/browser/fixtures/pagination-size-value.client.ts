import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PaginationSizeValueFixture, { type PaginationSizeValueCase }
  from './PaginationSizeValueFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = query.get('profile');
if (!target || !profile) throw new Error('Pagination fixture requires a root and a profile');

mount(PaginationSizeValueFixture, {
  target, props: { profile: JSON.parse(profile) as PaginationSizeValueCase }
});
