/*
 * Settings Panel Component
 * Design: 右侧滑出毛玻璃面板
 * 包含：VRM上传、动作切换、背景更换（含诊室预设）
 */
import { useState } from "react";
import { Settings, X, Upload, User, Palette, Activity } from "lucide-react";

interface SettingsPanelProps {
  currentAnimation: string;
  onAnimationChange: (animation: string) => void;
  currentBackground: string;
  onBackgroundChange: (bg: string) => void;
  onVRMUpload: (url: string) => void;
  vrmLoaded: boolean;
}

const ANIMATION_OPTIONS = [
  { id: "idle", label: "待机", icon: "🧍" },
  { id: "greeting", label: "打招呼", icon: "👋" },
  { id: "thinking", label: "思考", icon: "🤔" },
  { id: "talking", label: "说话", icon: "💬" },
  { id: "nodding", label: "点头", icon: "😊" },
];

const BACKGROUND_OPTIONS = [
  { id: "#f0f4f8", label: "诊室白", color: "#f0f4f8", isClinic: true },
  { id: "#e8f5e9", label: "薄荷绿", color: "#e8f5e9", isClinic: true },
  { id: "#e3f2fd", label: "天空蓝", color: "#e3f2fd", isClinic: true },
  { id: "#fff8e1", label: "暖阳黄", color: "#fff8e1", isClinic: true },
  { id: "#1a1a2e", label: "深蓝夜", color: "#1a1a2e", isClinic: false },
  { id: "#0d1117", label: "纯黑", color: "#0d1117", isClinic: false },
  { id: "#1e3a5f", label: "深海蓝", color: "#1e3a5f", isClinic: false },
  { id: "#2d1b4e", label: "暗紫", color: "#2d1b4e", isClinic: false },
];

