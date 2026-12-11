// Хранит браузерные настройки отдельных корней статических вызовов.
import type { Snippet } from 'svelte';
import type { ModalStaticConfig } from '../modal/modal-confirm.types';
import type { RenderEmptyContent, ThemeConfig } from '../types';

/** Поддерживает вложенные результаты и обёртки, которым передаётся исходный Snippet. */
export type GlobalHolderRenderResult = Exclude<RenderEmptyContent, readonly RenderEmptyContent[]>
  | { wrap: Snippet<[content: Snippet]>; }
  | readonly GlobalHolderRenderResult[];

export interface GlobalHolderRenderer {
  /** Получает исходное содержимое и снимок настроек статического Modal на этот рендер. */
  render: (content: Snippet, config: Readonly<ModalStaticConfig>) => GlobalHolderRenderResult;
}

export interface GlobalConfigProps {
  prefixCls?: string;
  iconPrefixCls?: string;
  theme?: ThemeConfig;
  /** Оборачивает или заменяет содержимое отдельного корня статического вызова. */
  holderRender?: Snippet<[content: Snippet]> | GlobalHolderRenderer;
}

let config: Readonly<GlobalConfigProps> = {};

/** Applies changes to future renders without mutating server context. */
export function configureGlobal(options: GlobalConfigProps) {
  if (typeof document === 'undefined') {
    return;
  }

  config = {
    prefixCls: options.prefixCls ?? config.prefixCls,
    iconPrefixCls: options.iconPrefixCls ?? config.iconPrefixCls,
    theme: options.theme ?? config.theme,
    holderRender: 'holderRender' in options ? options.holderRender : config.holderRender
  };
}

/** Reads configuration when the deferred render occurs. */
export function readGlobalConfig() {
  return config;
}
