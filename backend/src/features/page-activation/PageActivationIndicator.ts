const STYLE_ID = "trailblazer-page-activation-style";
const GLOW_ID = "trailblazer-glow-border";
const OVERLAY_ID = "trailblazer-page-overlay";
const BANNER_ID = "trailblazer-page-banner";
const DEFAULT_DURATION_MS = 4000;

export type PageActivationVariant = "glow" | "overlay" | "banner" | "all";

export interface PageActivationOptions {
  variant?: PageActivationVariant;
  durationMs?: number;
  message?: string;
}

/**
 * Handles rendering a short-lived visual indicator on top of the active webpage
 * so users know the extension is currently focused on their tab.
 */
export class PageActivationIndicator {
  private styleEl: HTMLStyleElement | null = null;
  private glowEl: HTMLDivElement | null = null;
  private overlayEl: HTMLDivElement | null = null;
  private bannerEl: HTMLDivElement | null = null;
  private hideTimer: number | null = null;

  show(options: PageActivationOptions = {}): void {
    if (typeof document === "undefined") return;

    const execute = () => {
      this.ensureStyles();

      const selectedVariant = options.variant ?? "all";
      const variants =
        selectedVariant === "all"
          ? ["glow", "overlay", "banner"]
          : [selectedVariant];

      if (variants.includes("glow")) this.attachGlow();
      if (variants.includes("overlay")) this.attachOverlay();
      if (variants.includes("banner")) this.attachBanner(options.message);

      const requestedDuration = options.durationMs ?? DEFAULT_DURATION_MS;
      const normalizedDuration =
        typeof requestedDuration === "string"
          ? Number.parseFloat(requestedDuration)
          : requestedDuration;
      const duration = Number.isFinite(normalizedDuration)
        ? normalizedDuration
        : DEFAULT_DURATION_MS;

      if (duration <= 0) {
        this.hide();
      } else {
        if (this.hideTimer !== null) {
          clearTimeout(this.hideTimer);
        }
        this.hideTimer = window.setTimeout(() => this.hide(), duration);
      }
    };

    if (
      document.readyState === "complete" ||
      document.readyState === "interactive"
    ) {
      execute();
    } else {
      document.addEventListener("DOMContentLoaded", execute, { once: true });
    }
  }

  hide(): void {
    [this.glowEl, this.overlayEl, this.bannerEl].forEach((el) => el?.remove());
    this.glowEl = this.overlayEl = this.bannerEl = null;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  private ensureStyles(): void {
    if (this.styleEl || typeof document === "undefined") return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
@keyframes trailblazerGlowPulse {
  0% { box-shadow: inset 0 0 0 0 rgba(238,138,118,0.85); }
  50% { box-shadow: inset 0 0 25px 8px rgba(243,177,110,0.9); }
  100% { box-shadow: inset 0 0 0 0 rgba(238,138,118,0.85); }
}
@keyframes trailblazerFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes trailblazerBannerSlide {
  from { opacity: 0; transform: translate(-50%, -20px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
#${GLOW_ID} {
  position: fixed;
  inset: 0;
  border-radius: 0;
  border: 2px solid rgba(243,177,110,0.9);
  background: transparent;
  box-shadow: inset 0 0 10px rgba(238,138,118,0.6);
  box-sizing: border-box;
  pointer-events: none;
  z-index: 2147483646;
  animation: trailblazerGlowPulse 1.6s ease-in-out infinite;
}
#${OVERLAY_ID} {
  position: fixed;
  inset: 0;
  background: rgba(5,28,54,0.35);
  backdrop-filter: blur(1px);
  pointer-events: none;
  z-index: 2147483645;
  animation: trailblazerFadeIn 0.25s ease forwards;
}
#${BANNER_ID} {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translate(-50%, 0);
  padding: 0px;
  border-radius: 999px;
  background: #051c36;
  color: #fffaf2;
  font-size: 14px;
  font-weight: 600;
  font-family: "Sofia Pro","Poppins",system-ui,-apple-system,sans-serif;
  box-shadow: 0 12px 35px rgba(5,28,54,0.35);
  display: flex;
  align-items: center;
//   gap: 8px;
  pointer-events: none;
  z-index: 2147483647;
  animation: trailblazerBannerSlide 0.3s ease forwards;
}
#${BANNER_ID}::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fcb045;
  box-shadow: 0 0 8px rgba(252,176,69,0.8);
}
@media (prefers-reduced-motion: reduce) {
  #${GLOW_ID},
  #${OVERLAY_ID},
  #${BANNER_ID} {
    animation: none;
  }
}`;

    (document.head ?? document.documentElement).appendChild(style);
    this.styleEl = style;
  }

  private attachGlow(): void {
    this.glowEl?.remove();
    const node = document.createElement("div");
    node.id = GLOW_ID;
    document.body.appendChild(node);
    this.glowEl = node;
  }

  private attachOverlay(): void {
    this.overlayEl?.remove();
    const node = document.createElement("div");
    node.id = OVERLAY_ID;
    document.body.appendChild(node);
    this.overlayEl = node;
  }

  private attachBanner(message?: string): void {
    this.bannerEl?.remove();
    const node = document.createElement("div");
    node.id = BANNER_ID;
    document.body.appendChild(node);
    this.bannerEl = node;
  }
}