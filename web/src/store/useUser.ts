import { create } from 'zustand';

const KEY = 'invest_user_id';

function load(): string {
  const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  if (v) return v;
  const id = 'demo';
  if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, id);
  return id;
}

interface UserState {
  userId: string;
  setUserId: (id: string) => void;
}

export const useUser = create<UserState>((set) => ({
  userId: load(),
  setUserId: (id) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, id);
    set({ userId: id });
  }
}));
