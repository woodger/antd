<script lang="ts">
  import { ConfigProvider, Dropdown, enUS } from '@woodger/antd';
  import type { DropdownMenuProps, DropdownOpenChangeInfo } from '@woodger/antd';
  import { dropdownCommandProfiles } from '../dropdown/dropdown-command-container-driver';

  const query = new URLSearchParams(location.search);
  const profile = dropdownCommandProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing Dropdown command profile');

  const { change, close, provider, replace, cancel, fixedSelection } = profile;
  const retarget = query.has('retarget');
  const theme = { token: { motion: false } };
  const initialSelection = change === 'deselect' ? ['alpha'] : [];
  let moved = $state(false);
  let open = $state(false);
  const events = $state<unknown[][]>([]);

  /** Выбирает хост через DOM, сохраняя ссылку на getter при обновлении владельца. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    return document.querySelector<HTMLElement>('[data-command-target]') ?? document.body;
  }

  /** Меняет хост только в выбранной фазе уже начатой команды. */
  function moveHost(phase: string) {
    if (retarget && phase === change) moved = true;
  }

  /** Управляет видимостью в контролируемом сценарии и сохраняет источник события. */
  function onOpenChange(next: boolean, { source }: DropdownOpenChangeInfo) {
    events.push(['open', next, source]);
    if (close === 'reject' && (next || source === 'trigger')) open = next;
    if (!next && source === 'menu') moveHost('close');
  }

  const menu: DropdownMenuProps = {
    items: [{
      key: 'alpha', label: 'Alpha', 'data-command-key': 'alpha',
      onClick: ({ key, domEvent }) => {
        events.push(['item', key]);
        moveHost('item');
        if (cancel) domEvent.preventDefault();
      }
    }, { key: 'beta', label: 'Beta', 'data-command-key': 'beta' }],
    selectable: true,
    multiple: !close,
    defaultSelectedKeys: initialSelection,
    selectedKeys: fixedSelection ? initialSelection : undefined,
    onClick: ({ key }) => {
      events.push(['click', key]);
      moveHost('click');
    },
    onSelect: ({ key, selectedKeys }) => {
      events.push(['select', key, selectedKeys]);
      moveHost('select');
    },
    onDeselect: ({ key, selectedKeys }) => {
      events.push(['deselect', key, selectedKeys]);
      moveHost('deselect');
    }
  };
  const classNames = { root: 'command-container-panel' };
</script>

<section id="dropdown-command-container-fixture" style:padding="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    <Dropdown {menu} {classNames} {onOpenChange} trigger="click"
      open={close === 'reject' ? open : undefined} getPopupContainer={provider ? undefined : lookup}>
      <button type="button">Commands</button>
    </Dropdown>
    {#if !moved || !replace}
      <div id="command-host-one" data-command-host data-command-target={!moved || undefined}></div>
    {/if}
    {#if moved || change === 'marker'}
      <div id="command-host-two" data-command-host data-command-target={moved || undefined}></div>
    {/if}
  </ConfigProvider>
  <output id="command-container-events">{JSON.stringify(events)}</output>
</section>
