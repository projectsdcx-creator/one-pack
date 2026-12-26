"use client";

import dynamic from "next/dynamic";
import { t } from "@/content/strings";
import type { StudioConfig } from "@/lib/studio/config";
import type { StudioFont } from "./studio-app";

// Fabric.js only runs in the browser and is heavy: load it on /studio only.
const StudioApp = dynamic(() => import("./studio-app").then((m) => m.StudioApp), {
  ssr: false,
  loading: () => (
    <p className="text-fg-muted py-24 text-center" role="status">
      {t.studio.loading}
    </p>
  ),
});

export function StudioLoader(props: { config: StudioConfig; fonts: StudioFont[] }) {
  return <StudioApp {...props} />;
}
