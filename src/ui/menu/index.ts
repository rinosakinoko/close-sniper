import { MenuIcon } from "./icon.js";
import { createActionMenu, type ActionDef } from "./action.js";

/**
 * @param onTapIcon アイコンがタップされたときに呼ばれる処理。現在OpenかCloseかをboolで渡されるのでそれに応じた処理を記述すること。
 * @param onOpen
 * @param onClose
 */
export type MenuOptions = {
  root: ShadowRoot;
  actions: ActionDef[];
  onTapIcon: (isOpen: boolean) => void;
  onDragStart: () => void;
};

export class MenuManager {
  private readonly actionMenu;
  private readonly icon;
  private opening = false; // 連打による二重Openを防ぐためのフラグ

  constructor(opts: MenuOptions) {
    this.actionMenu = createActionMenu({
      root: opts.root,
      actions: opts.actions,
    });
    this.icon = new MenuIcon({
      root: opts.root,
      // void は 関数の返り値を無視して強制的にundefinedにする演算子
      onTap: () => opts.onTapIcon(this.actionMenu.isOpen()),
      onDragStart: () => opts.onDragStart(),
      onResize: () => this.syncMenu(),
    });
  }

  open = () => {
    if (this.actionMenu.isOpen() || this.opening) return;
    this.opening = true;

    this.syncMenu(); // アイコンの位置が変わっている可能性があるので、開く前に位置を同期しておく
    this.actionMenu.setOpen(true);
    this.icon.setOpen(true);

    this.opening = false;
  };

  close = () => {
    if (!this.actionMenu.isOpen()) return;
    this.actionMenu.setOpen(false);
    this.icon.setOpen(false);
  };

  isOpen = () => this.actionMenu.isOpen();

  setVisible = (visible: boolean) => {
    this.icon.setVisible(visible);
    this.actionMenu.setOpen(false); // アイコンの非表示切り替え時は問答無用で閉じる
  };

  destroy = () => {
    this.icon.destroy();
    this.actionMenu.destroy();
  };

  private syncMenu() {
    const r = this.icon.getCenter();
    const iconX = r.x;
    const iconY = r.y;
    this.actionMenu.setCenter(iconX, iconY);
    this.actionMenu.updateActionMenuDirection(
      (Math.atan2(innerHeight / 2 - iconY, innerWidth / 2 - iconX) * 180) /
        Math.PI,
    );
    this.actionMenu.updateActionMenuSpreadType(
      iconY < 120 || iconY > innerHeight - 120 ? "corner" : "side",
    );
  }
}
