import type { Metadata } from "next";
import { useStudioAtlasShellPreview as studioAtlasShellPreviewEnabled } from "@/lib/ux/studio-atlas-preview";

import { ProfileSurface } from "@/components/profile-surface";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return <ProfileSurface learningFirst={studioAtlasShellPreviewEnabled()} />;
}
