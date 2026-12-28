import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { generateInviteCode } from '../domain/money';
import type {
  ExpenseCategory,
  GroupBundle,
  GroupMember,
  GroupRecord,
  MemberRole,
  SplitPart,
  TransactionRecord,
  TransactionType,
  UserProfile,
} from '../domain/types';
import { getFirebaseDb, handleFirestoreError, OperationType } from '../lib/firebase';
import type { GroupRepository, SaveTransactionInput } from './groupRepository';

function toIsoString(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function mapGroup(id: string, data: Record<string, unknown>): GroupRecord {
  return {
    id,
    name: String(data.name ?? ''),
    currency: 'INR',
    inviteCode: String(data.inviteCode ?? ''),
    adminUid: String(data.adminUid ?? ''),
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapMember(uid: string, data: Record<string, unknown>): GroupMember {
  return {
    uid,
    name: String(data.name ?? 'Member'),
    role: data.role === 'admin' ? ('admin' as MemberRole) : ('member' as MemberRole),
    joinedAt: toIsoString(data.joinedAt),
  };
}

function mapTransaction(id: string, data: Record<string, unknown>): TransactionRecord {
  const rawSplits = Array.isArray(data.splits) ? data.splits : [];
  const splits: SplitPart[] = rawSplits.map((s) => {
    const obj = s as Record<string, unknown>;
    return {
      uid: String(obj.uid ?? ''),
      paise: Number.isInteger(obj.paise) ? (obj.paise as number) : Math.trunc(Number(obj.paise ?? 0)),
    };
  });

  return {
    id,
    type: data.type === 'settlement' ? ('settlement' as TransactionType) : ('expense' as TransactionType),
    title: String(data.title ?? ''),
    amountPaise: Math.trunc(Number(data.amountPaise ?? 0)),
    date: String(data.date ?? ''),
    category: (data.category as ExpenseCategory) ?? 'other',
    note: String(data.note ?? ''),
    payerUid: String(data.payerUid ?? ''),
    splits,
    createdByUid: String(data.createdByUid ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function requireDb() {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase is not configured yet.');
  return db;
}

export async function upsertUserProfile(user: UserProfile): Promise<void> {
  const db = requireDb();
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        displayName: user.displayName.slice(0, 80) || 'Roommate',
        email: user.email.slice(0, 160),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: user.displayName.slice(0, 80) || 'Roommate',
        email: user.email.slice(0, 160),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export class FirestoreGroupRepository implements GroupRepository {
  readonly mode = 'firebase' as const;

  async listGroupsSummary(user: UserProfile): Promise<GroupRecord[]> {
    const db = requireDb();
    const path = 'groups';
    try {
      const q = query(
        collection(db, 'groups'),
        where('memberUids', 'array-contains', user.uid),
        limit(30)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapGroup(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async getGroupBundle(groupId: string): Promise<GroupBundle | null> {
    const db = requireDb();
    const groupPath = `groups/${groupId}`;
    try {
      const groupSnap = await getDoc(doc(db, 'groups', groupId));
      if (!groupSnap.exists()) return null;
      const group = mapGroup(groupSnap.id, groupSnap.data() as Record<string, unknown>);

      const membersSnap = await getDocs(query(collection(db, 'groups', groupId, 'members'), limit(30)));
      const members = membersSnap.docs
        .map((d) => mapMember(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1));

      const txSnap = await getDocs(query(collection(db, 'groups', groupId, 'transactions'), limit(200)));
      const transactions = txSnap.docs
        .map((d) => mapTransaction(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt)));

      return { group, members, transactions };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, groupPath);
    }
  }

  async listGroupBundles(user: UserProfile): Promise<GroupBundle[]> {
    const groups = await this.listGroupsSummary(user);
    const bundles = await Promise.all(groups.map((g) => this.getGroupBundle(g.id)));
    return bundles.filter((b): b is GroupBundle => b !== null);
  }

  async createGroup(user: UserProfile, name: string): Promise<GroupBundle> {
    const db = requireDb();
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) throw new Error('Enter a group name.');

    const groupId = makeDocId('grp');
    const inviteCode = generateInviteCode(6);
    const path = `groups/${groupId}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'groups', groupId), {
        name: trimmed,
        currency: 'INR',
        inviteCode,
        adminUid: user.uid,
        memberUids: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groups', groupId, 'members', user.uid), {
        name: user.displayName.slice(0, 80) || 'Admin',
        role: 'admin',
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inviteCodes', inviteCode), {
        groupId,
        adminUid: user.uid,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const bundle = await this.getGroupBundle(groupId);
      if (!bundle) throw new Error('Group was created but could not be loaded.');
      return bundle;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async joinGroupByCode(user: UserProfile, inviteCode: string): Promise<GroupBundle> {
    const db = requireDb();
    const code = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 6 || code.length > 12) {
      throw new Error('Invite codes are 6 to 12 uppercase letters or digits.');
    }

    const codePath = `inviteCodes/${code}`;
    let groupId = '';
    try {
      const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
      if (!codeSnap.exists()) {
        throw new Error(`No group found for invite code "${code}".`);
      }
      groupId = String((codeSnap.data() as Record<string, unknown>).groupId ?? '');
      if (!groupId) throw new Error('Invite code is invalid.');
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('No group found')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.GET, codePath);
    }

    const groupPath = `groups/${groupId}`;
    try {
      const groupSnap = await getDoc(doc(db, 'groups', groupId));
      if (!groupSnap.exists()) {
        throw new Error('This group no longer exists.');
      }
      const existingData = groupSnap.data() as Record<string, unknown>;
      const existingMembers = Array.isArray(existingData.memberUids)
        ? existingData.memberUids.map(String)
        : [];

      if (!existingMembers.includes(user.uid)) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'groups', groupId), {
          memberUids: [...existingMembers, user.uid],
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'groups', groupId, 'members', user.uid), {
          name: user.displayName.slice(0, 80) || 'Roommate',
          role: 'member',
          joinedAt: serverTimestamp(),
        });
        await batch.commit();
      }

      const bundle = await this.getGroupBundle(groupId);
      if (!bundle) throw new Error('Joined group could not be loaded.');
      return bundle;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, groupPath);
    }
  }

  async renameGroup(groupId: string, name: string): Promise<void> {
    const db = requireDb();
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) throw new Error('Group name cannot be empty.');
    const path = `groups/${groupId}`;
    try {
      await updateDoc(doc(db, 'groups', groupId), {
        name: trimmed,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async addMember(groupId: string, name: string): Promise<void> {
    const db = requireDb();
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) throw new Error('Enter a roommate name.');
    const path = `groups/${groupId}/members`;
    try {
      const groupSnap = await getDoc(doc(db, 'groups', groupId));
      if (!groupSnap.exists()) throw new Error('Group not found.');
      const existingData = groupSnap.data() as Record<string, unknown>;
      const existingMembers = Array.isArray(existingData.memberUids)
        ? existingData.memberUids.map(String)
        : [];
      if (existingMembers.length >= 25) throw new Error('Maximum of 25 members per group reached.');

      const memberUid = makeDocId('mem');
      const batch = writeBatch(db);
      batch.update(doc(db, 'groups', groupId), {
        memberUids: [...existingMembers, memberUid],
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groups', groupId, 'members', memberUid), {
        name: trimmed,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async removeMember(groupId: string, memberUid: string): Promise<void> {
    const db = requireDb();
    const path = `groups/${groupId}/members/${memberUid}`;
    try {
      const groupSnap = await getDoc(doc(db, 'groups', groupId));
      if (!groupSnap.exists()) throw new Error('Group not found.');
      const existingData = groupSnap.data() as Record<string, unknown>;
      if (String(existingData.adminUid) === memberUid) {
        throw new Error('The group admin cannot be removed.');
      }
      const existingMembers = Array.isArray(existingData.memberUids)
        ? existingData.memberUids.map(String)
        : [];

      const batch = writeBatch(db);
      batch.update(doc(db, 'groups', groupId), {
        memberUids: existingMembers.filter((u) => u !== memberUid),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'groups', groupId, 'members', memberUid));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async addTransaction(
    groupId: string,
    user: UserProfile,
    input: SaveTransactionInput
  ): Promise<void> {
    const db = requireDb();
    const txId = makeDocId('tx');
    const path = `groups/${groupId}/transactions/${txId}`;
    try {
      await setDoc(doc(db, 'groups', groupId, 'transactions', txId), {
        type: input.type,
        title: input.title.trim().slice(0, 120),
        amountPaise: Math.trunc(input.amountPaise),
        date: input.date,
        category: input.category,
        note: input.note.trim().slice(0, 400),
        payerUid: input.payerUid,
        splits: input.splits.map((s) => ({ uid: s.uid, paise: Math.trunc(s.paise) })),
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async updateTransaction(
    groupId: string,
    txId: string,
    input: SaveTransactionInput
  ): Promise<void> {
    const db = requireDb();
    const path = `groups/${groupId}/transactions/${txId}`;
    try {
      await updateDoc(doc(db, 'groups', groupId, 'transactions', txId), {
        type: input.type,
        title: input.title.trim().slice(0, 120),
        amountPaise: Math.trunc(input.amountPaise),
        date: input.date,
        category: input.category,
        note: input.note.trim().slice(0, 400),
        payerUid: input.payerUid,
        splits: input.splits.map((s) => ({ uid: s.uid, paise: Math.trunc(s.paise) })),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteTransaction(groupId: string, txId: string): Promise<void> {
    const db = requireDb();
    const path = `groups/${groupId}/transactions/${txId}`;
    try {
      await deleteDoc(doc(db, 'groups', groupId, 'transactions', txId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async deleteGroup(groupId: string): Promise<void> {
    const db = requireDb();
    const path = `groups/${groupId}`;
    try {
      await deleteDoc(doc(db, 'groups', groupId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  subscribeToGroup(
    groupId: string,
    onData: (bundle: GroupBundle | null) => void,
    onError: (err: Error) => void
  ): () => void {
    const db = requireDb();
    let latestGroup: GroupRecord | null = null;
    let latestMembers: GroupMember[] = [];
    let latestTransactions: TransactionRecord[] = [];
    let groupLoaded = false;

    const emit = () => {
      if (!groupLoaded) return;
      if (!latestGroup) {
        onData(null);
        return;
      }
      onData({
        group: latestGroup,
        members: latestMembers,
        transactions: latestTransactions,
      });
    };

    const unsubGroup = onSnapshot(
      doc(db, 'groups', groupId),
      (snap) => {
        groupLoaded = true;
        latestGroup = snap.exists() ? mapGroup(snap.id, snap.data() as Record<string, unknown>) : null;
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `groups/${groupId}`);
        } catch (wrapped) {
          onError(wrapped as Error);
        }
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'groups', groupId, 'members'), limit(30)),
      (snap) => {
        latestMembers = snap.docs
          .map((d) => mapMember(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1));
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/members`);
        } catch (wrapped) {
          onError(wrapped as Error);
        }
      }
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'groups', groupId, 'transactions'), limit(200)),
      (snap) => {
        latestTransactions = snap.docs
          .map((d) => mapTransaction(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.createdAt.localeCompare(a.createdAt)));
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/transactions`);
        } catch (wrapped) {
          onError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubGroup();
      unsubMembers();
      unsubTx();
    };
  }
}

export const firestoreGroupRepository = new FirestoreGroupRepository();
