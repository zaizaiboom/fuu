"use client"

import { useEffect, useMemo, useState, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useUserStore } from "@/store/user-store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Upload, Link2, FileText, BrainCircuit, Sparkles, TrendingUp, Loader2, LogOut, CheckCircle } from 'lucide-react'
import { Checkbox } from "@/components/ui/checkbox" // 导入 Checkbox 组件
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import {
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts"
import { getSupabaseClient } from "@/lib/utils" // 导入 Supabase 客户端

type AnalysisResult = {
  strengths: { title: string; desc: string; icon: React.ReactNode }[]
  gaps: string[]
  projects: { id: string; title: string; brief: string }[]
}

// 定义任务和阶段类型
type Task = {
  id: string;
  user_id: string;
  phase_id: string;
  description: string;
  is_completed: boolean;
}

type Phase = {
  id: string;
  name: string;
}

export default function DashboardPage() {
  const router = useRouter()
  const { user, login, logout, supabaseConnected, setSupabaseConnected } = useUserStore()
  const [uploading, setUploading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState(42) // 职业准备进度条
  const [linkedin, setLinkedin] = useState("")
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadedResumeUrl, setUploadedResumeUrl] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [phases, setPhases] = useState<Phase[]>([])
  const [fetchError, setFetchError] = useState<string | null>(null)

  const supabase = getSupabaseClient() // 获取 Supabase 客户端实例

  // 雷达图虚拟数据
  const radarData = useMemo(
    () => [
      { 维度: "数据素养", 当前: 45, 目标: 85 },
      { 维度: "用户洞察", 当前: 60, 目标: 90 },
      { 维度: "跨职能协作", 当前: 55, 目标: 88 },
      { 维度: "需求分析", 当前: 62, 目标: 92 },
      { 维度: "产品策略", 当前: 40, 目标: 86 },
      { 维度: "A/B 实验", 当前: 35, 目标: 80 },
    ],
    []
  )

  // 检查用户登录状态并获取数据
  useEffect(() => {
    const checkUserAndFetchData = async () => {
      if (typeof window === 'undefined') return;

      const userId = localStorage.getItem('user_id');
      if (!userId) {
        router.replace("/"); // 未登录则重定向到登录页
        return;
      }

      // 如果 Zustand 中没有用户数据，则从 Supabase 获取并更新
      if (!user || user.id !== userId) {
        try {
          const { data: userData, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('id', userId)
            .single();

          if (userError || !userData) {
            throw userError || new Error("用户数据获取失败。");
          }

          login({
            id: userData.id,
            name: userData.name,
            email: userData.email,
            education: userData.education,
            careerGoal: userData.career_goal,
            resumeUrl: userData.resume_url,
          });
          setUploadedResumeUrl(userData.resume_url);
        } catch (err: any) {
          console.error("获取用户资料失败:", err);
          logout(); // 资料获取失败，视为未登录
          router.replace("/");
          return;
        }
      } else {
        setUploadedResumeUrl(user.resumeUrl);
      }

      // 获取任务阶段和任务列表
      try {
        const { data: phasesData, error: phasesError } = await supabase
          .from('phases')
          .select('*')
          .order('name', { ascending: true }); // 假设阶段名称可以排序

        if (phasesError) throw phasesError;
        setPhases(phasesData);

        const { data: tasksData, error: tasksError } = await supabase
          .from('tasks')
          .select('*')
          .eq('user_id', userId)
          .order('phase_id', { ascending: true })
          .order('description', { ascending: true });

        if (tasksError) throw tasksError;
        setTasks(tasksData);
        setSupabaseConnected(true); // 成功连接并获取数据
      } catch (err: any) {
        console.error("获取任务数据失败:", err);
        setFetchError(err.message || "无法从云端获取任务数据。");
        setSupabaseConnected(false); // 连接失败
      }
    };

    checkUserAndFetchData();
  }, [user, login, logout, router, supabase, setSupabaseConnected]);


  const handleResumeUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null)
    if (!event.target.files || event.target.files.length === 0) {
      return
    }

    const file = event.target.files[0]
    if (!user?.id) {
      setUploadError("用户未登录，无法上传文件。")
      return
    }

    setUploading(true)
    setProgress(0)

    const fileExt = file.name.split('.').pop()
    const filePath = `${user.id}/${Date.now()}.${fileExt}` // 存储路径：用户ID/时间戳.扩展名

    try {
      // 模拟上传进度
      let currentProgress = 0
      const interval = setInterval(() => {
        currentProgress += 10
        setProgress(Math.min(currentProgress, 90)) // 模拟到90%
        if (currentProgress >= 90) clearInterval(interval)
      }, 100)

      const { data, error: uploadError } = await supabase.storage
        .from('resumes')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false, // 不覆盖同名文件
        })

      clearInterval(interval) // 清除模拟进度

      if (uploadError) throw uploadError

      // 获取公开 URL
      const { data: publicUrlData } = supabase.storage
        .from('resumes')
        .getPublicUrl(filePath)

      if (!publicUrlData || !publicUrlData.publicUrl) {
        throw new Error("无法获取文件公开链接。")
      }

      // 将公开链接写入用户 users 表
      const { error: updateError } = await supabase
        .from('users')
        .update({ resume_url: publicUrlData.publicUrl })
        .eq('id', user.id)

      if (updateError) throw updateError

      setUploadedResumeUrl(publicUrlData.publicUrl)
      login({ ...user, resumeUrl: publicUrlData.publicUrl }) // 更新 Zustand 状态
      setProgress(100) // 完成进度
      alert("简历上传成功！")

    } catch (err: any) {
      console.error("简历上传失败:", err)
      setUploadError(err.message || "简历上传失败，请重试。")
      setProgress(0) // 重置进度
    } finally {
      setUploading(false)
    }
  }, [user, supabase, login]);

  async function analyzeBackground() {
    setAnalyzing(true)
    setResult(null)
    await new Promise((r) => setTimeout(r, 1200))
    const res: AnalysisResult = {
      strengths: [
        { title: "系统性思维", desc: "具备结构化分析复杂问题的能力", icon: <BrainCircuit className="h-5 w-5 text-purple-600" /> },
        { title: "用户洞察", desc: "善于从访谈与数据中提炼可行动结论", icon: <Sparkles className="h-5 w-5 text-purple-600" /> },
        { title: "增长意识", desc: "理解漏斗与增长模型，关注关键指标", icon: <TrendingUp className="h-5 w-5 text-purple-600" /> },
      ],
      gaps: ["SQL 与数据可视化", "算法基础与评估指标", "实验设计（如样本量、显著性）"],
      projects: [
        { id: "resume-ai", title: "设计 AI 驱动的简历优化工具", brief: "围绕求职者简历质量评估与优化建议，设计端到端产品方案与原型。" },
        { id: "abt-platform", title: "搭建 A/B 实验配置平台", brief: "为产品团队提供统一的实验配置、指标追踪与结果解读能力。" },
      ],
    }
    setResult(res)
    setAnalyzing(false)
  }

  const handleTaskToggle = useCallback(async (taskId: string, isCompleted: boolean) => {
    if (!user?.id) {
      setFetchError("用户未登录，无法更新任务。");
      return;
    }
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ is_completed: isCompleted })
        .eq('id', taskId)
        .eq('user_id', user.id); // 确保只更新当前用户的任务

      if (error) throw error;

      setTasks(prevTasks =>
        prevTasks.map(task =>
          task.id === taskId ? { ...task, is_completed: isCompleted } : task
        )
      );
    } catch (err: any) {
      console.error("更新任务状态失败:", err);
      setFetchError(err.message || "更新任务状态失败。");
    }
  }, [user, supabase]);

  // 根据阶段分组任务
  const groupedTasks = useMemo(() => {
    const groups: { [key: string]: Task[] } = {};
    phases.forEach(phase => {
      groups[phase.id] = tasks.filter(task => task.phase_id === phase.id);
    });
    return groups;
  }, [tasks, phases]);

  if (!user) {
    return null // 用户未登录时，由 app/page.tsx 处理重定向
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-purple-600 to-pink-600 text-white text-xs font-bold">FU</div>
            <span className="text-lg font-semibold">FutureU 控制面板</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span>你好，{user?.name}（{user?.education}）</span>
            <Button variant="outline" size="sm" onClick={() => {
              logout()
              router.push("/")
            }}>
              <LogOut className="mr-2 h-4 w-4" />
              退出
            </Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-3">
        {/* 左侧：欢迎与进度 */}
        <div className="grid gap-6 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>欢迎回来</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600">
              <p>用户：{user?.name}</p>
              <p>教育背景：{user?.education || "未填写"}</p>
              <p className="mt-2">职业目标：{user?.careerGoal || "未填写"}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>职业准备进度</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-2 text-sm text-gray-600">当前分数：{progress} / 100</div>
              <Progress value={progress} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>上传资料</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="grid gap-2">
                <Label htmlFor="resume">上传简历（PDF 或 Word）</Label>
                <div className="relative">
                  <Input id="resume" type="file" accept=".pdf,.doc,.docx" onChange={handleResumeUpload} disabled={uploading} />
                  <FileText className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                </div>
                {uploading && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-600" />
                    正在上传与处理，请稍候… ({progress}%)
                  </div>
                )}
                {uploadError && (
                  <div className="text-sm text-red-600 flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    {uploadError}
                  </div>
                )}
                {uploadedResumeUrl && !uploading && !uploadError && (
                  <div className="text-sm text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-4 w-4" />
                    简历已上传：<a href={uploadedResumeUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-green-700">查看文件</a>
                  </div>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="linkedin">或填写 LinkedIn 链接</Label>
                <div className="relative">
                  <Input
                    id="linkedin"
                    placeholder="https://www.linkedin.com/in/你的用户名"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                  />
                  <Link2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                </div>
              </div>
              <Button onClick={analyzeBackground} disabled={analyzing} className="bg-purple-600 hover:bg-purple-700">
                {analyzing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BrainCircuit className="mr-2 h-4 w-4" />}
                分析我的背景
              </Button>
            </CardContent>
          </Card>

          {/* Supabase 连接状态显示 */}
          <Card>
            <CardHeader>
              <CardTitle>云端数据连接状态</CardTitle>
            </CardHeader>
            <CardContent>
              {supabaseConnected === true && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="h-5 w-5" />
                  <span>已成功链接云端数据。</span>
                </div>
              )}
              {supabaseConnected === false && (
                <div className="flex items-center gap-2 text-red-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  <span>云端数据链接失败。{fetchError}</span>
                </div>
              )}
              {supabaseConnected === null && (
                <div className="flex items-center gap-2 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>正在尝试链接云端数据...</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 右侧：雷达图 + 分析结果 + 任务列表 */}
        <div className="grid gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>你的职业成长之路（技能雷达）</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ChartContainer
                config={{
                  当前: { label: "当前", color: "hsl(var(--chart-2))" },
                  目标: { label: "目标", color: "hsl(var(--chart-1))" },
                }}
                className="h-full"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="维度" />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Radar
                      name="当前"
                      dataKey="当前"
                      stroke="var(--color-当前)"
                      fill="var(--color-当前)"
                      fillOpacity={0.4}
                    />
                    <Radar
                      name="目标"
                      dataKey="目标"
                      stroke="var(--color-目标)"
                      fill="var(--color-目标)"
                      fillOpacity={0.2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>检测到的优势</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {(result?.strengths ?? []).length === 0 ? (
                  <p className="text-sm text-gray-500">点击「分析我的背景」后，将展示你的优势亮点。</p>
                ) : (
                  result?.strengths.map((s, i) => (
                    <div key={i} className="flex items-start gap-3 rounded-md border p-3">
                      <div>{s.icon}</div>
                      <div>
                        <div className="font-medium">{s.title}</div>
                        <div className="text-sm text-gray-600">{s.desc}</div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>技能缺口</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(result?.gaps ?? []).length === 0 ? (
                  <p className="text-sm text-gray-500">点击「分析我的背景」后，将展示建议补齐的能力点。</p>
                ) : (
                  result?.gaps.map((g, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {g}
                    </Badge>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* 任务列表 */}
          <Card>
            <CardHeader>
              <CardTitle>我的学习任务</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {fetchError && (
                <div className="text-sm text-red-600 flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {fetchError}
                </div>
              )}
              {phases.map(phase => (
                <div key={phase.id} className="space-y-2">
                  <h3 className="font-semibold text-lg text-[#0A427E]">{phase.name}</h3>
                  <div className="grid gap-2">
                    {groupedTasks[phase.id]?.length > 0 ? (
                      groupedTasks[phase.id].map(task => (
                        <div key={task.id} className="flex items-center space-x-2 rounded-md border p-3">
                          <Checkbox
                            id={`task-${task.id}`}
                            checked={task.is_completed}
                            onCheckedChange={(checked: boolean) => handleTaskToggle(task.id, checked)}
                          />
                          <Label
                            htmlFor={`task-${task.id}`}
                            className={`flex-1 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${task.is_completed ? 'line-through text-gray-500' : ''}`}
                          >
                            {task.description}
                          </Label>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">暂无任务。</p>
                    )}
                  </div>
                </div>
              ))}
              {tasks.length === 0 && !fetchError && (
                <p className="text-sm text-gray-500">暂无任务，请注册新用户以初始化任务列表。</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>推荐的模拟项目</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {(result?.projects ?? []).length === 0 ? (
                <p className="text-sm text-gray-500">点击「分析我的背景」后，将为你推荐匹配的练习项目。</p>
              ) : (
                result?.projects.map((p) => (
                  <div key={p.id} className="flex items-start justify-between gap-4 rounded-md border p-4">
                    <div>
                      <div className="font-medium">{p.title}</div>
                      <div className="text-sm text-gray-600">{p.brief}</div>
                    </div>
                    <Button asChild variant="outline">
                      <Link href={`/project?id=${encodeURIComponent(p.id)}`}>查看完整项目简介</Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  )
}
