import { generateInviteCode } from '../domain/money';
import type { GroupBundle, UserProfile } from '../domain/types';
import { createDemoSeedBundles } from './demoSeed';
import type { GroupRepository, SaveTransactionInput } from './groupRepository';

const STORAGE_KEY = 'splitwise_club_workspace_v2';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function readBundles(): GroupBundle[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDemoSeedBundles();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as GroupBundle[];
  } catch {
    // Fallback to fresh seed if storage is unavailable
  }
  return createDemoSeedBundles();
}

function writeBundles(bundles: GroupBundle[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundles));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export class LocalGroupRepository implements GroupRepository {
  readonly mode = 'demo' as const;

  async listGroupBundles(_user: UserProfile): Promise<GroupBundle[]> {
    return readBundles();
  }

  async getGroupBundle(groupId: string): Promise<GroupBundle | null> {
    const all = readBundles();
    return all.find((b) => b.group.id === groupId) ?? null;
  }

  async createGroup(user: UserProfile, name: string): Promise<GroupBundle> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Enter a group name.');
    const now = new Date().toISOString();
    const all = readBundles();

    let inviteCode = generateInviteCode(6);
    while (all.some((b) => b.group.inviteCode === inviteCode)) {
      inviteCode = generateInviteCode(6);
    }

    const bundle: GroupBundle = {
      group: {
        id: makeId('grp'),
        name: trimmed,
        currency: 'INR',
        inviteCode,
        adminUid: user.uid,
        memberUids: [user.uid],
        createdAt: now,
        updatedAt: now,
      },
      members: [
        {
          uid: user.uid,
          name: user.displayName,
          role: 'admin',
          joinedAt: now,
        },
      ],
      transactions: [],
    };

    all.unshift(bundle);
    writeBundles(all);
    return bundle;
  }

  async joinGroupByCode(user: UserProfile, inviteCode: string): Promise<GroupBundle> {
    const code = inviteCode.trim().toUpperCase();
    if (!code) throw new Error('Enter an invite code.');
    const all = readBundles();
    const idx = all.findIndex((b) => b.group.inviteCode.toUpperCase() === code);
    if (idx === -1) {
      throw new Error(`No group found for invite code "${code}". Try GOA2026.`);
    }

    const bundle = all[idx];
    if (!bundle.group.memberUids.includes(user.uid)) {
      const now = new Date().toISOString();
      bundle.group.memberUids = [...bundle.group.memberUids, user.uid];
      bundle.group.updatedAt = now;
      bundle.members = [
        ...bundle.members,
        {
          uid: user.uid,
          name: user.displayName,
          role: 'member',
          joinedAt: now,
        },
      ];
      all[idx] = bundle;
      writeBundles(all);
    }
    return bundle;
  }

  async renameGroup(groupId: string, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Group name cannot be empty.');
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    target.group.name = trimmed;
    target.group.updatedAt = new Date().toISOString();
    writeBundles(all);
  }

  async addMember(groupId: string, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Enter a roommate name.');
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    if (target.members.length >= 25) throw new Error('Maximum of 25 members per group reached.');

    const uid = makeId('mem');
    const now = new Date().toISOString();
    target.group.memberUids = [...target.group.memberUids, uid];
    target.group.updatedAt = now;
    target.members = [
      ...target.members,
      {
        uid,
        name: trimmed,
        role: 'member',
        joinedAt: now,
      },
    ];
    writeBundles(all);
  }

  async removeMember(groupId: string, memberUid: string): Promise<void> {
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    if (target.group.adminUid === memberUid) {
      throw new Error('The group admin cannot be removed.');
    }
    target.group.memberUids = target.group.memberUids.filter((u) => u !== memberUid);
    target.members = target.members.filter((m) => m.uid !== memberUid);
    target.group.updatedAt = new Date().toISOString();
    writeBundles(all);
  }

  async addTransaction(
    groupId: string,
    user: UserProfile,
    input: SaveTransactionInput
  ): Promise<void> {
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    const now = new Date().toISOString();
    target.transactions = [
      {
        id: makeId('tx'),
        ...input,
        createdByUid: user.uid,
        createdAt: now,
        updatedAt: now,
      },
      ...target.transactions,
    ];
    target.group.updatedAt = now;
    writeBundles(all);
  }

  async updateTransaction(
    groupId: string,
    txId: string,
    input: SaveTransactionInput
  ): Promise<void> {
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    const idx = target.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) throw new Error('Transaction not found.');
    const existing = target.transactions[idx];
    const now = new Date().toISOString();
    target.transactions[idx] = {
      ...existing,
      ...input,
      updatedAt: now,
    };
    target.group.updatedAt = now;
    writeBundles(all);
  }

  async deleteTransaction(groupId: string, txId: string): Promise<void> {
    const all = readBundles();
    const target = all.find((b) => b.group.id === groupId);
    if (!target) throw new Error('Group not found.');
    target.transactions = target.transactions.filter((t) => t.id !== txId);
    target.group.updatedAt = new Date().toISOString();
    writeBundles(all);
  }

  async deleteGroup(groupId: string): Promise<void> {
    const all = readBundles().filter((b) => b.group.id !== groupId);
    writeBundles(all);
  }

  resetDemoData(): GroupBundle[] {
    const seed = createDemoSeedBundles();
    writeBundles(seed);
    return seed;
  }
}

export const localGroupRepository = new LocalGroupRepository();
