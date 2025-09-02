import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { type GetPaymentsByMemberInput } from '../schema';
import { getPaymentsByMember } from '../handlers/get_payments_by_member';

// Test data
const testMember = {
  university_name: 'Test University',
  library_head_name: 'John Doe',
  library_head_phone: '+62123456789',
  pic_name: 'Jane Smith',
  pic_phone: '+62987654321',
  institution_address: '123 Test Street',
  province: 'Test Province',
  institution_email: 'admin@testuniv.edu',
  library_email: 'library@testuniv.edu',
  library_website_url: 'https://testuniv.edu',
  opac_url: 'https://opac.testuniv.edu',
  repository_url: 'https://repo.testuniv.edu',
  is_connected_to_onesearch: true,
  book_collection_count: 50000,
  accreditation_status: 'A' as const,
  membership_status: 'active' as const,
  membership_start_date: new Date('2024-01-01'),
  membership_end_date: new Date('2024-12-31')
};

const testPayment1 = {
  payment_type: 'registration' as const,
  amount: '200000.00', // Stored as string in DB
  status: 'success' as const,
  midtrans_order_id: 'ORDER-123',
  midtrans_transaction_id: 'TXN-123',
  payment_url: null,
  paid_at: new Date('2024-01-15'),
  expires_at: new Date('2024-01-22')
};

const testPayment2 = {
  payment_type: 'renewal' as const,
  amount: '150000.00', // Stored as string in DB
  status: 'pending' as const,
  midtrans_order_id: 'ORDER-456',
  midtrans_transaction_id: null,
  payment_url: 'https://payment.midtrans.com/456',
  paid_at: null,
  expires_at: new Date('2024-02-01')
};

describe('getPaymentsByMember', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get all payments for a member ordered by creation date', async () => {
    // Create test member
    const [member] = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    // Create multiple payments for the member (in different order)
    const [payment1] = await db.insert(paymentsTable)
      .values({
        ...testPayment1,
        member_id: member.id,
        created_at: new Date('2024-01-10') // Earlier date
      })
      .returning()
      .execute();

    const [payment2] = await db.insert(paymentsTable)
      .values({
        ...testPayment2,
        member_id: member.id,
        created_at: new Date('2024-01-20') // Later date
      })
      .returning()
      .execute();

    const input: GetPaymentsByMemberInput = {
      member_id: member.id
    };

    const result = await getPaymentsByMember(input);

    // Should return 2 payments
    expect(result).toHaveLength(2);

    // Should be ordered by creation date (newest first)
    expect(result[0].id).toEqual(payment2.id);
    expect(result[1].id).toEqual(payment1.id);

    // Verify first payment (newer)
    expect(result[0].member_id).toEqual(member.id);
    expect(result[0].payment_type).toEqual('renewal');
    expect(result[0].amount).toEqual(150000); // Converted to number
    expect(typeof result[0].amount).toBe('number');
    expect(result[0].status).toEqual('pending');
    expect(result[0].midtrans_order_id).toEqual('ORDER-456');
    expect(result[0].payment_url).toEqual('https://payment.midtrans.com/456');

    // Verify second payment (older)
    expect(result[1].member_id).toEqual(member.id);
    expect(result[1].payment_type).toEqual('registration');
    expect(result[1].amount).toEqual(200000); // Converted to number
    expect(typeof result[1].amount).toBe('number');
    expect(result[1].status).toEqual('success');
    expect(result[1].midtrans_order_id).toEqual('ORDER-123');
    expect(result[1].paid_at).toBeInstanceOf(Date);
  });

  it('should return empty array for member with no payments', async () => {
    // Create test member
    const [member] = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const input: GetPaymentsByMemberInput = {
      member_id: member.id
    };

    const result = await getPaymentsByMember(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return empty array for non-existent member', async () => {
    const input: GetPaymentsByMemberInput = {
      member_id: 999999 // Non-existent member ID
    };

    const result = await getPaymentsByMember(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return payments for the specified member', async () => {
    // Create two different members
    const [member1] = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const [member2] = await db.insert(membersTable)
      .values({
        ...testMember,
        university_name: 'Another University',
        institution_email: 'admin@another.edu',
        library_email: 'library@another.edu'
      })
      .returning()
      .execute();

    // Create payments for both members
    await db.insert(paymentsTable)
      .values({
        ...testPayment1,
        member_id: member1.id
      })
      .execute();

    await db.insert(paymentsTable)
      .values({
        ...testPayment2,
        member_id: member2.id
      })
      .execute();

    // Query payments for member1
    const input: GetPaymentsByMemberInput = {
      member_id: member1.id
    };

    const result = await getPaymentsByMember(input);

    // Should only return payment for member1
    expect(result).toHaveLength(1);
    expect(result[0].member_id).toEqual(member1.id);
    expect(result[0].payment_type).toEqual('registration');
  });

  it('should handle different payment statuses and types correctly', async () => {
    // Create test member
    const [member] = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    // Create payments with different statuses
    const payments = [
      {
        ...testPayment1,
        member_id: member.id,
        status: 'success' as const,
        payment_type: 'registration' as const
      },
      {
        ...testPayment2,
        member_id: member.id,
        status: 'pending' as const,
        payment_type: 'renewal' as const
      },
      {
        ...testPayment1,
        member_id: member.id,
        status: 'failed' as const,
        payment_type: 'registration' as const,
        amount: '100000.00'
      },
      {
        ...testPayment2,
        member_id: member.id,
        status: 'expired' as const,
        payment_type: 'renewal' as const,
        amount: '175000.50'
      }
    ];

    await db.insert(paymentsTable)
      .values(payments)
      .execute();

    const input: GetPaymentsByMemberInput = {
      member_id: member.id
    };

    const result = await getPaymentsByMember(input);

    // Should return all 4 payments
    expect(result).toHaveLength(4);

    // Verify different statuses are preserved
    const statuses = result.map(p => p.status);
    expect(statuses).toContain('success');
    expect(statuses).toContain('pending');
    expect(statuses).toContain('failed');
    expect(statuses).toContain('expired');

    // Verify different payment types are preserved
    const types = result.map(p => p.payment_type);
    expect(types).toContain('registration');
    expect(types).toContain('renewal');

    // Verify numeric conversion for different amounts
    const amounts = result.map(p => p.amount);
    expect(amounts).toContain(200000);
    expect(amounts).toContain(150000);
    expect(amounts).toContain(100000);
    expect(amounts).toContain(175000.5);

    // All amounts should be numbers
    amounts.forEach(amount => {
      expect(typeof amount).toBe('number');
    });
  });
});