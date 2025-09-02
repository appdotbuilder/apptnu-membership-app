import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable, notificationsTable, certificatesTable, usersTable } from '../db/schema';
import { type GetMemberByIdInput } from '../schema';
import { deleteMember } from '../handlers/delete_member';
import { eq } from 'drizzle-orm';

// Test input for member deletion
const testInput: GetMemberByIdInput = {
  id: 1
};

describe('deleteMember', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a member with no related records', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        is_connected_to_onesearch: false
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;
    
    const result = await deleteMember({ id: memberId });

    expect(result).toBe(true);

    // Verify member was deleted
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, memberId))
      .execute();

    expect(members).toHaveLength(0);
  });

  it('should delete member and all related records', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        is_connected_to_onesearch: false
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create related user account
    await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'member',
        member_id: memberId
      })
      .execute();

    // Create failed payment (should be deletable)
    const paymentResult = await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'failed',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .returning()
      .execute();

    const paymentId = paymentResult[0].id;

    // Create notification
    await db.insert(notificationsTable)
      .values({
        member_id: memberId,
        payment_id: paymentId,
        phone_number: '08123456789',
        message: 'Test notification',
        status: 'sent'
      })
      .execute();

    // Create certificate
    await db.insert(certificatesTable)
      .values({
        member_id: memberId,
        certificate_number: 'CERT-001',
        qr_code: 'QR123456',
        issued_at: new Date(),
        valid_until: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      })
      .execute();

    const result = await deleteMember({ id: memberId });

    expect(result).toBe(true);

    // Verify all related records were deleted
    const members = await db.select().from(membersTable).where(eq(membersTable.id, memberId)).execute();
    const users = await db.select().from(usersTable).where(eq(usersTable.member_id, memberId)).execute();
    const payments = await db.select().from(paymentsTable).where(eq(paymentsTable.member_id, memberId)).execute();
    const notifications = await db.select().from(notificationsTable).where(eq(notificationsTable.member_id, memberId)).execute();
    const certificates = await db.select().from(certificatesTable).where(eq(certificatesTable.member_id, memberId)).execute();

    expect(members).toHaveLength(0);
    expect(users).toHaveLength(0);
    expect(payments).toHaveLength(0);
    expect(notifications).toHaveLength(0);
    expect(certificates).toHaveLength(0);
  });

  it('should throw error when member does not exist', async () => {
    await expect(deleteMember({ id: 999 })).rejects.toThrow(/Member with ID 999 not found/i);
  });

  it('should prevent deletion of member with successful payments', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        is_connected_to_onesearch: false
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create successful payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'success',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        paid_at: new Date()
      })
      .execute();

    await expect(deleteMember({ id: memberId })).rejects.toThrow(/Cannot delete member with active payments/i);

    // Verify member still exists
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, memberId))
      .execute();

    expect(members).toHaveLength(1);
  });

  it('should allow deletion of member with pending/failed/expired payments', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        is_connected_to_onesearch: false
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create pending payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .execute();

    // Create failed payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'renewal',
        amount: '50000.00',
        status: 'failed',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .execute();

    // Create expired payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'expired',
        expires_at: new Date(Date.now() - 24 * 60 * 60 * 1000)
      })
      .execute();

    const result = await deleteMember({ id: memberId });

    expect(result).toBe(true);

    // Verify member and payments were deleted
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, memberId))
      .execute();

    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.member_id, memberId))
      .execute();

    expect(members).toHaveLength(0);
    expect(payments).toHaveLength(0);
  });

  it('should handle deletion when member has mixed payment statuses', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '08123456789',
        pic_name: 'Jane Smith',
        pic_phone: '08987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.com',
        library_email: 'library@test.com',
        book_collection_count: 1000,
        accreditation_status: 'A',
        is_connected_to_onesearch: false
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create successful payment (should block deletion)
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'registration',
        amount: '100000.00',
        status: 'success',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        paid_at: new Date()
      })
      .execute();

    // Create failed payment
    await db.insert(paymentsTable)
      .values({
        member_id: memberId,
        payment_type: 'renewal',
        amount: '50000.00',
        status: 'failed',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      })
      .execute();

    await expect(deleteMember({ id: memberId })).rejects.toThrow(/Cannot delete member with active payments/i);

    // Verify member still exists
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, memberId))
      .execute();

    expect(members).toHaveLength(1);
  });
});