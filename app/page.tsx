"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useUserStore } from "@/store/user-store"
import { Loader2, LogIn, Mail, UserRound, GraduationCap, TargetIcon, BadgeCheck } from 'lucide-react'
import { getSupabaseClient, simpleHash } from "@/lib/utils" // 导入 Supabase 客户端和哈希函数

// 初始任务列表数据，用于新用户初始化
const INITIAL_PHASES = [
  { id: '00000000-0000-0000-0000-000000000001', name: '第一阶段：准备与规划' },
  { id: '00000000-0000-0000-0000-000000000002', name: '第二阶段：数据收集' },
  { id: '00000000-0000-0000-0000-000000000003', name: '第三阶段：分析与撰写' },
];

const INITIAL_TASKS_DATA = [
  { phase_id: '00000000-0000-0000-0000-000000000001', description: '用10分钟，列出对报告的所有疑问（不求完美，目标是头脑风暴）' },
  { phase_id: '00000000-0000-0000-0000-000000000001', description: '创建一个简单的报告大纲，确定需要分析的关键维度' },
  { phase_id: '00000000-0000-0000-0000-000000000001', description: '安排15分钟与主管沟通，确认报告范围和期望（记住：提问是专业的表现，不是能力不足）' },
  { phase_id: '00000000-0000-0000-0000-000000000002', description: '为每个产品分配30分钟，收集基本信息（使用番茄工作法，每30分钟休息5分钟）' },
  { phase_id: '00000000-0000-0000-0000-000000000002', description: '咨询产品部门获取数据或测试（记住：团队合作是工作的一部分）' },
  { phase_id: '00000000-0000-0000-0000-000000000003', description: '创建比较表格，突出各产品的优缺点' },
  { phase_id: '00000000-0000-0000-0000-000000000003', description: '撰写初稿（不求完美，目标是有一个可迭代的版本）' },
  { phase_id: '00000000-0000-0000-0000-000000000003', description: '请一位信任的同事审阅并提供优化建议' },
  { phase_id: '00000000-0000-0000-0000-000000000003', description: '根据反馈修改并完善报告' },
];


