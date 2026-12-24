import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { isEnter } from '../keyboard';

const pressEnter = (init: KeyboardEventInit) => {
  const submit = vi.fn();
  render(<input onKeyDown={(event) => isEnter(event) && submit()} />);
  const input = screen.getByRole('textbox');
  fireEvent(input, createEvent.keyDown(input, { key: 'Enter', ...init }));
  return submit;
};

describe('isEnter', () => {
  it('accepts a plain Enter', () => {
    expect(pressEnter({ keyCode: 13 })).toHaveBeenCalledOnce();
  });

  it('ignores the Enter that confirms Japanese input', () => {
    expect(pressEnter({ keyCode: 13, isComposing: true })).not.toHaveBeenCalled();
  });

  it('ignores the confirming Enter in Safari, which only reports key code 229', () => {
    expect(pressEnter({ keyCode: 229 })).not.toHaveBeenCalled();
  });
});
