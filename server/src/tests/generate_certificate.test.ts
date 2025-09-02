import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, certificatesTable } from '../db/schema';
import { type GetMemberByIdInput } from '../schema';
import { generateCertificate } from '../handlers/generate_certificate';
import { eq } from 'drizzle-orm';

// Test input
const testInput: GetMemberByIdInput = {
  id: 1
};

// Helper function to create test member
const createTestMember = async (membershipStatus: 'active' | 'expired' | 'pending' | 'suspended' = 'active') => {
  const result = await db.insert(membersTable)
    .values({
      university_name: 'Test University',
      library_head_name: 'John Doe',
      library_head_phone: '+62123456789',
      pic_name: 'Jane Smith',
      pic_phone: '+62987654321',
      institution_address: '123 Test Street',
      province: 'Test Province',
      institution_email: 'test@university.edu',
      library_email: 'library@university.edu',
      library_website_url: 'https://library.university.edu',
      opac_url: 'https://opac.university.edu',
      repository_url: 'https://repo.university.edu',
      is_connected_to_onesearch: true,
      book_collection_count: 50000,
      accreditation_status: 'A',
      membership_status: membershipStatus,
      membership_start_date: new Date('2024-01-01'),
      membership_end_date: new Date('2024-12-31')
    })
    .returning()
    .execute();

  return result[0];
};

describe('generateCertificate', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should generate certificate for active member', async () => {
    // Create test member with active membership
    await createTestMember('active');

    const result = await generateCertificate(testInput);

    // Verify certificate properties
    expect(result.member_id).toBe(1);
    expect(result.certificate_number).toMatch(/^CERT-APPTNU-\d{4}-000001$/);
    expect(result.qr_code).toMatch(/^https:\/\/apptnu\.org\/validate-certificate\/CERT-APPTNU-\d{4}-000001$/);
    expect(result.issued_at).toBeInstanceOf(Date);
    expect(result.valid_until).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.id).toBeDefined();

    // Verify validity period is approximately 1 year
    const oneYear = 365 * 24 * 60 * 60 * 1000;
    const validityPeriod = result.valid_until.getTime() - result.issued_at.getTime();
    expect(Math.abs(validityPeriod - oneYear)).toBeLessThan(1000); // Allow 1 second tolerance
  });

  it('should save certificate to database', async () => {
    await createTestMember('active');

    const result = await generateCertificate(testInput);

    // Verify certificate exists in database
    const certificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.id, result.id))
      .execute();

    expect(certificates).toHaveLength(1);
    expect(certificates[0].member_id).toBe(1);
    expect(certificates[0].certificate_number).toBe(result.certificate_number);
    expect(certificates[0].qr_code).toBe(result.qr_code);
  });

  it('should throw error when member not found', async () => {
    await expect(generateCertificate(testInput)).rejects.toThrow(/member not found/i);
  });

  it('should throw error for non-active member', async () => {
    await createTestMember('pending');

    await expect(generateCertificate(testInput)).rejects.toThrow(/must have active membership/i);
  });

  it('should throw error for expired member', async () => {
    await createTestMember('expired');

    await expect(generateCertificate(testInput)).rejects.toThrow(/must have active membership/i);
  });

  it('should throw error for suspended member', async () => {
    await createTestMember('suspended');

    await expect(generateCertificate(testInput)).rejects.toThrow(/must have active membership/i);
  });

  it('should throw error if member already has valid certificate', async () => {
    await createTestMember('active');

    // Create existing valid certificate
    const futureDate = new Date(Date.now() + 100 * 24 * 60 * 60 * 1000); // 100 days from now
    await db.insert(certificatesTable)
      .values({
        member_id: 1,
        certificate_number: 'CERT-EXISTING-2024-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-EXISTING-2024-000001',
        issued_at: new Date(),
        valid_until: futureDate
      })
      .execute();

    await expect(generateCertificate(testInput)).rejects.toThrow(/already has a valid certificate/i);
  });

  it('should allow certificate generation if existing certificate is expired', async () => {
    await createTestMember('active');

    // Create expired certificate
    const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
    await db.insert(certificatesTable)
      .values({
        member_id: 1,
        certificate_number: 'CERT-EXPIRED-2023-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-EXPIRED-2023-000001',
        issued_at: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000), // Over a year ago
        valid_until: pastDate
      })
      .execute();

    const result = await generateCertificate(testInput);

    expect(result.member_id).toBe(1);
    expect(result.certificate_number).toMatch(/^CERT-APPTNU-\d{4}-000001$/);

    // Verify both certificates exist in database
    const certificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, 1))
      .execute();

    expect(certificates).toHaveLength(2);
  });

  it('should generate different certificate numbers for different members', async () => {
    // Create first member
    await createTestMember('active');

    // Create second member
    await db.insert(membersTable)
      .values({
        university_name: 'Second University',
        library_head_name: 'Alice Johnson',
        library_head_phone: '+62111222333',
        pic_name: 'Bob Wilson',
        pic_phone: '+62444555666',
        institution_address: '456 Second Street',
        province: 'Second Province',
        institution_email: 'test@second-university.edu',
        library_email: 'library@second-university.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 30000,
        accreditation_status: 'B',
        membership_status: 'active',
        membership_start_date: new Date('2024-01-01'),
        membership_end_date: new Date('2024-12-31')
      })
      .execute();

    const firstCert = await generateCertificate({ id: 1 });
    const secondCert = await generateCertificate({ id: 2 });

    expect(firstCert.certificate_number).toMatch(/000001$/);
    expect(secondCert.certificate_number).toMatch(/000002$/);
    expect(firstCert.certificate_number).not.toBe(secondCert.certificate_number);
  });

  it('should generate certificate number with current year', async () => {
    await createTestMember('active');

    const result = await generateCertificate(testInput);
    const currentYear = new Date().getFullYear();

    expect(result.certificate_number).toContain(currentYear.toString());
    expect(result.qr_code).toContain(result.certificate_number);
  });
});