import { db } from '../db';
import { membersTable, paymentsTable } from '../db/schema';
import { type Member } from '../schema';
import { eq, count, desc } from 'drizzle-orm';

export interface ExportMembersData {
  filename: string;
  data: string; // Base64 encoded CSV data
  totalRecords: number;
}

interface MemberExportData {
  id: number;
  university_name: string;
  library_head_name: string;
  library_head_phone: string;
  pic_name: string;
  pic_phone: string;
  institution_address: string;
  province: string;
  institution_email: string;
  library_email: string;
  library_website_url: string | null;
  opac_url: string | null;
  repository_url: string | null;
  is_connected_to_onesearch: boolean;
  book_collection_count: number;
  accreditation_status: string;
  membership_status: string;
  membership_start_date: string | null;
  membership_end_date: string | null;
  total_payments: number;
  created_at: string;
}

export async function exportMembersData(): Promise<ExportMembersData> {
  try {
    // Query all members with their payment counts
    const membersWithPayments = await db
      .select({
        member: membersTable,
        payment_count: count(paymentsTable.id),
      })
      .from(membersTable)
      .leftJoin(paymentsTable, eq(membersTable.id, paymentsTable.member_id))
      .groupBy(membersTable.id)
      .orderBy(desc(membersTable.created_at))
      .execute();

    // Transform data for export
    const exportData: MemberExportData[] = membersWithPayments.map(result => ({
      id: result.member.id,
      university_name: result.member.university_name,
      library_head_name: result.member.library_head_name,
      library_head_phone: result.member.library_head_phone,
      pic_name: result.member.pic_name,
      pic_phone: result.member.pic_phone,
      institution_address: result.member.institution_address,
      province: result.member.province,
      institution_email: result.member.institution_email,
      library_email: result.member.library_email,
      library_website_url: result.member.library_website_url,
      opac_url: result.member.opac_url,
      repository_url: result.member.repository_url,
      is_connected_to_onesearch: result.member.is_connected_to_onesearch,
      book_collection_count: result.member.book_collection_count,
      accreditation_status: result.member.accreditation_status,
      membership_status: result.member.membership_status,
      membership_start_date: result.member.membership_start_date?.toISOString() || null,
      membership_end_date: result.member.membership_end_date?.toISOString() || null,
      total_payments: result.payment_count,
      created_at: result.member.created_at.toISOString(),
    }));

    // Generate CSV content
    const csvHeaders = [
      'ID',
      'University Name',
      'Library Head Name',
      'Library Head Phone',
      'PIC Name',
      'PIC Phone',
      'Institution Address',
      'Province',
      'Institution Email',
      'Library Email',
      'Library Website URL',
      'OPAC URL',
      'Repository URL',
      'Connected to OneSearch',
      'Book Collection Count',
      'Accreditation Status',
      'Membership Status',
      'Membership Start Date',
      'Membership End Date',
      'Total Payments',
      'Created At'
    ];

    const csvRows = exportData.map(member => [
      member.id.toString(),
      member.university_name,
      member.library_head_name,
      member.library_head_phone,
      member.pic_name,
      member.pic_phone,
      member.institution_address,
      member.province,
      member.institution_email,
      member.library_email,
      member.library_website_url || '',
      member.opac_url || '',
      member.repository_url || '',
      member.is_connected_to_onesearch ? 'Yes' : 'No',
      member.book_collection_count.toString(),
      member.accreditation_status,
      member.membership_status,
      member.membership_start_date || '',
      member.membership_end_date || '',
      member.total_payments.toString(),
      member.created_at
    ]);

    // Combine headers and rows
    const csvContent = [csvHeaders, ...csvRows]
      .map(row => row.map(field => `"${field.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    // Convert to base64
    const base64Data = Buffer.from(csvContent, 'utf8').toString('base64');

    // Generate filename with current date
    const currentDate = new Date().toISOString().split('T')[0];
    const filename = `APPTNU_Members_Export_${currentDate}.csv`;

    return {
      filename,
      data: base64Data,
      totalRecords: exportData.length
    };
  } catch (error) {
    console.error('Members export failed:', error);
    throw error;
  }
}