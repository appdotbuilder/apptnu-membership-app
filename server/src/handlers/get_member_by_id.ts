import { db } from '../db';
import { membersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type GetMemberByIdInput, type Member } from '../schema';

export const getMemberById = async (input: GetMemberByIdInput): Promise<Member | null> => {
  try {
    // Query the database for member by ID
    const results = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.id))
      .execute();

    // Return null if member not found
    if (results.length === 0) {
      return null;
    }

    // Return the member data
    const member = results[0];
    return {
      ...member,
      // Note: No numeric field conversions needed for this table
      // All numeric fields are integers or booleans which don't require parseFloat
    };
  } catch (error) {
    console.error('Failed to get member by ID:', error);
    throw error;
  }
};