export default function Page() {
  const router = useRouter()
  const { user, login, setLoading, supabaseConnected, setSupabaseConnected } = useUserStore()
  const [mode, setMode] = useState<"login" | "register">("login")
  const [loading, setIsLoading] = useState(false) // 独立管理加载状态
  const [error, setError] = useState<string | null>(null) // 错误信息
  const [errorMessage, setErrorMessage] = useState<string | null>(null) // 具体错误信息

  const supabase = getSupabaseClient() // 获取 Supabase 客户端实例

  // 登录表单
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  // 注册表单
  const [name, setName] = useState("")
  const [education, setEducation] = useState("")
  const [careerGoal, setCareerGoal] = useState("")

  // 检查 Supabase 连接状态
  useEffect(() => {
    const checkSupabaseConnection = async () => {
      try {
        // 检查环境变量是否已设置
        if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
          console.warn("Supabase 环境变量未设置")
          setSupabaseConnected(false)
          return
        }
        
        // 使用超时控制网络请求
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('网络请求超时')), 5000);
        });
        
        // 尝试查询一个公共表（例如 phases）来验证连接
        const fetchPromise = supabase.from('phases').select('id').limit(1);
        
        // 使用Promise.race来处理超时情况
        const { data, error } = await Promise.race([fetchPromise, timeoutPromise]) as any;
        
        if (error) {
          throw error
        }
        setSupabaseConnected(true)
      } catch (err: any) {
        // 处理网络错误
        let errMsg = "";
        if (err.message === 'Failed to fetch' || err.message === '网络请求超时') {
          errMsg = "网络连接问题，请检查您的网络连接或Supabase服务是否可用";
        } else if (typeof err === 'object' && err !== null) {
          // 如果错误是对象，提取消息
          errMsg = err.message || JSON.stringify(err);
        } else {
          // 如果错误是字符串或其他类型
          errMsg = String(err);
        }
        console.error("Supabase 连接失败:", errMsg);
        setErrorMessage(errMsg);
        setSupabaseConnected(false)
      }
    }
    checkSupabaseConnection()
  }, [supabase, setSupabaseConnected])

  // 检查用户登录状态
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const userId = localStorage.getItem('user_id')
      if (userId && !user) {
        const fetchUser = async () => {
          setIsLoading(true)
          try {
            const { data, error } = await supabase
              .from('users')
              .select('*')
              .eq('id', userId)
              .single()

            if (error) throw error
            if (data) {
              login({
                id: data.id,
                name: data.name,
                email: data.email,
                education: data.education,
                careerGoal: data.career_goal,
                resumeUrl: data.resume_url,
              })
              router.push("/dashboard")
            } else {
              localStorage.removeItem('user_id') // 用户不存在，清除本地存储
            }
          } catch (err) {
            console.error("自动登录失败:", err)
            localStorage.removeItem('user_id')
          } finally {
            setIsLoading(false)
          }
        }
        fetchUser()
      } else if (user) {
        router.push("/dashboard")
      }
    }
  }, [user, login, router, supabase])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    try {
      const hashedPassword = simpleHash(password)
      const { data, error: loginError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .eq('password_hash', hashedPassword)
        .single()

      if (loginError || !data) {
        throw new Error("邮箱或密码不正确。")
      }

      login({
        id: data.id,
        name: data.name,
        email: data.email,
        education: data.education,
        careerGoal: data.career_goal,
        resumeUrl: data.resume_url,
      })
      router.push("/dashboard")
    } catch (err: any) {
      console.error("登录失败:", err)
      setError(err.message || "登录失败，请检查邮箱和密码。")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!name || !email || !password || !education) {
      setError("请填写所有必填项。")
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const hashedPassword = simpleHash(password)

      // 检查邮箱是否已注册
      const { data: existingUser, error: checkError } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .single()

      if (existingUser) {
        throw new Error("该邮箱已被注册。")
      }
      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 表示没有找到行，是正常情况
        throw checkError
      }

      // 注册新用户
      const { data: newUser, error: registerError } = await supabase
        .from('users')
        .insert({
          name,
          email,
          password_hash: hashedPassword,
          education,
          career_goal: careerGoal,
        })
        .select()
        .single()

      if (registerError || !newUser) {
        throw registerError || new Error("注册失败。")
      }

      // 为新用户初始化任务列表
      const tasksToInsert = INITIAL_TASKS_DATA.map(task => ({
        user_id: newUser.id,
        phase_id: task.phase_id,
        description: task.description,
        is_completed: false,
      }));

      const { error: tasksError } = await supabase
        .from('tasks')
        .insert(tasksToInsert);

      if (tasksError) {
        console.error("初始化任务失败:", tasksError);
        // 即使任务初始化失败，用户也已注册，可以继续登录
      }

      login({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        education: newUser.education,
        careerGoal: newUser.career_goal,
        resumeUrl: newUser.resume_url,
      })
      router.push("/dashboard")
    } catch (err: any) {
      console.error("注册失败:", err)
      setError(err.message || "注册失败，请重试。")
    } finally {
      setIsLoading(false)
    }
  }

  // 如果用户已登录，则不显示登录/注册页面
  if (user) {
    return null; // 或者显示一个加载指示器
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      <header className="border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/50">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-purple-600 to-pink-600 text-white font-bold">
              FU
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-purple-700 to-pink-600 bg-clip-text text-transparent">
              FutureU
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-gray-600">
            <a className="hover:text-purple-700" href="#features">平台特色</a>
            <a className="hover:text-purple-700" href="#security">数据安全</a>
            <a className="hover:text-purple-700" href="#faq">常见问题</a>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-12 md:grid-cols-2">
        <div className="flex flex-col justify-center">
          <h1 className="mb-4 text-3xl font-extrabold leading-tight text-gray-900 md:text-4xl">
            FutureU · 面向非技术背景的 AI 产品经理成长平台
          </h1>
          <p className="mb-6 text-gray-600">
            使用邮箱或 Google 登录，开启你的职业转型之旅。我们将为你分析背景、识别优势、补齐技能缺口，并提供高质量的模拟项目。
          </p>
          <ul className="grid gap-3 text-gray-700">
            <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-purple-600" /> 简洁、现代、可信赖的界面</li>
            <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-purple-600" /> 背景分析与岗位推荐</li>
            <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-purple-600" /> 模拟项目与作品集沉淀</li>
          </ul>
        </div>

        <Card className="border-0 shadow-xl">
          <CardContent className="p-6">
            <div className="mb-6 flex gap-2 rounded-lg bg-gray-100 p-1">
              <button
                onClick={() => { setMode("login"); setError(null) }}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                  mode === "login" ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-900"
                }`}
              >
                登录
              </button>
              <button
                onClick={() => { setMode("register"); setError(null) }}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                  mode === "register" ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-900"
                }`}
              >
                注册
              </button>
            </div>

            {supabaseConnected === false && (
              <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
                Supabase 连接失败，请检查网络或配置。
                {errorMessage && <div className="mt-1 text-xs">{errorMessage}</div>}
              </div>
            )}
            {error && (
              <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLogin} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="email">邮箱</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="your@email.com"
                      className="pl-9"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">密码</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="请输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>

                <Button type="submit" disabled={loading || supabaseConnected === false} className="mt-2 bg-purple-600 hover:bg-purple-700">
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
                  立即登录
                </Button>

                {/* 移除 Google 登录按钮，因为我们使用自定义认证 */}
                {/* <Button type="button" variant="secondary" disabled={loading} onClick={handleGoogleLogin}>
                  <img
                    alt="Google"
                    src="/placeholder.svg?height=16&width=16"
                    className="mr-2 h-4 w-4"
                  />
                  使用 Google 登录
                </Button> */}

                <p className="text-xs text-gray-500">
                  登录/注册即表示同意
                  <Link className="mx-1 text-purple-600 hover:underline" href="/terms">服务条款</Link>
                  与
                  <Link className="ml-1 text-purple-600 hover:underline" href="/privacy">隐私政策</Link>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">姓名</Label>
                  <div className="relative">
                    <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="name"
                      placeholder="请输入姓名"
                      className="pl-9"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="reg-email">邮箱</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="用于接收通知与项目进度"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="education">教育背景</Label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="education"
                      placeholder="例如：人文、商科、艺术设计等"
                      className="pl-9"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="careerGoal">职业目标</Label>
                  <div className="relative">
                    <TargetIcon className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <textarea
                      id="careerGoal"
                      placeholder="请简要描述你的职业目标（如：1 年内转型为 AI 产品经理）"
                      className="min-h-[80px] w-full rounded-md border border-input bg-background px-9 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      value={careerGoal}
                      onChange={(e) => setCareerGoal(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="reg-password">设置密码</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    placeholder="至少 8 位字符"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                </div>

                <Button type="submit" disabled={loading || supabaseConnected === false} className="mt-2 bg-purple-600 hover:bg-purple-700">
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  立即注册并进入控制面板
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </section>

      <footer className="border-t bg-white/70">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-6 text-sm text-gray-500">
          <p>© 2025 FutureU. 保留所有权利</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-purple-700">隐私政策</Link>
            <Link href="/terms" className="hover:text-purple-700">服务条款</Link>
            <Link href="/contact" className="hover:text-purple-700">联系我们</Link>
          </div>
        </div>
      </footer>
    </main>
  )
}
