import { ApiError } from '@/api/client';
import type { Collection, CollectionPaymentRequest, Transaction } from '@/types/api';
import { formatKobo } from '@/utils/format';
import { addMockNotification, assertMockPin, mockDb, mockDelay, newId, newReference, nowIso } from './mockDb';
import type { CollectionsService } from '../types';

export const mockCollectionsService: CollectionsService = {
  async list(): Promise<Collection[]> {
    await mockDelay(300);
    return [...mockDb.collections]
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .map((c) => ({ ...c }));
  },

  async get(id: string): Promise<Collection> {
    await mockDelay(200);
    const collection = mockDb.collections.find((c) => c.id === id);
    if (!collection) throw new ApiError('Collection not found.', 404, 'NOT_FOUND');
    return { ...collection };
  },

  async pay(request: CollectionPaymentRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    const collection = mockDb.collections.find((c) => c.id === request.collectionId);
    if (!collection) throw new ApiError('Collection not found.', 404, 'NOT_FOUND');
    if (collection.status === 'paid') {
      throw new ApiError('You have already paid this collection.', 409, 'ALREADY_PAID');
    }
    if (collection.amountKobo > mockDb.wallet.mainKobo) {
      throw new ApiError('Insufficient wallet balance.', 422, 'INSUFFICIENT_FUNDS');
    }
    const createdAt = nowIso();
    mockDb.wallet = {
      ...mockDb.wallet,
      mainKobo: mockDb.wallet.mainKobo - collection.amountKobo,
      updatedAt: createdAt,
    };
    collection.status = 'paid';
    collection.paidAt = createdAt;

    const tx: Transaction = {
      id: newId('txn'),
      reference: newReference(),
      type: 'collection',
      direction: 'out',
      title: collection.title,
      status: 'completed',
      statusNote: 'Paid',
      amountKobo: collection.amountKobo,
      feeKobo: 0,
      createdAt,
      wallet: 'main',
      counterpartyName: 'University of Lagos',
      details: [
        { label: 'Collection', value: collection.title },
        { label: 'Category', value: collection.category },
        { label: 'Session', value: collection.session },
        { label: 'Payer', value: mockDb.user.fullName },
      ],
      simulated: true,
    };
    mockDb.transactions.unshift(tx);
    addMockNotification({
      title: 'Campus dues paid',
      body: `${formatKobo(tx.amountKobo)} paid for ${collection.title}.`,
      kind: 'transaction',
      transactionId: tx.id,
    });
    return { ...tx };
  },
};
