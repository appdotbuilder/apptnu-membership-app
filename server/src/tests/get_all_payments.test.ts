import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { paymentsTable, membersTable } from '../db/schema';
import { type GetPaymentsFilterInput } from '../schema';
import { getAllPayments } from '../handlers/get_all_payments';

// Test member data
const testMember = {
  university_name: 'Test University',
  library_head_name: 'John Doe',
  library_head_phone: '+6281234567890',
  pic_name: 'Jane Smith',
  pic_phone: '+6289876543210',
  institution_address: '123 Test Street',
  province: 'Test Province',
  institution_email: 'admin@testuniv.edu',
  library_email: 'library@testuniv.edu',
  library_website_url: 'https://lib.testuniv.edu',
  opac_url: 'https://opac.testuniv.edu',
  repository_url: 'https://repo.testuniv.edu',
  is_connected_to_onesearch: true,
  book_collection_count: 10000,
  accreditation_status: 'A' as const,
  membership_status: 'active' as const,
  membership_start_date: new Date(),
  membership_end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
};

describe('getAllPayments', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no payments exist', async () => {
    const result = await getAllPayments();

    expect(result).toEqual([]);
  });

  it('should return all payments ordered by creation date (newest first)', async () => {
    // Create test member first
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create payments with different creation times
    const payment1 = {
      member_id: memberId,
      payment_type: 'registration' as const,
      amount: '200000.00',
      status: 'success' as const,
      midtrans_order_id: 'ORDER-1',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    };

    const payment2 = {
      member_id: memberId,
      payment_type: 'renewal' as const,
      amount: '100000.00',
      status: 'pending' as const,
      midtrans_order_id: 'ORDER-2',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    };

    // Insert first payment
    await db.insert(paymentsTable).values(payment1).execute();
    
    // Wait a bit to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));
    
    // Insert second payment (should be newer)
    await db.insert(paymentsTable).values(payment2).execute();

    const result = await getAllPayments();

    expect(result).toHaveLength(2);
    
    // Verify ordering (newest first)
    expect(result[0].payment_type).toBe('renewal'); // Second payment should be first
    expect(result[1].payment_type).toBe('registration'); // First payment should be second
    
    // Verify numeric conversion
    expect(typeof result[0].amount).toBe('number');
    expect(result[0].amount).toBe(100000);
    expect(typeof result[1].amount).toBe('number');
    expect(result[1].amount).toBe(200000);
  });

  it('should filter payments by status', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create payments with different statuses
    await db.insert(paymentsTable).values([
      {
        member_id: memberId,
        payment_type: 'registration' as const,
        amount: '200000.00',
        status: 'success' as const,
        midtrans_order_id: 'SUCCESS-ORDER',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: memberId,
        payment_type: 'renewal' as const,
        amount: '100000.00',
        status: 'pending' as const,
        midtrans_order_id: 'PENDING-ORDER',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: memberId,
        payment_type: 'registration' as const,
        amount: '200000.00',
        status: 'failed' as const,
        midtrans_order_id: 'FAILED-ORDER',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ]).execute();

    const filters: GetPaymentsFilterInput = {
      status: 'success'
    };

    const result = await getAllPayments(filters);

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('success');
    expect(result[0].midtrans_order_id).toBe('SUCCESS-ORDER');
  });

  it('should filter payments by payment type', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create payments with different types
    await db.insert(paymentsTable).values([
      {
        member_id: memberId,
        payment_type: 'registration' as const,
        amount: '200000.00',
        status: 'success' as const,
        midtrans_order_id: 'REG-ORDER',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: memberId,
        payment_type: 'renewal' as const,
        amount: '100000.00',
        status: 'success' as const,
        midtrans_order_id: 'RENEWAL-ORDER',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ]).execute();

    const filters: GetPaymentsFilterInput = {
      payment_type: 'renewal'
    };

    const result = await getAllPayments(filters);

    expect(result).toHaveLength(1);
    expect(result[0].payment_type).toBe('renewal');
    expect(result[0].midtrans_order_id).toBe('RENEWAL-ORDER');
  });

  it('should filter payments by both status and payment type', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create various payments
    await db.insert(paymentsTable).values([
      {
        member_id: memberId,
        payment_type: 'registration' as const,
        amount: '200000.00',
        status: 'success' as const,
        midtrans_order_id: 'REG-SUCCESS',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: memberId,
        payment_type: 'renewal' as const,
        amount: '100000.00',
        status: 'success' as const,
        midtrans_order_id: 'RENEWAL-SUCCESS',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: memberId,
        payment_type: 'renewal' as const,
        amount: '100000.00',
        status: 'pending' as const,
        midtrans_order_id: 'RENEWAL-PENDING',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ]).execute();

    const filters: GetPaymentsFilterInput = {
      status: 'success',
      payment_type: 'renewal'
    };

    const result = await getAllPayments(filters);

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('success');
    expect(result[0].payment_type).toBe('renewal');
    expect(result[0].midtrans_order_id).toBe('RENEWAL-SUCCESS');
  });

  it('should apply pagination with limit and offset', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create 5 payments
    const payments = [];
    for (let i = 1; i <= 5; i++) {
      payments.push({
        member_id: memberId,
        payment_type: 'registration' as const,
        amount: `${i * 10000}.00`,
        status: 'success' as const,
        midtrans_order_id: `ORDER-${i}`,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      });
    }

    await db.insert(paymentsTable).values(payments).execute();

    // Test limit
    const limitResult = await getAllPayments({ limit: 2 });
    expect(limitResult).toHaveLength(2);

    // Test offset
    const offsetResult = await getAllPayments({ limit: 2, offset: 2 });
    expect(offsetResult).toHaveLength(2);

    // Verify different results due to offset
    expect(limitResult[0].id).not.toBe(offsetResult[0].id);
  });

  it('should use default pagination values when not provided', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create single payment
    await db.insert(paymentsTable).values({
      member_id: memberId,
      payment_type: 'registration' as const,
      amount: '200000.00',
      status: 'success' as const,
      midtrans_order_id: 'TEST-ORDER',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    }).execute();

    // Call without input (should use defaults: limit=50, offset=0)
    const result = await getAllPayments();

    expect(result).toHaveLength(1);
    expect(result[0].midtrans_order_id).toBe('TEST-ORDER');
  });

  it('should handle empty input object', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    // Create single payment
    await db.insert(paymentsTable).values({
      member_id: memberId,
      payment_type: 'registration' as const,
      amount: '200000.00',
      status: 'success' as const,
      midtrans_order_id: 'EMPTY-INPUT-ORDER',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    }).execute();

    // Call with empty input object
    const result = await getAllPayments({});

    expect(result).toHaveLength(1);
    expect(result[0].midtrans_order_id).toBe('EMPTY-INPUT-ORDER');
  });

  it('should return all required payment fields with correct types', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    const memberId = memberResult[0].id;

    const paymentData = {
      member_id: memberId,
      payment_type: 'registration' as const,
      amount: '199999.99',
      status: 'success' as const,
      midtrans_order_id: 'FIELD-TEST-ORDER',
      midtrans_transaction_id: 'TXN-123456789',
      payment_url: 'https://payment.example.com',
      paid_at: new Date(),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    };

    await db.insert(paymentsTable).values(paymentData).execute();

    const result = await getAllPayments();

    expect(result).toHaveLength(1);
    const payment = result[0];

    // Verify all required fields exist
    expect(payment.id).toBeDefined();
    expect(payment.member_id).toBe(memberId);
    expect(payment.payment_type).toBe('registration');
    expect(payment.amount).toBe(199999.99);
    expect(typeof payment.amount).toBe('number');
    expect(payment.status).toBe('success');
    expect(payment.midtrans_order_id).toBe('FIELD-TEST-ORDER');
    expect(payment.midtrans_transaction_id).toBe('TXN-123456789');
    expect(payment.payment_url).toBe('https://payment.example.com');
    expect(payment.paid_at).toBeInstanceOf(Date);
    expect(payment.expires_at).toBeInstanceOf(Date);
    expect(payment.created_at).toBeInstanceOf(Date);
    expect(payment.updated_at).toBeInstanceOf(Date);
  });
});