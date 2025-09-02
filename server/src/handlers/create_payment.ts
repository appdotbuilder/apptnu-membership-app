import { db } from '../db';
import { paymentsTable, membersTable } from '../db/schema';
import { type CreatePaymentInput, type PaymentResponse } from '../schema';
import { eq } from 'drizzle-orm';

export async function createPayment(input: CreatePaymentInput): Promise<PaymentResponse> {
  try {
    // First, verify that the member exists
    const member = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.member_id))
      .execute();

    if (member.length === 0) {
      throw new Error('Member not found');
    }

    // Generate unique order ID for Midtrans integration
    const orderId = `APPTNU-${Date.now()}-${input.member_id}`;
    
    // Set payment expiration to 1 week from creation
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    
    // Create payment URL for Midtrans (simulated)
    const paymentUrl = `https://app.sandbox.midtrans.com/snap/v1/transactions/${orderId}/pay`;

    // Insert payment record
    const result = await db.insert(paymentsTable)
      .values({
        member_id: input.member_id,
        payment_type: input.payment_type,
        amount: input.amount.toString(), // Convert number to string for numeric column
        status: 'pending',
        midtrans_order_id: orderId,
        midtrans_transaction_id: null,
        payment_url: paymentUrl,
        paid_at: null,
        expires_at: expiresAt
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const payment = result[0];
    const paymentResponse = {
      ...payment,
      amount: parseFloat(payment.amount) // Convert string back to number
    };

    return {
      payment: paymentResponse,
      payment_url: paymentUrl
    };
  } catch (error) {
    console.error('Payment creation failed:', error);
    throw error;
  }
}