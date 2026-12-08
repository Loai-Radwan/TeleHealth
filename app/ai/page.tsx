"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import SiteHeader from "@/app/components/site-header";
import { useLanguage } from "@/app/components/language-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DoctorMatch = {
  id: string;
  name: string;
  specialty: string;
  city: string;
  area: string;
  facilityName: string;
  experience: number;
  services: string[];
  profileUrl: string;
  bookingUrl: string;
};
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  doctors?: DoctorMatch[];
};
type ChatThread = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updated_at: string;
};
const guestStorageKey = "telehealth-doctor-finder-session-chats";
function guestThreads(): ChatThread[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(guestStorageKey) || "[]");
    return Array.isArray(value) ? (value as ChatThread[]) : [];
  } catch {
    return [];
  }
}
function saveGuestThreads(rows: ChatThread[]) {
  try {
    sessionStorage.setItem(guestStorageKey, JSON.stringify(rows));
  } catch {
    /* Session history is optional when storage is blocked. */
  }
}
function newLocalThreadId() {
  return (
    "guest-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 8)
  );
}
function specialtyLabel(value: string, en: boolean) {
  if (!en) return value;
  const labels: Record<string, string> = {
    "طب الأطفال": "Pediatrics",
    "طب القلب": "Cardiology",
    الجلدية: "Dermatology",
    "طب الأسنان": "Dentistry",
    "طب الأسرة": "Family medicine",
    العظام: "Orthopedics",
  };
  return labels[value] ?? value;
}

