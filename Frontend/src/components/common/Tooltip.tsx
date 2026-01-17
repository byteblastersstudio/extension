import React, { useState, useCallback } from "react";
import { createPortal } from "react-dom";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

interface TooltipLayerProps {
  text: string;
  rect: DOMRect | null;
  placement: TooltipPlacement;
  visible: boolean;
  offset: number;
}

const TooltipLayer: React.FC<TooltipLayerProps> = ({
  text,
  rect,
  placement,
  visible,
  offset,
}) => {
  if (!visible || !rect || typeof document === "undefined") {
    return null;
  }

  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  let top = centerY;
  let left = centerX;
  let transform = "translate(-50%, -100%)";

  switch (placement) {
    case "left":
      left = rect.left - offset;
      top = centerY;
      transform = "translate(-100%, -50%)";
      break;
    case "right":
      left = rect.right + offset;
      top = centerY;
      transform = "translate(0, -50%)";
      break;
    case "bottom":
      top = rect.bottom + offset;
      left = centerX;
      transform = "translate(-50%, 0)";
      break;
    default:
      top = rect.top - offset;
      left = centerX;
      transform = "translate(-50%, -100%)";
      break;
  }

  const tooltip = (
    <div
      className={`tb-tooltip tb-tooltip--${placement}`}
      style={{ top, left, transform }}
      role="tooltip"
    >
      <span className="tb-tooltip__text">{text}</span>
      <span className="tb-tooltip__arrow" aria-hidden="true" />
    </div>
  );

  return createPortal(tooltip, document.body);
};

const composeHandlers = <E extends React.SyntheticEvent>(
  userHandler: ((event: E) => void) | undefined,
  tooltipHandler: (event: E) => void
) => {
  return (event: E) => {
    userHandler?.(event);
    if (!event.defaultPrevented) {
      tooltipHandler(event);
    }
  };
};

export interface TooltipProps {
  text: string;
  placement?: TooltipPlacement;
  offset?: number;
  children: React.ReactElement;
}

export const Tooltip: React.FC<TooltipProps> = ({
  text,
  placement = "top",
  offset = 12,
  children,
}) => {
  const [layerState, setLayerState] = useState<{
    rect: DOMRect | null;
    visible: boolean;
  }>({ rect: null, visible: false });

  const show = useCallback(
    (event: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      setLayerState({ rect, visible: true });
    },
    []
  );

  const hide = useCallback(() => {
    setLayerState((prev) => ({ ...prev, visible: false }));
  }, []);

  const triggerProps = {
    onMouseEnter: composeHandlers(children.props.onMouseEnter, show),
    onFocus: composeHandlers(children.props.onFocus, show),
    onMouseLeave: composeHandlers(children.props.onMouseLeave, hide),
    onBlur: composeHandlers(children.props.onBlur, hide),
  };

  return (
    <>
      {React.cloneElement(children, triggerProps)}
      <TooltipLayer
        text={text}
        rect={layerState.rect}
        placement={placement}
        visible={layerState.visible}
        offset={offset}
      />
    </>
  );
};

const tooltipStyles = `
  .tb-tooltip {
    position: fixed;
    z-index: 9999;
    background: #1a2d47;
    color: #ffffff;
    padding: 6px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-family: "Sofia Pro", sans-serif;
    font-weight: 600;
    line-height: 1.2;
    pointer-events: none;
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
    animation: tb-tooltip-fade 0.15s ease forwards;
  }

  .tb-tooltip__arrow {
    position: absolute;
    width: 0;
    height: 0;
    border-style: solid;
  }

  .tb-tooltip--left .tb-tooltip__arrow {
    top: 50%;
    right: -6px;
    transform: translateY(-50%);
    border-width: 6px 0 6px 6px;
    border-color: transparent transparent transparent #1a2d47;
  }

  .tb-tooltip--right .tb-tooltip__arrow {
    top: 50%;
    left: -6px;
    transform: translateY(-50%);
    border-width: 6px 6px 6px 0;
    border-color: transparent #1a2d47 transparent transparent;
  }

  .tb-tooltip--top .tb-tooltip__arrow {
    bottom: -6px;
    left: 50%;
    transform: translateX(-50%);
    border-width: 6px 6px 0 6px;
    border-color: #1a2d47 transparent transparent transparent;
  }

  .tb-tooltip--bottom .tb-tooltip__arrow {
    top: -6px;
    left: 50%;
    transform: translateX(-50%);
    border-width: 0 6px 6px 6px;
    border-color: transparent transparent #1a2d47 transparent;
  }

  @keyframes tb-tooltip-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
`;

if (typeof document !== "undefined") {
  const STYLE_TAG_ID = "tb-tooltip-styles";
  if (!document.getElementById(STYLE_TAG_ID)) {
    const styleTag = document.createElement("style");
    styleTag.id = STYLE_TAG_ID;
    styleTag.textContent = tooltipStyles;
    document.head.appendChild(styleTag);
  }
}
