import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, usersTable } from '../db/schema';
import { type MemberRegistrationInput } from '../schema';
import { registerMember } from '../handlers/register_member';
import { eq } from 'drizzle-orm';

// Complete test input with all required fields
const testInput: MemberRegistrationInput = {
  university_name: 'Test University',
  library_head_name: 'Dr. John Doe',
  library_head_phone: '+6281234567890',
  pic_name: 'Jane Smith',
  pic_phone: '+6281234567891',
  institution_address: '123 University Street, Jakarta',
  province: 'DKI Jakarta',
  institution_email: 'admin@testuni.edu',
  library_email: 'library@testuni.edu',
  library_website_url: 'https://library.testuni.edu',
  opac_url: 'https://opac.testuni.edu',
  repository_url: 'https://repo.testuni.edu',
  is_connected_to_onesearch: true,
  book_collection_count: 50000,
  accreditation_status: 'A',
  user_password: 'password123'
};

describe('registerMember', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should register a new member successfully', async () => {
    const result = await registerMember(testInput);

    // Validate user data
    expect(result.user.email).toEqual(testInput.institution_email);
    expect(result.user.role).toEqual('member');
    expect(result.user.member_id).toBeDefined();
    expect(result.user.id).toBeDefined();
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);
    expect(result.user.password_hash).toEqual(`hashed_${testInput.user_password}`);

    // Validate member data
    expect(result.member).toBeDefined();
    expect(result.member!.university_name).toEqual(testInput.university_name);
    expect(result.member!.library_head_name).toEqual(testInput.library_head_name);
    expect(result.member!.library_head_phone).toEqual(testInput.library_head_phone);
    expect(result.member!.pic_name).toEqual(testInput.pic_name);
    expect(result.member!.pic_phone).toEqual(testInput.pic_phone);
    expect(result.member!.institution_address).toEqual(testInput.institution_address);
    expect(result.member!.province).toEqual(testInput.province);
    expect(result.member!.institution_email).toEqual(testInput.institution_email);
    expect(result.member!.library_email).toEqual(testInput.library_email);
    expect(result.member!.library_website_url).toEqual(testInput.library_website_url);
    expect(result.member!.opac_url).toEqual(testInput.opac_url);
    expect(result.member!.repository_url).toEqual(testInput.repository_url);
    expect(result.member!.is_connected_to_onesearch).toEqual(testInput.is_connected_to_onesearch);
    expect(result.member!.book_collection_count).toEqual(testInput.book_collection_count);
    expect(result.member!.accreditation_status).toEqual(testInput.accreditation_status);
    expect(result.member!.membership_status).toEqual('pending');
    expect(result.member!.membership_start_date).toBeNull();
    expect(result.member!.membership_end_date).toBeNull();
    expect(result.member!.id).toBeDefined();
    expect(result.member!.created_at).toBeInstanceOf(Date);
    expect(result.member!.updated_at).toBeInstanceOf(Date);

    // Validate token
    expect(result.token).toBeDefined();
    expect(result.token).toMatch(/^jwt_\d+_\d+$/);

    // Validate user-member relationship
    expect(result.user.member_id).toEqual(result.member!.id);
  });

  it('should save member data to database correctly', async () => {
    const result = await registerMember(testInput);

    // Query member from database
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, result.member!.id))
      .execute();

    expect(members).toHaveLength(1);
    const member = members[0];
    
    expect(member.university_name).toEqual(testInput.university_name);
    expect(member.library_head_name).toEqual(testInput.library_head_name);
    expect(member.institution_email).toEqual(testInput.institution_email);
    expect(member.accreditation_status).toEqual(testInput.accreditation_status);
    expect(member.membership_status).toEqual('pending');
    expect(member.book_collection_count).toEqual(testInput.book_collection_count);
    expect(member.is_connected_to_onesearch).toEqual(testInput.is_connected_to_onesearch);
  });

  it('should save user data to database correctly', async () => {
    const result = await registerMember(testInput);

    // Query user from database
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users).toHaveLength(1);
    const user = users[0];
    
    expect(user.email).toEqual(testInput.institution_email);
    expect(user.role).toEqual('member');
    expect(user.member_id).toEqual(result.member!.id);
    expect(user.password_hash).toEqual(`hashed_${testInput.user_password}`);
    expect(user.created_at).toBeInstanceOf(Date);
    expect(user.updated_at).toBeInstanceOf(Date);
  });

  it('should handle nullable URL fields correctly', async () => {
    const inputWithNullUrls: MemberRegistrationInput = {
      ...testInput,
      library_website_url: null,
      opac_url: null,
      repository_url: null
    };

    const result = await registerMember(inputWithNullUrls);

    expect(result.member!.library_website_url).toBeNull();
    expect(result.member!.opac_url).toBeNull();
    expect(result.member!.repository_url).toBeNull();

    // Verify in database
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, result.member!.id))
      .execute();

    const member = members[0];
    expect(member.library_website_url).toBeNull();
    expect(member.opac_url).toBeNull();
    expect(member.repository_url).toBeNull();
  });

  it('should handle different accreditation statuses', async () => {
    const statuses = ['A', 'B', 'C', 'unaccredited', 'in_process'] as const;
    
    for (const status of statuses) {
      const inputWithStatus: MemberRegistrationInput = {
        ...testInput,
        accreditation_status: status,
        institution_email: `test-${status}@university.edu` // Unique email for each test
      };

      const result = await registerMember(inputWithStatus);
      expect(result.member!.accreditation_status).toEqual(status);
    }
  });

  it('should reject duplicate email registration', async () => {
    // Register first member
    await registerMember(testInput);

    // Try to register with same email
    await expect(registerMember(testInput)).rejects.toThrow(/email already registered/i);
  });

  it('should handle boolean fields correctly', async () => {
    const inputWithFalseBoolean: MemberRegistrationInput = {
      ...testInput,
      is_connected_to_onesearch: false,
      institution_email: 'test-false@university.edu'
    };

    const result = await registerMember(inputWithFalseBoolean);
    expect(result.member!.is_connected_to_onesearch).toEqual(false);

    // Verify in database
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, result.member!.id))
      .execute();

    expect(members[0].is_connected_to_onesearch).toEqual(false);
  });

  it('should handle zero book collection count', async () => {
    const inputWithZeroBooks: MemberRegistrationInput = {
      ...testInput,
      book_collection_count: 0,
      institution_email: 'test-zero@university.edu'
    };

    const result = await registerMember(inputWithZeroBooks);
    expect(result.member!.book_collection_count).toEqual(0);

    // Verify in database
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, result.member!.id))
      .execute();

    expect(members[0].book_collection_count).toEqual(0);
  });

  it('should create user-member relationship correctly', async () => {
    const result = await registerMember(testInput);

    // Query user and verify member_id relationship
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users[0].member_id).toEqual(result.member!.id);

    // Verify member exists
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, result.member!.id))
      .execute();

    expect(members).toHaveLength(1);
    expect(members[0].id).toEqual(result.member!.id);
  });

  it('should generate unique tokens for different registrations', async () => {
    const input1: MemberRegistrationInput = {
      ...testInput,
      institution_email: 'user1@university.edu'
    };

    const input2: MemberRegistrationInput = {
      ...testInput,
      institution_email: 'user2@university.edu',
      university_name: 'Another University'
    };

    const result1 = await registerMember(input1);
    const result2 = await registerMember(input2);

    expect(result1.token).not.toEqual(result2.token);
    expect(result1.token).toMatch(/^jwt_\d+_\d+$/);
    expect(result2.token).toMatch(/^jwt_\d+_\d+$/);
  });
});