import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { createClient } from '@supabase/supabase-js'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// 简单的哈希函数（非加密安全，仅用于演示）
export function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0; // Convert to 32bit integer
  }
  return hash.toString();
}

// Supabase 客户端实例
// 注意：在 Next.js 客户端组件中，环境变量需要以 NEXT_PUBLIC_ 开头
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

// 创建 Supabase 客户端实例（单例模式）
let supabaseInstance: ReturnType<typeof createClient> | undefined

export function getSupabaseClient() {
  // 检查环境变量是否有效
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl === 'your-supabase-url' || supabaseAnonKey === 'your-supabase-anon-key') {
    console.warn('Supabase URL或密钥未正确设置，使用模拟客户端')
    return createMockSupabaseClient()
  }
  
  // 如果客户端实例不存在，创建一个新的
  if (!supabaseInstance) {
    try {
      // 创建客户端时添加自定义选项，包括超时设置
      supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true
        },
        global: {
          fetch: customFetch
        }
      })
    } catch (error) {
      console.error('Supabase 客户端创建失败:', error)
      return createMockSupabaseClient()
    }
  }
  
  return supabaseInstance || createMockSupabaseClient()
}

// 自定义fetch函数，添加超时控制
const customFetch = (url: RequestInfo | URL, options?: RequestInit) => {
  const timeoutMs = 10000; // 10秒超时
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  return fetch(url, {
    ...options,
    signal: controller.signal
  }).then(response => {
    clearTimeout(timeoutId);
    return response;
  }).catch(error => {
    clearTimeout(timeoutId);
    // 处理网络错误，提供更友好的错误信息
    if (error.name === 'AbortError') {
      throw new Error('网络请求超时，请检查您的网络连接');
    } else if (error.message === 'Failed to fetch') {
      throw new Error('网络连接失败，请检查您的网络连接或Supabase服务是否可用');
    }
    throw error;
  });
}

// 创建一个模拟的Supabase客户端，用于在没有有效配置时提供基本功能
function createMockSupabaseClient() {
  // 创建一个友好的错误消息
  const mockError = {
    message: 'Supabase未配置或网络连接问题',
    details: '请检查您的.env.local文件中的Supabase配置，或检查您的网络连接'
  };
  
  // 返回一个模拟的客户端，所有操作都返回相同的错误
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => Promise.resolve({ data: null, error: mockError })
        }),
        limit: () => Promise.resolve({ data: [], error: mockError })
      }),
      insert: () => ({
        select: () => ({
          single: () => Promise.resolve({ data: null, error: mockError })
        })
      }),
      update: () => ({
        eq: () => Promise.resolve({ data: null, error: mockError })
      }),
      delete: () => ({
        eq: () => Promise.resolve({ data: null, error: mockError })
      })
    }),
    storage: {
      from: () => ({
        upload: () => Promise.resolve({ data: null, error: mockError }),
        download: () => Promise.resolve({ data: null, error: mockError })
      })
    },
    auth: {
      signUp: () => Promise.resolve({ data: null, error: mockError }),
      signIn: () => Promise.resolve({ data: null, error: mockError }),
      signOut: () => Promise.resolve({ error: mockError })
    }
  } as any
}
