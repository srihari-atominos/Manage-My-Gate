/**
 * Centralized semantic color tokens and styles for Status Tabs & Filter Pills.
 * Standardizes All, Active, Pending, Revoked, Expired, and related lifecycle statuses.
 */

export type StatusSemanticType =
  | 'all'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'default';

export interface StatusTabStyle {
  containerClass: string;
  textClass: string;
}

const STATUS_SEMANTIC_MAP: Record<string, StatusSemanticType> = {
  // All / Overview
  ALL: 'all',
  'ALL BOOKINGS': 'all',
  'ALL LOGS': 'all',
  'ALL STATEMENTS': 'all',
  'ALL PASSES': 'all',
  'ALL STATUSES': 'all',
  'ALL TYPES': 'all',

  // Active / Approved / Positive / Entry
  ACTIVE: 'success',
  CONFIRMED: 'success',
  APPROVED: 'success',
  CHECKED_IN: 'success',
  AVAILABLE: 'success',
  PAID: 'success',
  CREDIT: 'success',
  ENTRY: 'success',
  OPEN: 'success',
  RESOLVED: 'success',
  SUCCESS: 'success',

  // Pending / In Progress / Warning
  PENDING: 'warning',
  UPCOMING: 'warning',
  OVERSTAYED: 'warning',
  ASSIGNED: 'warning',
  'IN PROGRESS': 'warning',
  IN_PROGRESS: 'warning',
  'PARTIALLY AVAILABLE': 'warning',
  PARTIALLY_AVAILABLE: 'warning',
  HOLD: 'warning',
  ESCALATE: 'warning',
  WARNING: 'warning',

  // Revoked / Blocked / Rejected / Destructive / Exit
  REVOKED: 'danger',
  BLOCKED: 'danger',
  REJECTED: 'danger',
  DENIED: 'danger',
  CANCELLED: 'danger',
  CANCELED: 'danger',
  'FULLY BOOKED': 'danger',
  FULLY_BOOKED: 'danger',
  DEBIT: 'danger',
  EXIT: 'danger',
  UNPAID: 'danger',
  ERROR: 'danger',

  // Expired / Completed / Inactive / Neutral Gray
  EXPIRED: 'neutral',
  COMPLETED: 'neutral',
  INACTIVE: 'neutral',
  CLOSED: 'neutral',
  REFUNDED: 'neutral',
  MANUAL: 'neutral',
  LOW: 'neutral',
  MEDIUM: 'warning',
  HIGH: 'danger',
  URGENT: 'danger',
  ARCHIVED: 'neutral',
  DRAFT: 'warning',
  PUBLISHED: 'success',
  SCHEDULED: 'all',
  // Notice Board Categories
  EMERGENCY: 'danger',
  MAINTENANCE: 'warning',
  EVENTS: 'success',
  MEETINGS: 'all',
  GENERAL: 'all',

  // Billing / Task Types
  RECURRING: 'all',
  'ONE TIME': 'all',
  'CAPITAL REPAIR': 'warning',
  'IN HOUSE': 'success',
  VENDOR: 'warning',
};

export function getStatusSemanticType(keyOrLabel: string): StatusSemanticType {
  if (!keyOrLabel) return 'default';
  const normalized = keyOrLabel.trim().toUpperCase().replace(/[\-_]+/g, ' ');

  if (STATUS_SEMANTIC_MAP[normalized]) {
    return STATUS_SEMANTIC_MAP[normalized];
  }

  // Prefix/Sub-string match fallback for composite labels (e.g. "Top-Ups (+)", "Bookings (-)")
  if (normalized.startsWith('ALL') || normalized === 'TOTAL') return 'all';
  if (
    (normalized.includes('AVAIL') && !normalized.includes('PARTIAL')) ||
    normalized.includes('ACTIVE') ||
    normalized.includes('CONFIRM') ||
    normalized.includes('APPROV') ||
    normalized.includes('TOP UP')
  ) {
    return 'success';
  }
  if (
    normalized.includes('PARTIAL') ||
    normalized.includes('PENDING') ||
    normalized.includes('UPCOMING') ||
    normalized.includes('WAIT') ||
    normalized.includes('HOLD') ||
    normalized.includes('MAINTENANCE')
  ) {
    return 'warning';
  }
  if (
    normalized.includes('FULLY BOOK') ||
    normalized.includes('REVOKE') ||
    normalized.includes('BLOCK') ||
    normalized.includes('REJECT') ||
    normalized.includes('DENI') ||
    normalized.includes('CANCEL') ||
    normalized.includes('EMERGENCY')
  ) {
    return 'danger';
  }
  if (normalized.includes('EXPIRE') || normalized.includes('COMPLET') || normalized.includes('INACTIVE') || normalized.includes('CLOSE')) {
    return 'neutral';
  }

  return 'default';
}

/** Resting chip: quiet card surface, the same for every status. */
const CHIP_IDLE: StatusTabStyle = {
  containerClass: 'bg-card border-transparent active:bg-muted',
  textClass: 'text-muted-foreground font-semibold',
};

/** Selected brand chip used for All / uncategorised filters. */
const CHIP_INK: StatusTabStyle = {
  containerClass: 'bg-primary border-primary',
  textClass: 'text-primary-foreground font-bold',
};

export function getStatusTabStyle(keyOrLabel: string, isSelected: boolean): StatusTabStyle {
  if (!isSelected) return CHIP_IDLE;

  switch (getStatusSemanticType(keyOrLabel)) {
    case 'success':
      return { containerClass: 'bg-success-soft border-success/40', textClass: 'text-success font-bold' };
    case 'warning':
      return { containerClass: 'bg-warning-soft border-warning/40', textClass: 'text-warning font-bold' };
    case 'danger':
      return { containerClass: 'bg-danger-soft border-danger/40', textClass: 'text-danger font-bold' };
    case 'neutral':
      return { containerClass: 'bg-muted border-muted-foreground/40', textClass: 'text-foreground font-bold' };
    case 'all':
    case 'default':
    default:
      return CHIP_INK;
  }
}

export function getStatusUnderlineTabStyle(
  keyOrLabel: string,
  isActive: boolean
): { borderClass: string; textClass: string } {
  if (!isActive) {
    return {
      borderClass: 'border-transparent',
      textClass: 'text-muted-foreground font-medium',
    };
  }

  switch (getStatusSemanticType(keyOrLabel)) {
    case 'success':
      return { borderClass: 'border-success', textClass: 'text-success font-bold' };
    case 'warning':
      return { borderClass: 'border-warning', textClass: 'text-warning font-bold' };
    case 'danger':
      return { borderClass: 'border-danger', textClass: 'text-danger font-bold' };
    case 'neutral':
      return { borderClass: 'border-foreground', textClass: 'text-foreground font-bold' };
    case 'all':
    case 'default':
    default:
      return { borderClass: 'border-primary', textClass: 'text-primary-ink font-bold' };
  }
}
