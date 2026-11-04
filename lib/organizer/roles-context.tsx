"use client";

/**
 * Whether the signed-in organizer is also an attendee somewhere. The dashboard
 * layout works it out once on the server and every account menu below reads it
 * here, so the "Switch to Home" link only shows for people who have a Home.
 */

import { createContext, useContext } from "react";

const AttendeeRoleContext = createContext(false);

export function AttendeeRoleProvider({
  isAttendee,
  children,
}: {
  isAttendee: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <AttendeeRoleContext.Provider value={isAttendee}>
      {children}
    </AttendeeRoleContext.Provider>
  );
}

export function useIsAttendee(): boolean {
  return useContext(AttendeeRoleContext);
}
