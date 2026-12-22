import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service — PulseCRM',
  description: 'Terms of Service for PulseCRM and connected Social Media API integrations.',
};

export default function TermsOfServicePage() {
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
            <FileText className="h-4 w-4" />
            Public Legal Document
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Terms of Service</h1>
            <p className="mt-1 text-xs text-zinc-500">Last updated: December 18, 2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">1. Acceptance of Terms</h2>
            <p>
              By accessing or using PulseCRM, including its Customer Relationship Management (CRM), Omnichannel Inbox, WhatsApp Business (WABA), and Social Media Analytics features, you agree to be bound by these Terms of Service.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">2. Third-Party Platform Compliance</h2>
            <p>
              You agree to comply with all applicable policies of connected third-party platforms (including Meta Platform Terms, WhatsApp Business Messaging Policy, TikTok Developer Terms, YouTube API Services Terms, and X Developer Agreement):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>WhatsApp Business (WABA) broadcasts may only be sent to contacts who have explicitly opted in, and all opt-out requests (e.g., STOP) must be honored immediately.</li>
              <li>You may not use the platform to send spam, unsolicited bulk messages, fraudulent content, or unlawful communications.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">3. Account Security & Access Control</h2>
            <p>
              Organization administrators are responsible for managing team roles, permissions, API credentials, and maintaining the confidentiality of user login passwords within their workspace.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-700">
            <h2 className="text-base font-semibold text-zinc-950">4. Limitation of Liability</h2>
            <p>
              PulseCRM integrates with official third-party APIs on an &ldquo;as-available&rdquo; basis. We are not liable for API rate limits, policy updates, or service interruptions originating from Meta, TikTok, Google, or X.
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-4 border-t border-zinc-200 pt-5 text-xs text-zinc-500">
            <Link href="/privacy-policy" className="font-medium text-indigo-600 hover:underline">
              Privacy Policy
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
