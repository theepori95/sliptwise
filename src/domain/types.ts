export type ExpenseCategory = 'food' | 'rent' | 'travel' | 'utilities' | 'other';
export type TransactionType = 'expense' | 'settlement';
export type SplitMode = 'equal' | 'exact' | 'percent' | 'shares';
export type MemberRole = 'admin' | 'member';

export interface SplitPart {
  uid: string;
  paise: number;
}

export interface GroupMember {
  uid: string;
  name: string;
  role: MemberRole;
  joinedAt: string;
}

export interface GroupRecord {
  id: string;
  name: string;
  currency: 'INR';
  inviteCode: string;
  adminUid: string;
  memberUids: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  title: string;
  amountPaise: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  note: string;
  payerUid: string;
  splits: SplitPart[];
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupBundle {
  group: GroupRecord;
  members: GroupMember[];
  transactions: TransactionRecord[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
}

export interface SimplifiedTransfer {
  fromUid: string;
  toUid: string;
  amountPaise: number;
}

export interface HistoryFilters {
  personUid: string; // 'all' | uid
  category: ExpenseCategory | 'all';
  type: TransactionType | 'all';
  fromDate: string; // '' | YYYY-MM-DD
  toDate: string; // '' | YYYY-MM-DD
  query: string;
}

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'food', label: 'Food' },
  { value: 'rent', label: 'Rent' },
  { value: 'travel', label: 'Travel' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'other', label: 'Other' },
];

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: 'Food',
  rent: 'Rent',
  travel: 'Travel',
  utilities: 'Utilities',
  other: 'Other',
};

export const SPLIT_MODES: { value: SplitMode; label: string; hint: string }[] = [
  { value: 'equal', label: 'Equal', hint: 'Remainder paise go to the payer.' },
  { value: 'exact', label: 'Exact', hint: 'Enter exact ₹ amounts per person.' },
  { value: 'percent', label: 'Percent', hint: 'Must total exactly 100%.' },
  { value: 'shares', label: 'Shares', hint: 'Proportional integer weights.' },
];

export const MAX_AMOUNT_PAISE = 1_000_000_000; // ₹1,00,00,000.00
export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTE_LENGTH = 400;
export const MAX_GROUP_NAME_LENGTH = 80;
export const MAX_MEMBER_NAME_LENGTH = 80;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const INVITE_CODE_PATTERN = /^[A-Z0-9]{6,12}$/;
