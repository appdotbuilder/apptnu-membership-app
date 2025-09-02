import { db } from '../db';
import { certificatesTable } from '../db/schema';
import { type GetMemberByIdInput, type Certificate } from '../schema';
import { eq, desc } from 'drizzle-orm';

export const getMemberCertificates = async (input: GetMemberByIdInput): Promise<Certificate[]> => {
  try {
    // Query all certificates for the specific member, ordered by issued_at (newest first)
    const results = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, input.id))
      .orderBy(desc(certificatesTable.issued_at))
      .execute();

    // Return the certificates (no numeric conversion needed for this table)
    return results;
  } catch (error) {
    console.error('Failed to fetch member certificates:', error);
    throw error;
  }
};