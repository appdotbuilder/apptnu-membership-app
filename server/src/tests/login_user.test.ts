import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, membersTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { loginUser } from '../handlers/login_user';

// Helper function to hash password (same as in handler)
const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Helper function to decode JWT payload (simplified)
const decodeJWT = (token: string) => {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT format');
  return JSON.parse(atob(parts[1]));
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  const testPassword = 'testpassword123';
  let testPasswordHash: string;
  let testMemberId: number;
  let testUserId: number;

  beforeEach(async () => {
    testPasswordHash = await hashPassword(testPassword);

    // Create a test member first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Test University',
        library_head_name: 'John Doe',
        library_head_phone: '+62123456789',
        pic_name: 'Jane Smith',
        pic_phone: '+62987654321',
        institution_address: '123 Test Street',
        province: 'Test Province',
        institution_email: 'institution@test.ac.id',
        library_email: 'library@test.ac.id',
        library_website_url: 'https://library.test.ac.id',
        opac_url: 'https://opac.test.ac.id',
        repository_url: 'https://repo.test.ac.id',
        is_connected_to_onesearch: true,
        book_collection_count: 5000,
        accreditation_status: 'A',
        membership_status: 'active'
      })
      .returning()
      .execute();

    testMemberId = memberResult[0].id;

    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: testPasswordHash,
        role: 'member',
        member_id: testMemberId
      })
      .returning()
      .execute();

    testUserId = userResult[0].id;
  });

  it('should login user with valid credentials', async () => {
    const input: LoginInput = {
      email: 'test@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    // Verify user data
    expect(result.user.id).toEqual(testUserId);
    expect(result.user.email).toEqual('test@example.com');
    expect(result.user.role).toEqual('member');
    expect(result.user.member_id).toEqual(testMemberId);
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);

    // Verify member data is included
    expect(result.member).not.toBeNull();
    expect(result.member!.id).toEqual(testMemberId);
    expect(result.member!.university_name).toEqual('Test University');
    expect(result.member!.library_head_name).toEqual('John Doe');
    expect(result.member!.institution_email).toEqual('institution@test.ac.id');
    expect(result.member!.membership_status).toEqual('active');

    // Verify JWT token
    expect(result.token).toBeDefined();
    expect(typeof result.token).toBe('string');

    // Verify token content
    const decoded = decodeJWT(result.token);
    expect(decoded.userId).toEqual(testUserId);
    expect(decoded.email).toEqual('test@example.com');
    expect(decoded.role).toEqual('member');
    expect(decoded.memberId).toEqual(testMemberId);
    expect(decoded.exp).toBeDefined();
  });

  it('should login admin user without member data', async () => {
    // Create admin user without member association
    const adminPasswordHash = await hashPassword(testPassword);
    await db.insert(usersTable)
      .values({
        email: 'admin@example.com',
        password_hash: adminPasswordHash,
        role: 'admin',
        member_id: null
      })
      .execute();

    const input: LoginInput = {
      email: 'admin@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    expect(result.user.email).toEqual('admin@example.com');
    expect(result.user.role).toEqual('admin');
    expect(result.user.member_id).toBeNull();
    expect(result.member).toBeNull();
    expect(result.token).toBeDefined();

    // Verify token for admin user
    const decoded = decodeJWT(result.token);
    expect(decoded.role).toEqual('admin');
    expect(decoded.memberId).toBeNull();
  });

  it('should throw error for non-existent email', async () => {
    const input: LoginInput = {
      email: 'nonexistent@example.com',
      password: testPassword
    };

    await expect(loginUser(input)).rejects.toThrow(/invalid email or password/i);
  });

  it('should throw error for invalid password', async () => {
    const input: LoginInput = {
      email: 'test@example.com',
      password: 'wrongpassword'
    };

    await expect(loginUser(input)).rejects.toThrow(/invalid email or password/i);
  });

  it('should handle user with invalid member reference gracefully', async () => {
    // Create user with non-existent member_id
    const orphanPasswordHash = await hashPassword(testPassword);
    await db.insert(usersTable)
      .values({
        email: 'orphan@example.com',
        password_hash: orphanPasswordHash,
        role: 'member',
        member_id: 99999 // Non-existent member ID
      })
      .execute();

    const input: LoginInput = {
      email: 'orphan@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    expect(result.user.email).toEqual('orphan@example.com');
    expect(result.user.member_id).toEqual(99999);
    expect(result.member).toBeNull(); // Should be null when member doesn't exist
    expect(result.token).toBeDefined();
  });

  it('should verify JWT token expiration is set', async () => {
    const input: LoginInput = {
      email: 'test@example.com',
      password: testPassword
    };

    const result = await loginUser(input);
    const decoded = decodeJWT(result.token);

    expect(decoded.exp).toBeDefined();
    expect(typeof decoded.exp).toBe('number');
    
    // Token should expire in the future (24 hours from now)
    const now = Math.floor(Date.now() / 1000);
    expect(decoded.exp).toBeGreaterThan(now);
    expect(decoded.exp).toBeLessThanOrEqual(now + (24 * 60 * 60));
  });

  it('should not expose plain text password in response', async () => {
    const input: LoginInput = {
      email: 'test@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    // Verify password_hash is included (as per schema) but is hashed
    expect(result.user.password_hash).toBeDefined();
    expect(result.user.password_hash).not.toEqual(testPassword);
    expect(result.user.password_hash).toEqual(testPasswordHash);
  });

  it('should handle super_admin role correctly', async () => {
    // Create super_admin user
    const superAdminPasswordHash = await hashPassword(testPassword);
    await db.insert(usersTable)
      .values({
        email: 'superadmin@example.com',
        password_hash: superAdminPasswordHash,
        role: 'super_admin',
        member_id: null
      })
      .execute();

    const input: LoginInput = {
      email: 'superadmin@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    expect(result.user.role).toEqual('super_admin');
    expect(result.member).toBeNull();
    
    const decoded = decodeJWT(result.token);
    expect(decoded.role).toEqual('super_admin');
  });

  it('should verify all required member fields are returned', async () => {
    const input: LoginInput = {
      email: 'test@example.com',
      password: testPassword
    };

    const result = await loginUser(input);

    expect(result.member).not.toBeNull();
    const member = result.member!;

    // Verify all required member fields
    expect(member.university_name).toEqual('Test University');
    expect(member.library_head_name).toEqual('John Doe');
    expect(member.library_head_phone).toEqual('+62123456789');
    expect(member.pic_name).toEqual('Jane Smith');
    expect(member.pic_phone).toEqual('+62987654321');
    expect(member.institution_address).toEqual('123 Test Street');
    expect(member.province).toEqual('Test Province');
    expect(member.institution_email).toEqual('institution@test.ac.id');
    expect(member.library_email).toEqual('library@test.ac.id');
    expect(member.is_connected_to_onesearch).toEqual(true);
    expect(member.book_collection_count).toEqual(5000);
    expect(member.accreditation_status).toEqual('A');
    expect(member.membership_status).toEqual('active');
    expect(member.created_at).toBeInstanceOf(Date);
    expect(member.updated_at).toBeInstanceOf(Date);
  });
});