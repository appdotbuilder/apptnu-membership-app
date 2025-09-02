import { db } from '../db';
import { notificationsTable, membersTable } from '../db/schema';
import { type SendNotificationInput, type Notification } from '../schema';
import { eq } from 'drizzle-orm';

export const sendWhatsAppNotification = async (input: SendNotificationInput): Promise<Notification> => {
  try {
    // Verify member exists
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.member_id))
      .execute();

    if (members.length === 0) {
      throw new Error(`Member with ID ${input.member_id} not found`);
    }

    // Create notification record with pending status
    const pendingNotification = await db.insert(notificationsTable)
      .values({
        member_id: input.member_id,
        payment_id: input.payment_id,
        phone_number: input.phone_number,
        message: input.message,
        status: 'pending'
      })
      .returning()
      .execute();

    const notification = pendingNotification[0];

    // Simulate WhatsApp API call (Fonnte API simulation)
    const isSuccess = await simulateWhatsAppAPI(input.phone_number, input.message);

    // Update notification status based on API response
    const updatedNotification = await db.update(notificationsTable)
      .set({
        status: isSuccess ? 'sent' : 'failed',
        sent_at: isSuccess ? new Date() : null
      })
      .where(eq(notificationsTable.id, notification.id))
      .returning()
      .execute();

    return updatedNotification[0];
  } catch (error) {
    console.error('WhatsApp notification failed:', error);
    throw error;
  }
};

// Simulate WhatsApp API call (Fonnte API)
async function simulateWhatsAppAPI(phoneNumber: string, message: string): Promise<boolean> {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 100));

  // Simulate different scenarios based on phone number for testing
  if (phoneNumber.includes('invalid')) {
    return false; // Simulate failed API call for testing
  }

  // Simulate successful API call
  return true;
}