import type { Metadata } from "next";
import { SnowGlobe } from "@/components/snow-globe/SnowGlobe";

export const metadata: Metadata = { title: "Make a snow globe" };

/** The globe with the cabin inside, ready for something of your own. */
export default function Make() {
  return (
    <main>
      <SnowGlobe making />
    </main>
  );
}
