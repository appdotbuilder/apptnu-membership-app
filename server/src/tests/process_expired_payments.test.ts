import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { paymentsTable, membersTable, notificationsTable, usersTable } from '../db/schema';
import { processExpiredPayments } from '../handlers/process_expired_payments';
import { eq } from 'drizzle-orm';

describe('processExpiredPayments', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should process expired payments and return correct count', async () => {
    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        library_website_url: 'https://test.edu',
        opac_url: 'https://opac.test.edu',
        repository_url: 'https://repo.test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create test payments - some expired, some not
    const now = new Date();
    const expiredDate = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 1 day ago
    const futureDate = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 1 day from now

    // Create expired payments
    const expiredPayment1 = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    const expiredPayment2 = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'renewal',
        amount: '50000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    // Create non-expired payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: futureDate
      })
      .execute();

    // Create already expired payment (should not be processed)
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'expired',
        expires_at: expiredDate
      })
      .execute();

    // Process expired payments
    const result = await processExpiredPayments();

    // Verify result
    expect(result.expiredCount).toBe(2);
    expect(result.processedIds).toHaveLength(2);
    expect(result.processedIds).toContain(expiredPayment1[0].id);
    expect(result.processedIds).toContain(expiredPayment2[0].id);
  });

  it('should update payment status to expired', async () => {
    // Create a test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create expired payment
    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago
    const paymentResult = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    const paymentId = paymentResult[0].id;

    // Process expired payments
    await processExpiredPayments();

    // Verify payment status was updated
    const updatedPayments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, paymentId))
      .execute();

    expect(updatedPayments).toHaveLength(1);
    expect(updatedPayments[0].status).toBe('expired');
    expect(updatedPayments[0].updated_at).toBeInstanceOf(Date);
  });

  it('should create notifications for expired payments', async () => {
    // Create a test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create expired payment
    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago
    const paymentResult = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    const paymentId = paymentResult[0].id;

    // Process expired payments
    await processExpiredPayments();

    // Verify notification was created
    const notifications = await db.select()
      .from(notificationsTable)
      .where(eq(notificationsTable.payment_id, paymentId))
      .execute();

    expect(notifications).toHaveLength(1);
    expect(notifications[0].member_id).toBe(memberId);
    expect(notifications[0].payment_id).toBe(paymentId);
    expect(notifications[0].phone_number).toBe('+62987654321');
    expect(notifications[0].message).toContain('payment for registration has expired');
    expect(notifications[0].status).toBe('pending');
  });

  it('should return empty result when no expired payments exist', async () => {
    // Create a test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create future payment (not expired)
    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // 1 day from now
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: futureDate
      })
      .execute();

    // Process expired payments
    const result = await processExpiredPayments();

    // Verify no payments were processed
    expect(result.expiredCount).toBe(0);
    expect(result.processedIds).toHaveLength(0);
  });

  it('should only process pending payments, not already expired ones', async () => {
    // Create a test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago

    // Create payment that's already expired
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'expired',
        expires_at: expiredDate
      })
      .execute();

    // Create payment that's already successful
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'renewal',
        amount: '50000.00',
        status: 'success',
        expires_at: expiredDate
      })
      .execute();

    // Process expired payments
    const result = await processExpiredPayments();

    // Verify no payments were processed
    expect(result.expiredCount).toBe(0);
    expect(result.processedIds).toHaveLength(0);
  });

  it('should handle multiple expired payments for different members', async () => {
    // Create first test member
    const member1Result = await db.insert(membersTable)
      .values({
        university_name: 'University One',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution1@test.com',
        library_email: 'library1@test.com',
        is_connected_to_onesearch: false,
        book_collection_count: 1000,
        accreditation_status: 'A',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    // Create second test member
    const member2Result = await db.insert(membersTable)
      .values({
        university_name: 'University Two',
        library_head_name: 'Bob Wilson',
        library_head_phone: '+62123456788',
        pic_name: 'Alice Johnson',
        pic_phone: '+62987654322',
        institution_address: '456 Test Avenue',
        province: 'Another Province',
        institution_email: 'institution2@test.com',
        library_email: 'library2@test.com',
        is_connected_to_onesearch: true,
        book_collection_count: 2000,
        accreditation_status: 'B',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    const member1Id = member1Result[0].id;
    const member2Id = member2Result[0].id;

    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago

    // Create expired payments for both members
    const payment1Result = await db.insert(paymentsTable)
      .values({
        member_id: member1Id,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    const payment2Result = await db.insert(paymentsTable)
      .values({
        member_id: member2Id,
        payment_type: 'renewal',
        amount: '50000.00',
        status: 'pending',
        expires_at: expiredDate
      })
      .returning()
      .execute();

    // Process expired payments
    const result = await processExpiredPayments();

    // Verify result
    expect(result.expiredCount).toBe(2);
    expect(result.processedIds).toHaveLength(2);
    expect(result.processedIds).toContain(payment1Result[0].id);
    expect(result.processedIds).toContain(payment2Result[0].id);

    // Verify notifications were created for both members
    const notifications = await db.select()
      .from(notificationsTable)
      .execute();

    expect(notifications).toHaveLength(2);
    
    // Check that we have notifications for both members
    const memberIds = notifications.map(n => n.member_id);
    expect(memberIds).toContain(member1Id);
    expect(memberIds).toContain(member2Id);
  });
});