import { Center } from 'styled-system/jsx';
import { Pagination } from '~/components/ui/pagination';
import { useColumnCount } from '~/hooks/useColumnCount';

export function ListPagination({
  count,
  page,
  pageSize,
  onPageChange
}: {
  count: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const columns = useColumnCount();
  if (count <= pageSize) return null;
  return (
    <Center>
      <Pagination
        count={count}
        pageSize={pageSize}
        siblingCount={columns === 1 ? 0 : 1}
        onPageChange={(details) => {
          onPageChange(details.page);
          window.scrollTo({ top: 0 });
        }}
        gap={{ base: '1', sm: '2' }}
        page={page}
        css={{ '& button': { minW: { base: '8', sm: '10' }, px: { base: '2', sm: '4' } } }}
      />
    </Center>
  );
}