export default function AiGuidePage() {
  const { lang } = useLanguage();
  const en = lang === "en";
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [historyAvailable, setHistoryAvailable] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadThreads = useCallback(async () => {
    const db = createSupabaseBrowserClient();
    const loadGuest = () => {
      const rows = guestThreads();
      setThreads(rows);
      if (rows.length) {
        setSelectedId(rows[0].id);
        setMessages(rows[0].messages ?? []);
      }
      setLoading(false);
    };
    if (!db) {
      setUserId(null);
      loadGuest();
      return;
    }
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError || !user) {
      setUserId(null);
      loadGuest();
      return;
    }
    setUserId(user.id);
    const { data, error: queryError } = await db
      .from("ai_conversations")
      .select("id,title,messages,updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (queryError) {
      setHistoryAvailable(false);
      setNotice(
        en
          ? "Account chat history is not set up yet. Run supabase/ai_chat_history.sql; you can still chat in this session."
          : "لم يُعدّ سجل المحادثات للحساب بعد. شغّل supabase/ai_chat_history.sql؛ ويمكنك الدردشة في هذه الجلسة.",
      );
      loadGuest();
      return;
    }
    setHistoryAvailable(true);
    const rows = (data ?? []) as ChatThread[];
    setThreads(rows);
    if (rows.length) {
      setSelectedId(rows[0].id);
      setMessages(rows[0].messages ?? []);
    }
    setLoading(false);
  }, [en]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("embed")) {
      setEmbedded(true);
      document.body.classList.add("ai-embed");
    }
    void loadThreads();
    return () => document.body.classList.remove("ai-embed");
  }, [loadThreads]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  function startNewChat() {
    setSelectedId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setNotice("");
  }
  function openThread(thread: ChatThread) {
    setSelectedId(thread.id);
    setMessages(thread.messages ?? []);
    setError("");
    setNotice("");
  }

  async function deleteThread(id: string) {
    const db = createSupabaseBrowserClient();
    if (db && userId && historyAvailable) {
      const { error: deleteError } = await db
        .from("ai_conversations")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (deleteError) {
        setError(
          en
            ? "Could not delete this conversation."
            : "تعذّر حذف هذه المحادثة.",
        );
        return;
      }
    } else saveGuestThreads(threads.filter((thread) => thread.id !== id));
    const remaining = threads.filter((thread) => thread.id !== id);
    setThreads(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? null);
      setMessages(remaining[0]?.messages ?? []);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || busy) return;
    const db = createSupabaseBrowserClient();
    let accessToken = "";
    if (db) {
      const {
        data: { session },
      } = await db.auth.getSession();
      accessToken = session?.access_token ?? "";
    }
    if (userId && !accessToken) {
      setError(
        en
          ? "Your session expired. Please sign in again."
          : "انتهت جلستك. يرجى تسجيل الدخول مجدداً.",
      );
      return;
    }
    const userMessage: ChatMessage = { role: "user", content };
    const nextMessages = [...messages, userMessage];
    const title = content.length > 58 ? content.slice(0, 55) + "…" : content;
    setMessages(nextMessages);
    setDraft("");
    setBusy(true);
    setError("");
    setNotice("");

    let threadId = selectedId ?? newLocalThreadId();
    let persistent = Boolean(db && userId && historyAvailable && accessToken);
    if (persistent && db && userId) {
      if (!selectedId) {
        const { data, error: insertError } = await db
          .from("ai_conversations")
          .insert({ user_id: userId, title, messages: nextMessages })
          .select("id,title,messages,updated_at")
          .single();
        if (insertError || !data) {
          persistent = false;
          setNotice(
            en
              ? "Account history could not be saved. This chat will stay in this session."
              : "تعذّر حفظ سجل الحساب. ستبقى هذه المحادثة في هذه الجلسة.",
          );
        } else {
          threadId = data.id;
          setSelectedId(threadId);
          setThreads((previous) => [data as ChatThread, ...previous]);
        }
      } else {
        const { error: saveError } = await db
          .from("ai_conversations")
          .update({
            messages: nextMessages,
            updated_at: new Date().toISOString(),
          })
          .eq("id", threadId)
          .eq("user_id", userId);
        if (saveError)
          setNotice(
            en
              ? "Could not save the latest message to account history."
              : "تعذّر حفظ آخر رسالة في سجل الحساب.",
          );
      }
    }
    if (!persistent) {
      const localThread: ChatThread = {
        id: threadId,
        title: threads.find((thread) => thread.id === threadId)?.title ?? title,
        messages: nextMessages,
        updated_at: new Date().toISOString(),
      };
      const updatedThreads = [
        localThread,
        ...threads.filter((thread) => thread.id !== threadId),
      ];
      setSelectedId(threadId);
      setThreads(updatedThreads);
      saveGuestThreads(updatedThreads);
    }

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (accessToken) headers.Authorization = "Bearer " + accessToken;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: nextMessages.slice(-12),
          language: lang,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          payload.error ||
            (en
              ? "The AI could not reply. Please try again."
              : "تعذّرت إجابة المساعد. حاول مرة أخرى."),
        );
      const reply: ChatMessage = {
        role: "assistant",
        content: String(payload.reply ?? ""),
        doctors: Array.isArray(payload.doctors)
          ? (payload.doctors as DoctorMatch[])
          : [],
      };
      const savedMessages = [...nextMessages, reply];
      setMessages(savedMessages);
      if (persistent && db && userId) {
        const { error: saveError } = await db
          .from("ai_conversations")
          .update({
            messages: savedMessages,
            updated_at: new Date().toISOString(),
          })
          .eq("id", threadId)
          .eq("user_id", userId);
        if (saveError)
          setNotice(
            en
              ? "Reply received, but it could not be saved to account history."
              : "وصل الرد، لكن تعذّر حفظه في سجل الحساب.",
          );
        const { data: refreshed } = await db
          .from("ai_conversations")
          .select("id,title,messages,updated_at")
          .eq("id", threadId)
          .eq("user_id", userId)
          .single();
        if (refreshed)
          setThreads((previous) => [
            refreshed as ChatThread,
            ...previous.filter((thread) => thread.id !== threadId),
          ]);
      } else {
        const updatedThreads = threads.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                messages: savedMessages,
                updated_at: new Date().toISOString(),
              }
            : thread,
        );
        setThreads(updatedThreads);
        saveGuestThreads(updatedThreads);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : en
            ? "Something went wrong."
            : "حدث خطأ.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="care-page" dir={en ? "ltr" : "rtl"}>
      {!embedded && <SiteHeader />}
      <section className="care-content ai-chat-page">
        <div className="kicker">
          ✳ {en ? "AI DOCTOR FINDER" : "مساعد ذكي للعثور على طبيب"}
        </div>
        <h1>
          {en
            ? "Find the right doctor with AI"
            : "اعثر على الطبيب المناسب بالذكاء الاصطناعي"}
        </h1>
        <p className="ai-chat-lede">
          {en
            ? "Tell the assistant about your concern, where you are and how you prefer to consult. It searches published doctors on this platform."
            : "أخبر المساعد عن المشكلة الصحية وموقعك وطريقة الاستشارة المفضلة. سيبحث في ملفات الأطباء المنشورة على المنصة."}
        </p>
        <div className="ai-urgent">
          <b>
            ⚠{" "}
            {en
              ? "Doctor finder only — no diagnosis or treatment."
              : "للعثور على طبيب فقط — لا يقدم تشخيصاً أو علاجاً."}
          </b>
          <p>
            {en
              ? "For severe or life-threatening symptoms, contact local emergency services now. Do not share your name or contact details. Messages are sent to Google Gemini for AI processing. Signed-in history is saved to your account; guest history stays in this browser session."
              : "عند وجود أعراض شديدة أو مهددة للحياة، اتصل بالطوارئ المحلية فوراً. لا تشارك اسمك أو معلومات الاتصال. تُرسل الرسائل إلى Google Gemini لمعالجتها. تُحفظ المحادثات للمستخدمين المسجلين في حساباتهم، وتبقى محادثات الضيوف في جلسة المتصفح الحالية."}
          </p>
        </div>

        <div className="ai-chat-layout">
          <aside className="ai-history">
            <div className="ai-history-head">
              <h2>{en ? "Your chats" : "محادثاتك"}</h2>
              <button className="action" disabled={busy} onClick={startNewChat}>
                ＋ {en ? "New chat" : "محادثة جديدة"}
              </button>
            </div>
            {loading ? (
              <p className="ai-history-empty">
                {en ? "Loading…" : "جارٍ التحميل…"}
              </p>
            ) : threads.length ? (
              <div className="ai-thread-list">
                {threads.map((thread) => (
                  <div
                    className={
                      "ai-thread " + (selectedId === thread.id ? "active" : "")
                    }
                    key={thread.id}
                  >
                    <button
                      className="ai-thread-open"
                      onClick={() => openThread(thread)}
                    >
                      <b>
                        {thread.title ||
                          (en ? "New conversation" : "محادثة جديدة")}
                      </b>
                      <small>
                        {new Date(thread.updated_at).toLocaleDateString(
                          en ? "en" : "ar",
                        )}
                      </small>
                    </button>
                    <button
                      className="ai-thread-delete"
                      aria-label={
                        (en ? "Delete chat " : "حذف المحادثة ") + thread.title
                      }
                      onClick={() => void deleteThread(thread.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ai-history-empty">
                {en
                  ? "No previous chats yet. Start a conversation."
                  : "لا توجد محادثات سابقة بعد. ابدأ محادثة."}
              </p>
            )}
          </aside>
          <section
            className="ai-chat-panel"
            aria-label={en ? "AI health chat" : "محادثة المساعد الصحي"}
          >
            <div className="ai-chat-messages" aria-live="polite">
              {!messages.length && (
                <div className="ai-chat-welcome">
                  <span className="ai-chat-mark">✳</span>
                  <h2>
                    {en ? "Tell me what is bothering you" : "أخبرني بما يقلقك"}
                  </h2>
                  <p>
                    {en
                      ? "I’ll help choose a specialty, ask your location and visit preference, then search the live doctor directory."
                      : "سأساعدك في اختيار الاختصاص، وأسألك عن موقعك وطريقة الزيارة، ثم أبحث في دليل الأطباء الفعلي."}
                  </p>
                  <div className="ai-starters">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft(
                          en
                            ? "I need help choosing a doctor for a skin concern."
                            : "أحتاج مساعدة لاختيار طبيب لمشكلة جلدية.",
                        )
                      }
                    >
                      {en
                        ? "Find a doctor for a skin concern"
                        : "ابحث عن طبيب لمشكلة جلدية"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft(
                          en
                            ? "Which doctor should I see for recurring headaches?"
                            : "أي طبيب أراجع للصداع المتكرر؟",
                        )
                      }
                    >
                      {en
                        ? "Help me find the right specialty"
                        : "ساعدني في اختيار الاختصاص"}
                    </button>
                  </div>
                </div>
              )}
              {messages.map((message, index) => (
                <article
                  className={"ai-chat-message " + message.role}
                  key={(selectedId ?? "new") + "-" + index}
                >
                  <span className="ai-message-avatar">
                    {message.role === "assistant" ? "✳" : en ? "You" : "أنت"}
                  </span>
                  <div className="ai-message-body">
                    <p>{message.content}</p>
                    {message.doctors?.length ? (
                      <div className="ai-doctor-results">
                        {message.doctors.map((doctor) => (
                          <article className="ai-doctor-card" key={doctor.id}>
                            <div className="ai-doctor-card-top">
                              <div
                                className="ai-doctor-card-avatar"
                                aria-hidden="true"
                              >
                                {doctor.name.trim().slice(0, 1)}
                              </div>
                              <div>
                                <h3>{doctor.name}</h3>
                                <p>{specialtyLabel(doctor.specialty, en)}</p>
                              </div>
                            </div>
                            <div className="ai-doctor-card-info">
                              <span>
                                {en ? "Location" : "الموقع"}: {doctor.city}
                                {doctor.area ? " · " + doctor.area : ""}
                              </span>
                              {doctor.facilityName && (
                                <span>
                                  {en ? "Clinic" : "العيادة"}:{" "}
                                  {doctor.facilityName}
                                </span>
                              )}
                              <span>
                                {doctor.services
                                  .map((service) =>
                                    service === "clinic"
                                      ? en
                                        ? "In-person"
                                        : "حضوري"
                                      : en
                                        ? "Online"
                                        : "عن بُعد",
                                  )
                                  .join(" · ")}
                              </span>
                              {doctor.experience > 0 && (
                                <span>
                                  {doctor.experience}{" "}
                                  {en ? "years of experience" : "سنوات خبرة"}
                                </span>
                              )}
                            </div>
                            <div className="ai-doctor-card-actions">
                              <Link className="action" href={doctor.profileUrl}>
                                {en ? "View profile" : "عرض الملف"}
                              </Link>
                              <Link
                                className="primary"
                                href={doctor.bookingUrl}
                              >
                                {en ? "Book appointment" : "حجز موعد"}
                              </Link>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
              {busy && (
                <div className="ai-chat-message assistant">
                  <span className="ai-message-avatar">✳</span>
                  <p className="ai-typing">
                    {en
                      ? "Checking the doctor directory…"
                      : "جارٍ البحث في دليل الأطباء…"}
                  </p>
                </div>
              )}
              <div ref={endRef} />
            </div>
            {error && (
              <p className="account-error ai-chat-feedback" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="account-notice ai-chat-feedback" role="status">
                {notice}
              </p>
            )}
            <form
              className="ai-chat-composer"
              onSubmit={(event) => void sendMessage(event)}
            >
              <textarea
                rows={2}
                maxLength={1600}
                required
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={
                  en
                    ? "Describe your concern or add your city…"
                    : "اشرح ما يقلقك أو اذكر مدينتك…"
                }
                disabled={busy || loading}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <button
                className="primary"
                disabled={!draft.trim() || busy || loading}
              >
                {busy
                  ? en
                    ? "Searching…"
                    : "جارٍ البحث…"
                  : en
                    ? "Send"
                    : "إرسال"}{" "}
                ↑
              </button>
            </form>
            <p className="ai-chat-footnote">
              {en
                ? "Only published doctors with active matching services appear. Fees, availability, languages and photos are not in the current directory."
                : "تُعرض ملفات الأطباء المنشورة وخدمات الاستشارة النشطة المطابقة فقط. لا يتضمن الدليل الحالي بيانات الرسوم أو التوفر أو اللغات أو الصور."}
            </p>
          </section>
        </div>
      </section>
    </main>
  );
}
