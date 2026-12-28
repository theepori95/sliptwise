import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCategoryTotals,
  computeNetBalances,
  filterTransactions,
  simplifyDebts,
  validateTransactionInput,
} from './balanceMath';
import type { TransactionRecord } from './types';

function makeTx(partial: Partial<TransactionRecord> & Pick<TransactionRecord, 'id' | 'payerUid' | 'amountPaise' | 'splits'>): TransactionRecord {
  return {
    type: 'expense',
    title: 'Expense',
    date: '2026-12-20',
    category: 'food',
    note: '',
    createdByUid: partial.payerUid,
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-20T10:00:00Z',
    ...partial,
  };
}

test('computeNetBalances derives zero-sum nets and handles partial settlement', () => {
  const members = ['arjun', 'priya', 'rohan'];
  const expense = makeTx({
    id: 't1',
    payerUid: 'arjun',
    amountPaise: 90000, // ₹900
    splits: [
      { uid: 'arjun', paise: 30000 },
      { uid: 'priya', paise: 30000 },
      { uid: 'rohan', paise: 30000 },
    ],
  });

  const before = computeNetBalances(members, [expense]);
  assert.deepEqual(before, {
    arjun: 60000,
    priya: -30000,
    rohan: -30000,
  });

  // Priya pays Arjun ₹200 (partial settlement)
  const partialSettlement = makeTx({
    id: 's1',
    type: 'settlement',
    title: 'Priya paid Arjun',
    payerUid: 'priya',
    amountPaise: 20000,
    splits: [{ uid: 'arjun', paise: 20000 }],
  });

  const after = computeNetBalances(members, [expense, partialSettlement]);
  assert.deepEqual(after, {
    arjun: 40000,
    priya: -10000,
    rohan: -30000,
  });
  const totalSum = Object.values(after).reduce((acc, v) => acc + v, 0);
  assert.equal(totalSum, 0);
});

test('simplifyDebts collapses A -> B and B -> C chains into A -> C', () => {
  // A owes B ₹500, B owes C ₹500 => nets: A = -500, B = 0, C = +500
  const t1 = makeTx({
    id: 't1',
    payerUid: 'b',
    amountPaise: 50000,
    splits: [{ uid: 'a', paise: 50000 }],
  });
  const t2 = makeTx({
    id: 't2',
    payerUid: 'c',
    amountPaise: 50000,
    splits: [{ uid: 'b', paise: 50000 }],
  });

  const nets = computeNetBalances(['a', 'b', 'c'], [t1, t2]);
  assert.deepEqual(nets, { a: -50000, b: 0, c: 50000 });

  const transfers = simplifyDebts(nets);
  assert.deepEqual(transfers, [{ fromUid: 'a', toUid: 'c', amountPaise: 50000 }]);
});

test('computeCategoryTotals excludes settlements from group spend', () => {
  const txs: TransactionRecord[] = [
    makeTx({ id: '1', category: 'food', payerUid: 'a', amountPaise: 12000, splits: [{ uid: 'a', paise: 12000 }] }),
    makeTx({ id: '2', category: 'rent', payerUid: 'a', amountPaise: 50000, splits: [{ uid: 'a', paise: 50000 }] }),
    makeTx({ id: '3', type: 'settlement', category: 'other', payerUid: 'b', amountPaise: 25000, splits: [{ uid: 'a', paise: 25000 }] }),
  ];

  const totals = computeCategoryTotals(txs);
  assert.deepEqual(totals, {
    food: 12000,
    rent: 50000,
    travel: 0,
    utilities: 0,
    other: 0,
  });
});

test('filterTransactions filters by person, category, type, date range, and query', () => {
  const txs: TransactionRecord[] = [
    makeTx({
      id: '1',
      title: 'Wi-Fi Bill',
      category: 'utilities',
      date: '2026-12-05',
      payerUid: 'arjun',
      amountPaise: 99900,
      splits: [{ uid: 'arjun', paise: 49950 }, { uid: 'priya', paise: 49950 }],
    }),
    makeTx({
      id: '2',
      title: 'Priya paid Arjun',
      type: 'settlement',
      category: 'other',
      date: '2026-12-10',
      payerUid: 'priya',
      amountPaise: 20000,
      splits: [{ uid: 'arjun', paise: 20000 }],
    }),
    makeTx({
      id: '3',
      title: 'Dinner at Toit',
      category: 'food',
      date: '2026-12-22',
      payerUid: 'rohan',
      amountPaise: 180000,
      splits: [{ uid: 'rohan', paise: 90000 }, { uid: 'arjun', paise: 90000 }],
    }),
  ];

  const onlyUtilities = filterTransactions(txs, {
    personUid: 'all',
    category: 'utilities',
    type: 'all',
    fromDate: '',
    toDate: '',
    query: '',
  });
  assert.deepEqual(onlyUtilities.map((t) => t.id), ['1']);

  const settlements = filterTransactions(txs, {
    personUid: 'all',
    category: 'all',
    type: 'settlement',
    fromDate: '',
    toDate: '',
    query: '',
  });
  assert.deepEqual(settlements.map((t) => t.id), ['2']);

  const rohanFood = filterTransactions(txs, {
    personUid: 'rohan',
    category: 'all',
    type: 'all',
    fromDate: '2026-12-15',
    toDate: '2026-12-31',
    query: 'toit',
  });
  assert.deepEqual(rohanFood.map((t) => t.id), ['3']);
});

test('validateTransactionInput blocks payer outside group and split mismatches', () => {
  const errPayer = validateTransactionInput(
    {
      type: 'expense',
      title: 'Snacks',
      amountPaise: 10000,
      date: '2026-12-28',
      category: 'food',
      note: '',
      payerUid: 'outsider',
      splits: [{ uid: 'arjun', paise: 10000 }],
    },
    ['arjun', 'priya']
  );
  assert.match(errPayer ?? '', /not a member/);

  const errSum = validateTransactionInput(
    {
      type: 'expense',
      title: 'Snacks',
      amountPaise: 10000,
      date: '2026-12-28',
      category: 'food',
      note: '',
      payerUid: 'arjun',
      splits: [{ uid: 'arjun', paise: 4000 }, { uid: 'priya', paise: 4000 }],
    },
    ['arjun', 'priya']
  );
  assert.match(errSum ?? '', /must equal ₹100\.00/);
});
