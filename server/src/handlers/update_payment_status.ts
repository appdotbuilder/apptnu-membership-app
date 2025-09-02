import { db } from '../db';
import { paymentsTable, membersTable, notificationsTable, certificatesTable } from '../db/schema';
import { type UpdatePaymentStatusInput, type Payment } from '../schema';
import { eq } from 'drizzle-orm';

export const updatePaymentStatus = async (input: UpdatePaymentStatusInput): Promise<Payment> => {
  try {
    // Find payment by Midtrans order_id
    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.midtrans_order_id, input.order_id))
      .execute();

    if (payments.length === 0) {
      throw new Error(`Payment not found for order_id: ${input.order_id}`);
    }

    const payment = payments[0];

    // Map Midtrans status to our payment status
    let paymentStatus: 'pending' | 'success' | 'expired' | 'failed' = 'pending';
    
    switch (input.transaction_status) {
      case 'settlement':
      case 'capture':
        paymentStatus = 'success';
        break;
      case 'pending':
        paymentStatus = 'pending';
        break;
      case 'expire':
        paymentStatus = 'expired';
        break;
      case 'cancel':
      case 'deny':
      case 'failure':
        paymentStatus = 'failed';
        break;
      default:
        paymentStatus = 'pending';
    }

    // Update payment record
    const updatedPayments = await db.update(paymentsTable)
      .set({
        status: paymentStatus,
        midtrans_transaction_id: input.transaction_id || null,
        paid_at: paymentStatus === 'success' ? new Date() : null,
        updated_at: new Date()
      })
      .where(eq(paymentsTable.id, payment.id))
      .returning()
      .execute();

    const updatedPayment = updatedPayments[0];

    // If payment is successful, update member status and handle business logic
    if (paymentStatus === 'success') {
      // Update member's membership status and dates
      const membershipStartDate = new Date();
      const membershipEndDate = new Date();
      membershipEndDate.setFullYear(membershipEndDate.getFullYear() + 1); // 1 year membership

      await db.update(membersTable)
        .set({
          membership_status: 'active',
          membership_start_date: membershipStartDate,
          membership_end_date: membershipEndDate,
          updated_at: new Date()
        })
        .where(eq(membersTable.id, payment.member_id))
        .execute();

      // Get member details for notifications and certificate
      const members = await db.select()
        .from(membersTable)
        .where(eq(membersTable.id, payment.member_id))
        .execute();

      if (members.length > 0) {
        const member = members[0];

        // Create WhatsApp notification
        await db.insert(notificationsTable)
          .values({
            member_id: payment.member_id,
            payment_id: payment.id,
            phone_number: member.pic_phone,
            message: `Pembayaran berhasil! Keanggotaan ${member.university_name} telah aktif hingga ${membershipEndDate.toLocaleDateString('id-ID')}.`,
            status: 'pending'
          })
          .execute();

        // Generate certificate if it's a new registration
        if (payment.payment_type === 'registration') {
          const certificateNumber = `CERT-${member.id}-${Date.now()}`;
          const qrCode = `${certificateNumber}|${member.university_name}|${membershipStartDate.getTime()}`;

          await db.insert(certificatesTable)
            .values({
              member_id: payment.member_id,
              certificate_number: certificateNumber,
              qr_code: qrCode,
              issued_at: new Date(),
              valid_until: membershipEndDate
            })
            .execute();
        }
      }
    }

    // Convert numeric field back to number
    return {
      ...updatedPayment,
      amount: parseFloat(updatedPayment.amount)
    };
  } catch (error) {
    console.error('Payment status update failed:', error);
    throw error;
  }
};