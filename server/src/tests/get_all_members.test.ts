import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable } from '../db/schema';
import { getAllMembers } from '../handlers/get_all_members';

// Test data for member creation
const testMember1 = {
  university_name: 'University A',
  library_head_name: 'John Doe',
  library_head_phone: '+62123456789',
  pic_name: 'Jane Smith',
  pic_phone: '+62987654321',
  institution_address: '123 Main St, City A',
  province: 'Province A',
  institution_email: 'admin@universitya.ac.id',
  library_email: 'library@universitya.ac.id',
  library_website_url: 'https://library.universitya.ac.id',
  opac_url: 'https://opac.universitya.ac.id',
  repository_url: 'https://repo.universitya.ac.id',
  is_connected_to_onesearch: true,
  book_collection_count: 50000,
  accreditation_status: 'A' as const
};

const testMember2 = {
  university_name: 'University B',
  library_head_name: 'Bob Wilson',
  library_head_phone: '+62111222333',
  pic_name: 'Alice Johnson',
  pic_phone: '+62444555666',
  institution_address: '456 Oak Ave, City B',
  province: 'Province B',
  institution_email: 'contact@universityb.ac.id',
  library_email: 'lib@universityb.ac.id',
  library_website_url: null,
  opac_url: null,
  repository_url: null,
  is_connected_to_onesearch: false,
  book_collection_count: 25000,
  accreditation_status: 'B' as const
};

const testMember3 = {
  university_name: 'University C',
  library_head_name: 'Charlie Brown',
  library_head_phone: '+62777888999',
  pic_name: 'Diana Prince',
  pic_phone: '+62000111222',
  institution_address: '789 Pine St, City C',
  province: 'Province C',
  institution_email: 'info@universityc.ac.id',
  library_email: 'library@universityc.ac.id',
  library_website_url: 'https://lib.universityc.ac.id',
  opac_url: 'https://opac.universityc.ac.id',
  repository_url: 'https://repository.universityc.ac.id',
  is_connected_to_onesearch: true,
  book_collection_count: 75000,
  accreditation_status: 'A' as const
};

describe('getAllMembers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no members exist', async () => {
    const result = await getAllMembers();

    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return all members when they exist', async () => {
    // Create test members
    await db.insert(membersTable).values([testMember1, testMember2]).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(2);
    
    // Verify both members are returned (order may vary if timestamps are identical)
    const universityNames = result.map(m => m.university_name);
    expect(universityNames).toContain('University A');
    expect(universityNames).toContain('University B');

    // Verify all fields are properly returned - find member B specifically
    const memberB = result.find(m => m.university_name === 'University B');
    expect(memberB).toBeDefined();
    expect(memberB!.library_head_name).toBe('Bob Wilson');
    expect(memberB!.pic_name).toBe('Alice Johnson');
    expect(memberB!.institution_address).toBe('456 Oak Ave, City B');
    expect(memberB!.province).toBe('Province B');
    expect(memberB!.institution_email).toBe('contact@universityb.ac.id');
    expect(memberB!.library_email).toBe('lib@universityb.ac.id');
    expect(memberB!.library_website_url).toBeNull();
    expect(memberB!.is_connected_to_onesearch).toBe(false);
    expect(memberB!.book_collection_count).toBe(25000);
    expect(memberB!.accreditation_status).toBe('B');
    expect(memberB!.membership_status).toBe('pending'); // Default value
  });

  it('should return members ordered by creation date (newest first)', async () => {
    // Insert members with slight delay to ensure different creation times
    await db.insert(membersTable).values(testMember1).execute();
    
    // Small delay to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));
    
    await db.insert(membersTable).values(testMember2).execute();
    
    await new Promise(resolve => setTimeout(resolve, 10));
    
    await db.insert(membersTable).values(testMember3).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(3);
    // Should be ordered by created_at DESC (newest first)
    expect(result[0].university_name).toBe('University C');
    expect(result[1].university_name).toBe('University B');
    expect(result[2].university_name).toBe('University A');

    // Verify timestamps are in descending order
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);
  });

  it('should handle members with different accreditation statuses', async () => {
    const memberUnaccredited = {
      ...testMember1,
      university_name: 'Unaccredited University',
      accreditation_status: 'unaccredited' as const
    };

    const memberInProcess = {
      ...testMember2,
      university_name: 'In Process University',
      accreditation_status: 'in_process' as const
    };

    await db.insert(membersTable).values([memberUnaccredited, memberInProcess]).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(2);
    expect(result.find(m => m.accreditation_status === 'unaccredited')).toBeDefined();
    expect(result.find(m => m.accreditation_status === 'in_process')).toBeDefined();
  });

  it('should handle members with different membership statuses', async () => {
    const activeMember = {
      ...testMember1,
      university_name: 'Active University',
      membership_status: 'active' as const,
      membership_start_date: new Date('2024-01-01'),
      membership_end_date: new Date('2024-12-31')
    };

    const expiredMember = {
      ...testMember2,
      university_name: 'Expired University',
      membership_status: 'expired' as const,
      membership_start_date: new Date('2023-01-01'),
      membership_end_date: new Date('2023-12-31')
    };

    await db.insert(membersTable).values([activeMember, expiredMember]).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(2);
    
    const activeResult = result.find(m => m.membership_status === 'active');
    const expiredResult = result.find(m => m.membership_status === 'expired');

    expect(activeResult).toBeDefined();
    expect(expiredResult).toBeDefined();
    expect(activeResult!.membership_start_date).toBeInstanceOf(Date);
    expect(activeResult!.membership_end_date).toBeInstanceOf(Date);
    expect(expiredResult!.membership_start_date).toBeInstanceOf(Date);
    expect(expiredResult!.membership_end_date).toBeInstanceOf(Date);
  });

  it('should handle nullable fields correctly', async () => {
    const memberWithNulls = {
      ...testMember1,
      university_name: 'Minimal University',
      library_website_url: null,
      opac_url: null,
      repository_url: null,
      membership_start_date: null,
      membership_end_date: null
    };

    await db.insert(membersTable).values(memberWithNulls).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(1);
    expect(result[0].library_website_url).toBeNull();
    expect(result[0].opac_url).toBeNull();
    expect(result[0].repository_url).toBeNull();
    expect(result[0].membership_start_date).toBeNull();
    expect(result[0].membership_end_date).toBeNull();
  });

  it('should return proper date objects for timestamp fields', async () => {
    await db.insert(membersTable).values(testMember1).execute();

    const result = await getAllMembers();

    expect(result).toHaveLength(1);
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
    expect(result[0].id).toBeDefined();
    expect(typeof result[0].id).toBe('number');
  });
});