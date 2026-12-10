import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import {
  typographyTooltipFocusProfiles, type TypographyTooltipFocusCase
} from '../typography/typography-tooltip-focus-driver';
import Fixture from './TypographyTooltipFocusFixture.svelte';

const target = document.getElementById('root');
const profile = new URLSearchParams(location.search).get('profile');
if (!target || !profile || !Object.hasOwn(typographyTooltipFocusProfiles, profile)) {
  throw new Error('Missing Typography tooltip focus profile or mount target');
}

mount(Fixture, { target, props: { name: profile as TypographyTooltipFocusCase } });
