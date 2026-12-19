import { describe, expect, test } from "vitest";

import { contact } from "@/lib/copy/contact";
import { contactEmailHtml, contactInbox } from "./send-contact";

describe("contact email", () => {
  test("the subject is tagged so it stands apart in the inbox", () => {
    expect(contact.email.subject("support", "Ana Berg", "Atlas")).toBe(
      "[Dream inquiry · Help] Ana Berg, Atlas",
    );
    expect(contact.email.subject("pilot", "Ana Berg", "")).toBe(
      "[Dream inquiry · Pilot] Ana Berg",
    );
  });

  test("goes to hello@dream.inc unless CONTACT_INBOX says otherwise", () => {
    expect(contactInbox()).toBe("hello@dream.inc");
  });

  test("escapes everything the sender typed", () => {
    const html = contactEmailHtml({
      topic: "other",
      name: "<b>Ana</b>",
      email: "ana@example.com",
      organization: "",
      role: "",
      size: "",
      message: '<a href="https://evil.example">click</a>',
      page: "",
    });
    expect(html).not.toContain("<b>Ana</b>");
    expect(html).not.toContain('<a href="https://evil.example">');
    expect(html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
  });
});
