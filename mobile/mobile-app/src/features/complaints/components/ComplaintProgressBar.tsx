import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Check } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import type { Complaint } from '../types';

const STAGES = ['Raised', 'Assigned', 'In progress', 'Resolved'] as const;

/** Which of the four stages (0-3) a ticket is in, or -1 for a ticket that was rejected / cancelled. */
export const getComplaintStage = (status?: string): number => {
  switch (status) {
    case 'Rejected':
    case 'Cancelled':
      return -1;
    case 'Waiting For Acceptance':
    case 'Assigned':
    case 'Accepted':
      return 1;
    case 'In Progress':
    case 'On Hold':
    case 'Escalated':
    case 'Reopened':
      return 2;
    case 'Work Completed':
    case 'Waiting For Resident Confirmation':
    case 'Completed':
    case 'Closed':
      return 3;
    case 'Submitted':
    case 'Open':
    case 'Waiting For Assignment':
    default:
      return 0;
  }
};

const formatEta = (iso?: string): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

interface Props {
  complaint: Pick<Complaint, 'status' | 'assignedTechnicianName'> & { expectedCompletionDate?: string };
  /** Compact (list card) hides the labels' extra text and the technician line. */
  compact?: boolean;
}

/** Raised -> Assigned -> In progress -> Resolved, with the technician and expected completion time. */
export const ComplaintProgressBar: React.FC<Props> = ({ complaint, compact = false }) => {
  const { t } = useTranslation();
  const stage = getComplaintStage(complaint.status);
  if (stage < 0) return null;

  const resolved = stage === 3;
  const eta = !resolved ? formatEta(complaint.expectedCompletionDate) : null;

  return (
    <View className="gap-1.5 my-1.5" accessibilityRole="progressbar" accessibilityLabel={t('ticket_stage', 'Ticket stage: {stage}', { stage: t(`ticket_stage_${stage}`, STAGES[stage]) })}>
      <View className="flex-row items-center">
        {STAGES.map((label, i) => {
          const done = i < stage || (resolved && i === 3);
          const current = i === stage && !resolved;
          return (
            <React.Fragment key={label}>
              <View
                className={`h-4 w-4 rounded-full items-center justify-center ${
                  done ? 'bg-status-success' : current ? 'bg-primary' : 'bg-muted'
                }`}
              >
                {done ? <Check size={10} color="#ffffff" /> : null}
              </View>
              {i < STAGES.length - 1 ? (
                <View className={`h-0.5 flex-1 ${i < stage ? 'bg-status-success' : 'bg-muted'}`} />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
      <View className="flex-row justify-between">
        {STAGES.map((label, i) => (
          <Text
            key={label}
            className={`text-[0.5625rem] ${i === stage ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
          >
            {label}
          </Text>
        ))}
      </View>
      {!compact && (complaint.assignedTechnicianName || eta) ? (
        <Text variant="muted" className="text-xs">
          {complaint.assignedTechnicianName ? `Technician: ${complaint.assignedTechnicianName}` : ''}
          {complaint.assignedTechnicianName && eta ? ' · ' : ''}
          {eta ? t('ticket_expected_by', 'Expected by {date}', { date: eta }) : ''}
        </Text>
      ) : null}
    </View>
  );
};

export default ComplaintProgressBar;
