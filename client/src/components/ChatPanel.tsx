/*
 * ChatPanel — Floating left chat panel
 * Design: GenStudio — white floating panel, Meta blue accents, system font
 */
import { useState, useRef, useEffect } from "react";
import { Sparkles, Minus, Mic, ArrowUp, Bot, Camera } from "lucide-react";

export interface ChatMessage {
  id: string;
  role: "user" | "agent";
  content: string;
  agentLabel?: string;
  isTyping?: boolean;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  focusMode?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onToggleFocus?: () => void;
}

// GenStudio tokens
const GS = {
  blue: "#0064E0",
  blueLight: "rgba(0,100,224,0.08)",
  blueMid: "rgba(0,100,224,0.12)",
  red: "#E03E3E",
  redLight: "rgba(224,62,62,0.10)",
  border: "#E4E6EB",
  bg: "#FFFFFF",
  surface: "#F0F2F5",
  textPrimary: "#050505",
  textSecondary: "#65676B",
  textMuted: "#8A8D91",
  shadow: "0 2px 8px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)",
};

export default function ChatPanel({
  messages,
  onSendMessage,
  focusMode = false,
  isCollapsed = false,
  onToggleCollapse,
  onToggleFocus,
}: ChatPanelProps) {
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = () => {
    const text = inputValue.trim();
    if (!text) return;
    onSendMessage(text);
    setInputValue("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const accentColor = focusMode ? GS.red : GS.blue;
  const accentLight = focusMode ? GS.redLight : GS.blueLight;

  return (
    <div
      className="absolute left-4 z-40 flex flex-col transition-all duration-400 ease-out"
      style={{
        top: 56,
        width: 360,
        maxHeight: isCollapsed ? 48 : 840,
        boxShadow: GS.shadow,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: GS.bg,
        border: `1px solid ${GS.border}`,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}
    >
      {/* Header */}
      <div
        data-tooltip-anchor="horizon-ai-header"
        className="flex items-center justify-between px-3 py-2.5 shrink-0"
        style={{ borderBottom: `1px solid ${GS.border}` }}
      >
        <div className="flex items-center gap-1.5">
          <Sparkles
            className="w-3.5 h-3.5 transition-colors duration-300"
            style={{ color: accentColor }}
          />
          <span
            className="text-[13px] font-semibold"
            style={{ color: GS.textPrimary }}
          >
            Horizon AI
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleFocus}
            title={focusMode ? "Exit Camera Focus" : "Enter Camera Focus"}
            className="flex items-center gap-1.5 px-2 py-1 rounded-md transition-all"
            style={{
              backgroundColor: accentLight,
            }}
          >
            <Camera
              className="w-3 h-3 transition-colors"
              style={{ color: accentColor }}
            />
            <span
              className="text-[11px] font-medium transition-colors"
              style={{ color: accentColor }}
            >
              Camera Workflow
            </span>
          </button>
          <button
            onClick={onToggleCollapse}
            className="p-1 rounded transition-colors"
            style={{ color: GS.textMuted }}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Focus mode badge */}
      {focusMode && !isCollapsed && (
        <div className="px-3 py-1.5" style={{ borderBottom: `1px solid ${GS.border}` }}>
          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: GS.redLight,
              color: GS.red,
            }}
          >
            <Bot className="w-3 h-3" />
            Camera Specialist Active
          </span>
        </div>
      )}

      {!isCollapsed && (
        <>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 min-h-0 flex flex-col gap-2.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className="animate-in fade-in slide-in-from-bottom-1 duration-200"
              >
                {msg.role === "agent" && msg.agentLabel && (
                  <div className="flex items-center gap-1 mb-1">
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: GS.redLight,
                        color: GS.red,
                      }}
                    >
                      {msg.agentLabel}
                    </span>
                  </div>
                )}
                {msg.isTyping ? (
                  <div className="flex items-center gap-1 py-1">
                    <span className="gs-typing-dot" />
                    <span className="gs-typing-dot" style={{ animationDelay: "0.15s" }} />
                    <span className="gs-typing-dot" style={{ animationDelay: "0.3s" }} />
                  </div>
                ) : (
                  <p
                    className="text-[13px] leading-[1.5]"
                    style={{
                      color: msg.role === "user" ? GS.textPrimary : GS.textSecondary,
                      fontWeight: msg.role === "user" ? 500 : 400,
                    }}
                  >
                    {msg.content}
                  </p>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div
            data-tooltip-anchor="chat-input"
            className="shrink-0 p-3"
            style={{ borderTop: `1px solid ${GS.border}` }}
          >
            <div
              className="rounded-lg px-3 py-2 flex flex-col"
              style={{
                backgroundColor: GS.surface,
                border: `1px solid ${GS.border}`,
              }}
            >
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe what you'd like to change..."
                className="bg-transparent text-[13px] resize-none outline-none w-full min-h-[20px] max-h-[80px]"
                style={{
                  color: GS.textPrimary,
                  fontFamily: "inherit",
                }}
                rows={1}
              />
              <div className="flex items-center justify-between mt-2">
                <button
                  className="p-1 rounded transition-colors"
                  style={{ color: GS.textMuted }}
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleSubmit}
                  className="w-6 h-6 rounded-full flex items-center justify-center transition-all"
                  style={{
                    backgroundColor: inputValue.trim() ? GS.blue : GS.border,
                    color: "white",
                  }}
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      <style>{`
        .gs-typing-dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background-color: #8A8D91;
          animation: gsTypingPulse 1s ease-in-out infinite;
        }
        @keyframes gsTypingPulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
