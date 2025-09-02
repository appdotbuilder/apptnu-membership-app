import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { type MemberRenewalInput } from '../schema';
import { renewMembership } from '../handlers/renew_membership';
import { eq } from 'drizzle-orm';

describe('renewMembership', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test input
  const testInput: MemberRenewalInput = {
    member_id: 1
  };

  it('should create renewal payment for active member', async () => {
    // Create test member with active status
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'active',
        membership_start_date: new Date('2023-01-01'),
        membership_end_date: new Date('2024-01-01')
      })
      .execute();

    const result = await renewMembership(testInput);

    // Verify payment response structure
    expect(result.payment.member_id).toEqual(1);
    expect(result.payment.payment_type).toEqual('renewal');
    expect(result.payment.amount).toEqual(100000);
    expect(result.payment.status).toEqual('pending');
    expect(result.payment.midtrans_order_id).toBeDefined();
    expect(result.payment.midtrans_order_id).toMatch(/^APPTNU-RENEWAL-\d+-1$/);
    expect(result.payment.payment_url).toBeDefined();
    expect(result.payment.expires_at).toBeInstanceOf(Date);
    expect(result.payment.created_at).toBeInstanceOf(Date);
    expect(result.payment.id).toBeDefined();

    // Verify payment_url matches expected format
    expect(result.payment_url).toMatch(/^https:\/\/app\.sandbox\.midtrans\.com\/snap\/v1\/transactions\/APPTNU-RENEWAL-\d+-1\/pay$/);
    expect(result.payment_url).toEqual(result.payment.payment_url);

    // Verify expiration is approximately 1 week from now
    const oneWeekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const timeDiff = Math.abs(result.payment.expires_at.getTime() - oneWeekFromNow.getTime());
    expect(timeDiff).toBeLessThan(5000); // Within 5 seconds
  });

  it('should create renewal payment for expired member', async () => {
    // Create test member with expired status
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'B',
        membership_status: 'expired',
        membership_start_date: new Date('2022-01-01'),
        membership_end_date: new Date('2023-01-01')
      })
      .execute();

    const result = await renewMembership(testInput);

    expect(result.payment.member_id).toEqual(1);
    expect(result.payment.payment_type).toEqual('renewal');
    expect(result.payment.amount).toEqual(100000);
    expect(result.payment.status).toEqual('pending');
  });

  it('should save payment to database correctly', async () => {
    // Create test member
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'active'
      })
      .execute();

    const result = await renewMembership(testInput);

    // Verify payment was saved to database
    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, result.payment.id))
      .execute();

    expect(payments).toHaveLength(1);
    const savedPayment = payments[0];
    
    expect(savedPayment.member_id).toEqual(1);
    expect(savedPayment.payment_type).toEqual('renewal');
    expect(parseFloat(savedPayment.amount)).toEqual(100000);
    expect(savedPayment.status).toEqual('pending');
    expect(savedPayment.midtrans_order_id).toBeDefined();
    expect(savedPayment.payment_url).toBeDefined();
    expect(savedPayment.expires_at).toBeInstanceOf(Date);
    expect(savedPayment.paid_at).toBeNull();
    expect(savedPayment.midtrans_transaction_id).toBeNull();
  });

  it('should throw error for non-existent member', async () => {
    // No member created - member_id 1 doesn't exist
    await expect(renewMembership(testInput))
      .rejects.toThrow(/member not found/i);
  });

  it('should throw error for pending member', async () => {
    // Create member with pending status
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending' // Not eligible for renewal
      })
      .execute();

    await expect(renewMembership(testInput))
      .rejects.toThrow(/not eligible for renewal/i);
  });

  it('should throw error for suspended member', async () => {
    // Create member with suspended status
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'suspended' // Not eligible for renewal
      })
      .execute();

    await expect(renewMembership(testInput))
      .rejects.toThrow(/not eligible for renewal/i);
  });

  it('should generate unique order IDs for different renewals', async () => {
    // Create two test members
    await db.insert(membersTable)
      .values([
        {
          university_name: 'Test University 1',
          library_head_name: 'John Doe',
          library_head_phone: '08123456789',
          pic_name: 'Jane Smith',
          pic_phone: '08987654321',
          institution_address: '123 Test St',
          province: 'Test Province',
          institution_email: 'institution1@test.com',
          library_email: 'library1@test.com',
          book_collection_count: 1000,
          accreditation_status: 'A',
          membership_status: 'active'
        },
        {
          university_name: 'Test University 2',
          library_head_name: 'Jane Doe',
          library_head_phone: '08123456780',
          pic_name: 'John Smith',
          pic_phone: '08987654322',
          institution_address: '456 Test Ave',
          province: 'Test Province',
          institution_email: 'institution2@test.com',
          library_email: 'library2@test.com',
          book_collection_count: 2000,
          accreditation_status: 'B',
          membership_status: 'expired'
        }
      ])
      .execute();

    // Create renewals for both members
    const result1 = await renewMembership({ member_id: 1 });
    
    // Small delay to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));
    
    const result2 = await renewMembership({ member_id: 2 });

    // Order IDs should be unique
    expect(result1.payment.midtrans_order_id).not.toEqual(result2.payment.midtrans_order_id);
    
    // Both should follow the expected pattern
    expect(result1.payment.midtrans_order_id).toMatch(/^APPTNU-RENEWAL-\d+-1$/);
    expect(result2.payment.midtrans_order_id).toMatch(/^APPTNU-RENEWAL-\d+-2$/);
  });
});