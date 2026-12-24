import type { KeyboardEvent } from 'react';

const IME_KEY_CODE = 229;

export const isComposing = ({ nativeEvent }: KeyboardEvent) =>
  nativeEvent.isComposing || nativeEvent.keyCode === IME_KEY_CODE;

export const isEnter = (event: KeyboardEvent) => event.key === 'Enter' && !isComposing(event);
