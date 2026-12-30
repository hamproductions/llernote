import { useTranslation } from 'react-i18next';
import { FaXmark } from 'react-icons/fa6';
import { styled } from 'styled-system/jsx';

export function ClearPickButton({ label, onClear }: { label: string; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <styled.button
      type="button"
      aria-label={`${label}: ${t('common.clear')}`}
      title={t('common.clear')}
      onClick={(event) => {
        event.stopPropagation();
        onClear();
      }}
      cursor="pointer"
      zIndex="2"
      position="absolute"
      top="1"
      right="1"
      borderRadius="full"
      p="1.5"
      color="white"
      bgColor="black.a9"
      _hover={{ bgColor: 'black.a11' }}
    >
      <FaXmark size={12} />
    </styled.button>
  );
}
