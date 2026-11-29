<script lang="ts">
  import ModalArrayCase from './ModalArrayCase.svelte';
  import reference from './ant-design-modal-arrays-reference.json';
  import type { ModalArrayProfile } from './modal-arrays.types';

  const params = new URLSearchParams(location.search);
  const name = params.get('sample');
  const sample = reference.cases.find(entry => entry.name === name) ?? reference.cases[0];
</script>

<section id="modal-arrays-fixture">
  <ModalArrayCase sample={sample as ModalArrayProfile} eager={params.has('eager')}
    mutable={params.has('mutable')} draft={params.has('draft')} />
</section>
