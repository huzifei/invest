// 同步层工厂：按环境变量选择本地或 Supabase 实现。
import type { Store } from './types';
import { JsonStore } from './local';
import { createSupabaseStore } from './supabase';

let instance: Store | null = null;

export function getStore(): Store {
  if (instance) return instance;
  if ((process.env.SYNC_BACKEND || 'local').toLowerCase() === 'supabase') {
    instance = createSupabaseStore();
  } else {
    instance = new JsonStore();
  }
  return instance;
}

export type { Store } from './types';
