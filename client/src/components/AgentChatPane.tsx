/*
 * AgentChatPane — Ephemeral side chat panel for agent-to-agent conversation
 * Design: GenStudio — white floating panel, Meta blue + red accents, system font
 */
import { useRef, useEffect } from "react";
import { Wrench, Camera, Bot } from "lucide-react";

export interface AgentMessage {
  id: string;
  sender: "specialist" | "builder";
  content: string;
  isTyping?: boolean;
}

interface AgentChatPaneProps {
  visible: boolean;
  messages: AgentMessage[];
}

const GS = {
  border: "#E4E6EB",
  bg: "#FFFFFF",
  textPrimary: "#050505",
  textSecondary: "#65676B",
  textMuted: "#8A8D91",
  shadow: "0 2px 8px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)",
  font: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
};

const AGENT_COLORS = {
  specialist: {
    bg: "rgba(224,62,62,0.06)",
    border: "rgba(224,62,62,0.15)",
    text: "#E03E3E",
    label: "Camera Specialist",
    icon: Camera,
  },
  builder: {
    bg: "rgba(0,100,224,0.06)",
    border: "rgba(0,100,224,0.15)",
    text: "#0064E0",
    label: "Tools Builder",
    icon: Wrench,
  },
};

export default function AgentChatPane({ visible, messages }: AgentChatPaneProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div
      data-tooltip-anchor="agent-exchange"
      className="absolute z-35 flex flex-col transition-all duration-500 ease-out"
      style={{
        top: 56,
        left: 376,
        width: 260,
        maxHeight: 380,
        opacity: visible ? 1 : 0,
        transform: visible ? "translateX(0)" : "translateX(-20px)",
        pointerEvents: visible ? "auto" : "none",
        boxShadow: GS.shadow,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: GS.bg,
        border: `1px solid ${GS.border}`,
        fontFamily: GS.font,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 shrink-0"
        style={{ borderBottom: `1px solid ${GS.border}` }}
      >
        <div
          className="w-5 h-5 rounded flex items-center justify-center"
          style={{ backgroundColor: "rgba(0,100,224,0.08)" }}
        >
          <Bot className="w-3 h-3" style={{ color: "#0064E0" }} />
        </div>
        <span
          className="text-[11px] font-semibold"
          style={{ color: GS.textPrimary }}
        >
          Agent Exchange
        </span>
        <div className="ml-auto flex items-center gap-1">
          <div
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: visible ? "#0064E0" : GS.border }}
          />
          <span className="text-[9px]" style={{ color: GS.textMuted }}>
            {visible ? "Active" : "Idle"}
          </span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 min-h-0 flex flex-col gap-2">
        {messages.map((msg) => {
          const agent = AGENT_COLORS[msg.sender];
          const Icon = agent.icon;
          return (
            <div
              key={msg.id}
              className="animate-in fade-in slide-in-from-bottom-1 duration-200"
            >
              <div className="flex items-center gap-1 mb-1">
                <Icon className="w-3 h-3" style={{ color: agent.text }} />
                <span
                  className="text-[9px] font-semibold uppercase tracking-wide"
                  style={{ color: agent.text }}
                >
                  {agent.label}
                </span>
              </div>
              <div
                className="rounded-lg px-2.5 py-2"
                style={{
                  backgroundColor: agent.bg,
                  border: `1px solid ${agent.border}`,
                }}
              >
                {msg.isTyping ? (
                  <div className="flex items-center gap-1 py-0.5">
                    {[0, 0.15, 0.3].map((delay, i) => (
                      <span
                        key={i}
                        className="inline-block w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: agent.text,
                          animation: `gsAgentPulse 1s ease-in-out infinite ${delay}s`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p
                    className="text-[12px] leading-relaxed"
                    style={{ color: GS.textSecondary }}
                  >
                    {msg.content}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <style>{`
        @keyframes gsAgentPulse {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
