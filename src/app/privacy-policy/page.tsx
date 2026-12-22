import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy — PulseCRM',
  description: 'Official Privacy Policy for PulseCRM, Omnichannel Inbox, and Social Media API integrations.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              P
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-950">PulseCRM</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Login
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="rounded-xl border border-zinc-200 bg-white p-8 shadow-2xs space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            Public Legal Document
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Privacy Policy</h1>
            <p className="mt-1 text-xs text-zinc-500">Last updated: December 18, 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">1. Information We Collect</h2>
            <p>
              PulseCRM collects and processes data that you provide directly or authorize through official third-party API integrations (including Meta Facebook Pages, Instagram Business, WhatsApp Business Cloud API, Threads, TikTok, YouTube, and X):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>CRM user account details (name, business email, role, and department).</li>
              <li>Customer contact records, leads, sales pipeline deals, and activity logs.</li>
              <li>Inbound and outbound messages within the Omnichannel Inbox, along with social media analytics metrics for connected accounts.</li>
              <li>OAuth access tokens, which are stored securely and displayed in masked form.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">2. How We Use Information</h2>
            <p>Collected data is used strictly to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Display and reply to customer messages in the Omnichannel Inbox and WhatsApp Business (WABA).</li>
              <li>Generate content performance analytics, audience growth insights, and CRM revenue attribution reports.</li>
              <li>Operate CRM automations, team task management, and security audit logging.</li>
            </ul>
            <p>
              We <strong>never sell, rent, or trade</strong> your customer data or integration tokens to any third party.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">3. Data Storage & Security</h2>
            <p>
              All sensitive credentials (Access Tokens, App Secrets, API Keys) are masked in the user interface, protected by encrypted session authentication, and governed by Role-Based Access Control (RBAC). Media attachments can be stored locally or in your configured S3-compatible object storage.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">4. Data Deletion & User Rights</h2>
            <p>
              You may revoke channel integrations at any time from <strong>Workspace → Channels & Adapters</strong> or directly from your Meta, TikTok, Google, or X account security settings. To request permanent deletion of your data, please review our{' '}
              <Link href="/data-deletion" className="text-indigo-600 underline hover:text-indigo-700">
                Data Deletion Instructions
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">5. Contact Us</h2>
            <p>
              If you have any questions regarding this Privacy Policy, please contact our compliance team at{' '}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">privacy@pulsecrm.id</code>.
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-4 border-t border-zinc-200 pt-5 text-xs text-zinc-500">
            <Link href="/terms" className="font-medium text-indigo-600 hover:underline">
              Terms of Service
            </Link>
            <span>·</span>
            <Link href="/data-deletion" className="font-medium text-indigo-600 hover:underline">
              Data Deletion Instructions
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
