"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";

export default function ChatPage() {
  const [input, setInput] = useState("");

  const { messages, sendMessage, status, addToolApprovalResponse } = useChat({
    transport: new DefaultChatTransport({
      api: "http://localhost:3000/ai/chat",
    }),
    // Автоматически отправляет запрос на бэкенд, как только юзер нажал "Подтвердить" или "Отмена"
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== "ready") return;
    sendMessage({ text: input });
    setInput("");
  };

  return (
    <div className="max-w-2xl mx-auto p-6 flex flex-col h-screen">
      <h1 className="text-2xl font-bold mb-4">AI Agent (Human-in-the-loop)</h1>

      <div className="flex-1 overflow-y-auto space-y-4 mb-4 p-4 border rounded-lg">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3 rounded-lg ${
              m.role === "user" ? "bg-blue-100 ml-12" : "bg-gray-100 mr-12"
            }`}
          >
            <div className="font-semibold text-xs text-gray-500 mb-1">
              {m.role === "user" ? "Вы" : "Gemini"}
            </div>

            <div className="space-y-2">
              {m.parts.map((part, index) => {
                // 1. Обычный текст
                if (part.type === "text") {
                  return (
                    <div key={index} className="whitespace-pre-wrap">
                      {part.text}
                    </div>
                  );
                }

                // 2. Generative UI: карточка подтверждения удаления задачи
                if (part.type === "tool-deleteTask") {
                  if (part.state === "approval-requested") {
                    return (
                      <div
                        key={part.toolCallId}
                        className="p-3 bg-amber-50 border border-amber-300 rounded-lg my-2"
                      >
                        <p className="font-medium text-amber-900 mb-1">
                          ⚠️ Подтвердите удаление задачи #
                          {(part.input as { id: string | number }).id}
                        </p>
                        <p className="text-sm text-amber-800 mb-3">
                          Причина: {(part.input as { reason: string }).reason}
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              addToolApprovalResponse({
                                id: part.approval.id,
                                approved: true,
                              })
                            }
                            className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
                          >
                            Подтвердить удаление
                          </button>
                          <button
                            onClick={() =>
                              addToolApprovalResponse({
                                id: part.approval.id,
                                approved: false,
                                reason: "Пользователь отменил удаление",
                              })
                            }
                            className="bg-gray-300 text-gray-800 px-3 py-1 rounded text-sm hover:bg-gray-400"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (part.state === "output-available") {
                    return (
                      <div
                        key={part.toolCallId}
                        className="text-xs text-green-700 italic"
                      >
                        ✓ Действие выполнено
                      </div>
                    );
                  }

                  if (part.state === "output-denied") {
                    return (
                      <div
                        key={part.toolCallId}
                        className="text-xs text-red-700 italic"
                      >
                        ✕ Действие отклонено пользователем
                      </div>
                    );
                  }
                }

                return null;
              })}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Например: Удали задачу про кофе"
          className="flex-1 border p-2 rounded-lg"
          disabled={status !== "ready"}
        />
        <button
          type="submit"
          disabled={status !== "ready"}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
        >
          Отправить
        </button>
      </form>
    </div>
  );
}
