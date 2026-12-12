import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CloseButtonAria } from '../close-button-attributes';
import type { ButtonElementProps, ButtonType } from '../button/button.types';
import type { DrawerFocusableConfig, DrawerMask, DrawerMaskConfig } from '../drawer/drawer.types';
import type { DialogPanelRender } from '../dialog/dialog-panel.types';
import type { GridResponsive } from '../grid/grid.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { GetContainer, Locale, RenderEmptyContent } from '../types';

/** Content may contain scalars and Snippets in nested readonly arrays. */
export type ModalContent = Exclude<RenderEmptyContent, undefined>;
export type ModalMask = DrawerMask;
export type ModalMaskConfig = DrawerMaskConfig;
export type ModalFocusableConfig = DrawerFocusableConfig;
export type ModalWidth = number | string | GridResponsive<number | string>;
export type ModalButtonProps = Omit<ButtonElementProps<string | undefined>, 'nativeElement'>;
export type ModalOkType = ButtonType | 'danger';

/** Complete set of Modal action labels in the Svelte locale dictionary. */
export type ModalLocale = Required<Pick<Locale, 'okText' | 'cancelText' | 'justOkText'>>;

export type ModalSemanticName =
  'root' | 'wrapper' | 'mask' | 'container' | 'close' | 'header' | 'title' | 'body' | 'footer';
export type ModalSemanticSlots<Value = string> = Partial<Record<ModalSemanticName, Value>>;

/** Map of classes or CSS-declarations and version with current props. */
export type ModalSemantic<Value = string> = ModalSemanticSlots<Value>
  | ((info: { props: ModalProps; }) => ModalSemanticSlots<Value> | undefined);

export type ModalPartAttributes<Node extends HTMLElement> =
  Omit<HTMLAttributes<Node>, 'children' | 'style'> & { style?: CSSStyle };

/** Attributes of the native shell. The state of modalities and lifecycle belongs to Modal. */
export type ModalWrapProps = Omit<ModalPartAttributes<HTMLDialogElement>,
  'inert' | 'aria-hidden' | 'aria-modal' | 'oncancel' | 'onclose'>;
export type ModalPartProps = ModalPartAttributes<HTMLDivElement>;

/** Registration and expansion DOM of the usual Modal and confirmations. */
export interface ModalSurfaceProps {
  rootClassName?: string;
  rootStyle?: CSSStyle;
  wrapClassName?: string;
  /** Inline CSS for the panel inside the native shell. */
  style?: CSSStyle;
  classNames?: ModalSemantic;
  /** Inline CSS for each semantic slot, as text or a CSS object. */
  styles?: ModalSemantic<CSSStyle>;
  wrapProps?: ModalWrapProps;
  bodyProps?: ModalPartProps;
  maskProps?: ModalPartProps;
  /** Receives the default container to wrap or replace it. */
  modalRender?: DialogPanelRender;
}

/** Configured footer buttons with the same actions as with standard drawing. */
export interface ModalFooterButtons {
  OkBtn: Snippet;
  CancelBtn: Snippet;
}

/** The footer can use the built-in group or place buttons individually. */
export type ModalFooter = Snippet<[defaultFooter: Snippet, buttons: ModalFooterButtons]>;

export interface ModalFooterRenderer {
  /** Вычисляет футер из исходной группы и отдельных кнопок с действиями текущего окна. */
  render: (defaultFooter: Snippet, buttons: ModalFooterButtons) => RenderEmptyContent;
}

/** Close button settings. Callbacks come from local closable. */
export interface ModalClosableConfig extends CloseButtonAria {
  closeIcon?: ModalContent;
  disabled?: boolean;
  /** The usual Modal causes a colback after onOk or onCancel. */
  onClose?: () => void;
  /** Is called after closing the window in front of its afterClose. */
  afterClose?: () => void;
}

export type ModalClosable = boolean | ModalClosableConfig;

