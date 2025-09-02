import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { paymentsTable, membersTable } from '../db/schema';
import { type CreatePaymentInput } from '../schema';
import { createPayment } from '../handlers/create_payment';
import { eq } from 'drizzle-orm';

// Test member data (needed for foreign key constraint)
const testMember = {
  university_name: 'Test University',
  library_head_name: 'Test Head',
  library_head_phone: '+628123456789',
  pic_name: 'Test PIC',
  pic_phone: '+628987654321',
  institution_address: 'Test Address',
  province: 'Test Province',
  institution_email: 'institution@test.edu',
  library_email: 'library@test.edu',
  library_website_url: 'https://library.test.edu',
  opac_url: 'https://opac.test.edu',
  repository_url: 'https://repo.test.edu',
  is_connected_to_onesearch: true,
  book_collection_count: 50000,
  accreditation_status: 'A' as const
};

// Test payment input
const testPaymentInput: CreatePaymentInput = {
  member_id: 1,
  payment_type: 'registration',
  amount: 500000.00
};

describe('createPayment', () => {
  let memberId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create a test member first (required for foreign key constraint)
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    
    memberId = memberResult[0].id;
    testPaymentInput.member_id = memberId;
  });

  afterEach(resetDB);

  it('should create a payment with correct data', async () => {
    const result = await createPayment(testPaymentInput);

    // Verify payment data structure
    expect(result.payment.member_id).toBe(memberId);
    expect(result.payment.payment_type).toBe('registration');
    expect(result.payment.amount).toBe(500000.00);
    expect(typeof result.payment.amount).toBe('number');
    expect(result.payment.status).toBe('pending');
    expect(result.payment.id).toBeDefined();
    expect(result.payment.created_at).toBeInstanceOf(Date);
    expect(result.payment.updated_at).toBeInstanceOf(Date);

    // Verify Midtrans integration fields
    expect(result.payment.midtrans_order_id).toMatch(/^APPTNU-\d+-\d+$/);
    expect(result.payment.midtrans_transaction_id).toBeNull();
    expect(result.payment.payment_url).toContain('app.sandbox.midtrans.com');
    expect(result.payment.paid_at).toBeNull();

    // Verify expiration is set to 1 week from now
    const oneWeekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const expirationDiff = Math.abs(result.payment.expires_at.getTime() - oneWeekFromNow.getTime());
    expect(expirationDiff).toBeLessThan(5000); // Allow 5 second tolerance

    // Verify payment URL is included in response
    expect(result.payment_url).toBe(result.payment.payment_url);
  });

  it('should save payment to database correctly', async () => {
    const result = await createPayment(testPaymentInput);

    // Query database to verify payment was saved
    const savedPayments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, result.payment.id))
      .execute();

    expect(savedPayments).toHaveLength(1);
    const savedPayment = savedPayments[0];

    expect(savedPayment.member_id).toBe(memberId);
    expect(savedPayment.payment_type).toBe('registration');
    expect(parseFloat(savedPayment.amount)).toBe(500000.00);
    expect(savedPayment.status).toBe('pending');
    expect(savedPayment.midtrans_order_id).toBeTruthy();
    expect(savedPayment.created_at).toBeInstanceOf(Date);
  });

  it('should handle renewal payment type', async () => {
    const renewalInput: CreatePaymentInput = {
      member_id: memberId,
      payment_type: 'renewal',
      amount: 300000.00
    };

    const result = await createPayment(renewalInput);

    expect(result.payment.payment_type).toBe('renewal');
    expect(result.payment.amount).toBe(300000.00);
    expect(result.payment.status).toBe('pending');
  });

  it('should generate unique order IDs for different payments', async () => {
    const result1 = await createPayment(testPaymentInput);
    
    // Wait a small amount to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));
    
    const result2 = await createPayment({
      ...testPaymentInput,
      amount: 600000.00
    });

    expect(result1.payment.midtrans_order_id).not.toBe(result2.payment.midtrans_order_id);
    expect(result1.payment.midtrans_order_id).toContain(`-${memberId}`);
    expect(result2.payment.midtrans_order_id).toContain(`-${memberId}`);
  });

  it('should throw error when member does not exist', async () => {
    const invalidInput: CreatePaymentInput = {
      member_id: 99999, // Non-existent member ID
      payment_type: 'registration',
      amount: 500000.00
    };

    await expect(createPayment(invalidInput)).rejects.toThrow(/member not found/i);
  });

  it('should handle different amount values correctly', async () => {
    const testCases = [
      { amount: 100.50, expected: 100.50 },
      { amount: 1000000, expected: 1000000 },
      { amount: 99.99, expected: 99.99 }
    ];

    for (const testCase of testCases) {
      const input: CreatePaymentInput = {
        member_id: memberId,
        payment_type: 'registration',
        amount: testCase.amount
      };

      const result = await createPayment(input);
      expect(result.payment.amount).toBe(testCase.expected);
      expect(typeof result.payment.amount).toBe('number');
    }
  });
});