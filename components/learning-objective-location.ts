"use client";

import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from "react";

export const LearningObjectiveLocationContext = createContext<Dispatch<
  SetStateAction<string | null>
> | null>(null);

export function useLearningObjectiveLocation(questId: string | null) {
  const setLocation = useContext(LearningObjectiveLocationContext);
  useEffect(() => {
    if (!questId || !setLocation) return;
    const location = `/quest/${questId}`;
    setLocation(location);
    return () => setLocation((current) => (current === location ? null : current));
  }, [questId, setLocation]);
}
