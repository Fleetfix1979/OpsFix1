import { useEffect, useRef, useState } from "react";
import { customFetch, useGetMe } from "@workspace/api-client-react";
import type { AssistantAnswer, AssistantConversationTurn, AssistantNarrowingInput } from "@workspace/api-client-react";

export function usePlaybookConversation(groupKey: string | null) {
  const me = useGetMe().data;
  const [turns, setTurns] = useState<AssistantConversationTurn[]>([]);
  const [result, setResult] = useState<AssistantAnswer | null>(null);
  const [isPending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const controller = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const epoch = useRef(0);
  // Changing identity, company or permissions clears the view before loading.
  const scope = JSON.stringify([me?.user?.id, me?.organization?.id, me?.role, me?.groupKey, groupKey]);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  useEffect(() => {
    const version = ++epoch.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    busy.current = false;
    setPending(false);
    setReady(false);
    setTurns([]);
    setResult(null);
    setError(null);
    if (!me) return;
    customFetch<{ turns: AssistantConversationTurn[] }>(
      `/api/assistant/conversation${groupKey ? `?groupKey=${encodeURIComponent(groupKey)}` : ""}`,
      { signal: abort.signal },
    ).then(data => {
      if (epoch.current !== version) return;
      setTurns(data.turns);
      setLoadedScope(scope);
      setReady(true);
    }).catch(err => {
      if (abort.signal.aborted || epoch.current !== version) return;
      setError(err);
    });
    return () => abort.abort();
  }, [scope]);

  const submit = async (question: string, narrowing?: AssistantNarrowingInput) => {
    if (busy.current || !ready) return;
    busy.current = true;
    const version = epoch.current;
    const abort = new AbortController();
    controller.current = abort;
    setPending(true);
    setError(null);
    setResult(null);
    let draft: AssistantAnswer = { answer: "", citations: [], attachments: [] };
    let done = false;
    try {
      const response = await customFetch<Response>("/api/assistant/ask", {
        method: "POST", headers: { Accept: "text/event-stream" },
        body: JSON.stringify({ question, groupKey, ...(narrowing ? { narrowing } : {}) }),
        signal: abort.signal, responseType: "response",
      });
      if (!response.body) throw new Error("No answer stream received");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        buffer += decoder.decode(chunk.value, { stream: !chunk.done });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find(line => line.startsWith("data: "));
          if (!line || epoch.current !== version) continue;
          const event = JSON.parse(line.slice(6));
          if (event.type === "correction") {
            draft = { ...draft, correctedWords: event.correctedWords };
            setResult(draft);
          } else if (event.type === "reset") {
            draft = { answer: "", citations: [], attachments: [], aiAssisted: event.aiAssisted,
              correctedWords: draft.correctedWords };
            setResult(draft);
          } else if (event.type === "delta") {
            draft = { ...draft, answer: draft.answer + event.text };
            setResult(draft);
          } else if (event.type === "done") {
            done = true;
            setTurns(previous => [...previous, { question, result: event.result }].slice(-50));
            setResult(null);
          } else if (event.type === "error") throw new Error(event.message);
        }
        if (chunk.done) break;
      }
      if (!done) throw new Error("The answer stream ended before completion. Please try again.");
    } catch (err) {
      if (!abort.signal.aborted && epoch.current === version) {
        setResult(null);
        setError(err);
      }
    } finally {
      if (epoch.current === version) {
        busy.current = false;
        setPending(false);
      }
    }
  };
  const current = loadedScope === scope;
  return { turns: current ? turns : [], result: current ? result : null,
    submit, ready: current && ready, isPending: current && isPending, isError: !!error, error };
}
