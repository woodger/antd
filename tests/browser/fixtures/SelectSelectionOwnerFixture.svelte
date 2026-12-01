<script lang="ts">
  import { Select } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string; } = $props();
  type Option = { value: string; label?: string; caption?: string; marker: string; };
  const Field = Select<string, 'multiple' | 'tags' | undefined, Option, true>;
  const initial = [
    { value: 'a', label: 'Alpha', marker: 'first-a' },
    { value: 'b', label: 'Beta', marker: 'first-b' }
  ];
  let options = $state.raw<Option[]>(initial);
  let ownerRevision = $state(0);
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  const mode = $derived(profile === 'single' || profile === 'unmount'
    ? undefined : profile === 'tag-submit' ? 'tags' : 'multiple');
  const fieldNames = $derived(ownerRevision === 0 ? undefined : { label: 'caption' });
  const defaultValue = $derived(['dropdown-deselect', 'tag-remove'].includes(profile)
    ? [{ value: 'a' }] : undefined);
  const onSelect = $derived(callback('select', ownerRevision));
  const onDeselect = $derived(callback('deselect', ownerRevision));

  /** Keep the public key and label in each recorded scalar or array value. */
  function selectedValues(data: unknown): unknown {
    if (Array.isArray(data)) return data.map(selectedValues);
    if (data && typeof data === 'object') {
      const value = Reflect.get(data, 'value');
      const label = Reflect.get(data, 'label');
      return [value, label ?? null];
    }
    return data ?? null;
  }

  /** Distinguish the option records before and after the synchronous update. */
  function markers(data: unknown): unknown {
    if (Array.isArray(data)) return data.map(markers);
    return data && typeof data === 'object' ? Reflect.get(data, 'marker') ?? null : null;
  }

  function change(value: unknown, option: unknown) {
    events.push(['change', selectedValues(value), markers(option)]);
    flushSync(() => {
      ownerRevision++;
      if (profile === 'unmount') {
        mounted = false;
        return;
      }

      options = initial.map(row => ({
        value: row.value,
        caption: row.label,
        marker: 'new-' + row.value
      }));
    });
  }

  /** Each revision supplies a distinct callback to the Select. */
  function callback(kind: 'select' | 'deselect', revision: number) {
    return function report(value: unknown, option: unknown) {
      events.push([kind, revision, selectedValues(value), markers(option)]);
    };
  }
</script>

{#if mounted}
  <Field id="owner-editor" aria-label="Select choice" style="width:240px;" {mode}
    {options} {fieldNames} {defaultValue} labelInValue showSearch={{ optionFilterProp: 'label' }}
    tokenSeparators={profile === 'token-split' ? [';'] : undefined}
    open={profile === 'tag-submit' ? false : undefined}
    virtual={false} transitionName="" onChange={change} {onSelect} {onDeselect} />
{/if}
<output id="owner-events" hidden>{JSON.stringify(events)}</output>
