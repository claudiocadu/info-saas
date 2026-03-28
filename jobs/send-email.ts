import { inngest } from "@/lib/inngest";
import { sendEmail } from "@/lib/email";

export const sendEmailFunction = inngest.createFunction(
  {
    id: "send-email",
    name: "Send Email",
    triggers: [{ event: "email/send" }],
  },
  async ({ event, step }) => {
    const { to, subject, html } = event.data as {
      to: string;
      subject: string;
      html: string;
    };

    await step.run("send-via-sendpulse", async () => {
      await sendEmail({ to, subject, html });
    });

    return { sent: true };
  }
);

export const sendWelcomeEmail = inngest.createFunction(
  {
    id: "send-welcome-email",
    name: "Send Welcome Email",
    triggers: [{ event: "user/created" }],
  },
  async ({ event, step }) => {
    const { email, name } = event.data as { email: string; name: string };

    await step.run("send-welcome", async () => {
      await sendEmail({
        to: email,
        subject: "Bem-vindo!",
        html: `
          <h1>Olá, ${name}!</h1>
          <p>Sua conta foi criada com sucesso. Estamos felizes em ter você conosco.</p>
        `,
      });
    });

    return { sent: true };
  }
);
