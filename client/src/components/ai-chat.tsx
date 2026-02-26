import { useState, useRef, useEffect, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sparkles, X, Send, Loader2, MessageCircle, Mic, MicOff, Check, XCircle, Bot, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ChatMessage {
  role: "user" | "assistant" | "action";
  content: string;
  actionData?: ParsedAction | null;
  actionStatus?: "pending" | "confirmed" | "executing" | "rejected" | "executed" | "failed";
}

interface ParsedAction {
  intent: string;
  projectName?: string;
  projectId?: number;
  stageName?: string;
  stageId?: number;
  parameters: Record<string, any>;
  summary: string;
  confirmationMessage: string;
  answer?: string;
}

const EXAMPLE_PROMPTS = [
  "Add AED 50,000 cost for steel to Dubai Marina project",
  "Update Data Center progress to 25%",
  "Which projects are at risk?",
  "Add a comment to Dubai Marina: procurement delayed",
  "Set Data Center RAG to Amber",
];

function renderMarkdown(text: string) {
  const lines = text.split("\n");
  const elements: JSX.Element[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("### ")) {
      elements.push(
        <h3 key={i} className="text-sm font-semibold text-foreground mt-2 mb-1">
          {processInline(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h2 key={i} className="text-sm font-bold text-foreground mt-2 mb-1">
          {processInline(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith("# ")) {
      elements.push(
        <h1 key={i} className="text-base font-bold text-foreground mt-2 mb-1">
          {processInline(line.slice(2))}
        </h1>
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      elements.push(
        <li key={i} className="text-sm text-foreground/90 ml-4 list-disc">
          {processInline(line.slice(2))}
        </li>
      );
    } else if (/^\d+\.\s/.test(line)) {
      const content = line.replace(/^\d+\.\s/, "");
      elements.push(
        <li key={i} className="text-sm text-foreground/90 ml-4 list-decimal">
          {processInline(content)}
        </li>
      );
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-1" />);
    } else {
      elements.push(
        <p key={i} className="text-sm text-foreground/90">
          {processInline(line)}
        </p>
      );
    }
    i++;
  }

  return <div className="space-y-0.5">{elements}</div>;
}

function processInline(text: string): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = [];
  const regex = /\*\*(.+?)\*\*|`(.+?)`/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1]) {
      parts.push(
        <strong key={key++} className="font-semibold text-foreground">
          {match[1]}
        </strong>
      );
    } else if (match[2]) {
      parts.push(
        <code key={key++} className="px-1 py-0.5 rounded bg-muted text-xs font-mono">
          {match[2]}
        </code>
      );
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

function ActionCard({
  action,
  status,
  onConfirm,
  onReject,
  isExecuting,
}: {
  action: ParsedAction;
  status: string;
  onConfirm: () => void;
  onReject: () => void;
  isExecuting: boolean;
}) {
  const intentLabels: Record<string, string> = {
    add_cost: "Add Cost Entry",
    update_project: "Update Project",
    update_stage: "Update Stage",
    add_comment: "Add Comment",
    add_risk: "Add Risk",
  };

  const intentColors: Record<string, string> = {
    add_cost: "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
    update_project: "bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400",
    update_stage: "bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-400",
    add_comment: "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400",
    add_risk: "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400",
  };

  return (
    <div className={`rounded-lg border p-3 space-y-2 ${intentColors[action.intent] || "bg-muted border-border"}`} data-testid="card-ai-action">
      <div className="flex items-center gap-2">
        <Bot className="w-4 h-4" />
        <span className="text-xs font-semibold uppercase tracking-wide">
          {intentLabels[action.intent] || action.intent}
        </span>
        {action.projectName && (
          <span className="text-xs opacity-70">- {action.projectName}</span>
        )}
      </div>

      <p className="text-sm">{action.confirmationMessage}</p>

      {action.parameters && Object.keys(action.parameters).length > 0 && (
        <div className="text-xs space-y-0.5 opacity-80">
          {Object.entries(action.parameters).map(([key, value]) => (
            value != null && value !== "" && (
              <div key={key} className="flex gap-1">
                <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                <span>{typeof value === 'number' ? (key === 'amount' ? `AED ${value.toLocaleString()}` : value) : String(value)}</span>
              </div>
            )
          ))}
        </div>
      )}

      {(status === "pending" || status === "confirmed") && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            variant="default"
            className="h-7 text-xs gap-1"
            onClick={onConfirm}
            disabled={isExecuting || status === "confirmed"}
            data-testid="button-confirm-action"
          >
            {isExecuting || status === "confirmed" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
            {isExecuting || status === "confirmed" ? "Executing..." : "Yes, proceed"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            onClick={onReject}
            disabled={isExecuting || status === "confirmed"}
            data-testid="button-reject-action"
          >
            <XCircle className="w-3 h-3" />
            Cancel
          </Button>
        </div>
      )}

      {status === "executed" && (
        <div className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 pt-1">
          <Check className="w-3 h-3" />
          Action completed successfully
        </div>
      )}

      {status === "rejected" && (
        <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground pt-1">
          <XCircle className="w-3 h-3" />
          Action cancelled
        </div>
      )}

      {status === "failed" && (
        <div className="flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 pt-1">
          <XCircle className="w-3 h-3" />
          Action failed - please try again
        </div>
      )}
    </div>
  );
}

function VoiceIndicator({ isListening }: { isListening: boolean }) {
  if (!isListening) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 rounded-md border border-red-500/20" data-testid="indicator-voice-active">
      <div className="flex items-center gap-1">
        <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
        <div className="w-1.5 h-3 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.1s" }} />
        <div className="w-1.5 h-2 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.2s" }} />
        <div className="w-1.5 h-4 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.15s" }} />
        <div className="w-1.5 h-2 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.25s" }} />
      </div>
      <span className="text-xs text-red-600 dark:text-red-400 font-medium">Listening...</span>
    </div>
  );
}

