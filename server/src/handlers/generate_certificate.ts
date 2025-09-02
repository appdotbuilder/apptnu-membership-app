import { db } from '../db';
import { membersTable, certificatesTable } from '../db/schema';
import { type GetMemberByIdInput, type Certificate } from '../schema';
import { eq } from 'drizzle-orm';

export const generateCertificate = async (input: GetMemberByIdInput): Promise<Certificate> => {
  try {
    // 1. Verify that member exists and has active membership
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, input.id))
      .execute();

    if (members.length === 0) {
      throw new Error('Member not found');
    }

    const member = members[0];

    if (member.membership_status !== 'active') {
      throw new Error('Member must have active membership to generate certificate');
    }

    // Check if member already has a valid certificate
    const existingCertificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, input.id))
      .execute();

    const now = new Date();
    const validCertificate = existingCertificates.find(cert => cert.valid_until > now);

    if (validCertificate) {
      throw new Error('Member already has a valid certificate');
    }

    // 2. Generate unique certificate number
    const certificateNumber = `CERT-APPTNU-${new Date().getFullYear()}-${String(input.id).padStart(6, '0')}`;

    // 3. Create QR code for certificate validation
    const qrCode = `https://apptnu.org/validate-certificate/${certificateNumber}`;

    // 4. Set certificate validity period (1 year from issue)
    const issuedAt = new Date();
    const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year validity

    // 5. Save certificate record to database
    const result = await db.insert(certificatesTable)
      .values({
        member_id: input.id,
        certificate_number: certificateNumber,
        qr_code: qrCode,
        issued_at: issuedAt,
        valid_until: validUntil
      })
      .returning()
      .execute();

    // 6. Return certificate data for PDF generation
    return result[0];
  } catch (error) {
    console.error('Certificate generation failed:', error);
    throw error;
  }
};