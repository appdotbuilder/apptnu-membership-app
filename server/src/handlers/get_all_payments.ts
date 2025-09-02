import { db } from '../db';
import { paymentsTable } from '../db/schema';
import { type GetPaymentsFilterInput, type Payment } from '../schema';
import { eq, and, desc, SQL } from 'drizzle-orm';

export const getAllPayments = async (input?: GetPaymentsFilterInput): Promise<Payment[]> => {
  try {
    // Set default values for pagination
    const limit = input?.limit ?? 50;
    const offset = input?.offset ?? 0;

    // Build conditions array for filtering
    const conditions: SQL<unknown>[] = [];

    if (input?.status) {
      conditions.push(eq(paymentsTable.status, input.status));
    }

    if (input?.payment_type) {
      conditions.push(eq(paymentsTable.payment_type, input.payment_type));
    }

    // Execute query with conditional where clause
    const results = conditions.length > 0
      ? await db.select()
          .from(paymentsTable)
          .where(conditions.length === 1 ? conditions[0] : and(...conditions))
          .orderBy(desc(paymentsTable.created_at))
          .limit(limit)
          .offset(offset)
          .execute()
      : await db.select()
          .from(paymentsTable)
          .orderBy(desc(paymentsTable.created_at))
          .limit(limit)
          .offset(offset)
          .execute();

    // Convert numeric fields back to numbers
    return results.map(payment => ({
      ...payment,
      amount: parseFloat(payment.amount) // Convert string back to number
    }));
  } catch (error) {
    console.error('Get all payments failed:', error);
    throw error;
  }
};