import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { typographyTooltipMaskProfiles } from '../typography/typography-tooltip-mask-driver';
import Fixture from './TypographyTooltipMaskFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = typographyTooltipMaskProfiles.find(sample => sample.id === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing typography tooltip mask profile or mount target');
}

mount(Fixture, { target, props: { profile } });
