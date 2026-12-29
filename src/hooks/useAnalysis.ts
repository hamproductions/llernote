import { useCallback } from 'react';
import { useAsyncData } from './useAsyncData';
import { loadAnalysis, type AnalysisResults } from '~/utils/setlistAnalysis';

export type { AnalysisResults };

export const useAnalysis = (catsKey: string): AnalysisResults | undefined => {
  const load = useCallback(() => loadAnalysis(catsKey.split(',').filter(Boolean)), [catsKey]);
  return useAsyncData(load);
};
