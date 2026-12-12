<script lang="ts">
  import {
    Input,
    InputPassword,
    InputSearch,
    TextArea,
    type InputChangeEvent,
    type TextAreaChangeEvent
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-value-release-reference.json'
    with { type: 'json' };

  const profile = new URLSearchParams(location.search).get('profile');
  const { scenario } = reference.profiles.find(({ scenario }) => scenario.id === profile)
    ?? reference.profiles[0];
  const fields = { input: Input, textarea: TextArea, password: InputPassword, search: InputSearch };
  const Field = fields[scenario.field as keyof typeof fields];
  let value = $state<string | undefined>(scenario.value);
  let width = $state(180);
  let editor = $state<{
    focus(options?: { cursor?: 'all'; }): void;
    blur(): void;
  }>();
  const events = $state<unknown[][]>([]);
  const settings = $derived({
    ...(value === undefined ? {} : { value }),
    ...(scenario.field === 'textarea' ? { autoSize: true } : {}),
    ...(scenario.field === 'search' ? { onSearch: (query: string) => events.push(['search', query]) }
      : {}),
    style: `width:${width}px`
  });

  /** Applies owner actions or focuses the existing editor via the component's public ref. */
  function command(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    switch (event.currentTarget.value) {
      case 'control':
        value = 'New\nowner';
        break;
      case 'release':
        value = undefined;
        break;
      case 'resize':
        width = 220;
        break;
      case 'focus':
        editor?.focus({ cursor: 'all' });
        break;
      case 'blur':
        editor?.blur();
        break;
      default: throw new Error('Unknown Input action ' + event.currentTarget.value);
    }
  }

  /** Records the text seen by the Input-family onChange callback. */
  function change(event: InputChangeEvent | TextAreaChangeEvent) {
    events.push(['change', event.target.value]);
  }
</script>

<form id="input-value-release-fixture" onsubmit={(event) => event.preventDefault()}>
  <Field {...settings} name="editor" aria-label="Release editor"
    defaultValue={scenario.defaultValue} bind:this={editor}
    onChange={change} onPressEnter={() => events.push(['enter'])} />
  <button id="input-release-command" type="button" onclick={command}>Command</button>
  <output id="input-release-events" hidden>{JSON.stringify(events)}</output>
</form>
