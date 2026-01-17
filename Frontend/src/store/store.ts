import { configureStore } from '@reduxjs/toolkit';
import screenReducer from './screenSlice';
import memoReducer from './memoSlice';

export const store = configureStore({
  reducer: {
    screen: screenReducer,
    memo: memoReducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false
    })
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;