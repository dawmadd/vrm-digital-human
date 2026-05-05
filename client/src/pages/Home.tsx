/*
 * Home Page - VRM数字人医生咨询
 * Design: Cinematic Immersion
 * 修改：启动时自动加载本地VRM模型
 */
import { useState, useCallback, useEffect } from "react";
import VRMViewer from "@/components/VRMViewer";
import ChatBar from "@/components/ChatBar";
import SettingsPanel from "@/components/SettingsPanel";
import type { VRM } from "@pixiv/three-vrm";

export default function Home() {
  const [vrmLoaded, setVrmLoaded] = useState(false);
  const [currentAnimation, setCurrentAnimation] = useState("idle");
  const [background, setBackground] = useState("#1a1a2e");

  // 本地VRM模型路径 - 改为 /model/ai_man1.vrm
  const LOCAL_VRM_PATH = "/models/ai_man1.vrm";

  const handleVRMLoaded = useCallback((vrm: VRM) => {
    setVrmLoaded(true);
    console.log("VRM model loaded:", vrm);
  }, []);

  const handleVRMUpload = useCallback((url: string) => {
    const loadFn = (window as any).__loadVRM;
    if (loadFn) {
      loadFn(url);
    }
  }, []);

  const handleAnimationTrigger = useCallback((animation: string) => {
    setCurrentAnimation(animation);
  }, []);

  // 页面加载时自动加载本地模型
  useEffect(() => {
    const loadFn = (window as any).__loadVRM;
    if (loadFn) {
      console.log("Loading VRM from:", LOCAL_VRM_PATH);
      loadFn(LOCAL_VRM_PATH);
    }
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden bg-black">
      {/* 3D场景 - 全屏 */}
      <VRMViewer
        onVRMLoaded={handleVRMLoaded}
        background={background}
        currentAnimation={currentAnimation}
      />

      {/* 未加载模型时的提示 */}
      {!vrmLoaded && (
        <div className="fixed inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div
            className="text-center px-8 py-6 rounded-2xl pointer-events-auto"
            style={{
              background: "rgba(12, 12, 24, 0.85)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500/20 to-emerald-500/20 flex items-center justify-center">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="rgba(147, 197, 253, 0.8)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <h2 className="text-white/90 text-base font-medium mb-1.5">
              加载中...
            </h2>
            <p className="text-gray-400 text-xs leading-relaxed mb-4">
              正在加载您的VRM模型


              如果加载失败，请在设置中重新上传
            </p>
            <div className="flex items-center justify-center gap-1.5 text-gray-500 text-[11px]">
              <div className="w-1 h-1 rounded-full bg-emerald-500/60 animate-pulse" />
              自动加载模式
            </div>
          </div>
        </div>
      )}

      {/* 设置面板 */}
      <SettingsPanel
        currentAnimation={currentAnimation}
        onAnimationChange={setCurrentAnimation}
        currentBackground={background}
        onBackgroundChange={setBackground}
        onVRMUpload={handleVRMUpload}
        vrmLoaded={vrmLoaded}
      />

      {/* 对话栏 */}
      <ChatBar onAnimationTrigger={handleAnimationTrigger} />
    </div>
  );
}
