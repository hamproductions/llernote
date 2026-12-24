import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { clickable } from '../clickable';

describe('clickable', () => {
  it.each(['{Enter}', ' '])('leaves %s to a focused button inside the card', async (key) => {
    const openCard = vi.fn();
    const mark = vi.fn();
    render(
      <div {...clickable(openCard, 'card')}>
        <button
          onClick={(event) => {
            event.stopPropagation();
            mark();
          }}
        >
          mark
        </button>
      </div>
    );

    screen.getByRole('button', { name: 'mark' }).focus();
    await userEvent.keyboard(key);
    expect(mark).toHaveBeenCalledTimes(1);
    expect(openCard).not.toHaveBeenCalled();

    screen.getByRole('button', { name: 'card' }).focus();
    await userEvent.keyboard(key);
    expect(openCard).toHaveBeenCalledTimes(1);
  });
});
