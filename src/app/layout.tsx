import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cubicle — your solve space",
  description: "A thoughtful cube timer for every practice session.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
