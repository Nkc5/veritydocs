"use client";
import { useEffect, useMemo, useState } from "react";
import { api, clearSession, getToken, saveSession } from "../lib/api";
import { FileText, UploadCloud, MessageSquare, ShieldCheck, LogOut, Trash2, Send, Plus, Sparkles, CheckCircle2, Clock3, AlertCircle } from "lucide-react";

type Doc = { id: string; name: string; sizeBytes: number; activeVersionId: string | null; versions: Array<{ id: string; version: number; status: string; error?: string | null }> };
type Source = { chunkId: string; documentName: string; pageNumber: number; excerpt: string };
type ChatMessage = { role: string; content: string; evidenceStatus?: string; sources?: Source[] };

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("demo@veritydocs.local");
  const [password, setPassword] = useState("DemoPass123!");
  const [name, setName] = useState("Demo User");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "documents">("chat");

  useEffect(() => { const t = getToken(); if (t) setToken(t); }, []);
  useEffect(() => { if (token) loadDocs(); }, [token]);

  async function loadDocs() {
    try { const data = await api<{documents: Doc[]}>("/documents"); setDocs(data.documents); }
    catch (e) { setError((e as Error).message); }
  }
  async function authenticate(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const endpoint = mode === "signup" ? "/auth/signup" : "/auth/login";
      const body = mode === "signup" ? { name, email, password } : { email, password };
      const data = await api<{accessToken:string;refreshToken:string}>(endpoint, { method:"POST", body:JSON.stringify(body) }, false);
      saveSession(data); setToken(data.accessToken);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function uploadFile(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try {
      const form = new FormData(); form.append("file", file);
      await api("/documents", { method:"POST", body:form });
      await loadDocs(); setActiveTab("documents");
    } catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  }
  async function ask(e: React.FormEvent) {
    e.preventDefault(); if (!question.trim()) return;
    const q = question.trim(); setQuestion(""); setMessages(m => [...m, { role:"user", content:q }]); setBusy(true); setError("");
    try {
      const data = await api<{conversationId:string;message:ChatMessage}>("/chat", { method:"POST", body:JSON.stringify({ question:q, conversationId }) });
      setConversationId(data.conversationId); setMessages(m => [...m, data.message]);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function removeDoc(id:string) {
    if (!confirm("Delete this document, all versions, and indexed content?")) return;
    try { await api(`/documents/${id}`, { method:"DELETE" }); await loadDocs(); }
    catch (e) { setError((e as Error).message); }
  }
  function logout() { clearSession(); setToken(null); setDocs([]); setMessages([]); setConversationId(undefined); }

  if (!token) return <main className="min-h-screen grid place-items-center p-5">
    <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-soft p-8">
      <div className="flex items-center gap-3 mb-8"><div className="h-11 w-11 rounded-2xl bg-brand text-white grid place-items-center"><FileText/></div><div><h1 className="font-bold text-xl">VerityDocs</h1><p className="text-xs text-slate-500">Every answer should have evidence.</p></div></div>
      <h2 className="text-2xl font-bold mb-2">{mode === "signup" ? "Create your workspace" : "Welcome back"}</h2>
      <p className="text-sm text-slate-500 mb-6">Securely chat with your documents.</p>
      <form onSubmit={authenticate} className="space-y-4">
        {mode === "signup" && <label className="block text-sm font-medium">Name<input value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-3 outline-brand" required minLength={2}/></label>}
        <label className="block text-sm font-medium">Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-3 outline-brand" required/></label>
        <label className="block text-sm font-medium">Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-3 outline-brand" required minLength={8}/></label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full bg-brand text-white rounded-xl py-3 font-semibold disabled:opacity-50">{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
      </form>
      <button onClick={()=>setMode(mode==="signup"?"login":"signup")} className="text-sm text-brand mt-5 w-full">{mode==="signup"?"Already have an account? Sign in":"New to VerityDocs? Create an account"}</button>
      <p className="text-xs text-slate-400 mt-6 text-center">Demo login: demo@veritydocs.local / DemoPass123! (after running seed)</p>
    </div>
  </main>;

  const readyCount = docs.filter(d => d.versions?.[0]?.status === "READY").length;
  return <div className="min-h-screen flex">
    <aside className="w-64 bg-[#111827] text-white p-5 hidden md:flex flex-col">
      <div className="flex items-center gap-3 mb-12"><div className="h-10 w-10 rounded-xl bg-brand grid place-items-center"><FileText size={21}/></div><div><div className="font-bold">VerityDocs</div><div className="text-[11px] text-slate-400">DOCUMENT INTELLIGENCE</div></div></div>
      <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-3">Workspace</p>
      <button onClick={()=>setActiveTab("chat")} className={`flex gap-3 items-center px-3 py-3 rounded-xl text-sm mb-1 ${activeTab==="chat"?"bg-white/10 text-white":"text-slate-400 hover:bg-white/5"}`}><MessageSquare size={17}/> AI Chat</button>
      <button onClick={()=>setActiveTab("documents")} className={`flex gap-3 items-center px-3 py-3 rounded-xl text-sm ${activeTab==="documents"?"bg-white/10 text-white":"text-slate-400 hover:bg-white/5"}`}><FileText size={17}/> Documents <span className="ml-auto text-xs">{docs.length}</span></button>
      <div className="mt-auto border-t border-white/10 pt-5"><div className="flex items-center gap-2 text-xs text-emerald-300 mb-4"><ShieldCheck size={15}/> Private workspace</div><button onClick={logout} className="text-sm text-slate-400 flex items-center gap-2 hover:text-white"><LogOut size={16}/> Sign out</button></div>
    </aside>
    <main className="flex-1 min-w-0">
      <header className="h-16 bg-white border-b flex items-center justify-between px-5 md:px-9"><div><p className="text-sm font-semibold">{activeTab==="chat"?"Ask your documents":"Your documents"}</p><p className="text-xs text-slate-500">Evidence-first AI workspace</p></div><div className="flex items-center gap-3"><span className="hidden sm:inline-flex text-xs text-slate-500 items-center gap-1"><CheckCircle2 size={14} className="text-emerald-500"/> {readyCount} ready</span><label className="bg-brand text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90"><UploadCloud size={16}/>{uploading?"Uploading…":"Upload PDF"}<input type="file" accept="application/pdf,.pdf" className="hidden" disabled={uploading} onChange={e=>uploadFile(e.target.files?.[0])}/></label></div></header>
      <div className="p-5 md:p-9 max-w-6xl mx-auto">
        {error && <div className="mb-5 bg-red-50 border border-red-100 text-red-700 rounded-xl px-4 py-3 text-sm">{error}<button onClick={()=>setError("")} className="float-right">Dismiss</button></div>}
        {activeTab==="documents" ? <section>
          <div className="flex justify-between items-end mb-6"><div><h1 className="text-2xl font-bold">Document library</h1><p className="text-sm text-slate-500 mt-1">Your files are private to this workspace.</p></div><button onClick={loadDocs} className="text-sm text-brand">Refresh status</button></div>
          {docs.length===0 ? <EmptyState/> : <div className="bg-white border rounded-2xl overflow-hidden">{docs.map(doc=><div key={doc.id} className="p-5 border-b last:border-0 flex items-center gap-4"><div className="h-11 w-11 bg-red-50 text-red-500 rounded-xl grid place-items-center"><FileText/></div><div className="flex-1 min-w-0"><p className="font-semibold text-sm truncate">{doc.name}</p><p className="text-xs text-slate-500 mt-1">{(doc.sizeBytes/1024/1024).toFixed(2)} MB · {doc.versions?.[0] ? `Version ${doc.versions[0].version}`:"No version"}</p>{doc.versions?.[0]?.error && <p className="text-xs text-red-600 mt-1">{doc.versions[0].error}</p>}</div><Status status={doc.versions?.[0]?.status || "UNKNOWN"}/><button title="Delete document" onClick={()=>removeDoc(doc.id)} className="p-2 text-slate-400 hover:text-red-600"><Trash2 size={17}/></button></div>)}</div>}
        </section> : <section className="grid lg:grid-cols-[1fr_280px] gap-6">
          <div className="bg-white border rounded-2xl shadow-soft min-h-[650px] flex flex-col">
            <div className="p-5 border-b"><div className="flex items-center gap-2 font-semibold"><Sparkles className="text-brand" size={18}/> Document assistant</div><p className="text-xs text-slate-500 mt-1">Answers are grounded in retrieved passages from your active documents.</p></div>
            <div className="flex-1 p-5 space-y-5 overflow-y-auto">
              {messages.length===0 && <div className="h-full min-h-[350px] grid place-items-center text-center"><div className="max-w-sm"><div className="h-14 w-14 rounded-2xl bg-indigo-50 text-brand grid place-items-center mx-auto mb-4"><MessageSquare/></div><h2 className="font-bold text-lg">What would you like to know?</h2><p className="text-sm text-slate-500 mt-2">Upload one or more PDFs, then ask a question. VerityDocs will show the supporting pages.</p><div className="grid sm:grid-cols-2 gap-2 mt-5">{["Summarize the key points","What are the important dates?","Find payment or pricing terms","What obligations are mentioned?"].map(q=><button key={q} onClick={()=>setQuestion(q)} className="text-left border rounded-xl p-3 text-xs text-slate-600 hover:border-brand">{q}</button>)}</div></div></div>}
              {messages.map((m,i)=><div key={i} className={`flex ${m.role==="user"?"justify-end":"justify-start"}`}><div className={`max-w-[90%] rounded-2xl p-4 ${m.role==="user"?"bg-brand text-white":"bg-slate-50 border"}`}><p className="text-sm whitespace-pre-wrap leading-6">{m.content}</p>{m.role==="assistant" && <><div className="mt-3"><Status status={m.evidenceStatus || "ANSWER"}/></div>{m.sources?.map((s,j)=><div key={j} className="mt-3 bg-white border rounded-xl p-3"><div className="flex items-center justify-between gap-3 text-xs font-semibold"><span className="truncate">{s.documentName}</span><span className="text-brand whitespace-nowrap">Page {s.pageNumber}</span></div><p className="text-xs text-slate-500 mt-2 leading-5">{s.excerpt}</p></div>)}</>}</div></div>)}
              {busy && <div className="text-sm text-slate-400 animate-pulse">Searching your evidence…</div>}
            </div>
            <form onSubmit={ask} className="p-4 border-t"><div className="flex items-end gap-2 border rounded-xl p-2 focus-within:border-brand"><textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about your documents…" rows={2} className="flex-1 resize-none outline-none text-sm p-2" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();(e.currentTarget.form as HTMLFormElement)?.requestSubmit();}}}/><button disabled={busy||!question.trim()} className="bg-brand text-white p-3 rounded-lg disabled:opacity-40"><Send size={17}/></button></div><p className="text-[10px] text-slate-400 mt-2 px-1">AI can make mistakes. Verify important decisions against the cited source.</p></form>
          </div>
          <aside className="space-y-4"><div className="bg-white border rounded-2xl p-5"><h3 className="font-semibold text-sm">Evidence principles</h3><div className="space-y-4 mt-4"><Feature icon={<ShieldCheck size={16}/>} title="Private by design" text="Retrieval is scoped to your workspace."/><Feature icon={<FileText size={16}/>} title="Page citations" text="Inspect the source passage behind an answer."/><Feature icon={<AlertCircle size={16}/>} title="Honest uncertainty" text="The assistant can abstain when evidence is missing."/></div></div><div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5"><p className="text-xs font-semibold text-indigo-900">GET STARTED</p><p className="text-sm text-indigo-800 mt-2">Upload a PDF to begin asking questions. Large documents may take a moment to process.</p><button onClick={()=>setActiveTab("documents")} className="mt-4 text-xs font-semibold text-brand flex items-center gap-1">View documents <Plus size={13}/></button></div></aside>
        </section>}
      </div>
    </main>
  </div>;
}

function EmptyState(){return <div className="bg-white border border-dashed rounded-2xl py-20 text-center"><UploadCloud className="mx-auto text-slate-300" size={36}/><p className="font-semibold mt-4">No documents yet</p><p className="text-sm text-slate-500 mt-1">Upload a PDF to start building your knowledge base.</p></div>}
function Status({status}:{status:string}){const ready=status==="READY"||status==="SUPPORTED";const bad=status==="FAILED"||status==="INSUFFICIENT_EVIDENCE";return <span className={`inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-bold px-2.5 py-1 rounded-full ${ready?"bg-emerald-50 text-emerald-700":bad?"bg-amber-50 text-amber-700":"bg-slate-100 text-slate-600"}`}>{ready?<CheckCircle2 size={12}/>:bad?<AlertCircle size={12}/>:<Clock3 size={12}/>} {status.replaceAll("_"," ")}</span>}
function Feature({icon,title,text}:{icon:React.ReactNode;title:string;text:string}){return <div className="flex gap-3"><div className="text-brand mt-0.5">{icon}</div><div><p className="text-xs font-semibold">{title}</p><p className="text-xs text-slate-500 mt-1 leading-5">{text}</p></div></div>}
