import { db } from '../db';
import { membersTable, usersTable } from '../db/schema';
import { type MemberRegistrationInput, type AuthResponse } from '../schema';
import { eq } from 'drizzle-orm';

export async function registerMember(input: MemberRegistrationInput): Promise<AuthResponse> {
  try {
    // Check if email already exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.institution_email))
      .execute();

    if (existingUser.length > 0) {
      throw new Error('Email already registered');
    }

    // Hash password (simple hash for demo - in production use bcrypt or similar)
    const passwordHash = `hashed_${input.user_password}`;

    // Create member record first
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: input.university_name,
        library_head_name: input.library_head_name,
        library_head_phone: input.library_head_phone,
        pic_name: input.pic_name,
        pic_phone: input.pic_phone,
        institution_address: input.institution_address,
        province: input.province,
        institution_email: input.institution_email,
        library_email: input.library_email,
        library_website_url: input.library_website_url,
        opac_url: input.opac_url,
        repository_url: input.repository_url,
        is_connected_to_onesearch: input.is_connected_to_onesearch,
        book_collection_count: input.book_collection_count,
        accreditation_status: input.accreditation_status
      })
      .returning()
      .execute();

    const member = memberResult[0];

    // Create user account and link to member
    const userResult = await db.insert(usersTable)
      .values({
        email: input.institution_email,
        password_hash: passwordHash,
        role: 'member',
        member_id: member.id
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Generate JWT token (simple token for demo - in production use proper JWT)
    const token = `jwt_${user.id}_${Date.now()}`;

    return {
      user: {
        id: user.id,
        email: user.email,
        password_hash: user.password_hash,
        role: user.role,
        member_id: user.member_id,
        created_at: user.created_at,
        updated_at: user.updated_at
      },
      member: {
        id: member.id,
        university_name: member.university_name,
        library_head_name: member.library_head_name,
        library_head_phone: member.library_head_phone,
        pic_name: member.pic_name,
        pic_phone: member.pic_phone,
        institution_address: member.institution_address,
        province: member.province,
        institution_email: member.institution_email,
        library_email: member.library_email,
        library_website_url: member.library_website_url,
        opac_url: member.opac_url,
        repository_url: member.repository_url,
        is_connected_to_onesearch: member.is_connected_to_onesearch,
        book_collection_count: member.book_collection_count,
        accreditation_status: member.accreditation_status,
        membership_status: member.membership_status,
        membership_start_date: member.membership_start_date,
        membership_end_date: member.membership_end_date,
        created_at: member.created_at,
        updated_at: member.updated_at
      },
      token
    };
  } catch (error) {
    console.error('Member registration failed:', error);
    throw error;
  }
}