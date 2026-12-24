import { useTranslation } from 'react-i18next';
import { useToaster } from '~/context/ToasterContext';
import { removeAttendance, restoreAttendance } from '~/utils/attendance/storage';

const UNDO_DURATION = 8000;

export const useRemoveAttendance = () => {
  const { t } = useTranslation();
  const { toast } = useToaster();

  return (performanceId: string) => {
    const removed = removeAttendance(performanceId);
    if (!removed) return;
    toast({
      title: t('events.unmarked'),
      duration: UNDO_DURATION,
      action: { label: t('common.undo'), onClick: () => restoreAttendance(removed) }
    });
  };
};
