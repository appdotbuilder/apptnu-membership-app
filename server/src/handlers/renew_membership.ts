import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { type MemberRenewalInput, type PaymentResponse } from '../schema';
import { eq } from 'drizzle-orm';

export const renewMembership = async (input: MemberRenewalInput): Promise<PaymentResponse> => {
  try {
    // 1. Verify that the member exists
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.member_id))
      .execute();

    if (members.length === 0) {
      throw new Error('Member not found');
    }

    const member = members[0];

    // 2. Check if member is eligible for renewal (must be active or expired)
    if (!['active', 'expired'].includes(member.membership_status)) {
      throw new Error('Member is not eligible for renewal');
    }

    // 3. Create a new payment record for renewal
    const orderId = `APPTNU-RENEWAL-${Date.now()}-${input.member_id}`;
    const renewalAmount = 100000; // Rp 100,000 for renewal
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 1 week from now
    const paymentUrl = `https://app.sandbox.midtrans.com/snap/v1/transactions/${orderId}/pay`;

    const result = await db.insert(paymentsTable)
      .values({
        member_id: input.member_id,
        payment_type: 'renewal',
        amount: renewalAmount.toString(), // Convert to string for numeric column
        status: 'pending',
        midtrans_order_id: orderId,
        payment_url: paymentUrl,
        expires_at: expiresAt
      })
      .returning()
      .execute();

    const payment = result[0];

    // Convert numeric fields back to numbers before returning
    return {
      payment: {
        ...payment,
        amount: parseFloat(payment.amount)
      },
      payment_url: paymentUrl
    };
  } catch (error) {
    console.error('Membership renewal failed:', error);
    throw error;
  }
};