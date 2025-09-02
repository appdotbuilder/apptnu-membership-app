import { db } from '../db';
import { membersTable, paymentsTable, notificationsTable, certificatesTable, usersTable } from '../db/schema';
import { type GetMemberByIdInput } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function deleteMember(input: GetMemberByIdInput): Promise<boolean> {
  try {
    // 1. Verify that member exists
    const memberExists = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.id))
      .execute();

    if (memberExists.length === 0) {
      throw new Error(`Member with ID ${input.id} not found`);
    }

    // 2. Check if member can be deleted (no active/success payments)
    const activePayments = await db.select()
      .from(paymentsTable)
      .where(
        and(
          eq(paymentsTable.member_id, input.id),
          eq(paymentsTable.status, 'success')
        )
      )
      .execute();

    if (activePayments.length > 0) {
      throw new Error(`Cannot delete member with active payments. Member has ${activePayments.length} successful payment(s).`);
    }

    // 3. Delete related records in proper order (to handle foreign key constraints)
    
    // Delete certificates
    await db.delete(certificatesTable)
      .where(eq(certificatesTable.member_id, input.id))
      .execute();

    // Delete notifications
    await db.delete(notificationsTable)
      .where(eq(notificationsTable.member_id, input.id))
      .execute();

    // Delete payments
    await db.delete(paymentsTable)
      .where(eq(paymentsTable.member_id, input.id))
      .execute();

    // Delete associated user account (if exists)
    await db.delete(usersTable)
      .where(eq(usersTable.member_id, input.id))
      .execute();

    // 4. Delete member record from database
    const deleteResult = await db.delete(membersTable)
      .where(eq(membersTable.id, input.id))
      .execute();

    // 5. Return success status
    return (deleteResult.rowCount ?? 0) > 0;
  } catch (error) {
    console.error('Member deletion failed:', error);
    throw error;
  }
}