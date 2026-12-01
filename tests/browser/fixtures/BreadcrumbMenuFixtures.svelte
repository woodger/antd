<script lang="ts">
  import { Breadcrumb, type BreadcrumbItem, type BreadcrumbMenuProps } from '@woodger/antd';

  let events = $state<string[]>([]);

  function log(event: string) {
    events.push(event);
  }

  const menu: BreadcrumbMenuProps = {
    'aria-label': 'Sibling pages',
    selectable: true,
    multiple: true,
    defaultSelectedKeys: ['direct'],
    triggerSubMenuAction: 'click',
    onClick: info => log(`click:${info.key}`),
    onSelect: info => log(`select:${info.selectedKeys.join(',')}:${info.keyPath.join('/')}`),
    onDeselect: info => log(`deselect:${info.selectedKeys.join(',')}`),
    items: [
      {
        key: 'direct',
        label: 'Direct',
        title: 'Original title',
        path: '/direct',
        class: 'direct-command',
        'data-command': 'direct',
        icon,
        extra,
        onClick: info => log(`command:${info.key}`)
      },
      { key: 'line', type: 'divider' },
      {
        key: 'group',
        type: 'group',
        label: 'Pages',
        children: [{ key: 'locked', label: 'Locked', disabled: true }]
      },
      {
        key: 'more',
        label: 'More',
        children: [{ key: 'child', label: 'Child', 'data-command': 'child' }]
      }
    ]
  };
  const items: BreadcrumbItem[] = [{
    title: 'Parent',
    href: '#parent',
    menu,
    dropdownProps: {
      trigger: ['click'],
      onOpenChange: (open, info) => log(`open:${open}:${info.source}`)
    }
  }];
</script>

{#snippet icon()}
  <span data-sibling-icon aria-hidden="true">+</span>
{/snippet}

{#snippet extra()}
  <span data-sibling-extra>New</span>
{/snippet}

<section id="breadcrumb-menu-fixture">
  <Breadcrumb {items} aria-label="Breadcrumb navigation" />
  <output aria-label="Breadcrumb menu events">{JSON.stringify(events)}</output>
</section>
