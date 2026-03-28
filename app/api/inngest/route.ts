import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest";
import { sendEmailFunction, sendWelcomeEmail } from "@/jobs/send-email";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [sendEmailFunction, sendWelcomeEmail],
});
