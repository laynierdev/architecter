"use client";

import { useEffect, useRef, useState } from "react";
import { suggestedQuestions, type SuggestedQuestion } from "@/ai";
import { AiNotice } from "@/components/ui/AiNotice";
import { scrollBehavior } from "@/components/ui/motion";
import { useAction } from "@/components/ui/useAction";
import { useT, type Translate } from "@/i18n/I18nProvider";
import { useProject } from "@/state/ProjectContext";

interface Message {
  role: "user" | "advisor";
  text: string;
  references?: string[];
}

/** The suggested prompts are interface text, so they are written here rather than by the mock. */
function questionText(t: Translate, question: SuggestedQuestion): string {
  switch (question.id) {
    case "database":
      return t("advisor.qDatabase", { technology: question.technology, name: question.name });
    case "hub":
      return t("advisor.qHub", { name: question.name });
    case "traffic":
      return t("advisor.qTraffic");
    case "monolith":
      return t("advisor.qMonolith");
    case "security":
      return t("advisor.qSecurity");
  }
}

export function AdvisorPanel({ focusComponentId }: { focusComponentId?: string }) {
  const t = useT();
  const { project, ai } = useProject();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const { busy, error, run } = useAction();
  const endRef = useRef<HTMLDivElement>(null);
  const questions = suggestedQuestions(project).map((question) => questionText(t, question));

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: "end" });
  }, [messages.length]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setDraft("");
    const answer = await run(() => ai.askAdvisor(project, q, focusComponentId));
    if (answer) setMessages((m) => [...m, { role: "advisor", text: answer.answer, references: answer.references }]);
  };

  return (
    <div className="d-flex flex-column h-100">
      {/* Only once there is an answer to talk about: before that nothing has been generated. */}
      {messages.some((m) => m.role === "advisor") && <AiNotice what="ai.whatAnswer" />}

      <div className="flex-grow-1" aria-live="polite">
        {messages.length === 0 && (
          <div className="mb-3">
            <p className="fw-semibold mb-2">{t("advisor.askAbout")}</p>
            {questions.length === 0 ? (
              <p className="text-muted-ar fs-xs">{t("advisor.needComponents")}</p>
            ) : (
              <div className="d-grid gap-2">
                {questions.map((q) => (
                  <button key={q} type="button" className="btn btn-outline-primary btn-sm text-start" onClick={() => ask(q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="d-grid gap-2">
          {messages.map((m, i) => (
            <div key={i} className={`chat-bubble ${m.role}`}>
              <div style={{ whiteSpace: "pre-line" }}>{m.text}</div>
              {m.references && m.references.length > 0 && <div className="fs-xs mt-2 text-muted-ar">{t("advisor.basedOn", { references: m.references.join(", ") })}</div>}
            </div>
          ))}
          {busy && <div className="chat-bubble advisor text-muted-ar">{t("common.thinking")}</div>}
        </div>
        {error && (
          <div className="alert alert-danger py-2 fs-xs mt-2" role="alert">
            {error}
          </div>
        )}
        {messages.length > 0 && questions.length > 0 && (
          <div className="d-flex flex-wrap gap-1 mt-3">
            {questions.map((q) => (
              <button key={q} type="button" className="btn btn-sm btn-light border fs-xs" onClick={() => ask(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="d-flex gap-2 mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <label htmlFor="advisor-input" className="visually-hidden">
          {t("advisor.inputLabel")}
        </label>
        <input id="advisor-input" className="form-control" placeholder={t("advisor.placeholder")} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={!draft.trim() || busy} aria-label={t("advisor.send")}>
          <i className="bi bi-send" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
