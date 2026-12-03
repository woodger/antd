<script lang="ts">
  import { Button, ConfigProvider, Transfer, enUS, type TransferActionInfo, type TransferDirection,
    type TransferKey } from '@woodger/antd';
  import { transferIconLocale, transferIconProfiles, transferIconRecords, transferIconTheme }
    from '../transfer/transfer-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = transferIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? transferIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.prefix : undefined;
  const csp = { nonce: 'transfer-icon-nonce' };
  const defaults = { dataSource: transferIconRecords, render: (row: typeof transferIconRecords[number]) => row.title,
    locale: transferIconLocale };
  let iconPrefix = $state('glyph');
  let targets = $state<TransferKey[]>(['t']);
  let oneway = $state<TransferKey[]>(['t', 'z']);
  let requests = $state<string[]>([]);

  /** Records the proposed move keys and target order before rendering the accepted result. */
  function acceptMove(keys: TransferKey[], direction: TransferDirection, moved: TransferKey[]) {
    requests.push(JSON.stringify([direction, moved, keys]));
    targets = keys;
  }

  /** Records the same request for the independent one-way list. */
  function acceptRemoval(keys: TransferKey[], direction: TransferDirection, moved: TransferKey[]) {
    requests.push(JSON.stringify([direction, moved, keys]));
    oneway = keys;
  }
</script>

{#snippet authoredMenu()}<span data-own-icon="menu" class="own-menu">+</span>{/snippet}
{#snippet authoredMark()}<span data-own-icon="action" class={`${iconPrefix} own-action`}>+</span>{/snippet}
{#snippet authoredAction(info: TransferActionInfo)}
  <Button size="small" type="primary" icon={authoredMark} disabled={info.disabled}
    onClick={info.onClick}>Authored action</Button>
{/snippet}

{#snippet scope(name: string)}
  <section id={`transfer-icons-${name}`}>
    <Transfer {...defaults} prefixCls={name === 'outside' ? undefined : prefixCls} />
  </section>
{/snippet}

<main id="transfer-icon-prefix-fixture" data-transfer-icon-prefix-value={iconPrefix}>
  <input id="transfer-icon-prefix-value" aria-label="Transfer icon prefix" value={iconPrefix}
    oninput={event => { iconPrefix = event.currentTarget.value; }} />
  <output id="transfer-icon-requests">{requests.join('|')}</output>
  <ConfigProvider theme={transferIconTheme} locale={enUS} {csp}>
    {@render scope('outside')}
    <ConfigProvider prefixCls={profile.rootPrefix} direction={profile.direction} iconPrefixCls={iconPrefix}>
      <section id="transfer-icons-main">
        <Transfer {...defaults} {prefixCls} showSearch targetKeys={targets}
          actions={['Move records', 'Return records']} onChange={acceptMove} />
      </section>
      <section id="transfer-icons-oneway">
        <Transfer {...defaults} {prefixCls} oneWay targetKeys={oneway} onChange={acceptRemoval} />
      </section>
      <ConfigProvider iconPrefixCls="">{@render scope('inherit')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="local">{@render scope('local')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="anticon">{@render scope('reset')}</ConfigProvider>
      <section id="transfer-icons-authored">
        <Transfer {...defaults} {prefixCls} selectedKeys={['a']}
          selectionsIcon={authoredMenu} actions={[authoredAction]} />
      </section>
    </ConfigProvider>
  </ConfigProvider>
</main>
