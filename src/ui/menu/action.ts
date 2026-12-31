import { MENU_ICON_SIZE } from "./config.js";
import actionCss from "./action.css";
import { addStyles } from "../index.js";

/**
 * @property content: ボタンの中身（文字列でもNodeでも可）
 * @property ariaLabel: アクセシビリティのためのラベル
 */
export type ActionDef = {
  ariaLabel: string;
  content: () => Node | string;
  className: string;
  onClick: () => void;
};

export type ActionMenuOptions = {
  root: ShadowRoot;
  actions: ActionDef[];
  /** アクションの後に行う処理があればここに */
  onAction?: () => void;
};

export type SpreadType = "corner" | "side";

export type ActionMenu = {
  setOpen(open: boolean): void;
  isOpen(): boolean;
  setCenter(x: number, y: number): void;
  /** 0 = 右、90 = 下、180 = 左、-90 = 上 */
  updateActionMenuDirection(angleDeg: number): void;
  updateActionMenuSpreadType(type: SpreadType): void;
  destroy(): void;
};

// 扇の開き具合（両端のボタン同士の角度、度）
const SPREAD_DEG: Record<SpreadType, number> = {
  corner: 105,
  side: 130,
};

// アイコンサイズの「半径」 + アクションボタンの半径 + すき間 より大きくする
const ACTION_BTN_SIZE = 48;
const FIRE_BTN_RATIO = 1.5; // FIREボタンは他のボタンより大きくする
const FAN_RADIUS =
  MENU_ICON_SIZE / 2 + (ACTION_BTN_SIZE * FIRE_BTN_RATIO) / 2 + 4;

const CNS = {
  actionMenu: "action-menu",
  open: "open",
  actionBtn: "action-btn",
  actionBtnInner: "action-btn-inner",
} as const;

export function createActionMenu(opts: ActionMenuOptions): ActionMenu {
  const removeStyles = addStyles(opts.root, actionCss);

  const actionMenu = document.createElement("div");
  actionMenu.className = CNS.actionMenu;
  actionMenu.style.setProperty("--fan-radius", `${FAN_RADIUS}px`);
  opts.root.appendChild(actionMenu);

  const actionBtns = opts.actions.map((action) =>
    createActionBtn({
      root: actionMenu,
      ...action,
      onClick: () => {
        action.onClick();
        opts.onAction?.();
      },
    }),
  );

  let direction = 180;
  let spread: SpreadType = "side";

  const simplifyAngle = (angle: number) => {
    while (angle < 0) {
      angle += 360;
    }
    while (angle >= 360) {
      angle -= 360;
    }
    return angle;
  };
  const angleToQuadrant = (angle: number): 1 | 2 | 3 | 4 => {
    const simplified = simplifyAngle(angle);
    if (simplified >= 0 && simplified < 90) {
      return 1;
    }
    if (simplified >= 90 && simplified < 180) {
      return 2;
    }
    if (simplified >= 180 && simplified < 270) {
      return 3;
    }
    return 4;
  };

  const deriveSimpleDirection = (directionQuadrant: 1 | 2 | 3 | 4): number => {
    // directionQuadrant は今いる象限じゃなくて、「向いている象限」だから注意ね
    if (spread === "corner") {
      switch (directionQuadrant) {
        case 1:
          return 45;
        case 2:
          return 135;
        case 3:
          return 225;
        case 4:
          return 315;
      }
    } else {
      switch (directionQuadrant) {
        case 1:
          return 0;
        case 2:
          return 180;
        case 3:
          return 180;
        case 4:
          return 0;
      }
    }
  };

  /** 向きと開き具合から、各ボタンの角度を計算して反映する */
  const layout = () => {
    const n = actionBtns.length;
    const total = SPREAD_DEG[spread];

    const d = deriveSimpleDirection(angleToQuadrant(direction));
    /** メニューが右に配置された場合に上下ひっくり返すためのフラグ
     *
     * 計算上、左右の端と四隅の6か所すべてで、prevがnextより上に来るようにしたいので。このファイルでprev/nextの話を書くと責任もれてるけどまあ。。。
     */
    const onRight = d > 90 && d < 270;
    actionBtns.forEach((btn, i) => {
      // n=3 なら -1, 0, 1 → 中央のボタンが direction を向く
      const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      btn.updateAngle(d + ((onRight ? -t : t) * total) / 2);
    });
  };
  layout();

  return {
    setOpen(open) {
      actionMenu.classList.toggle(CNS.open, open);
    },
    isOpen() {
      return actionMenu.classList.contains(CNS.open);
    },
    setCenter(x, y) {
      // actionMenu本体は高さと幅が0なので、x、yを直接入れてもちゃんと中心が揃う。
      actionMenu.style.left = `${x}px`;
      actionMenu.style.top = `${y}px`;
    },
    updateActionMenuDirection(angleDeg) {
      direction = simplifyAngle(angleDeg);
      layout();
    },
    updateActionMenuSpreadType(type) {
      spread = type;
      layout();
    },
    destroy() {
      actionBtns.forEach((btn) => btn.destroy());
      actionMenu.remove();
      removeStyles();
    },
  };
}

type ActionBtnOptions = ActionDef & { root: HTMLElement };

type ActionBtn = {
  updateAngle(angleDeg: number): void;
  destroy(): void;
};

function createActionBtn(opts: ActionBtnOptions): ActionBtn {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.classList.add(opts.className, CNS.actionBtn);
  btn.setAttribute("aria-label", opts.ariaLabel);
  btn.tabIndex = -1; // Tabでは止まらないようにする
  btn.addEventListener("mousedown", (e) => e.preventDefault()); // クリック時にフォーカスが当たらないようにする
  btn.style.setProperty("--action-btn-size", `${ACTION_BTN_SIZE}px`);
  btn.style.setProperty(
    "--fire-btn-size",
    `${ACTION_BTN_SIZE * FIRE_BTN_RATIO}px`,
  );
  btn.style.setProperty("--action-btn-angle", "0deg");

  const inner = document.createElement("span");
  inner.className = CNS.actionBtnInner;
  inner.append(opts.content());
  btn.appendChild(inner);

  btn.addEventListener("click", (e) => {
    e.stopPropagation(); // ページ側に反応させない
    opts.onClick();
  });
  btn.addEventListener("touchstart", () => {}, { passive: true }); // iOS Safariで:activeが効かない問題の対策 リスナーがないと:activeが効かないことがある。なんだとこのやろー

  opts.root.appendChild(btn);

  return {
    updateAngle(angleDeg) {
      btn.style.setProperty("--action-btn-angle", `${angleDeg}deg`);
    },
    destroy() {
      btn.remove();
    },
  };
}
