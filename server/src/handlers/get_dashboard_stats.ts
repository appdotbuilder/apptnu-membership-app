import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { eq, count, sum, gte, and, sql } from 'drizzle-orm';

export interface DashboardStats {
  totalMembers: number;
  activeMembers: number;
  pendingPayments: number;
  totalRevenue: number;
  newRegistrationsThisMonth: number;
  renewalsThisMonth: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  try {
    // Get current month start date
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Query 1: Total members count
    const totalMembersResult = await db
      .select({ count: count() })
      .from(membersTable)
      .execute();

    // Query 2: Active members count
    const activeMembersResult = await db
      .select({ count: count() })
      .from(membersTable)
      .where(eq(membersTable.membership_status, 'active'))
      .execute();

    // Query 3: Pending payments count
    const pendingPaymentsResult = await db
      .select({ count: count() })
      .from(paymentsTable)
      .where(eq(paymentsTable.status, 'pending'))
      .execute();

    // Query 4: Total revenue from successful payments
    const totalRevenueResult = await db
      .select({ revenue: sum(paymentsTable.amount) })
      .from(paymentsTable)
      .where(eq(paymentsTable.status, 'success'))
      .execute();

    // Query 5: New registrations this month (registration payments)
    const newRegistrationsResult = await db
      .select({ count: count() })
      .from(paymentsTable)
      .where(
        and(
          eq(paymentsTable.payment_type, 'registration'),
          gte(paymentsTable.created_at, currentMonthStart)
        )
      )
      .execute();

    // Query 6: Renewals this month (renewal payments)
    const renewalsResult = await db
      .select({ count: count() })
      .from(paymentsTable)
      .where(
        and(
          eq(paymentsTable.payment_type, 'renewal'),
          gte(paymentsTable.created_at, currentMonthStart)
        )
      )
      .execute();

    // Extract results and handle numeric conversion
    const totalMembers = totalMembersResult[0]?.count || 0;
    const activeMembers = activeMembersResult[0]?.count || 0;
    const pendingPayments = pendingPaymentsResult[0]?.count || 0;
    const totalRevenue = totalRevenueResult[0]?.revenue 
      ? parseFloat(totalRevenueResult[0].revenue) 
      : 0;
    const newRegistrationsThisMonth = newRegistrationsResult[0]?.count || 0;
    const renewalsThisMonth = renewalsResult[0]?.count || 0;

    return {
      totalMembers,
      activeMembers,
      pendingPayments,
      totalRevenue,
      newRegistrationsThisMonth,
      renewalsThisMonth
    };
  } catch (error) {
    console.error('Dashboard stats query failed:', error);
    throw error;
  }
}