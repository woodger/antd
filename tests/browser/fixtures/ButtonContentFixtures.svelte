<script lang="ts">
  import ButtonContentCase from './ButtonContentCase.svelte';
  import reference from './ant-design-button-content-reference.json';
  import type { ButtonContentProfile } from './button-content.types';

  const params = new URLSearchParams(location.search);
  const name = params.get('sample');
  const sample = reference.cases.find(entry => entry.name === name) ?? reference.cases[0];
</script>

<section id="button-content-fixture">
  <ButtonContentCase sample={sample as ButtonContentProfile}
    mutable={params.has('mutable')} snippetLabel={params.has('snippet')} />
</section>
