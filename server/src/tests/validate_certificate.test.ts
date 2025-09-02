import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, certificatesTable } from '../db/schema';
import { validateCertificate } from '../handlers/validate_certificate';
import { eq } from 'drizzle-orm';

describe('validateCertificate', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return certificate when valid certificate number is provided', async () => {
    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 University St',
        province: 'Test Province',
        institution_email: 'contact@testuniv.edu',
        library_email: 'library@testuniv.edu',
        library_website_url: 'https://testuniv.edu/library',
        opac_url: 'https://opac.testuniv.edu',
        repository_url: 'https://repo.testuniv.edu',
        is_connected_to_onesearch: true,
        book_collection_count: 50000,
        accreditation_status: 'A',
        membership_status: 'active'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create a valid certificate
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1); // Valid for 1 year

    const certificateResult = await db.insert(certificatesTable)
      .values({
        member_id: memberId,
        certificate_number: 'CERT-2024-001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-2024-001',
        issued_at: new Date(),
        valid_until: futureDate
      })
      .returning()
      .execute();

    const result = await validateCertificate('CERT-2024-001');

    // Verify certificate is returned
    expect(result).not.toBeNull();
    expect(result?.certificate_number).toEqual('CERT-2024-001');
    expect(result?.member_id).toEqual(memberId);
    expect(result?.qr_code).toEqual('https://apptnu.org/validate-certificate/CERT-2024-001');
    expect(result?.id).toBeDefined();
    expect(result?.issued_at).toBeInstanceOf(Date);
    expect(result?.valid_until).toBeInstanceOf(Date);
    expect(result?.created_at).toBeInstanceOf(Date);
  });

  it('should return null when certificate does not exist', async () => {
    const result = await validateCertificate('NON-EXISTENT-CERT');

    expect(result).toBeNull();
  });

  it('should return null when certificate is expired', async () => {
    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 University St',
        province: 'Test Province',
        institution_email: 'contact@testuniv.edu',
        library_email: 'library@testuniv.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 25000,
        accreditation_status: 'B'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create an expired certificate
    const pastDate = new Date();
    pastDate.setFullYear(pastDate.getFullYear() - 1); // Expired 1 year ago

    await db.insert(certificatesTable)
      .values({
        member_id: memberId,
        certificate_number: 'CERT-2023-EXPIRED',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-2023-EXPIRED',
        issued_at: new Date(pastDate.getTime() - 365 * 24 * 60 * 60 * 1000), // Issued 2 years ago
        valid_until: pastDate // Expired 1 year ago
      })
      .execute();

    const result = await validateCertificate('CERT-2023-EXPIRED');

    expect(result).toBeNull();
  });

  it('should return valid certificate when valid_until is in the future', async () => {
    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 University St',
        province: 'Test Province',
        institution_email: 'contact@testuniv.edu',
        library_email: 'library@testuniv.edu',
        is_connected_to_onesearch: true,
        book_collection_count: 75000,
        accreditation_status: 'A'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create certificate that expires in the future (should be valid)
    const futureDate = new Date();
    futureDate.setMinutes(futureDate.getMinutes() + 5); // Expires in 5 minutes

    await db.insert(certificatesTable)
      .values({
        member_id: memberId,
        certificate_number: 'CERT-2024-EDGE',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-2024-EDGE',
        issued_at: new Date(futureDate.getTime() - 24 * 60 * 60 * 1000), // Issued yesterday
        valid_until: futureDate // Expires in 5 minutes
      })
      .execute();

    const result = await validateCertificate('CERT-2024-EDGE');

    // Should return the certificate since it's still valid
    expect(result).not.toBeNull();
    expect(result?.certificate_number).toEqual('CERT-2024-EDGE');
  });

  it('should handle certificate saved to database correctly', async () => {
    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+6281234567890',
        pic_name: 'Jane Smith',
        pic_phone: '+6281234567891',
        institution_address: '123 University St',
        province: 'Test Province',
        institution_email: 'contact@testuniv.edu',
        library_email: 'library@testuniv.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 30000,
        accreditation_status: 'C'
      })
      .returning()
      .execute();

    const memberId = memberResult[0].id;

    // Create certificate
    const futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + 6); // Valid for 6 months

    await db.insert(certificatesTable)
      .values({
        member_id: memberId,
        certificate_number: 'CERT-2024-DB-TEST',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-2024-DB-TEST',
        issued_at: new Date(),
        valid_until: futureDate
      })
      .execute();

    // Validate certificate
    const result = await validateCertificate('CERT-2024-DB-TEST');

    // Verify certificate exists in database
    const certificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.certificate_number, 'CERT-2024-DB-TEST'))
      .execute();

    expect(certificates).toHaveLength(1);
    expect(result).not.toBeNull();
    expect(result?.certificate_number).toEqual('CERT-2024-DB-TEST');
    expect(result?.member_id).toEqual(memberId);
    expect(certificates[0].certificate_number).toEqual(result!.certificate_number);
  });
});