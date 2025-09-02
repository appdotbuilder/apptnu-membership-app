import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { getDashboardStats } from '../handlers/get_dashboard_stats';

// Test data for members
const testMember1 = {
  university_name: 'University A',
  library_head_name: 'Head A',
  library_head_phone: '081111111111',
  pic_name: 'PIC A',
  pic_phone: '082222222222',
  institution_address: 'Address A',
  province: 'Province A',
  institution_email: 'institution.a@example.com',
  library_email: 'library.a@example.com',
  library_website_url: null,
  opac_url: null,
  repository_url: null,
  is_connected_to_onesearch: false,
  book_collection_count: 1000,
  accreditation_status: 'A' as const,
  membership_status: 'active' as const
};

const testMember2 = {
  university_name: 'University B',
  library_head_name: 'Head B',
  library_head_phone: '083333333333',
  pic_name: 'PIC B',
  pic_phone: '084444444444',
  institution_address: 'Address B',
  province: 'Province B',
  institution_email: 'institution.b@example.com',
  library_email: 'library.b@example.com',
  library_website_url: null,
  opac_url: null,
  repository_url: null,
  is_connected_to_onesearch: true,
  book_collection_count: 2000,
  accreditation_status: 'B' as const,
  membership_status: 'pending' as const
};

const testMember3 = {
  university_name: 'University C',
  library_head_name: 'Head C',
  library_head_phone: '085555555555',
  pic_name: 'PIC C',
  pic_phone: '086666666666',
  institution_address: 'Address C',
  province: 'Province C',
  institution_email: 'institution.c@example.com',
  library_email: 'library.c@example.com',
  library_website_url: null,
  opac_url: null,
  repository_url: null,
  is_connected_to_onesearch: false,
  book_collection_count: 1500,
  accreditation_status: 'C' as const,
  membership_status: 'active' as const
};

describe('getDashboardStats', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return zero stats for empty database', async () => {
    const result = await getDashboardStats();

    expect(result.totalMembers).toEqual(0);
    expect(result.activeMembers).toEqual(0);
    expect(result.pendingPayments).toEqual(0);
    expect(result.totalRevenue).toEqual(0);
    expect(result.newRegistrationsThisMonth).toEqual(0);
    expect(result.renewalsThisMonth).toEqual(0);
  });

  it('should count members correctly', async () => {
    // Create test members with different statuses
    await db.insert(membersTable)
      .values([testMember1, testMember2, testMember3])
      .execute();

    const result = await getDashboardStats();

    expect(result.totalMembers).toEqual(3);
    expect(result.activeMembers).toEqual(2); // testMember1 and testMember3 are active
  });

  it('should count pending payments correctly', async () => {
    // Create test members first
    const members = await db.insert(membersTable)
      .values([testMember1, testMember2])
      .returning()
      .execute();

    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 7); // 1 week from now

    // Create payments with different statuses
    await db.insert(paymentsTable)
      .values([
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '100000.00',
          status: 'pending',
          expires_at: expiresAt
        },
        {
          member_id: members[1].id,
          payment_type: 'renewal',
          amount: '150000.00',
          status: 'success',
          expires_at: expiresAt
        },
        {
          member_id: members[0].id,
          payment_type: 'renewal',
          amount: '150000.00',
          status: 'pending',
          expires_at: expiresAt
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.pendingPayments).toEqual(2);
    expect(result.totalRevenue).toEqual(150000); // Only successful payments
    expect(typeof result.totalRevenue).toEqual('number');
  });

  it('should count registrations and renewals for current month', async () => {
    // Create test member
    const members = await db.insert(membersTable)
      .values([testMember1])
      .returning()
      .execute();

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create payments in current month and last month
    await db.insert(paymentsTable)
      .values([
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '100000.00',
          status: 'success',
          expires_at: expiresAt,
          created_at: currentMonthStart // This month
        },
        {
          member_id: members[0].id,
          payment_type: 'renewal',
          amount: '150000.00',
          status: 'success',
          expires_at: expiresAt,
          created_at: new Date() // This month (now)
        },
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '100000.00',
          status: 'success',
          expires_at: expiresAt,
          created_at: lastMonth // Last month
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.newRegistrationsThisMonth).toEqual(1);
    expect(result.renewalsThisMonth).toEqual(1);
  });

  it('should calculate total revenue from successful payments only', async () => {
    // Create test member
    const members = await db.insert(membersTable)
      .values([testMember1])
      .returning()
      .execute();

    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create payments with different statuses and amounts
    await db.insert(paymentsTable)
      .values([
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '250000.00',
          status: 'success',
          expires_at: expiresAt
        },
        {
          member_id: members[0].id,
          payment_type: 'renewal',
          amount: '300000.50',
          status: 'success',
          expires_at: expiresAt
        },
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '100000.00',
          status: 'failed', // Should not be counted
          expires_at: expiresAt
        },
        {
          member_id: members[0].id,
          payment_type: 'renewal',
          amount: '200000.00',
          status: 'pending', // Should not be counted
          expires_at: expiresAt
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.totalRevenue).toEqual(550000.5); // 250000 + 300000.50
    expect(typeof result.totalRevenue).toEqual('number');
  });

  it('should handle complex scenario with multiple data types', async () => {
    // Create multiple members
    const members = await db.insert(membersTable)
      .values([testMember1, testMember2, testMember3])
      .returning()
      .execute();

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create various payments
    await db.insert(paymentsTable)
      .values([
        // Current month registration - success
        {
          member_id: members[0].id,
          payment_type: 'registration',
          amount: '100000.00',
          status: 'success',
          expires_at: expiresAt,
          created_at: currentMonthStart
        },
        // Current month renewal - pending
        {
          member_id: members[1].id,
          payment_type: 'renewal',
          amount: '150000.00',
          status: 'pending',
          expires_at: expiresAt,
          created_at: new Date()
        },
        // Previous success payment for revenue
        {
          member_id: members[2].id,
          payment_type: 'renewal',
          amount: '200000.75',
          status: 'success',
          expires_at: expiresAt,
          created_at: new Date(now.getFullYear(), now.getMonth() - 1, 15)
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.totalMembers).toEqual(3);
    expect(result.activeMembers).toEqual(2); // testMember1 and testMember3
    expect(result.pendingPayments).toEqual(1);
    expect(result.totalRevenue).toEqual(300000.75); // 100000 + 200000.75
    expect(result.newRegistrationsThisMonth).toEqual(1);
    expect(result.renewalsThisMonth).toEqual(1);
  });
});