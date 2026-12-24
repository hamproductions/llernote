import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import '~/i18n';
import { attendanceStore, setAttendance } from '~/utils/attendance/storage';
import { AttendanceMemo } from '../AttendanceMemo';

describe('AttendanceMemo', () => {
  beforeEach(() => {
    attendanceStore.set({});
    setAttendance('1', 'attended');
  });

  it('keeps a memo that is still being typed when the dialog closes', async () => {
    const { unmount } = render(<AttendanceMemo performanceId="1" />);
    await userEvent.type(screen.getByRole('textbox'), 'seat A1');
    unmount();
    expect(attendanceStore.get()['1']?.memo).toBe('seat A1');
  });

  it('shows a memo that was restored after the field opened empty', () => {
    const { rerender } = render(<AttendanceMemo performanceId="1" />);
    rerender(<AttendanceMemo performanceId="1" memo="seat B2" />);
    expect(screen.getByRole('textbox')).toHaveProperty('value', 'seat B2');
  });
});
