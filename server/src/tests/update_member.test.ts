import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable } from '../db/schema';
import { type UpdateMemberInput } from '../schema';
import { updateMember } from '../handlers/update_member';
import { eq } from 'drizzle-orm';

describe('updateMember', () => {
  let existingMemberId: number;

  beforeEach(async () => {
    await createDB();

    // Create a test member to update
    const memberResult = await db.insert(membersTable)
      .values({
        university_name: 'Original University',
        library_head_name: 'Original Head',
        library_head_phone: '+62111111111',
        pic_name: 'Original PIC',
        pic_phone: '+62222222222',
        institution_address: 'Original Address',
        province: 'Original Province',
        institution_email: 'original@institution.ac.id',
        library_email: 'original@library.ac.id',
        library_website_url: 'https://original-library.ac.id',
        opac_url: 'https://original-opac.ac.id',
        repository_url: 'https://original-repo.ac.id',
        is_connected_to_onesearch: false,
        book_collection_count: 5000,
        accreditation_status: 'B',
        membership_status: 'pending'
      })
      .returning()
      .execute();

    existingMemberId = memberResult[0].id;
  });

  afterEach(resetDB);

  it('should update only provided fields', async () => {
    const updateInput: UpdateMemberInput = {
      id: existingMemberId,
      university_name: 'Updated University',
      library_head_name: 'Updated Head',
      accreditation_status: 'A'
    };

    const result = await updateMember(updateInput);

    // Check that provided fields are updated
    expect(result.university_name).toEqual('Updated University');
    expect(result.library_head_name).toEqual('Updated Head');
    expect(result.accreditation_status).toEqual('A');

    // Check that non-provided fields remain unchanged
    expect(result.library_head_phone).toEqual('+62111111111');
    expect(result.pic_name).toEqual('Original PIC');
    expect(result.institution_address).toEqual('Original Address');
    expect(result.membership_status).toEqual('pending');
    expect(result.book_collection_count).toEqual(5000);
    expect(result.is_connected_to_onesearch).toEqual(false);

    // Verify updated_at is updated
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.id).toEqual(existingMemberId);
  });

  it('should update all fields when provided', async () => {
    const updateInput: UpdateMemberInput = {
      id: existingMemberId,
      university_name: 'Complete Update University',
      library_head_name: 'Complete Head',
      library_head_phone: '+62999999999',
      pic_name: 'Complete PIC',
      pic_phone: '+62888888888',
      institution_address: 'Complete Address',
      province: 'Complete Province',
      institution_email: 'complete@institution.ac.id',
      library_email: 'complete@library.ac.id',
      library_website_url: 'https://complete-library.ac.id',
      opac_url: 'https://complete-opac.ac.id',
      repository_url: 'https://complete-repo.ac.id',
      is_connected_to_onesearch: true,
      book_collection_count: 15000,
      accreditation_status: 'A',
      membership_status: 'active'
    };

    const result = await updateMember(updateInput);

    // Verify all fields are updated
    expect(result.university_name).toEqual('Complete Update University');
    expect(result.library_head_name).toEqual('Complete Head');
    expect(result.library_head_phone).toEqual('+62999999999');
    expect(result.pic_name).toEqual('Complete PIC');
    expect(result.pic_phone).toEqual('+62888888888');
    expect(result.institution_address).toEqual('Complete Address');
    expect(result.province).toEqual('Complete Province');
    expect(result.institution_email).toEqual('complete@institution.ac.id');
    expect(result.library_email).toEqual('complete@library.ac.id');
    expect(result.library_website_url).toEqual('https://complete-library.ac.id');
    expect(result.opac_url).toEqual('https://complete-opac.ac.id');
    expect(result.repository_url).toEqual('https://complete-repo.ac.id');
    expect(result.is_connected_to_onesearch).toEqual(true);
    expect(result.book_collection_count).toEqual(15000);
    expect(result.accreditation_status).toEqual('A');
    expect(result.membership_status).toEqual('active');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should persist changes in database', async () => {
    const updateInput: UpdateMemberInput = {
      id: existingMemberId,
      university_name: 'Persisted University',
      membership_status: 'active',
      book_collection_count: 12000
    };

    await updateMember(updateInput);

    // Query database directly to verify persistence
    const members = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, existingMemberId))
      .execute();

    expect(members).toHaveLength(1);
    const persistedMember = members[0];
    
    expect(persistedMember.university_name).toEqual('Persisted University');
    expect(persistedMember.membership_status).toEqual('active');
    expect(persistedMember.book_collection_count).toEqual(12000);
    expect(persistedMember.updated_at).toBeInstanceOf(Date);
    
    // Verify unchanged fields remain the same
    expect(persistedMember.pic_name).toEqual('Original PIC');
    expect(persistedMember.institution_address).toEqual('Original Address');
  });

  it('should handle nullable fields correctly', async () => {
    const updateInput: UpdateMemberInput = {
      id: existingMemberId,
      library_website_url: null,
      opac_url: null,
      repository_url: null
    };

    const result = await updateMember(updateInput);

    expect(result.library_website_url).toBeNull();
    expect(result.opac_url).toBeNull();
    expect(result.repository_url).toBeNull();
    
    // Verify non-nullable fields remain unchanged
    expect(result.university_name).toEqual('Original University');
    expect(result.library_head_name).toEqual('Original Head');
  });

  it('should throw error for non-existent member', async () => {
    const updateInput: UpdateMemberInput = {
      id: 99999, // Non-existent ID
      university_name: 'Should Fail'
    };

    await expect(updateMember(updateInput)).rejects.toThrow(/Member with id 99999 not found/i);
  });

  it('should only update updated_at when no other fields provided', async () => {
    // Get original member data
    const originalMember = await db.select()
      .from(membersTable)
      .where(eq(membersTable.id, existingMemberId))
      .execute();

    const originalUpdatedAt = originalMember[0].updated_at;

    // Small delay to ensure updated_at differs
    await new Promise(resolve => setTimeout(resolve, 10));

    const updateInput: UpdateMemberInput = {
      id: existingMemberId
      // No other fields provided
    };

    const result = await updateMember(updateInput);

    // All original fields should remain the same
    expect(result.university_name).toEqual('Original University');
    expect(result.library_head_name).toEqual('Original Head');
    expect(result.membership_status).toEqual('pending');
    
    // Only updated_at should change
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should update membership status correctly', async () => {
    // Test all possible membership status values
    const statusValues = ['active', 'expired', 'pending', 'suspended'] as const;

    for (const status of statusValues) {
      const updateInput: UpdateMemberInput = {
        id: existingMemberId,
        membership_status: status
      };

      const result = await updateMember(updateInput);
      expect(result.membership_status).toEqual(status);
    }
  });

  it('should update accreditation status correctly', async () => {
    // Test all possible accreditation status values
    const accreditationValues = ['A', 'B', 'C', 'unaccredited', 'in_process'] as const;

    for (const accreditation of accreditationValues) {
      const updateInput: UpdateMemberInput = {
        id: existingMemberId,
        accreditation_status: accreditation
      };

      const result = await updateMember(updateInput);
      expect(result.accreditation_status).toEqual(accreditation);
    }
  });
});