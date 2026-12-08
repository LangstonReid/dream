"use client";

/**
 * Whether the signed-in organizer is the shared read-only demo account. The
 * dashboard layout works it out once on the server; screens below read it here
 * to leave out what makes no sense in a demo, such as opening the attendee
 * side of a demo event. Hiding a control never replaces the block in the
 * proxy: that is what keeps the demo read-only.
 */

import { createContext, useContext } from "react";

const DemoModeContext = createContext(false);

export function DemoModeProvider({
  demo,
  children,
}: {
  demo: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <DemoModeContext.Provider value={demo}>{children}</DemoModeContext.Provider>
  );
}

export function useDemoMode(): boolean {
  return useContext(DemoModeContext);
}
