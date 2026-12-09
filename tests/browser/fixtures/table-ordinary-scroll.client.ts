import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TableOrdinaryScrollFixture.svelte';

// A bare document lets the reference and native fixtures start at the same page origin.
mount(Fixture, { target: document.body });
