import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DetailStackProvider, useDetail } from '../DetailStack';

vi.mock('../DetailStackHost', () => ({
  default: ({
    item,
    onBack,
    onClose
  }: {
    item: { id: string };
    onBack?: () => void;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={item.id}>
      <button onClick={onClose}>close</button>
      {onBack && <button onClick={onBack}>back</button>}
    </div>
  )
}));

function Buttons() {
  const { openEvent, openSong } = useDetail();
  return (
    <>
      <button onClick={() => openEvent('830')}>event</button>
      <button onClick={() => openSong('12')}>song</button>
    </>
  );
}

const setup = () =>
  render(
    <DetailStackProvider>
      <Buttons />
    </DetailStackProvider>
  );
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const view = () => new URLSearchParams(window.location.search).get('view');

describe('DetailStackProvider', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      get: () => document.location
    });
    window.history.pushState(null, '', '/');
  });

  it('closes the opened event with the browser back button', async () => {
    setup();
    await click('event');
    expect(await screen.findByRole('dialog', { name: '830' })).toBeTruthy();
    expect(view()).toBe('event-830');
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(view()).toBeNull();
  });

  it('goes back one detail at a time and reopens with forward', async () => {
    setup();
    await click('event');
    await click('song');
    expect(await screen.findByRole('dialog', { name: '12' })).toBeTruthy();
    await click('back');
    expect(await screen.findByRole('dialog', { name: '830' })).toBeTruthy();
    act(() => window.history.forward());
    expect(await screen.findByRole('dialog', { name: '12' })).toBeTruthy();
  });

  it('returns to the page when a stack of details is closed', async () => {
    setup();
    await click('event');
    await click('song');
    await click('close');
    await waitFor(() => expect(view()).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes a shared link and everything opened from it', async () => {
    window.history.pushState(null, '', '/?view=event-830');
    setup();
    expect(await screen.findByRole('dialog', { name: '830' })).toBeTruthy();
    await click('song');
    await click('close');
    await waitFor(() => expect(view()).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
