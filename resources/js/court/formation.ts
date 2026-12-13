import type { State } from "../types";

export function lineup(state: State, owner: number) {
    const fixed = state.rules?.footmen ? ["footman", "footman"] : [];
    const picks = state.draft_picks[owner] ?? [];
    return { pieces: [...fixed, ...picks], fixed: fixed.length, limit: 6 - fixed.length, picks };
}
