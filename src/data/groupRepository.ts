import type {
  ExpenseCategory,
  GroupBundle,
  GroupRecord,
  SplitPart,
  TransactionType,
  UserProfile,
} from '../domain/types';

export interface SaveTransactionInput {
  type: TransactionType;
  title: string;
  amountPaise: number;
  date: string;
  category: ExpenseCategory;
  note: string;
  payerUid: string;
  splits: SplitPart[];
}

export interface GroupRepository {
  readonly mode: 'firebase' | 'demo';
  listGroupBundles(user: UserProfile): Promise<GroupBundle[]>;
  getGroupBundle(groupId: string): Promise<GroupBundle | null>;
  createGroup(user: UserProfile, name: string): Promise<GroupBundle>;
  joinGroupByCode(user: UserProfile, inviteCode: string): Promise<GroupBundle>;
  renameGroup(groupId: string, name: string): Promise<void>;
  addMember(groupId: string, name: string): Promise<void>;
  removeMember(groupId: string, memberUid: string): Promise<void>;
  addTransaction(groupId: string, user: UserProfile, input: SaveTransactionInput): Promise<void>;
  updateTransaction(groupId: string, txId: string, input: SaveTransactionInput): Promise<void>;
  deleteTransaction(groupId: string, txId: string): Promise<void>;
  deleteGroup(groupId: string): Promise<void>;
  subscribeToGroup?(
    groupId: string,
    onData: (bundle: GroupBundle | null) => void,
    onError: (err: Error) => void
  ): () => void;
  listGroupsSummary?(user: UserProfile): Promise<GroupRecord[]>;
}
