export type MutationResult = { message: string; references?: Record<string, string>; saved?: boolean };
export const initialMutation: MutationResult = { message: "" };