/** Page coordinates to start scaling the panel. */
export interface ModalMousePosition {
  x: number;
  y: number;
}

/** Inherited settings of Modal and contextual confirmations from ConfigProvider. */
export interface ModalConfig {
  mask?: ModalMask;
  focusable?: ModalFocusableConfig;
  centered?: boolean;
  closable?: ModalClosable;
  closeIcon?: ModalContent;
  okButtonProps?: ModalButtonProps;
  cancelButtonProps?: ModalButtonProps;
  infoIcon?: ModalContent;
  successIcon?: ModalContent;
  errorIcon?: ModalContent;
  warningIcon?: ModalContent;
  class?: string;
  style?: CSSStyle;
  classNames?: ModalSemantic;
  styles?: ModalSemantic<CSSStyle>;
}

/** Native dialog with bindable visibility and customizable content. */
export interface ModalProps extends ModalSurfaceProps {
  /** Local prefix Modal and parts; an empty line inherits ConfigProvider. */
  prefixCls?: string;
  /** Maintenances bind:open. */
  open?: boolean;
  /** Optional title used for the accessible name. Zero remains visible. */
  title?: ModalContent;
  /** Content inside the body, including authored Snippets and arrays. */
  children?: ModalContent;
  /** The non-empty explicit name overlaps the automatically linked title. */
  'aria-label'?: string;
  /** Explicit id overlaps the automatically linked title. */
  'aria-labelledby'?: string;
  /** Undefined selects the default actions. Custom renderers receive the group and buttons. */
  footer?: ModalFooter | ModalFooterRenderer | Exclude<ModalContent, Snippet>;
  /** Pixels, CSS-length or breakpoint Grid values. @defaultValue 520 */
  width?: ModalWidth;
  /** Panel Height in pixels or CSS-Length. */
  height?: number | string;
  /** False places the panel from above, true centers. Inherited from ConfigProvider.modal. */
  centered?: boolean;
  /** Numerical layer of dialogue and base for nested popup. */
  zIndex?: number;
  /** @defaultValue true */
  closable?: ModalClosable;
  /** Null and false hide the button if the closable is not explicitly turned on. */
  closeIcon?: ModalContent;
  /** @defaultValue true */
  keyboard?: boolean;
  /** Manages the visible mask, its blurring and closing on the background. */
  mask?: ModalMask;
  focusable?: ModalFocusableConfig;
  /** Block the scrolling page while the dialog is open. @defaultValue true */
  scrollLock?: boolean;
  /** @defaultValue false */
  confirmLoading?: boolean;
  /** Shows Skeleton bodies and hides footer. */
  loading?: boolean;
  /** Specifies the preliminary installation. Without both parameters, lifecycle it is included. */
  forceRender?: boolean;
  /** Removes content after closing. At forceRender = true the content is stored. */
  destroyOnHidden?: boolean;
  /** Name CSS-transition panel. An empty line disables panel movement. */
  transitionName?: string;
  /** Name of independent CSS-transition of the mask. An empty string disables the movement of the mask. */
  maskTransitionName?: string;
  /** Null and undefined use the position of a recent click. */
  mousePosition?: ModalMousePosition | null;
  okText?: ModalContent;
  cancelText?: ModalContent;
  /** @defaultValue 'primary' */
  okType?: ModalOkType;
  okButtonProps?: ModalButtonProps;
  cancelButtonProps?: ModalButtonProps;
  onOk?: () => void;
  onCancel?: () => void;
  /** Called after closure, before afterOpenChange(false). */
  afterClose?: () => void;
  /** Is called after completing the transition to an open or closed panel. */
  afterOpenChange?: (open: boolean) => void;
  /**
   * Undefined inherits ConfigProvider; false leaves DOM in place. Global getter is called out
   * without triggering.
   */
  getContainer?: GetContainer;
  /** Bind:panelRef receives native dialog for the life of the panel. */
  panelRef?: HTMLDialogElement;
  class?: string;
}
