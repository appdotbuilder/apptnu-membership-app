import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  memberRegistrationInputSchema,
  loginInputSchema,
  createPaymentInputSchema,
  updatePaymentStatusInputSchema,
  memberRenewalInputSchema,
  sendNotificationInputSchema,
  getMemberByIdInputSchema,
  getPaymentsByMemberInputSchema,
  getPaymentsFilterInputSchema,
  updateMemberInputSchema
} from './schema';

// Import handlers
import { registerMember } from './handlers/register_member';
import { loginUser } from './handlers/login_user';
import { createPayment } from './handlers/create_payment';
import { updatePaymentStatus } from './handlers/update_payment_status';
import { renewMembership } from './handlers/renew_membership';
import { sendWhatsAppNotification } from './handlers/send_whatsapp_notification';
import { getMemberById } from './handlers/get_member_by_id';
import { getAllMembers } from './handlers/get_all_members';
import { updateMember } from './handlers/update_member';
import { deleteMember } from './handlers/delete_member';
import { getPaymentsByMember } from './handlers/get_payments_by_member';
import { getAllPayments } from './handlers/get_all_payments';
import { generateCertificate } from './handlers/generate_certificate';
import { getMemberCertificates } from './handlers/get_member_certificates';
import { validateCertificate } from './handlers/validate_certificate';
import { getDashboardStats } from './handlers/get_dashboard_stats';
import { exportMembersData } from './handlers/export_members_data';
import { processExpiredPayments } from './handlers/process_expired_payments';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  register: publicProcedure
    .input(memberRegistrationInputSchema)
    .mutation(({ input }) => registerMember(input)),

  login: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => loginUser(input)),

  // Member routes
  getMemberById: publicProcedure
    .input(getMemberByIdInputSchema)
    .query(({ input }) => getMemberById(input)),

  getAllMembers: publicProcedure
    .query(() => getAllMembers()),

  updateMember: publicProcedure
    .input(updateMemberInputSchema)
    .mutation(({ input }) => updateMember(input)),

  deleteMember: publicProcedure
    .input(getMemberByIdInputSchema)
    .mutation(({ input }) => deleteMember(input)),

  // Payment routes
  createPayment: publicProcedure
    .input(createPaymentInputSchema)
    .mutation(({ input }) => createPayment(input)),

  renewMembership: publicProcedure
    .input(memberRenewalInputSchema)
    .mutation(({ input }) => renewMembership(input)),

  updatePaymentStatus: publicProcedure
    .input(updatePaymentStatusInputSchema)
    .mutation(({ input }) => updatePaymentStatus(input)),

  getPaymentsByMember: publicProcedure
    .input(getPaymentsByMemberInputSchema)
    .query(({ input }) => getPaymentsByMember(input)),

  getAllPayments: publicProcedure
    .input(getPaymentsFilterInputSchema.optional())
    .query(({ input }) => getAllPayments(input)),

  // Notification routes
  sendWhatsAppNotification: publicProcedure
    .input(sendNotificationInputSchema)
    .mutation(({ input }) => sendWhatsAppNotification(input)),

  // Certificate routes
  generateCertificate: publicProcedure
    .input(getMemberByIdInputSchema)
    .mutation(({ input }) => generateCertificate(input)),

  getMemberCertificates: publicProcedure
    .input(getMemberByIdInputSchema)
    .query(({ input }) => getMemberCertificates(input)),

  validateCertificate: publicProcedure
    .input(z.object({
      certificate_number: z.string()
    }))
    .query(({ input }) => validateCertificate(input.certificate_number)),

  // Admin dashboard routes
  getDashboardStats: publicProcedure
    .query(() => getDashboardStats()),

  exportMembersData: publicProcedure
    .query(() => exportMembersData()),

  // System maintenance routes
  processExpiredPayments: publicProcedure
    .mutation(() => processExpiredPayments())
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`APPTNU TRPC server listening at port: ${port}`);
}

start();