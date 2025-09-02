import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable } from '../db/schema';
import { type GetMemberByIdInput } from '../schema';
import { getMemberById } from '../handlers/get_member_by_id';

// Test member data
const testMember = {
  university_name: 'Test University',
  library_head_name: 'Dr. John Smith',
  library_head_phone: '+62123456789',
  pic_name: 'Jane Doe',
  pic_phone: '+62987654321',
  institution_address: '123 Test Street, Test City',
  province: 'Test Province',
  institution_email: 'admin@testuniversity.ac.id',
  library_email: 'library@testuniversity.ac.id',
  library_website_url: 'https://library.testuniversity.ac.id',
  opac_url: 'https://opac.testuniversity.ac.id',
  repository_url: 'https://repository.testuniversity.ac.id',
  is_connected_to_onesearch: true,
  book_collection_count: 50000,
  accreditation_status: 'A' as const,
  membership_status: 'active' as const,
  membership_start_date: new Date('2024-01-01'),
  membership_end_date: new Date('2024-12-31')
};

describe('getMemberById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return member when found', async () => {
    // Create test member
    const insertResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const createdMember = insertResult[0];
    
    const input: GetMemberByIdInput = {
      id: createdMember.id
    };

    const result = await getMemberById(input);

    // Verify member is returned
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdMember.id);
    expect(result!.university_name).toEqual('Test University');
    expect(result!.library_head_name).toEqual('Dr. John Smith');
    expect(result!.library_head_phone).toEqual('+62123456789');
    expect(result!.pic_name).toEqual('Jane Doe');
    expect(result!.pic_phone).toEqual('+62987654321');
    expect(result!.institution_address).toEqual('123 Test Street, Test City');
    expect(result!.province).toEqual('Test Province');
    expect(result!.institution_email).toEqual('admin@testuniversity.ac.id');
    expect(result!.library_email).toEqual('library@testuniversity.ac.id');
    expect(result!.library_website_url).toEqual('https://library.testuniversity.ac.id');
    expect(result!.opac_url).toEqual('https://opac.testuniversity.ac.id');
    expect(result!.repository_url).toEqual('https://repository.testuniversity.ac.id');
    expect(result!.is_connected_to_onesearch).toBe(true);
    expect(result!.book_collection_count).toEqual(50000);
    expect(result!.accreditation_status).toEqual('A');
    expect(result!.membership_status).toEqual('active');
    expect(result!.membership_start_date).toBeInstanceOf(Date);
    expect(result!.membership_end_date).toBeInstanceOf(Date);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when member not found', async () => {
    const input: GetMemberByIdInput = {
      id: 999999 // Non-existent ID
    };

    const result = await getMemberById(input);

    expect(result).toBeNull();
  });

  it('should handle members with nullable fields', async () => {
    // Create member with null values for optional fields
    const memberWithNulls = {
      ...testMember,
      library_website_url: null,
      opac_url: null,
      repository_url: null,
      membership_start_date: null,
      membership_end_date: null
    };

    const insertResult = await db.insert(membersTable)
      .values(memberWithNulls)
      .returning()
      .execute();

    const createdMember = insertResult[0];
    
    const input: GetMemberByIdInput = {
      id: createdMember.id
    };

    const result = await getMemberById(input);

    // Verify member is returned with null values
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdMember.id);
    expect(result!.library_website_url).toBeNull();
    expect(result!.opac_url).toBeNull();
    expect(result!.repository_url).toBeNull();
    expect(result!.membership_start_date).toBeNull();
    expect(result!.membership_end_date).toBeNull();
    expect(result!.university_name).toEqual('Test University');
  });

  it('should handle different membership statuses', async () => {
    // Test with different status values
    const statuses = ['pending', 'active', 'expired', 'suspended'] as const;
    
    for (const status of statuses) {
      const memberWithStatus = {
        ...testMember,
        membership_status: status,
        university_name: `University ${status}`
      };

      const insertResult = await db.insert(membersTable)
        .values(memberWithStatus)
        .returning()
        .execute();

      const createdMember = insertResult[0];
      
      const input: GetMemberByIdInput = {
        id: createdMember.id
      };

      const result = await getMemberById(input);

      expect(result).not.toBeNull();
      expect(result!.membership_status).toEqual(status);
      expect(result!.university_name).toEqual(`University ${status}`);
    }
  });

  it('should handle different accreditation statuses', async () => {
    // Test with different accreditation status values
    const accreditationStatuses = ['A', 'B', 'C', 'unaccredited', 'in_process'] as const;
    
    for (const accreditationStatus of accreditationStatuses) {
      const memberWithAccreditation = {
        ...testMember,
        accreditation_status: accreditationStatus,
        university_name: `University ${accreditationStatus}`
      };

      const insertResult = await db.insert(membersTable)
        .values(memberWithAccreditation)
        .returning()
        .execute();

      const createdMember = insertResult[0];
      
      const input: GetMemberByIdInput = {
        id: createdMember.id
      };

      const result = await getMemberById(input);

      expect(result).not.toBeNull();
      expect(result!.accreditation_status).toEqual(accreditationStatus);
      expect(result!.university_name).toEqual(`University ${accreditationStatus}`);
    }
  });

  it('should verify data types are correct', async () => {
    // Create test member
    const insertResult = await db.insert(membersTable)
      .values(testMember)
      .returning()
      .execute();

    const createdMember = insertResult[0];
    
    const input: GetMemberByIdInput = {
      id: createdMember.id
    };

    const result = await getMemberById(input);

    // Verify all data types
    expect(result).not.toBeNull();
    expect(typeof result!.id).toBe('number');
    expect(typeof result!.university_name).toBe('string');
    expect(typeof result!.library_head_name).toBe('string');
    expect(typeof result!.library_head_phone).toBe('string');
    expect(typeof result!.pic_name).toBe('string');
    expect(typeof result!.pic_phone).toBe('string');
    expect(typeof result!.institution_address).toBe('string');
    expect(typeof result!.province).toBe('string');
    expect(typeof result!.institution_email).toBe('string');
    expect(typeof result!.library_email).toBe('string');
    expect(typeof result!.is_connected_to_onesearch).toBe('boolean');
    expect(typeof result!.book_collection_count).toBe('number');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });
});