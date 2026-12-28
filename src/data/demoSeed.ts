import type { GroupBundle, UserProfile } from '../domain/types';

export const DEMO_USER: UserProfile = {
  uid: 'demo_priya',
  displayName: 'Priya Nair',
  email: 'priya.nair@club.local',
};

export function createDemoSeedBundles(): GroupBundle[] {
  return [
    {
      group: {
        id: 'grp_goa_trip',
        name: 'Goa Weekend Trip',
        currency: 'INR',
        inviteCode: 'GOA2026',
        adminUid: 'demo_priya',
        memberUids: ['demo_priya', 'demo_arjun', 'demo_rohan', 'demo_meera'],
        createdAt: '2026-12-10T09:00:00.000Z',
        updatedAt: '2026-12-27T18:30:00.000Z',
      },
      members: [
        { uid: 'demo_priya', name: 'Priya Nair', role: 'admin', joinedAt: '2026-12-10T09:00:00.000Z' },
        { uid: 'demo_arjun', name: 'Arjun Menon', role: 'member', joinedAt: '2026-12-10T09:05:00.000Z' },
        { uid: 'demo_rohan', name: 'Rohan Kulkarni', role: 'member', joinedAt: '2026-12-10T09:10:00.000Z' },
        { uid: 'demo_meera', name: 'Meera Iyer', role: 'member', joinedAt: '2026-12-10T09:15:00.000Z' },
      ],
      transactions: [
        {
          id: 'tx_goa_villa',
          type: 'expense',
          title: 'Anjuna Beach Villa (2 Nights)',
          amountPaise: 1000000, // ₹10,000.00 -> remainder 1p goes to payer Priya? 4 people = 250000 each
          date: '2026-12-25',
          category: 'travel',
          note: 'Four guests split evenly; includes breakfast.',
          payerUid: 'demo_arjun',
          splits: [
            { uid: 'demo_priya', paise: 250000 },
            { uid: 'demo_arjun', paise: 250000 },
            { uid: 'demo_rohan', paise: 250000 },
            { uid: 'demo_meera', paise: 250000 },
          ],
          createdByUid: 'demo_arjun',
          createdAt: '2026-12-25T11:00:00.000Z',
          updatedAt: '2026-12-25T11:00:00.000Z',
        },
        {
          id: 'tx_goa_scooters',
          type: 'expense',
          title: 'Scooter Rentals & Fuel',
          amountPaise: 180000, // ₹1,800.00
          date: '2026-12-26',
          category: 'travel',
          note: 'Three Activas for 24 hours across North Goa.',
          payerUid: 'demo_rohan',
          splits: [
            { uid: 'demo_priya', paise: 45000 },
            { uid: 'demo_arjun', paise: 45000 },
            { uid: 'demo_rohan', paise: 45000 },
            { uid: 'demo_meera', paise: 45000 },
          ],
          createdByUid: 'demo_rohan',
          createdAt: '2026-12-26T10:15:00.000Z',
          updatedAt: '2026-12-26T10:15:00.000Z',
        },
        {
          id: 'tx_goa_dinner',
          type: 'expense',
          title: 'Sunset Shack Dinner',
          amountPaise: 325000, // ₹3,250.00
          date: '2026-12-26',
          category: 'food',
          note: 'Exact bill split by items ordered.',
          payerUid: 'demo_meera',
          splits: [
            { uid: 'demo_priya', paise: 75000 },
            { uid: 'demo_arjun', paise: 70000 },
            { uid: 'demo_rohan', paise: 70000 },
            { uid: 'demo_meera', paise: 110000 },
          ],
          createdByUid: 'demo_meera',
          createdAt: '2026-12-26T21:40:00.000Z',
          updatedAt: '2026-12-26T21:40:00.000Z',
        },
        {
          id: 'tx_goa_settle',
          type: 'settlement',
          title: 'Priya paid Arjun',
          amountPaise: 100000, // ₹1,000.00 partial settlement
          date: '2026-12-27',
          category: 'other',
          note: 'Partial villa payback via UPI.',
          payerUid: 'demo_priya',
          splits: [{ uid: 'demo_arjun', paise: 100000 }],
          createdByUid: 'demo_priya',
          createdAt: '2026-12-27T09:12:00.000Z',
          updatedAt: '2026-12-27T09:12:00.000Z',
        },
        {
          id: 'tx_goa_cab',
          type: 'expense',
          title: 'Airport Return Cab',
          amountPaise: 100000, // ₹1,000.00 across 3 people -> +1p remainder goes to payer Priya
          date: '2026-12-27',
          category: 'travel',
          note: 'Equal 3-way split; leftover ₹0.01 assigned to Priya.',
          payerUid: 'demo_priya',
          splits: [
            { uid: 'demo_priya', paise: 33334 },
            { uid: 'demo_arjun', paise: 33333 },
            { uid: 'demo_rohan', paise: 33333 },
          ],
          createdByUid: 'demo_priya',
          createdAt: '2026-12-27T17:30:00.000Z',
          updatedAt: '2026-12-27T17:30:00.000Z',
        },
      ],
    },
  ];
}
