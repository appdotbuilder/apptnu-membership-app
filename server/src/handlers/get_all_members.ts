import { db } from '../db';
import { membersTable } from '../db/schema';
import { type Member } from '../schema';
import { desc } from 'drizzle-orm';

export const getAllMembers = async (): Promise<Member[]> => {
  try {
    // Query all members, ordered by creation date (newest first)
    const results = await db.select()
      .from(membersTable)
      .orderBy(desc(membersTable.created_at))
      .execute();

    // Return results directly as no numeric conversions are needed for this table
    return results;
  } catch (error) {
    console.error('Failed to get all members:', error);
    throw error;
  }
};