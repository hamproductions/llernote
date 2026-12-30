import { styled } from 'styled-system/jsx';

export const CardButton = styled('button', {
  base: {
    cursor: 'pointer',
    display: 'block',
    w: 'full',
    minW: '0',
    color: 'inherit',
    textAlign: 'left',
    _after: {
      inset: '0',
      position: 'absolute',
      borderRadius: 'l2',
      content: '""'
    },
    _focusVisible: {
      outline: 'none',
      _after: {
        outline: '2px solid',
        outlineOffset: '-2px',
        outlineColor: 'accent.default'
      }
    }
  }
});
