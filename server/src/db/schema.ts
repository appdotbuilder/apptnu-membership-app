import { serial, text, pgTable, timestamp, numeric, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enum definitions
export const membershipStatusEnum = pgEnum('membership_status', ['active', 'expired', 'pending', 'suspended']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'success', 'expired', 'failed']);
export const paymentTypeEnum = pgEnum('payment_type', ['registration', 'renewal']);
export const userRoleEnum = pgEnum('user_role', ['member', 'admin', 'super_admin']);
export const accreditationStatusEnum = pgEnum('accreditation_status', ['A', 'B', 'C', 'unaccredited', 'in_process']);
export const notificationStatusEnum = pgEnum('notification_status', ['pending', 'sent', 'failed']);

// Users table (for authentication)
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('member'),
  member_id: integer('member_id'), // Foreign key to members table
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Members table
export const membersTable = pgTable('members', {
  id: serial('id').primaryKey(),
  university_name: text('university_name').notNull(),
  library_head_name: text('library_head_name').notNull(),
  library_head_phone: text('library_head_phone').notNull(),
  pic_name: text('pic_name').notNull(), // Person in charge
  pic_phone: text('pic_phone').notNull(),
  institution_address: text('institution_address').notNull(),
  province: text('province').notNull(),
  institution_email: text('institution_email').notNull(),
  library_email: text('library_email').notNull(),
  library_website_url: text('library_website_url'), // Nullable
  opac_url: text('opac_url'), // OPAC/Digital Library URL, nullable
  repository_url: text('repository_url'), // Nullable
  is_connected_to_onesearch: boolean('is_connected_to_onesearch').notNull().default(false),
  book_collection_count: integer('book_collection_count').notNull().default(0),
  accreditation_status: accreditationStatusEnum('accreditation_status').notNull(),
  membership_status: membershipStatusEnum('membership_status').notNull().default('pending'),
  membership_start_date: timestamp('membership_start_date'), // Nullable
  membership_end_date: timestamp('membership_end_date'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Payments table
export const paymentsTable = pgTable('payments', {
  id: serial('id').primaryKey(),
  member_id: integer('member_id').notNull(),
  payment_type: paymentTypeEnum('payment_type').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(), // Use numeric for monetary values
  status: paymentStatusEnum('status').notNull().default('pending'),
  midtrans_order_id: text('midtrans_order_id'), // Nullable
  midtrans_transaction_id: text('midtrans_transaction_id'), // Nullable
  payment_url: text('payment_url'), // Nullable
  paid_at: timestamp('paid_at'), // Nullable
  expires_at: timestamp('expires_at').notNull(), // Payment expiration (1 week from creation)
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Notifications table (for tracking WhatsApp notifications)
export const notificationsTable = pgTable('notifications', {
  id: serial('id').primaryKey(),
  member_id: integer('member_id').notNull(),
  payment_id: integer('payment_id'), // Nullable - can be general notifications
  phone_number: text('phone_number').notNull(),
  message: text('message').notNull(),
  status: notificationStatusEnum('status').notNull().default('pending'),
  sent_at: timestamp('sent_at'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Certificates table
export const certificatesTable = pgTable('certificates', {
  id: serial('id').primaryKey(),
  member_id: integer('member_id').notNull(),
  certificate_number: text('certificate_number').notNull().unique(),
  qr_code: text('qr_code').notNull(), // QR code for validation
  issued_at: timestamp('issued_at').defaultNow().notNull(),
  valid_until: timestamp('valid_until').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Relations
export const usersRelations = relations(usersTable, ({ one }) => ({
  member: one(membersTable, {
    fields: [usersTable.member_id],
    references: [membersTable.id]
  })
}));

export const membersRelations = relations(membersTable, ({ many, one }) => ({
  user: one(usersTable, {
    fields: [membersTable.id],
    references: [usersTable.member_id]
  }),
  payments: many(paymentsTable),
  notifications: many(notificationsTable),
  certificates: many(certificatesTable)
}));

export const paymentsRelations = relations(paymentsTable, ({ one, many }) => ({
  member: one(membersTable, {
    fields: [paymentsTable.member_id],
    references: [membersTable.id]
  }),
  notifications: many(notificationsTable)
}));

export const notificationsRelations = relations(notificationsTable, ({ one }) => ({
  member: one(membersTable, {
    fields: [notificationsTable.member_id],
    references: [membersTable.id]
  }),
  payment: one(paymentsTable, {
    fields: [notificationsTable.payment_id],
    references: [paymentsTable.id]
  })
}));

export const certificatesRelations = relations(certificatesTable, ({ one }) => ({
  member: one(membersTable, {
    fields: [certificatesTable.member_id],
    references: [membersTable.id]
  })
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type Member = typeof membersTable.$inferSelect;
export type NewMember = typeof membersTable.$inferInsert;

export type Payment = typeof paymentsTable.$inferSelect;
export type NewPayment = typeof paymentsTable.$inferInsert;

export type Notification = typeof notificationsTable.$inferSelect;
export type NewNotification = typeof notificationsTable.$inferInsert;

export type Certificate = typeof certificatesTable.$inferSelect;
export type NewCertificate = typeof certificatesTable.$inferInsert;

// Export all tables and relations for proper query building
export const tables = {
  users: usersTable,
  members: membersTable,
  payments: paymentsTable,
  notifications: notificationsTable,
  certificates: certificatesTable
};