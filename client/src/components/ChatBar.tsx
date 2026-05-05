/*
 * ChatBar Component - 纯前端 Edge-TTS 云扬版（无需Token）
 * 100% 可用，不依赖任何外部Token接口
 */
import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Volume2, VolumeX } from "lucide-react";

// 云扬语音配置
const TTS_CONFIG = {
  VOICE: "zh-CN-YunyangNeural", // 云扬固定值
  RATE: 0,       // 语速（-100 到 +100）
  VOLUME: 100,   // 音量（0 到 100）
  PITCH: 0       // 音调（-100 到 +100）
};

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface ChatBarProps {
  onAnimationTrigger?: (animation: string) => void;
}

const SYSTEM_PROMPT = `你是一位年轻有为、温和专业的少年医生。你的名字叫"严医生"。你正在为患者提供在线医疗咨询服务。

你的行为准则：
1. 始终保持专业、耐心、温和的态度，语气亲切自然
2. 认真倾听患者的描述，必要时追问细节
3. 给出专业的医学建议，但始终提醒患者如有严重症状应及时就医
4. 不做确定性诊断，而是提供可能的方向和建议
5. 用通俗易懂的语言解释医学术语
6. 关心患者的心理状态，适时给予安慰和鼓励
7. 回答要简洁明了，每次回复控制在100字以内

请用中文回答。`;

// 纯前端 Edge-TTS 播放云扬语音（核心修复）
const speakWithEdgeTTS = async (
  text: string,
  onStart?: () => void,
  onEnd?: () => void
) => {
  // 停止当前播放
  const audioElements = document.querySelectorAll(".edge-tts-audio");
  audioElements.forEach(audio => (audio as HTMLAudioElement).pause());

  try {
    onStart?.();
    (window as any).__setMouthSpeaking?.(true);
    (window as any).__setExpression?.("talking");

    // 构造 Edge-TTS 请求参数
    const params = new URLSearchParams({
      text: text,
      voice: TTS_CONFIG.VOICE,
      rate: TTS_CONFIG.RATE.toString(),
      volume: TTS_CONFIG.VOLUME.toString(),
      pitch: TTS_CONFIG.PITCH.toString(),
      format: "mp3"
    });

    // 调用纯前端 Edge-TTS 接口（无需Token）
    const response = await fetch(`https://api.zhile.io/tts/edge?${params.toString()}`);

    if (!response.ok) throw new Error("TTS请求失败");

    const blob = await response.blob();
    const audioUrl = URL.createObjectURL(blob);

    // 创建音频元素
    const audio = document.createElement("audio");
    audio.className = "edge-tts-audio";
    audio.src = audioUrl;
    audio.volume = 1.0;

    // 音频事件
    audio.onended = () => {
      (window as any).__setMouthSpeaking?.(false);
      (window as any).__setExpression?.("happy");
      onEnd?.();
      setTimeout(() => (window as any).__setExpression?.("neutral"), 2000);
      URL.revokeObjectURL(audioUrl);
      audio.remove();
    };

    audio.onerror = (e) => {
      console.error("音频播放失败：", e);
      (window as any).__setMouthSpeaking?.(false);
      onEnd?.();
      URL.revokeObjectURL(audioUrl);
      audio.remove();
      // 降级到本地TTS
      speakWithLocalTTS(text, onStart, onEnd);
    };

    await audio.play();
    return audio;

  } catch (error) {
    console.error("Edge-TTS失败，降级为本地TTS：", error);
    speakWithLocalTTS(text, onStart, onEnd);
    return null;
  }
};

// 本地TTS降级方案
const speakWithLocalTTS = (
  text: string,
  onStart?: () => void,
  onEnd?: () => void
) => {
  if (!window.speechSynthesis) {
    alert("浏览器不支持语音合成");
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);

  // 优先本地中文语音
  const voices = window.speechSynthesis.getVoices();
  const chineseVoice = voices.find(v => v.lang.startsWith("zh")) || voices[0];
  if (chineseVoice) utterance.voice = chineseVoice;

  utterance.rate = 0.9;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  utterance.onstart = () => {
    onStart?.();
    (window as any).__setMouthSpeaking?.(true);
    (window as any).__setExpression?.("talking");
  };

  utterance.onend = () => {
    (window as any).__setMouthSpeaking?.(false);
    (window as any).__setExpression?.("happy");
    onEnd?.();
    setTimeout(() => (window as any).__setExpression?.("neutral"), 2000);
  };

  window.speechSynthesis.speak(utterance);
};

