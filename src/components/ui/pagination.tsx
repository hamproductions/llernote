'use client';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';
import { IconButton } from './icon-button';
import * as StyledPagination from './styled/pagination';

export type PaginationProps = StyledPagination.RootProps;

export const Pagination = forwardRef<HTMLElement, PaginationProps>((props, ref) => {
  const { t } = useTranslation();
  return (
    <StyledPagination.Root
      ref={ref}
      translations={{
        rootLabel: t('common.pagination'),
        prevTriggerLabel: t('common.previous'),
        nextTriggerLabel: t('common.next'),
        itemLabel: ({ page, totalPages }) => t('common.page_of', { page, total: totalPages })
      }}
      {...props}
    >
      <StyledPagination.PrevTrigger asChild>
        <IconButton variant="ghost" aria-label={t('common.previous')}>
          <ChevronLeftIcon />
        </IconButton>
      </StyledPagination.PrevTrigger>
      <StyledPagination.Context>
        {(pagination) =>
          pagination.pages.map((page, index) =>
            page.type === 'page' ? (
              <StyledPagination.Item key={index} {...page} asChild>
                <Button variant="outline">{page.value}</Button>
              </StyledPagination.Item>
            ) : (
              <StyledPagination.Ellipsis key={index} index={index}>
                &#8230;
              </StyledPagination.Ellipsis>
            )
          )
        }
      </StyledPagination.Context>
      <StyledPagination.NextTrigger asChild>
        <IconButton variant="ghost" aria-label={t('common.next')}>
          <ChevronRightIcon />
        </IconButton>
      </StyledPagination.NextTrigger>
    </StyledPagination.Root>
  );
});

Pagination.displayName = 'Pagination';

function ChevronLeftIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="m15 18l-6-6l6-6"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="m9 18l6-6l-6-6"
      />
    </svg>
  );
}
