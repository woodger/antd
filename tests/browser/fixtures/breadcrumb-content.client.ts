// Mounts the breadcrumb provider, nested separator content and relative menu paths.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './BreadcrumbContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Breadcrumb content root');
}

const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: query.get('profile') ?? 'breadcrumb-ltr' } });
