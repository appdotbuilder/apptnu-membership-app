import { db } from '../db';
import { paymentsTable } from '../db/schema';
import { type GetPaymentsByMemberInput, type Payment } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getPaymentsByMember(input: GetPaymentsByMemberInput): Promise<Payment[]> {
  try {
    // Query all payments for the specific member, ordered by creation date (newest first)
    const results = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.member_id, input.member_id))
      .orderBy(desc(paymentsTable.created_at))
      .execute();

    // Convert numeric fields back to numbers before returning
    return results.map(payment => ({
      ...payment,
      amount: parseFloat(payment.amount) // Convert string back to number
    }));
  } catch (error) {
    console.error('Failed to get payments by member:', error);
    throw error;
  }
}