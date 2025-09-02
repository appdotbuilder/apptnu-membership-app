import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable, notificationsTable, certificatesTable } from '../db/schema';
import { type UpdatePaymentStatusInput } from '../schema';
import { updatePaymentStatus } from '../handlers/update_payment_status';
import { eq } from 'drizzle-orm';

describe('updatePaymentStatus', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test member
  const createTestMember = async () => {
    const members = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 Test St',
        province: 'Test Province',
        institution_email: 'institution@test.edu',
        library_email: 'library@test.edu',
        library_website_url: 'https://library.test.edu',
        opac_url: 'https://opac.test.edu',
        repository_url: 'https://repo.test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 10000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    return members[0];
  };

  // Helper function to create test payment
  const createTestPayment = async (memberId: number, paymentType: 'registration' | 'renewal' = 'registration') => {
    const payments = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: paymentType,
        amount: '200000.00',
        status: 'pending',
        midtrans_order_id: 'ORDER-TEST-123',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .returning()
      .execute();

    return payments[0];
  };

  it('should update payment status to success', async () => {
    const member = await createTestMember();
    const payment = await createTestPayment(member.id);

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement',
      transaction_id: 'TXN-123',
      fraud_status: 'accept'
    };

    const result = await updatePaymentStatus(input);

    expect(result.status).toEqual('success');
    expect(result.midtrans_transaction_id).toEqual('TXN-123');
    expect(result.paid_at).toBeInstanceOf(Date);
    expect(typeof result.amount).toBe('number');
    expect(result.amount).toEqual(200000);
  });

  it('should update member status when payment is successful', async () => {
    const member = await createTestMember();
    await createTestPayment(member.id);

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
    };

    await updatePaymentStatus(input);

    // Check member status updated
    const updatedMembers = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, member.id))
      .execute();

    const updatedMember = updatedMembers[0];
    expect(updatedMember.membership_status).toEqual('active');
    expect(updatedMember.membership_start_date).toBeInstanceOf(Date);
    expect(updatedMember.membership_end_date).toBeInstanceOf(Date);

    // Check membership duration is 1 year
    const startDate = updatedMember.membership_start_date!;
    const endDate = updatedMember.membership_end_date!;
    const yearDiff = endDate.getFullYear() - startDate.getFullYear();
    expect(yearDiff).toEqual(1);
  });

  it('should create notification when payment is successful', async () => {
    const member = await createTestMember();
    const payment = await createTestPayment(member.id);

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
    };

    await updatePaymentStatus(input);

    // Check notification created
    const notifications = await db.select()
      .from(notificationsTable)
      .where(eq(notificationsTable.payment_id, payment.id))
      .execute();

    expect(notifications).toHaveLength(1);
    const notification = notifications[0];
    expect(notification.member_id).toEqual(member.id);
    expect(notification.phone_number).toEqual('+6281234567891');
    expect(notification.message).toContain('Pembayaran berhasil');
    expect(notification.message).toContain(member.university_name);
    expect(notification.status).toEqual('pending');
  });

  it('should create certificate for registration payment', async () => {
    const member = await createTestMember();
    const payment = await createTestPayment(member.id, 'registration');

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
    };

    await updatePaymentStatus(input);

    // Check certificate created
    const certificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, member.id))
      .execute();

    expect(certificates).toHaveLength(1);
    const certificate = certificates[0];
    expect(certificate.member_id).toEqual(member.id);
    expect(certificate.certificate_number).toMatch(/CERT-\d+-\d+/);
    expect(certificate.qr_code).toContain(certificate.certificate_number);
    expect(certificate.qr_code).toContain(member.university_name);
    expect(certificate.issued_at).toBeInstanceOf(Date);
    expect(certificate.valid_until).toBeInstanceOf(Date);
  });

  it('should not create certificate for renewal payment', async () => {
    const member = await createTestMember();
    await createTestPayment(member.id, 'renewal');

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
    };

    await updatePaymentStatus(input);

    // Check no certificate created for renewal
    const certificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, member.id))
      .execute();

    expect(certificates).toHaveLength(0);
  });

  it('should map different Midtrans statuses correctly', async () => {
    const member = await createTestMember();
    
    const testCases = [
      { status: 'settlement', expected: 'success' as const },
      { status: 'capture', expected: 'success' as const },
      { status: 'pending', expected: 'pending' as const },
      { status: 'expire', expected: 'expired' as const },
      { status: 'cancel', expected: 'failed' as const },
      { status: 'deny', expected: 'failed' as const },
      { status: 'failure', expected: 'failed' as const },
      { status: 'unknown_status', expected: 'pending' as const }
    ];

    for (let i = 0; i < testCases.length; i++) {
      const testCase = testCases[i];
      const orderId = `ORDER-TEST-${i}`;
      
      // Create payment for this test case
      await db.insert(paymentsTable)
        .values({
          member_id: member.id,
          payment_type: 'registration',
          amount: '200000.00',
          status: 'pending',
          midtrans_order_id: orderId,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        })
        .execute();

      const input: UpdatePaymentStatusInput = {
        order_id: orderId,
        transaction_status: testCase.status
      };

      const result = await updatePaymentStatus(input);
      expect(result.status).toEqual(testCase.expected);
    }
  });

  it('should not update member status for non-success payments', async () => {
    const member = await createTestMember();
    await createTestPayment(member.id);

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'pending'
    };

    await updatePaymentStatus(input);

    // Check member status not updated
    const updatedMembers = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, member.id))
      .execute();

    const updatedMember = updatedMembers[0];
    expect(updatedMember.membership_status).toEqual('pending');
    expect(updatedMember.membership_start_date).toBeNull();
    expect(updatedMember.membership_end_date).toBeNull();

    // Check no notification created
    const notifications = await db.select()
      .from(notificationsTable)
      .where(eq(notificationsTable.member_id, member.id))
      .execute();

    expect(notifications).toHaveLength(0);
  });

  it('should handle missing transaction_id gracefully', async () => {
    const member = await createTestMember();
    await createTestPayment(member.id);

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
      // transaction_id is optional and not provided
    };

    const result = await updatePaymentStatus(input);

    expect(result.status).toEqual('success');
    expect(result.midtrans_transaction_id).toBeNull();
  });

  it('should throw error when payment not found', async () => {
    const input: UpdatePaymentStatusInput = {
      order_id: 'NON-EXISTENT-ORDER',
      transaction_status: 'settlement'
    };

    await expect(updatePaymentStatus(input)).rejects.toThrow(/Payment not found for order_id/);
  });

  it('should update payment timestamp fields correctly', async () => {
    const member = await createTestMember();
    const payment = await createTestPayment(member.id);
    const beforeUpdate = new Date();

    const input: UpdatePaymentStatusInput = {
      order_id: 'ORDER-TEST-123',
      transaction_status: 'settlement'
    };

    const result = await updatePaymentStatus(input);

    expect(result.paid_at).toBeInstanceOf(Date);
    expect(result.paid_at!.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());

    // Verify original timestamps are preserved
    expect(result.created_at).toEqual(payment.created_at);
    expect(result.expires_at).toEqual(payment.expires_at);
  });
});