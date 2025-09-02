import { db } from '../db';
import { usersTable, membersTable } from '../db/schema';
import { type LoginInput, type AuthResponse } from '../schema';
import { eq } from 'drizzle-orm';

// Simple password hashing function for demo purposes
const hashPassword = async (password: string): Promise<string> => {
  // In a real application, use bcrypt or similar
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Simple JWT creation function for demo purposes
const createJWT = (payload: object): string => {
  // In a real application, use proper JWT library
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  const signature = btoa('signature'); // Simplified signature
  return `${header}.${body}.${signature}`;
};

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // Verify password (simplified - compare hashed passwords)
    const inputPasswordHash = await hashPassword(input.password);
    if (inputPasswordHash !== user.password_hash) {
      throw new Error('Invalid email or password');
    }

    // Get member data if user has a member_id
    let member = null;
    if (user.member_id) {
      const members = await db.select()
        .from(membersTable)
        .where(eq(membersTable.id, user.member_id))
        .execute();

      if (members.length > 0) {
        member = members[0];
      }
    }

    // Generate JWT token
    const token = createJWT({
      userId: user.id,
      email: user.email,
      role: user.role,
      memberId: user.member_id,
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    });

    return {
      user,
      member,
      token
    };
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
}