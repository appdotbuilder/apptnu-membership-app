import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, certificatesTable } from '../db/schema';
import { type GetMemberByIdInput } from '../schema';
import { getMemberCertificates } from '../handlers/get_member_certificates';
import { eq } from 'drizzle-orm';

// Test input
const testInput: GetMemberByIdInput = {
  id: 1
};

describe('getMemberCertificates', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when member has no certificates', async () => {
    // Create a member first
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+628123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+628987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.edu',
        library_email: 'library@test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 10000,
        accreditation_status: 'A'
      })
      .execute();

    const result = await getMemberCertificates(testInput);

    expect(result).toEqual([]);
    expect(result).toHaveLength(0);
  });

  it('should return certificates for a member', async () => {
    // Create a member first
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+628123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+628987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.edu',
        library_email: 'library@test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 10000,
        accreditation_status: 'A'
      })
      .execute();

    // Create certificates for the member
    const certificateData = [
      {
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2024-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000001',
        issued_at: new Date('2024-01-15'),
        valid_until: new Date('2025-01-15')
      },
      {
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2023-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2023-000001',
        issued_at: new Date('2023-01-15'),
        valid_until: new Date('2024-01-15')
      }
    ];

    await db.insert(certificatesTable)
      .values(certificateData)
      .execute();

    const result = await getMemberCertificates(testInput);

    // Should return 2 certificates
    expect(result).toHaveLength(2);

    // Verify certificate fields
    expect(result[0].member_id).toEqual(1);
    expect(result[0].certificate_number).toEqual('CERT-APPTNU-2024-000001');
    expect(result[0].qr_code).toEqual('https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000001');
    expect(result[0].issued_at).toBeInstanceOf(Date);
    expect(result[0].valid_until).toBeInstanceOf(Date);
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].id).toBeDefined();

    // Verify the second certificate
    expect(result[1].member_id).toEqual(1);
    expect(result[1].certificate_number).toEqual('CERT-APPTNU-2023-000001');
  });

  it('should return certificates ordered by issued_at (newest first)', async () => {
    // Create a member first
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+628123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+628987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.edu',
        library_email: 'library@test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 10000,
        accreditation_status: 'A'
      })
      .execute();

    // Create certificates with different issued dates (insert in random order)
    const certificateData = [
      {
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2022-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2022-000001',
        issued_at: new Date('2022-06-15'), // Oldest
        valid_until: new Date('2023-06-15')
      },
      {
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2024-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000001',
        issued_at: new Date('2024-03-10'), // Newest
        valid_until: new Date('2025-03-10')
      },
      {
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2023-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2023-000001',
        issued_at: new Date('2023-09-20'), // Middle
        valid_until: new Date('2024-09-20')
      }
    ];

    await db.insert(certificatesTable)
      .values(certificateData)
      .execute();

    const result = await getMemberCertificates(testInput);

    expect(result).toHaveLength(3);

    // Should be ordered by issued_at descending (newest first)
    expect(result[0].certificate_number).toEqual('CERT-APPTNU-2024-000001'); // 2024 first
    expect(result[1].certificate_number).toEqual('CERT-APPTNU-2023-000001'); // 2023 second
    expect(result[2].certificate_number).toEqual('CERT-APPTNU-2022-000001'); // 2022 last

    // Verify the dates are in descending order
    expect(result[0].issued_at >= result[1].issued_at).toBe(true);
    expect(result[1].issued_at >= result[2].issued_at).toBe(true);
  });

  it('should only return certificates for the specified member', async () => {
    // Create two members
    await db.insert(membersTable)
      .values([
        {
          university_name: 'Test University 1',
          library_head_name: 'John Doe',
          library_head_phone: '+628123456789',
          pic_name: 'Jane Smith',
          pic_phone: '+628987654321',
          institution_address: '123 Test Street',
          province: 'Test Province',
          institution_email: 'institution1@test.edu',
          library_email: 'library1@test.edu',
          is_connected_to_onesearch: false,
          book_collection_count: 10000,
          accreditation_status: 'A'
        },
        {
          university_name: 'Test University 2',
          library_head_name: 'Alice Johnson',
          library_head_phone: '+628111222333',
          pic_name: 'Bob Wilson',
          pic_phone: '+628444555666',
          institution_address: '456 Another Street',
          province: 'Another Province',
          institution_email: 'institution2@test.edu',
          library_email: 'library2@test.edu',
          is_connected_to_onesearch: true,
          book_collection_count: 15000,
          accreditation_status: 'B'
        }
      ])
      .execute();

    // Create certificates for both members
    await db.insert(certificatesTable)
      .values([
        {
          member_id: 1,
          certificate_number: 'CERT-APPTNU-2024-000001',
          qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000001',
          issued_at: new Date('2024-01-15'),
          valid_until: new Date('2025-01-15')
        },
        {
          member_id: 1,
          certificate_number: 'CERT-APPTNU-2024-000002',
          qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000002',
          issued_at: new Date('2024-02-15'),
          valid_until: new Date('2025-02-15')
        },
        {
          member_id: 2, // Different member
          certificate_number: 'CERT-APPTNU-2024-000003',
          qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000003',
          issued_at: new Date('2024-01-20'),
          valid_until: new Date('2025-01-20')
        }
      ])
      .execute();

    // Get certificates for member 1
    const result = await getMemberCertificates({ id: 1 });

    // Should only return certificates for member 1
    expect(result).toHaveLength(2);
    result.forEach(cert => {
      expect(cert.member_id).toEqual(1);
    });

    // Verify specific certificate numbers
    const certNumbers = result.map(cert => cert.certificate_number);
    expect(certNumbers).toContain('CERT-APPTNU-2024-000001');
    expect(certNumbers).toContain('CERT-APPTNU-2024-000002');
    expect(certNumbers).not.toContain('CERT-APPTNU-2024-000003');
  });

  it('should verify certificates exist in database', async () => {
    // Create a member first
    await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+628123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+628987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.edu',
        library_email: 'library@test.edu',
        is_connected_to_onesearch: false,
        book_collection_count: 10000,
        accreditation_status: 'A'
      })
      .execute();

    // Create a certificate
    const insertedCerts = await db.insert(certificatesTable)
      .values({
        member_id: 1,
        certificate_number: 'CERT-APPTNU-2024-000001',
        qr_code: 'https://apptnu.org/validate-certificate/CERT-APPTNU-2024-000001',
        issued_at: new Date('2024-01-15'),
        valid_until: new Date('2025-01-15')
      })
      .returning()
      .execute();

    const result = await getMemberCertificates(testInput);

    // Verify the certificate exists in the database
    const dbCertificates = await db.select()
      .from(certificatesTable)
      .where(eq(certificatesTable.member_id, 1))
      .execute();

    expect(dbCertificates).toHaveLength(1);
    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(dbCertificates[0].id);
    expect(result[0].certificate_number).toEqual(dbCertificates[0].certificate_number);
  });
});