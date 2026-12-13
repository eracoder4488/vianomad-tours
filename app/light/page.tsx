import type { Metadata } from "next";
import { Light } from "./Light";

export const metadata: Metadata = {
  title: "Beyond the known. (light) — viaNomad.Tours",
  robots: { index: false, follow: false }, // prototype: not for indexing until approved
};

export default function Page() {
  return <Light />;
}
