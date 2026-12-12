"use client";

import dynamic from "next/dynamic";

// The legacy workspace and router read browser storage during initialization.
const Kanaku = dynamic(() => import("../App"), { ssr: false });

export default function KanakuClient() {
  return <Kanaku />;
}
