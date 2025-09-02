import { z } from 'zod';

// Enum definitions
export const membershipStatusSchema = z.enum(['active', 'expired', 'pending', 'suspended']);
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;

export const paymentStatusSchema = z.enum(['pending', 'success', 'expired', 'failed']);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const paymentTypeSchema = z.enum(['registration', 'renewal']);
export type PaymentType = z.infer<typeof paymentTypeSchema>;

export const userRoleSchema = z.enum(['member', 'admin', 'super_admin']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const accreditationStatusSchema = z.enum(['A', 'B', 'C', 'unaccredited', 'in_process']);
export type AccreditationStatus = z.infer<typeof accreditationStatusSchema>;

// User schema (for authentication)
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  role: userRoleSchema,
  member_id: z.number().nullable(), // Reference to member if user is a member
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Member schema
export const memberSchema = z.object({
  id: z.number(),
  university_name: z.string(),
  library_head_name: z.string(),
  library_head_phone: z.string(),
  pic_name: z.string(), // Person in charge
  pic_phone: z.string(),
  institution_address: z.string(),
  province: z.string(),
  institution_email: z.string().email(),
  library_email: z.string().email(),
  library_website_url: z.string().url().nullable(),
  opac_url: z.string().url().nullable(), // OPAC/Digital Library URL
  repository_url: z.string().url().nullable(),
  is_connected_to_onesearch: z.boolean(),
  book_collection_count: z.number().int().nonnegative(),
  accreditation_status: accreditationStatusSchema,
  membership_status: membershipStatusSchema,
  membership_start_date: z.coerce.date().nullable(),
  membership_end_date: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Member = z.infer<typeof memberSchema>;

// Payment schema
export const paymentSchema = z.object({
  id: z.number(),
  member_id: z.number(),
  payment_type: paymentTypeSchema,
  amount: z.number(), // Using number for amount (will be stored as numeric in DB)
  status: paymentStatusSchema,
  midtrans_order_id: z.string().nullable(),
  midtrans_transaction_id: z.string().nullable(),
  payment_url: z.string().nullable(),
  paid_at: z.coerce.date().nullable(),
  expires_at: z.coerce.date(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Payment = z.infer<typeof paymentSchema>;

// Notification schema (for tracking WhatsApp notifications)
export const notificationSchema = z.object({
  id: z.number(),
  member_id: z.number(),
  payment_id: z.number().nullable(),
  phone_number: z.string(),
  message: z.string(),
  status: z.enum(['pending', 'sent', 'failed']),
  sent_at: z.coerce.date().nullable(),
  created_at: z.coerce.date()
});

export type Notification = z.infer<typeof notificationSchema>;

// Certificate schema
export const certificateSchema = z.object({
  id: z.number(),
  member_id: z.number(),
  certificate_number: z.string(),
  qr_code: z.string(), // QR code for validation
  issued_at: z.coerce.date(),
  valid_until: z.coerce.date(),
  created_at: z.coerce.date()
});

export type Certificate = z.infer<typeof certificateSchema>;

// Input schemas for member registration
export const memberRegistrationInputSchema = z.object({
  university_name: z.string().min(1, 'University name is required'),
  library_head_name: z.string().min(1, 'Library head name is required'),
  library_head_phone: z.string().min(1, 'Library head phone is required'),
  pic_name: z.string().min(1, 'PIC name is required'),
  pic_phone: z.string().min(1, 'PIC phone is required'),
  institution_address: z.string().min(1, 'Institution address is required'),
  province: z.string().min(1, 'Province is required'),
  institution_email: z.string().email('Valid institution email is required'),
  library_email: z.string().email('Valid library email is required'),
  library_website_url: z.string().url().nullable(),
  opac_url: z.string().url().nullable(),
  repository_url: z.string().url().nullable(),
  is_connected_to_onesearch: z.boolean(),
  book_collection_count: z.number().int().nonnegative(),
  accreditation_status: accreditationStatusSchema,
  user_password: z.string().min(6, 'Password must be at least 6 characters')
});

export type MemberRegistrationInput = z.infer<typeof memberRegistrationInputSchema>;

// Input schemas for member updates
export const updateMemberInputSchema = z.object({
  id: z.number(),
  university_name: z.string().optional(),
  library_head_name: z.string().optional(),
  library_head_phone: z.string().optional(),
  pic_name: z.string().optional(),
  pic_phone: z.string().optional(),
  institution_address: z.string().optional(),
  province: z.string().optional(),
  institution_email: z.string().email().optional(),
  library_email: z.string().email().optional(),
  library_website_url: z.string().url().nullable().optional(),
  opac_url: z.string().url().nullable().optional(),
  repository_url: z.string().url().nullable().optional(),
  is_connected_to_onesearch: z.boolean().optional(),
  book_collection_count: z.number().int().nonnegative().optional(),
  accreditation_status: accreditationStatusSchema.optional(),
  membership_status: membershipStatusSchema.optional()
});

export type UpdateMemberInput = z.infer<typeof updateMemberInputSchema>;

// Input schemas for authentication
export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required')
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Input schema for creating payment
export const createPaymentInputSchema = z.object({
  member_id: z.number(),
  payment_type: paymentTypeSchema,
  amount: z.number().positive()
});

export type CreatePaymentInput = z.infer<typeof createPaymentInputSchema>;

// Input schema for updating payment status (Midtrans callback)
export const updatePaymentStatusInputSchema = z.object({
  order_id: z.string(),
  transaction_status: z.string(),
  transaction_id: z.string().optional(),
  fraud_status: z.string().optional()
});

export type UpdatePaymentStatusInput = z.infer<typeof updatePaymentStatusInputSchema>;

// Input schema for member renewal
export const memberRenewalInputSchema = z.object({
  member_id: z.number()
});

export type MemberRenewalInput = z.infer<typeof memberRenewalInputSchema>;

// Input schema for sending notifications
export const sendNotificationInputSchema = z.object({
  member_id: z.number(),
  payment_id: z.number().nullable(),
  phone_number: z.string(),
  message: z.string()
});

export type SendNotificationInput = z.infer<typeof sendNotificationInputSchema>;

// Response schemas
export const authResponseSchema = z.object({
  user: userSchema,
  member: memberSchema.nullable(),
  token: z.string()
});

export type AuthResponse = z.infer<typeof authResponseSchema>;

export const paymentResponseSchema = z.object({
  payment: paymentSchema,
  payment_url: z.string().nullable()
});

export type PaymentResponse = z.infer<typeof paymentResponseSchema>;

// Query input schemas
export const getMemberByIdInputSchema = z.object({
  id: z.number()
});

export type GetMemberByIdInput = z.infer<typeof getMemberByIdInputSchema>;

export const getPaymentsByMemberInputSchema = z.object({
  member_id: z.number()
});

export type GetPaymentsByMemberInput = z.infer<typeof getPaymentsByMemberInputSchema>;

export const getPaymentsFilterInputSchema = z.object({
  status: paymentStatusSchema.optional(),
  payment_type: paymentTypeSchema.optional(),
  limit: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional()
});

export type GetPaymentsFilterInput = z.infer<typeof getPaymentsFilterInputSchema>;