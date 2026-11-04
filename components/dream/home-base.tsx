"use client";

import { createContext, useContext } from "react";

/**
 * Where the Home pages live. The real Home is at `/home`; the read-only demo
 * reuses the same components under `/demo/attendee` and turns off everything
 * that would save or sign out. Components read this instead of hard-coding
 * `/home`.
 */
interface HomeBase {
  base: string;
  demo: boolean;
}

const HomeBaseContext = createContext<HomeBase>({ base: "/home", demo: false });

export function HomeBaseProvider({
  base,
  demo,
  children,
}: HomeBase & { children: React.ReactNode }): React.ReactElement {
  return (
    <HomeBaseContext.Provider value={{ base, demo }}>
      {children}
    </HomeBaseContext.Provider>
  );
}

export function useHomeBase(): HomeBase {
  return useContext(HomeBaseContext);
}
