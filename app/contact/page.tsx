import type { Metadata } from "next";

import { ContactPage } from "@/components/landing/page/ContactPage";
import { contact } from "@/lib/copy/contact";

export const metadata: Metadata = {
  title: contact.seo.title,
  description: contact.seo.description,
};

/** Public contact form. Open to everyone, signed in or not. */
export default function Contact(): React.ReactElement {
  return <ContactPage />;
}
