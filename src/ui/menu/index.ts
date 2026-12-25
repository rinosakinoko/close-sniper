import {
  createMenuIcon as createMenuIcon,
  type MenuIcon as MenuIcon,
} from "./icon.js";
import { createActionMenu, type ActionDef, type ActionMenu } from "./action.js";

export type MenuOptions = {
  root: ShadowRoot;
  actions: ActionDef[];

  // throw erroはしないで。
  /** メニューを開く前に呼ばれる関数。返り値がtrueならメニュー開くけど、falseなら開かん */
  beforeOpen?: () => boolean | Promise<boolean>;
  onOpen?: () => void;
  onClose?: () => void;
};

/**
 * menuのインターフェース
 * tryOpen(): メニューのオープンを試みる。beforeOpenがfalseの場合、すでに開いている場合は何もしない。
 */
export type Menu = {
  tryOpen(): Promise<void>;
  close(): void;
  isOpen(): boolean;
  setVisible(visible: boolean): void;
  destroy(): void;
};

export function createMenu(opts: MenuOptions): Menu {
  const menu = createActionMenu({
    root: opts.root,
    actions: opts.actions,
  });

  let opening = false; // 連打で2重に開かないようにするためのフラグ
  const openMenu = async () => {
    if (menu.isOpen() || opening) return;
    opening = true;
    try {
      const canOpen = (await opts.beforeOpen?.()) ?? true;
      if (!canOpen) return;
      syncMenu(icon, menu); // アイコンの位置が変わっている可能性があるので、開く前に位置を同期しておく
      menu.setOpen(true);
      opts.onOpen?.();
    } finally {
      opening = false;
    }
  };

  const closeMenu = () => {
    if (!menu.isOpen()) return;
    menu.setOpen(false);
    opts.onClose?.();
  };

  const icon = createMenuIcon({
    root: opts.root,
    // void は 関数の返り値を無視して強制的にundefinedにする演算子
    onTap: () => (menu.isOpen() ? closeMenu() : void openMenu()),
    onMoveStart: () => {
      if (menu.isOpen()) {
        closeMenu();
      }
    },
  });

  syncMenu(icon, menu);

  return {
    tryOpen: openMenu,
    close: closeMenu,
    isOpen: () => menu.isOpen(),
    setVisible(visible) {
      icon.setVisible(visible);
      menu.setOpen(false); // アイコンの非表示切り替え時は問答無用で閉じる
    },
    destroy() {
      icon.destroy();
      menu.destroy();
    },
  };
}

function syncMenu(icon: MenuIcon, menu: ActionMenu) {
  const r = icon.getCenter();
  const iconX = r.x;
  const iconY = r.y;
  menu.setCenter(iconX, iconY);
  menu.updateActionMenuDirection(
    (Math.atan2(innerHeight / 2 - iconY, innerWidth / 2 - iconX) * 180) /
      Math.PI,
  );
  menu.updateActionMenuSpreadType(
    iconY < 120 || iconY > innerHeight - 120 ? "corner" : "side",
  );
}
