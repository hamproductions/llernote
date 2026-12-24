import type { ReactNode } from 'react';
import { Stack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Stack
      role="status"
      gap="3"
      alignItems="center"
      borderColor="border.default"
      borderRadius="l2"
      borderWidth="1px"
      py="10"
      px="4"
      textAlign="center"
      borderStyle="dashed"
    >
      <Text color="fg.muted">{children}</Text>
      {action}
    </Stack>
  );
}