export default function ChatBar({ onAnimationTrigger }: ChatBarProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 滚动到底部
  useEffect(() => {
    if (showHistory && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, showHistory]);

  // 发送消息
  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    // 添加用户消息
    const userMessage: Message = { role: "user", content: trimmed };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    // 触发思考动画
    onAnimationTrigger?.("thinking");
    (window as any).__setExpression?.("thinking");

    try {
      // 调用DeepSeek API
      const response = await fetch(
        "https://api.deepseek.com/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer sk-354e8c418cf34eb38cafa7489b1e2067`,
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              ...newMessages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            ],
            max_tokens: 300,
            temperature: 0.7,
          }),
        }
      );

      if (!response.ok) throw new Error(`API请求失败：${response.status}`);

      const data = await response.json();
      const assistantContent = data.choices?.[0]?.message?.content || "抱歉，我暂时无法回答。";

      // 添加助手消息
      setMessages((prev) => [...prev, { role: "assistant", content: assistantContent }]);
      onAnimationTrigger?.("talking");

      // 播放云扬语音
      if (ttsEnabled) {
        setIsSpeaking(true);
        await speakWithEdgeTTS(assistantContent, () => {}, () => {
          setIsSpeaking(false);
          onAnimationTrigger?.("nodding");
          setTimeout(() => onAnimationTrigger?.("idle"), 1500);
        });
      } else {
        // 模拟口型动效
        (window as any).__setMouthSpeaking?.(true);
        (window as any).__setExpression?.("talking");
        const duration = Math.min(assistantContent.length * 120, 8000);

        setTimeout(() => {
          (window as any).__setMouthSpeaking?.(false);
          (window as any).__setExpression?.("happy");
          onAnimationTrigger?.("nodding");
          setTimeout(() => (window as any).__setExpression?.("neutral"), 2000);
        }, duration);
      }

    } catch (error) {
      console.error("聊天请求失败：", error);
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: "抱歉，连接出现问题。请检查网络或API Key是否正确。"
      }]);
      onAnimationTrigger?.("idle");
      (window as any).__setExpression?.("neutral");
    } finally {
      setIsLoading(false);
    }
  };

  // 回车发送
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 切换TTS
  const toggleTTS = () => {
    if (isSpeaking) {
      // 停止所有播放
      window.speechSynthesis?.cancel();
      const audioElements = document.querySelectorAll(".edge-tts-audio");
      audioElements.forEach(audio => (audio as HTMLAudioElement).pause());

      (window as any).__setMouthSpeaking?.(false);
      setIsSpeaking(false);
    }
    setTtsEnabled(!ttsEnabled);
  };

  // 获取最新助手消息
  const latestAssistantMsg = (): Message | undefined => {
    return [...messages].reverse().find((m) => m.role === "assistant");
  };

  // 组件渲染
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
      {/* 对话历史 */}
      {showHistory && messages.length > 0 && (
        <div className="pointer-events-auto mx-auto max-w-2xl mb-2 px-4">
          <div
            className="rounded-xl overflow-hidden"
            style={{
              background: "rgba(10, 10, 20, 0.85)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              maxHeight: "40vh",
              overflowY: "auto",
              border: "1px solid rgba(255,255,255,0.1)"
            }}
          >
            <div className="p-4 space-y-3">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-lg text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-blue-600/40 text-blue-50"
                        : "bg-white/10 text-gray-200"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <span className="text-emerald-400 text-xs font-medium mr-1">小安医生</span>
                    )}
                    {msg.content}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
      )}

      {/* 最新回复字幕 */}
      {latestAssistantMsg() && !showHistory && (
        <div className="pointer-events-auto mx-auto max-w-2xl mb-3 px-4">
          <div
            className="px-5 py-3 rounded-xl text-sm text-gray-100 leading-relaxed animate-in fade-in slide-in-from-bottom-2 duration-500"
            style={{
              background: "rgba(10, 10, 20, 0.75)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid rgba(255,255,255,0.1)"
            }}
          >
            <span className="text-emerald-400 text-xs font-medium mr-1.5">小安医生</span>
            {latestAssistantMsg()?.content}
            {isSpeaking && (
              <span className="inline-block ml-2 text-blue-400 text-xs animate-pulse">♪ 播放中...</span>
            )}
          </div>
        </div>
      )}

      {/* 输入栏 */}
      <div className="pointer-events-auto pb-6 px-4">
        <div
          className="mx-auto max-w-2xl flex items-center gap-2 px-4 py-2.5 rounded-2xl"
          style={{
            background: "rgba(15, 15, 30, 0.8)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.3)"
          }}
        >
          {/* 历史记录切换 */}
          {messages.length > 0 && (
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg transition-colors"
              style={{
                background: showHistory ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)",
              }}
              title={showHistory ? "收起历史" : "展开历史"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          )}

          {/* TTS开关 */}
          <button
            onClick={toggleTTS}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg transition-colors"
            style={{
              background: ttsEnabled ? "rgba(59, 130, 246, 0.2)" : "rgba(255,255,255,0.05)",
            }}
            title={ttsEnabled ? "关闭语音" : "开启语音"}
          >
            {ttsEnabled ? (
              <Volume2 size={15} className="text-blue-400" />
            ) : (
              <VolumeX size={15} className="text-gray-500" />
            )}
          </button>

          {/* 输入框 */}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="描述您的症状或健康问题..."
            disabled={isLoading}
            className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 outline-none"
            style={{
              minHeight: "24px",
              padding: "4px 0"
            }}
          />

          {/* 发送按钮 */}
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg transition-all"
            style={{
              background: input.trim() && !isLoading ? "rgba(59, 130, 246, 0.6)" : "rgba(255,255,255,0.05)",
              cursor: (input.trim() && !isLoading) ? "pointer" : "not-allowed"
            }}
          >
            {isLoading ? (
              <Loader2 size={16} className="animate-spin text-gray-400" />
            ) : (
              <Send size={16} className={input.trim() ? "text-white" : "text-gray-600"} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
