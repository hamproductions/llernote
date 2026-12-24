import type { KeyboardEvent } from 'react';
import { css, cx } from 'styled-system/css';

export const focusRing = css({
  _focusVisible: {
    outline: '2px solid',
    outlineOffset: '1px',
    outlineColor: 'accent.default'
  }
});

const clickableStyle = cx(focusRing, css({ cursor: 'pointer' }));

export const clickable = (onClick: () => void, label?: string) => ({
  role: 'button' as const,
  tabIndex: 0,
  className: clickableStyle,
  'aria-label': label,
  onClick,
  onKeyDown: (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  }
});
