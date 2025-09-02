import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, notificationsTable, paymentsTable } from '../db/schema';
import { type SendNotificationInput } from '../schema';
import { sendWhatsAppNotification } from '../handlers/send_whatsapp_notification';
import { eq } from 'drizzle-orm';

describe('sendWhatsAppNotification', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testMemberId: number;
  let testPaymentId: number;

  beforeEach(async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 Test Street',
        province: 'Jakarta',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        library_website_url: 'https://library.test.com',
        opac_url: 'https://opac.test.com',
        repository_url: 'https://repo.test.com',
        is_connected_to_onesearch: true,
        book_collection_count: 10000,
        accreditation_status: 'A',
        membership_status: 'active',
        membership_start_date: new Date(),
        membership_end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      })
      .returning()
      .execute();

    testMemberId = memberResult[0].id;

    // Create test payment
    const paymentResult = await db.insert(paymentsTable)
      .values({
        member_id: testMemberId,
        payment_type: 'registration',
        amount: '500000.00',
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .returning()
      .execute();

    testPaymentId = paymentResult[0].id;
  });

  it('should create notification and simulate successful WhatsApp send', async () => {
    const input: SendNotificationInput = {
      member_id: testMemberId,
      payment_id: testPaymentId,
      phone_number: '+6281234567890',
      message: 'Your membership payment is due. Please complete payment to continue your membership.'
    };

    const result = await sendWhatsAppNotification(input);

    // Verify notification properties
    expect(result.id).toBeDefined();
    expect(result.member_id).toEqual(testMemberId);
    expect(result.payment_id).toEqual(testPaymentId);
    expect(result.phone_number).toEqual('+6281234567890');
    expect(result.message).toEqual(input.message);
    expect(result.status).toEqual('sent');
    expect(result.sent_at).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save notification to database with sent status', async () => {
    const input: SendNotificationInput = {
      member_id: testMemberId,
      payment_id: testPaymentId,
      phone_number: '+6281234567890',
      message: 'Test notification message'
    };

    const result = await sendWhatsAppNotification(input);

    // Query database to verify notification was saved
    const notifications = await db.select()
      .from(notificationsTable)
      .where(eq(notificationsTable.id, result.id))
      .execute();

    expect(notifications).toHaveLength(1);
    expect(notifications[0].member_id).toEqual(testMemberId);
    expect(notifications[0].payment_id).toEqual(testPaymentId);
    expect(notifications[0].phone_number).toEqual('+6281234567890');
    expect(notifications[0].message).toEqual('Test notification message');
    expect(notifications[0].status).toEqual('sent');
    expect(notifications[0].sent_at).toBeInstanceOf(Date);
  });

  it('should handle notification without payment_id', async () => {
    const input: SendNotificationInput = {
      member_id: testMemberId,
      payment_id: null,
      phone_number: '+6281234567890',
      message: 'General notification without payment reference'
    };

    const result = await sendWhatsAppNotification(input);

    expect(result.member_id).toEqual(testMemberId);
    expect(result.payment_id).toBeNull();
    expect(result.status).toEqual('sent');
  });

  it('should simulate failed WhatsApp API call', async () => {
    const input: SendNotificationInput = {
      member_id: testMemberId,
      payment_id: testPaymentId,
      phone_number: '+628invalid1234567890', // Phone with 'invalid' triggers failure simulation
      message: 'This message should fail to send'
    };

    const result = await sendWhatsAppNotification(input);

    expect(result.status).toEqual('failed');
    expect(result.sent_at).toBeNull();
  });

  it('should throw error when member does not exist', async () => {
    const input: SendNotificationInput = {
      member_id: 99999, // Non-existent member ID
      payment_id: null,
      phone_number: '+6281234567890',
      message: 'Test message'
    };

    await expect(sendWhatsAppNotification(input)).rejects.toThrow(/Member with ID 99999 not found/i);
  });

  it('should handle various phone number formats', async () => {
    const phoneNumbers = [
      '+6281234567890',
      '081234567890',
      '6281234567890'
    ];

    for (const phoneNumber of phoneNumbers) {
      const input: SendNotificationInput = {
        member_id: testMemberId,
        payment_id: null,
        phone_number: phoneNumber,
        message: `Test message for ${phoneNumber}`
      };

      const result = await sendWhatsAppNotification(input);
      expect(result.status).toEqual('sent');
      expect(result.phone_number).toEqual(phoneNumber);
    }
  });

  it('should handle long messages', async () => {
    const longMessage = 'A'.repeat(1000); // 1000 character message

    const input: SendNotificationInput = {
      member_id: testMemberId,
      payment_id: testPaymentId,
      phone_number: '+6281234567890',
      message: longMessage
    };

    const result = await sendWhatsAppNotification(input);

    expect(result.message).toEqual(longMessage);
    expect(result.status).toEqual('sent');
  });

  it('should create multiple notifications for same member', async () => {
    const inputs: SendNotificationInput[] = [
      {
        member_id: testMemberId,
        payment_id: testPaymentId,
        phone_number: '+6281234567890',
        message: 'First notification'
      },
      {
        member_id: testMemberId,
        payment_id: null,
        phone_number: '+6281234567890',
        message: 'Second notification'
      }
    ];

    const results = await Promise.all(inputs.map(input => sendWhatsAppNotification(input)));

    expect(results).toHaveLength(2);
    expect(results[0].message).toEqual('First notification');
    expect(results[1].message).toEqual('Second notification');

    // Verify both are saved in database
    const notifications = await db.select()
      .from(notificationsTable)
      .where(eq(notificationsTable.member_id, testMemberId))
      .execute();

    expect(notifications).toHaveLength(2);
  });
});