import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { RootState } from "./store";

export interface Memo {
  id: string;
  title?: string;
  text: string;
  date: string;
}

interface MemoState {
  memos: Memo[];
}

const initialState: MemoState = {
  memos: [],
};

const memoSlice = createSlice({
  name: "memo",
  initialState,
  reducers: {
    loadMemos: (state, action: PayloadAction<Memo[]>) => {
      state.memos = action.payload;
    },
    addMemo: (state, action: PayloadAction<Memo>) => {
      state.memos.unshift(action.payload);
    },
    updateMemo: (state, action: PayloadAction<Memo>) => {
      const updated = action.payload;
      const index = state.memos.findIndex((m) => m.id === updated.id);
      if (index !== -1) {
        state.memos[index] = { ...state.memos[index], ...updated };
      }
    },
    deleteMemo: (state, action: PayloadAction<string>) => {
      state.memos = state.memos.filter((memo) => memo.id !== action.payload);
    },
  },
});

export const { loadMemos, addMemo, updateMemo, deleteMemo } = memoSlice.actions;

export const selectMemos = (state: RootState) => state.memo.memos;

export default memoSlice.reducer;