export default function SettingsPanel({
  currentAnimation,
  onAnimationChange,
  currentBackground,
  onBackgroundChange,
  onVRMUpload,
  vrmLoaded,
}: SettingsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"model" | "animation" | "background">("model");

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.endsWith(".vrm")) {
      const url = URL.createObjectURL(file);
      onVRMUpload(url);
    }
  };

  const handleBgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      onBackgroundChange(url);
    }
  };

  return (
    <>
      {/* 设置按钮 */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed top-5 right-5 z-40 w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300 hover:scale-105"
        style={{
          background: "rgba(15, 15, 30, 0.7)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          border: "1px solid rgba(255,255,255,0.1)",
        }}
        title="设置"
      >
        <Settings size={18} className="text-gray-300" />
      </button>

      {/* 遮罩 */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 transition-opacity duration-300"
          style={{ background: "rgba(0,0,0,0.3)" }}
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* 面板 */}
      <div
        className="fixed top-0 right-0 h-full z-50 transition-transform duration-300 ease-out"
        style={{
          width: "320px",
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
          background: "rgba(12, 12, 24, 0.92)",
          backdropFilter: "blur(30px)",
          WebkitBackdropFilter: "blur(30px)",
          borderLeft: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {/* 面板头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h2 className="text-white text-sm font-medium tracking-wide">设置</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={16} className="text-gray-400" />
          </button>
        </div>

        {/* Tab切换 */}
        <div className="flex px-5 pt-4 gap-1">
          {[
            { id: "model" as const, icon: User, label: "模型" },
            { id: "animation" as const, icon: Activity, label: "动作" },
            { id: "background" as const, icon: Palette, label: "背景" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs transition-all"
              style={{
                background: activeTab === tab.id ? "rgba(255,255,255,0.1)" : "transparent",
                color: activeTab === tab.id ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.4)",
              }}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* 内容区 */}
        <div className="px-5 py-4 overflow-y-auto" style={{ height: "calc(100% - 120px)" }}>
          {/* 模型上传 */}
          {activeTab === "model" && (
            <div className="space-y-4">
              <p className="text-gray-400 text-xs leading-relaxed">
                上传您从VRoid Studio导出的.vrm文件
              </p>
              <label className="flex flex-col items-center justify-center gap-3 py-8 rounded-xl border border-dashed border-white/10 cursor-pointer transition-all hover:border-white/20 hover:bg-white/5">
                <Upload size={24} className="text-gray-500" />
                <span className="text-gray-400 text-xs">
                  {vrmLoaded ? "点击更换模型" : "点击上传 .vrm 文件"}
                </span>
                <input type="file" accept=".vrm" onChange={handleFileUpload} className="hidden" />
              </label>
              {vrmLoaded && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-emerald-400 text-xs">模型已加载</span>
                </div>
              )}
              <div className="mt-4 p-3 rounded-lg bg-white/5">
                <p className="text-gray-500 text-xs leading-relaxed">
                  提示：VRM是VRoid Studio等软件导出的3D人物模型格式。上传后模型会自动显示在画面中央。
                </p>
              </div>
            </div>
          )}

          {/* 动作切换 */}
          {activeTab === "animation" && (
            <div className="space-y-2">
              <p className="text-gray-400 text-xs mb-3">选择数字人的动作姿态</p>
              {ANIMATION_OPTIONS.map((anim) => (
                <button
                  key={anim.id}
                  onClick={() => onAnimationChange(anim.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-left"
                  style={{
                    background: currentAnimation === anim.id ? "rgba(59, 130, 246, 0.15)" : "transparent",
                    border: currentAnimation === anim.id ? "1px solid rgba(59, 130, 246, 0.3)" : "1px solid transparent",
                  }}
                >
                  <span className="text-lg">{anim.icon}</span>
                  <span
                    className="text-sm"
                    style={{
                      color: currentAnimation === anim.id ? "rgba(147, 197, 253, 1)" : "rgba(255,255,255,0.6)",
                    }}
                  >
                    {anim.label}
                  </span>
                  {currentAnimation === anim.id && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400" />
                  )}
                </button>
              ))}
              {!vrmLoaded && (
                <p className="text-gray-600 text-xs mt-3 text-center">请先上传VRM模型</p>
              )}
              <div className="mt-4 p-3 rounded-lg bg-white/5">
                <p className="text-gray-500 text-xs leading-relaxed">
                  提示：对话时动作会自动切换（思考→说话→点头→待机）。您也可以手动选择。
                </p>
              </div>
            </div>
          )}

          {/* 背景更换 */}
          {activeTab === "background" && (
            <div className="space-y-4">
              <div>
                <p className="text-gray-400 text-xs mb-2">诊室风格（含3D装饰）</p>
                <div className="grid grid-cols-4 gap-2">
                  {BACKGROUND_OPTIONS.filter(bg => bg.isClinic).map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => onBackgroundChange(bg.id)}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-lg transition-all"
                      style={{
                        background: currentBackground === bg.id ? "rgba(255,255,255,0.1)" : "transparent",
                      }}
                      title={bg.label}
                    >
                      <div
                        className="w-10 h-10 rounded-lg border transition-all"
                        style={{
                          backgroundColor: bg.color,
                          borderColor: currentBackground === bg.id ? "rgba(59, 130, 246, 0.6)" : "rgba(255,255,255,0.1)",
                          boxShadow: currentBackground === bg.id ? "0 0 8px rgba(59, 130, 246, 0.3)" : "none",
                        }}
                      />
                      <span className="text-gray-500 text-[10px]">{bg.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-gray-600 text-[10px] mt-1">
                  浅色背景会自动显示诊室墙壁、柜子、挂钟等装饰
                </p>
              </div>

              <div>
                <p className="text-gray-400 text-xs mb-2">暗色风格</p>
                <div className="grid grid-cols-4 gap-2">
                  {BACKGROUND_OPTIONS.filter(bg => !bg.isClinic).map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => onBackgroundChange(bg.id)}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-lg transition-all"
                      style={{
                        background: currentBackground === bg.id ? "rgba(255,255,255,0.1)" : "transparent",
                      }}
                      title={bg.label}
                    >
                      <div
                        className="w-10 h-10 rounded-lg border transition-all"
                        style={{
                          backgroundColor: bg.color,
                          borderColor: currentBackground === bg.id ? "rgba(59, 130, 246, 0.6)" : "rgba(255,255,255,0.1)",
                          boxShadow: currentBackground === bg.id ? "0 0 8px rgba(59, 130, 246, 0.3)" : "none",
                        }}
                      />
                      <span className="text-gray-500 text-[10px]">{bg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <p className="text-gray-400 text-xs mb-2">或上传自定义背景图片</p>
                <label className="flex items-center justify-center gap-2 py-3 rounded-lg border border-dashed border-white/10 cursor-pointer transition-all hover:border-white/20 hover:bg-white/5">
                  <Upload size={14} className="text-gray-500" />
                  <span className="text-gray-400 text-xs">上传图片</span>
                  <input type="file" accept="image/*" onChange={handleBgImageUpload} className="hidden" />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
