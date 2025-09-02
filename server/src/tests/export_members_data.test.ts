import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable, usersTable } from '../db/schema';
import { exportMembersData } from '../handlers/export_members_data';
import type { NewMember, NewPayment, NewUser } from '../db/schema';

// Test data
const testUser: NewUser = {
  email: 'test@university.edu',
  password_hash: 'hashed_password_123',
  role: 'member' as const
};

const testMember: NewMember = {
  university_name: 'Test University',
  library_head_name: 'Dr. Jane Smith',
  library_head_phone: '+6281234567890',
  pic_name: 'John Doe',
  pic_phone: '+6289876543210',
  institution_address: '123 University Street, Campus Area',
  province: 'DKI Jakarta',
  institution_email: 'info@university.edu',
  library_email: 'library@university.edu',
  library_website_url: 'https://library.university.edu',
  opac_url: 'https://opac.university.edu',
  repository_url: 'https://repository.university.edu',
  is_connected_to_onesearch: true,
  book_collection_count: 15000,
  accreditation_status: 'A' as const,
  membership_status: 'active' as const,
  membership_start_date: new Date('2024-01-01'),
  membership_end_date: new Date('2024-12-31')
};

const testMember2: NewMember = {
  university_name: 'Second University',
  library_head_name: 'Prof. Bob Wilson',
  library_head_phone: '+6281111111111',
  pic_name: 'Alice Johnson',
  pic_phone: '+6282222222222',
  institution_address: '456 Education Boulevard',
  province: 'Jawa Barat',
  institution_email: 'contact@second-uni.edu',
  library_email: 'lib@second-uni.edu',
  library_website_url: null,
  opac_url: null,
  repository_url: null,
  is_connected_to_onesearch: false,
  book_collection_count: 8500,
  accreditation_status: 'B' as const,
  membership_status: 'pending' as const,
  membership_start_date: null,
  membership_end_date: null
};

describe('exportMembersData', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should export empty data when no members exist', async () => {
    const result = await exportMembersData();

    expect(result.totalRecords).toBe(0);
    expect(result.filename).toMatch(/^APPTNU_Members_Export_\d{4}-\d{2}-\d{2}\.csv$/);
    expect(result.data).toBeDefined();

    // Decode and verify CSV structure
    const csvContent = Buffer.from(result.data, 'base64').toString('utf8');
    const lines = csvContent.split('\n');
    
    // Should have headers but no data rows
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('ID');
    expect(lines[0]).toContain('University Name');
    expect(lines[0]).toContain('Membership Status');
  });

  it('should export single member data correctly', async () => {
    // Create test member
    const memberResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const result = await exportMembersData();

    expect(result.totalRecords).toBe(1);
    expect(result.filename).toMatch(/^APPTNU_Members_Export_\d{4}-\d{2}-\d{2}\.csv$/);

    // Decode and verify CSV content
    const csvContent = Buffer.from(result.data, 'base64').toString('utf8');
    const lines = csvContent.split('\n');
    
    expect(lines).toHaveLength(2); // Header + 1 data row
    
    const dataRow = lines[1];
    expect(dataRow).toContain('Test University');
    expect(dataRow).toContain('Dr. Jane Smith');
    expect(dataRow).toContain('DKI Jakarta');
    expect(dataRow).toContain('active');
    expect(dataRow).toContain('A');
    expect(dataRow).toContain('Yes'); // is_connected_to_onesearch: true
    expect(dataRow).toContain('15000'); // book_collection_count
    expect(dataRow).toContain('0'); // total_payments (no payments created)
  });

  it('should export multiple members with correct payment counts', async () => {
    // Create first member with payments
    const member1Result = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();
    
    const member1Id = member1Result[0].id;

    // Create second member without payments
    const member2Result = await db.insert(membersTable)
      .values(testMember2)
      .returning()
      .execute();
    
    const member2Id = member2Result[0].id;

    // Create payments for first member
    const testPayments: NewPayment[] = [
      {
        member_id: member1Id,
        payment_type: 'registration' as const,
        amount: '500000',
        status: 'success' as const,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      },
      {
        member_id: member1Id,
        payment_type: 'renewal' as const,
        amount: '300000',
        status: 'pending' as const,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    ];

    await db.insert(paymentsTable)
      .values(testPayments)
      .execute();

    const result = await exportMembersData();

    expect(result.totalRecords).toBe(2);

    // Decode and verify CSV content
    const csvContent = Buffer.from(result.data, 'base64').toString('utf8');
    const lines = csvContent.split('\n');
    
    expect(lines).toHaveLength(3); // Header + 2 data rows

    // Check that data includes both universities
    const fullContent = csvContent;
    expect(fullContent).toContain('Test University');
    expect(fullContent).toContain('Second University');
    
    // First member should have 2 payments, second should have 0
    const dataLines = lines.slice(1); // Remove header
    
    // Check payment counts in the data
    const member1Line = dataLines.find(line => line.includes('Test University'));
    const member2Line = dataLines.find(line => line.includes('Second University'));
    
    expect(member1Line).toContain('2'); // 2 payments for first member
    expect(member2Line).toContain('0'); // 0 payments for second member
  });

  it('should handle members with null values correctly', async () => {
    // Create member with null optional fields
    const memberResult = await db.insert(membersTable)
      .values(testMember2) // This member has null website URLs
      .returning()
      .execute();

    const result = await exportMembersData();

    expect(result.totalRecords).toBe(1);

    // Decode and verify CSV content handles nulls
    const csvContent = Buffer.from(result.data, 'base64').toString('utf8');
    const lines = csvContent.split('\n');
    
    expect(lines).toHaveLength(2); // Header + 1 data row
    
    const dataRow = lines[1];
    expect(dataRow).toContain('Second University');
    expect(dataRow).toContain('No'); // is_connected_to_onesearch: false
    expect(dataRow).toContain('pending');
    expect(dataRow).toContain('B');
    
    // Should handle null dates and URLs gracefully (empty strings in CSV)
    expect(dataRow).toBeDefined();
  });

  it('should generate valid CSV format', async () => {
    // Create test member
    await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const result = await exportMembersData();

    // Decode CSV
    const csvContent = Buffer.from(result.data, 'base64').toString('utf8');
    const lines = csvContent.split('\n');
    
    // Verify key headers exist
    expect(lines[0]).toContain('"ID"');
    expect(lines[0]).toContain('"University Name"');
    expect(lines[0]).toContain('"Membership Status"');
    expect(lines[0]).toContain('"Total Payments"');
    expect(lines[0]).toContain('"Created At"');

    // Check that we have header + at least one data row
    expect(lines.length).toBeGreaterThanOrEqual(2);
    
    // Check that the data row contains expected member information
    const dataRow = lines[1];
    expect(dataRow).toContain('Test University');
    expect(dataRow).toContain('active');
    expect(dataRow).toBeDefined();
  });

  it('should include correct filename with current date', async () => {
    const result = await exportMembersData();
    
    const today = new Date().toISOString().split('T')[0];
    const expectedFilename = `APPTNU_Members_Export_${today}.csv`;
    
    expect(result.filename).toBe(expectedFilename);
  });
});