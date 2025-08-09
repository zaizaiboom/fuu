"use client"

import { create } from "zustand"

// 定义用户类型，匹配自定义用户表字段
type User = {
  id: string
  name: string
  email: string
  education: string
  careerGoal?: string
  resumeUrl?: string | null
}

type State = {
  user: User | null
  loading: boolean // 用于全局加载状态
  login: (u: User) => void
  logout: () => void
  setLoading: (v: boolean) => void
  // 新增：用于检查 Supabase 连接状态
  supabaseConnected: boolean | null
  setSupabaseConnected: (status: boolean) => void
}

export const useUserStore = create<State>((set) => ({
  user: null,
  loading: false,
  supabaseConnected: null, // 初始状态为未知
  setLoading: (v) => set({ loading: v }),
  setSupabaseConnected: (status) => set({ supabaseConnected: status }),
  login: (u) => {
    set({ user: u })
    // 登录成功后，将用户ID存储到 localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('user_id', u.id)
    }
  },
  logout: () => {
    set({ user: null })
    // 登出时，从 localStorage 移除用户ID
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user_id')
    }
  },
}))
