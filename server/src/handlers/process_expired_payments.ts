import { db } from '../db';
import { paymentsTable, notificationsTable, membersTable } from '../db/schema';
import { eq, and, lt } from 'drizzle-orm';

export interface ProcessExpiredPaymentsResult {
  expiredCount: number;
  processedIds: number[];
}

export async function processExpiredPayments(): Promise<ProcessExpiredPaymentsResult> {
  try {
    const now = new Date();
    
    // Find all pending payments that have expired
    const expiredPayments = await db.select()
      .from(paymentsTable)
      .where(
        and(
          eq(paymentsTable.status, 'pending'),
          lt(paymentsTable.expires_at, now)
        )
      )
      .execute();

    if (expiredPayments.length === 0) {
      return {
        expiredCount: 0,
        processedIds: []
      };
    }

    const expiredIds = expiredPayments.map(payment => payment.id);

    // Update all expired payments to 'expired' status
    await db.update(paymentsTable)
      .set({ 
        status: 'expired',
        updated_at: now
      })
      .where(
        and(
          eq(paymentsTable.status, 'pending'),
          lt(paymentsTable.expires_at, now)
        )
      )
      .execute();

    // Create notifications for expired payments
    const notificationPromises = expiredPayments.map(async (payment) => {
      // Get member details for phone number (we'll use pic_phone as notification phone)
      const memberResult = await db.select({
        pic_phone: membersTable.pic_phone
      })
        .from(membersTable)
        .where(eq(membersTable.id, payment.member_id))
        .execute();

      if (memberResult.length > 0) {
        // Create notification record for expired payment
        await db.insert(notificationsTable)
          .values({
            member_id: payment.member_id,
            payment_id: payment.id,
            phone_number: memberResult[0].pic_phone,
            message: `Your payment for ${payment.payment_type} has expired. Please make a new payment to continue your membership.`,
            status: 'pending'
          })
          .execute();
      }
    });

    await Promise.all(notificationPromises);

    return {
      expiredCount: expiredPayments.length,
      processedIds: expiredIds
    };

  } catch (error) {
    console.error('Processing expired payments failed:', error);
    throw error;
  }
}