export function AIChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [executingIdx, setExecutingIdx] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const { toast } = useToast();

  const parseMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await apiRequest("POST", "/api/ai/parse-action", { text });
      return res.json() as Promise<ParsedAction>;
    },
    onSuccess: (data) => {
      if (data.intent === "query" && data.answer) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.answer! },
        ]);
      } else if (data.intent === "unknown") {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.confirmationMessage || "I couldn't understand that request. Could you rephrase it?" },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "action",
            content: data.summary,
            actionData: data,
            actionStatus: "pending",
          },
        ]);
      }
    },
    onError: (error: Error) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Sorry, I encountered an error: ${error.message}. Please try again.` },
      ]);
    },
  });

  const executeMutation = useMutation({
    mutationFn: async (action: ParsedAction) => {
      const res = await apiRequest("POST", "/api/ai/execute-action", {
        intent: action.intent,
        projectId: action.projectId,
        stageId: action.stageId,
        parameters: action.parameters,
      });
      return res.json();
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, parseMutation.isPending]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleConfirmAction = useCallback(async (msgIdx: number) => {
    const msg = messages[msgIdx];
    if (!msg?.actionData || msg.actionStatus !== "pending" || executingIdx !== null) return;

    setMessages((prev) =>
      prev.map((m, i) => i === msgIdx ? { ...m, actionStatus: "confirmed" as const } : m)
    );
    setExecutingIdx(msgIdx);
    try {
      const result = await executeMutation.mutateAsync(msg.actionData);
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx ? { ...m, actionStatus: "executed" as const } : m
        )
      );
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.message || "Done! The action was completed successfully." },
      ]);
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      if (msg.actionData.projectId) {
        queryClient.invalidateQueries({ queryKey: ["/api/projects", msg.actionData.projectId] });
      }
      toast({ title: "Action completed", description: result.message });
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx ? { ...m, actionStatus: "failed" as const } : m
        )
      );
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Failed to execute: ${err.message}` },
      ]);
    } finally {
      setExecutingIdx(null);
    }
  }, [messages, executeMutation, toast]);

  const handleRejectAction = useCallback((msgIdx: number) => {
    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIdx ? { ...m, actionStatus: "rejected" as const } : m
      )
    );
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "No problem, I've cancelled that action. Let me know if you need anything else." },
    ]);
  }, []);

  const handleSend = useCallback(() => {
    const question = input.trim();
    if (!question || parseMutation.isPending) return;
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    parseMutation.mutate(question);
  }, [input, parseMutation]);

  const handleExampleClick = useCallback((prompt: string) => {
    setMessages((prev) => [...prev, { role: "user", content: prompt }]);
    parseMutation.mutate(prompt);
  }, [parseMutation]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleVoice = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({
        title: "Voice not supported",
        description: "Your browser does not support speech recognition. Please use Chrome or Edge.",
        variant: "destructive",
      });
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: any) => {
      let finalTranscript = "";
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      if (finalTranscript) {
        setInput(finalTranscript);
      } else {
        setInput(interimTranscript);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
      recognitionRef.current = null;
      if (event.error !== "aborted") {
        toast({
          title: "Voice input error",
          description: `Could not recognize speech: ${event.error}`,
          variant: "destructive",
        });
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isListening, toast]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  return (
    <>
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 gap-2 shadow-lg"
          data-testid="button-open-ai-chat"
        >
          <Sparkles className="w-4 h-4" />
          AI Assistant
        </Button>
      )}

      {isOpen && (
        <Card
          className="fixed bottom-6 right-6 z-50 w-[420px] max-h-[560px] flex flex-col shadow-xl overflow-visible"
          data-testid="panel-ai-chat"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground" data-testid="text-ai-chat-title">
                  AI Assistant
                </h3>
                <p className="text-[10px] text-muted-foreground">Voice enabled - Ask or instruct</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              data-testid="button-close-ai-chat"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <ScrollArea
            className="flex-1 min-h-0"
            style={{ maxHeight: "420px" }}
            ref={scrollRef as any}
          >
            <div className="p-4 space-y-3">
              {messages.length === 0 && (
                <div className="space-y-3" data-testid="panel-example-prompts">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MessageCircle className="w-4 h-4" />
                    <p className="text-xs">Ask questions or give instructions. Use the mic for voice.</p>
                  </div>
                  <div className="space-y-2">
                    {EXAMPLE_PROMPTS.map((prompt, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleExampleClick(prompt)}
                        className="w-full text-left text-sm px-3 py-2 rounded-md border border-border/50 text-foreground/80 hover:bg-muted/50 transition-colors"
                        data-testid={`button-example-prompt-${idx}`}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div key={idx}>
                  {msg.role === "action" && msg.actionData ? (
                    <ActionCard
                      action={msg.actionData}
                      status={msg.actionStatus || "pending"}
                      onConfirm={() => handleConfirmAction(idx)}
                      onReject={() => handleRejectAction(idx)}
                      isExecuting={executingIdx === idx}
                    />
                  ) : (
                    <div
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      data-testid={`chat-message-${msg.role}-${idx}`}
                    >
                      <div className="flex items-start gap-1.5 max-w-[90%]">
                        {msg.role === "assistant" && (
                          <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                            <Bot className="w-3 h-3 text-primary" />
                          </div>
                        )}
                        <div
                          className={`rounded-md px-3 py-2 ${
                            msg.role === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground"
                          }`}
                        >
                          {msg.role === "assistant" ? (
                            renderMarkdown(msg.content)
                          ) : (
                            <p className="text-sm">{msg.content}</p>
                          )}
                        </div>
                        {msg.role === "user" && (
                          <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-1">
                            <User className="w-3 h-3 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {parseMutation.isPending && (
                <div className="flex justify-start" data-testid="indicator-ai-typing">
                  <div className="flex items-start gap-1.5">
                    <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                      <Bot className="w-3 h-3 text-primary" />
                    </div>
                    <div className="bg-muted rounded-md px-3 py-2 flex items-center gap-2">
                      <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Analyzing your request...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-border/50 p-3 space-y-2">
            <VoiceIndicator isListening={isListening} />
            <div className="flex items-center gap-2">
              <Button
                size="icon"
                variant={isListening ? "destructive" : "outline"}
                onClick={toggleVoice}
                className="flex-shrink-0"
                title={isListening ? "Stop listening" : "Start voice input"}
                data-testid="button-voice-input"
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </Button>
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type or speak your instruction..."
                disabled={parseMutation.isPending}
                data-testid="input-ai-chat"
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!input.trim() || parseMutation.isPending}
                data-testid="button-send-ai-chat"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
