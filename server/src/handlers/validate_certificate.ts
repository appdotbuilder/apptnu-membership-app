import { db } from '../db';
import { certificatesTable } from '../db/schema';
import { type Certificate } from '../schema';
import { eq, and, gte } from 'drizzle-orm';

export async function validateCertificate(certificateNumber: string): Promise<Certificate | null> {
  try {
    // Query certificate by certificate number and check if it's still valid
    const results = await db.select()
      .from(certificatesTable)
      .where(
        and(
          eq(certificatesTable.certificate_number, certificateNumber),
          gte(certificatesTable.valid_until, new Date()) // Certificate must not be expired
        )
      )
      .execute();

    if (results.length === 0) {
      return null; // Certificate not found or expired
    }

    const certificate = results[0];
    
    return {
      id: certificate.id,
      member_id: certificate.member_id,
      certificate_number: certificate.certificate_number,
      qr_code: certificate.qr_code,
      issued_at: certificate.issued_at,
      valid_until: certificate.valid_until,
      created_at: certificate.created_at
    };
  } catch (error) {
    console.error('Certificate validation failed:', error);
    throw error;
  }
}