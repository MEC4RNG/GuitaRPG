import type { Metadata } from "next";
import Link from "next/link";
import { useStudioAtlasShellPreview as studioAtlasShellPreviewEnabled } from "@/lib/ux/studio-atlas-preview";

import { AccountRecoveryPanel } from "@/components/account-recovery-panel";
import { ProfileSurface } from "@/components/profile-surface";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string | string[]; auth_error?: string | string[] }>;
}) {
  const { account, auth_error } = await searchParams;
  const learningFirst = studioAtlasShellPreviewEnabled();
  const invalidLink = auth_error === "invalid";
  if (account === "protect" || account === "signin" || invalidLink) {
    const intent = account === "signin" ? "signin" : "protect";
    return (
      <div className="profile-stack">
        <h1>Account access</h1>
        {invalidLink ? (
          <p className="session-notice" role="alert">
            This email link could not be verified. It may have expired or already been used. Request
            a fresh link below if you still need one.
          </p>
        ) : null}
        <AccountRecoveryPanel
          key={intent}
          initialIntent={intent}
          showDataControls={false}
          confirmationNext={learningFirst ? "/" : "/profile"}
        />
        <Link className="text-link" href="/profile">
          Player profile
        </Link>
      </div>
    );
  }
  return <ProfileSurface learningFirst={learningFirst} />;
}
