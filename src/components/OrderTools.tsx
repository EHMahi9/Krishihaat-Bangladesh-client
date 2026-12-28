"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, MessagesSquare, Send, X } from "lucide-react";
import { apiFetch, type Order } from "@/lib/api";
import { toast } from "sonner";

type Thread = {
  status: Order["status"];
  paymentStatus: Order["paymentStatus"];
  history?: { status: string; at: string }[];
  messages?: { _id: string; sender: "operator" | "user"; text: string; at: string }[];
};

function Drawer({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label={title} onCancel={close}
      onClick={(event) => { if (event.target === dialog.current) close(); }}
      className="order-panel m-0 ml-auto h-dvh max-h-dvh w-full max-w-lg bg-white text-left text-sm font-normal whitespace-normal text-slate-900 shadow-xl backdrop:bg-slate-950/40 dark:bg-slate-900 dark:text-white">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 border-b px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label="Close" onClick={close} className="rounded-full p-2 hover:bg-emerald-500/10"><X className="size-5" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function InvoicePreview({ order }: { order: Order }) {
  const [url, setUrl] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <>
      <button type="button" className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold"
        onClick={async () => {
          try {
            const { buildInvoice } = await import("@/lib/invoice");
            setUrl(URL.createObjectURL(buildInvoice(order).output("blob")));
          } catch { toast.error("Could not create the invoice."); }
        }}>
        <FileText className="size-4" /> Preview invoice
      </button>
      {url && <Drawer title="Order invoice" close={() => setUrl("")}>
        <iframe src={url} title="Invoice PDF" className="min-h-0 flex-1" />
        <a className="m-4 rounded-xl bg-emerald-700 p-3 text-center font-semibold text-white" href={url}
          download={"KrishiHaat-Invoice-" + order.tranId + ".pdf"}>Download PDF</a>
      </Drawer>}
    </>
  );
}

export function OrderTools({ order, operator = false }: { order: Order; operator?: boolean }) {
  const [open, setOpen] = useState(false);
  if (order.paymentStatus === "unpaid") return null;
  return (
    <>
      <button type="button" className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        onClick={() => setOpen(true)}><MessagesSquare className="size-4" /> Track & chat</button>
      {open && <Drawer title={operator ? order.buyerName : order.farmName} close={() => setOpen(false)}>
        <Conversation order={order} operator={operator} />
      </Drawer>}
    </>
  );
}

function Conversation({ order, operator }: { order: Order; operator: boolean }) {
  const path = (operator ? "/api/operator" : "/api") + "/orders/" + order._id + "/messages";
  const [thread, setThread] = useState<Thread>();
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const revision = useRef(0);
  const messages = thread?.messages || [];
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      const current = ++revision.current;
      try {
        const response = await apiFetch<{ order: Thread }>(path, { auth: true, signal: controller.signal });
        if (current === revision.current) {
          setThread(response.order);
          setFailed(false);
        }
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }
    void load();
    const interval = setInterval(load, 10000);
    return () => { controller.abort(); clearInterval(interval); };
  }, [path]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const response = await apiFetch<{ order: Thread }>(path, {
        method: "POST", auth: true, body: JSON.stringify({ text }),
      });
      revision.current++;
      setThread(response.order);
      setText("");
      setFailed(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Message could not be sent.");
    } finally { setSending(false); }
  }

  const history = thread?.history || [];
  const current = thread?.status || order.status;
  const events = [{ status: "Ordered", at: order.createdAt }, ...history];
  if (history.at(-1)?.status !== current) events.push({ status: current, at: "" });
  return (
    <>
      <section className="border-b bg-emerald-500/5 p-5">
        <h3 className="font-bold">{order.batchTitle} · {order.quantityKg} kg</h3>
        <ol className="mt-3 space-y-2">
          {events.map((event, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="size-2 rounded-full bg-emerald-600" />
              <span className="font-semibold capitalize">{event.status}</span>
              {event.at && <time className="ml-auto" dateTime={event.at}>{new Date(event.at).toLocaleString()}</time>}
            </li>
          ))}
        </ol>
        {thread?.paymentStatus === "refund_pending" && <p className="mt-2 text-amber-600">Refund pending</p>}
      </section>
      {failed && <p role="alert" className="p-3 text-amber-600">Couldn’t refresh messages. Retrying shortly.</p>}
      <div ref={log} role="log" aria-label="Order messages" className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
        {!failed && !messages.length && <p className="text-slate-500">{thread ? "Ask about this order or share a delivery update." : "Loading messages…"}</p>}
        {messages.map((message) => {
          const mine = message.sender === (operator ? "operator" : "user");
          return <div key={message._id} className={"w-fit max-w-[88%] rounded-2xl px-4 py-3 " +
            (mine ? "ml-auto bg-emerald-700 text-white" : "bg-stone-100 dark:bg-slate-800")}>
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
            <time className="mt-1 block text-[11px] opacity-80" dateTime={message.at}>{new Date(message.at).toLocaleString()}</time>
          </div>;
        })}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t p-4">
        <input aria-label="Order message" value={text} disabled={sending} onChange={(e) => setText(e.target.value)}
          maxLength={500} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border bg-transparent px-3" />
        <button type="submit" aria-label="Send message" disabled={!thread || !text.trim() || sending}
          className="rounded-xl bg-emerald-700 p-3 text-white disabled:opacity-40"><Send className="size-5" /></button>
      </form>
    </>
  );
}
