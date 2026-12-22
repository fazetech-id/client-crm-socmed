import Link from 'next/link';
import { ArrowLeft, Trash2 } from 'lucide-react';

export const metadata = {
  title: 'Data Deletion Instructions — PulseCRM',
  description: 'Official instructions for disconnecting accounts and deleting user data from PulseCRM.',
};

export default function DataDeletionPage() {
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
            <Trash2 className="h-4 w-4" />
            User Data Deletion
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
              Data Deletion Instructions
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              In compliance with Meta Platform & Google API Services policies
            </p>
          </div>

          <section className="space-y-3 text-sm leading-relaxed text-zinc-700">
            <p>
              You can disconnect your social media accounts and delete associated data from PulseCRM at any time by following these steps:
            </p>
            <ol className="list-decimal pl-5 space-y-2">
              <li>
                <strong>Disconnect Channel in PulseCRM:</strong> Sign in to PulseCRM → navigate to{' '}
                <strong>Workspace → Channels & Adapters</strong> → select the connected channel → click <strong>Delete Channel</strong>. This immediately removes stored access tokens, daily metrics, and synced posts for that channel.
              </li>
              <li>
                <strong>Revoke App Access on Meta (Facebook/Instagram):</strong> Go to your Facebook account{' '}
                <em>Settings & Privacy → Settings → Business Integrations</em> → select <strong>PulseCRM</strong> → click <strong>Remove</strong>.
              </li>
              <li>
                <strong>Full Account Data Removal Request:</strong> To permanently erase all organization and CRM records, email{' '}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">privacy@pulsecrm.id</code> with the subject{' '}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">Data Deletion Request</code>. Requests are fulfilled within 7 business days.
              </li>
            </ol>
          </section>

          <div className="flex flex-wrap items-center gap-4 border-t border-zinc-200 pt-5 text-xs text-zinc-500">
            <Link href="/privacy-policy" className="font-medium text-indigo-600 hover:underline">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link href="/terms" className="font-medium text-indigo-600 hover:underline">
              Terms of Service
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
