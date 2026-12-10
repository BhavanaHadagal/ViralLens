'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';
import { chatService, documentService, extractErrorMessage } from '@/services/api';
import type { ChatMessage, ChatSummary, Citation, DocumentItem } from '@/types';

const SUGGESTED_QUESTIONS = [
  'Summarize the main points and key takeaways from my documents.',
  'What numerical metrics, dates, or financial figures are mentioned?',
  'Extract any structured tables or comparisons found in the document.',
  'What obligations, risks, or next steps are described?',
];

function ChatWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);

  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Source citation & PDF preview drawer state
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingInit(true);
    try {
      const [docs, history] = await Promise.all([documentService.list(), chatService.history()]);
      const readyDocs = docs.filter((d) => d.status === 'ready');
      setDocuments(readyDocs);
      setChats(history);

      const queryDocId = searchParams.get('doc');
      if (queryDocId && readyDocs.some((d) => d.id === queryDocId)) {
        setSelectedDocIds([queryDocId]);
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load chat workspace.'));
    } finally {
      setLoadingInit(false);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      void loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  // Load PDF preview blob when activeCitation changes
  useEffect(() => {
    if (!activeCitation) {
      setPdfBlobUrl(null);
      setPdfError(null);
      return;
    }

    let isMounted = true;
    let createdUrl: string | null = null;
    setLoadingPdf(true);
    setPdfError(null);
    setPdfBlobUrl(null);

    documentService
      .fetchPdfBlobUrl(activeCitation.documentId)
      .then((url) => {
        if (!isMounted) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setPdfBlobUrl(url);
      })
      .catch((err) => {
        if (isMounted) {
          setPdfError(
            extractErrorMessage(
              err,
              'PDF preview unavailable (the document may have been replaced or deleted).',
            ),
          );
        }
      })
      .finally(() => {
        if (isMounted) setLoadingPdf(false);
      });

    return () => {
      isMounted = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeCitation]);

  const handleSelectChat = async (chatId: string) => {
    setErrorMsg(null);
    setActiveCitation(null);
    try {
      const detail = await chatService.getById(chatId);
      setActiveChatId(detail.id);
      setMessages(detail.messages);
      setSelectedDocIds(detail.selectedDocumentIds);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load conversation.'));
    }
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setActiveCitation(null);
    setErrorMsg(null);
  };

  const handleDeleteChat = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    try {
      await chatService.remove(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        handleNewChat();
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to delete conversation.'));
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  };

  const handleSendQuestion = async (promptText?: string) => {
    const text = (promptText ?? question).trim();
    if (!text || sending) return;

    setErrorMsg(null);
    if (!promptText) setQuestion('');

    const optimisticUserMsg: ChatMessage = {
      role: 'user',
      content: text,
      citations: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setSending(true);

    try {
      const res = await chatService.ask({
        question: text,
        chatId: activeChatId ?? undefined,
        documentIds: selectedDocIds.length > 0 ? selectedDocIds : undefined,
      });

      setActiveChatId(res.chatId);
      setMessages(res.chat.messages);

      const updatedHistory = await chatService.history();
      setChats(updatedHistory);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to generate answer. Please try again.'));
      // Remove optimistic user message if request failed before saving
      setMessages((prev) => prev.slice(0, -1));
      if (!promptText) setQuestion(text);
    } finally {
      setSending(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const pagedPdfUrl =
    pdfBlobUrl && activeCitation ? `${pdfBlobUrl}#page=${activeCitation.pageNumber}` : null;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Left Sidebar: Chat History */}
      <aside className="hidden md:flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <Logo href="/dashboard" size="sm" />
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Docs
          </Link>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recent Conversations
          </p>
          {chats.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-400">No conversations yet.</p>
          ) : (
            chats.map((chat) => {
              const isSelected = chat.id === activeChatId;
              return (
                <div
                  key={chat.id}
                  onClick={() => void handleSelectChat(chat.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSelectChat(chat.id);
                  }}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 text-indigo-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{chat.title}</span>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteChat(e, chat.id)}
                    className="opacity-0 group-hover:opacity-100 rounded-md p-1 text-slate-400 hover:text-rose-600 transition-opacity"
                    aria-label="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Center Chat Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar with Document Scope Filter */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleNewChat}
              className="md:hidden inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </button>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">Document Q&amp;A Assistant</h1>
              <p className="text-xs text-slate-500">
                {selectedDocIds.length === 0
                  ? `Searching across all ${documents.length} ready documents`
                  : `Filtered to ${selectedDocIds.length} selected document${
                      selectedDocIds.length > 1 ? 's' : ''
                    }`}
              </p>
            </div>
          </div>

          {/* Document Filter Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Filter className="h-3.5 w-3.5 text-indigo-600" />
              {selectedDocIds.length === 0
                ? 'All Documents'
                : `${selectedDocIds.length} Selected`}
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-30">
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 mb-1">
                  <span className="text-xs font-semibold text-slate-700">Filter Knowledge Scope</span>
                  {selectedDocIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDocIds([])}
                      className="text-[11px] font-medium text-indigo-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {documents.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-slate-500">No ready documents available.</p>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {documents.map((doc) => {
                      const checked = selectedDocIds.includes(doc.id);
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => toggleDocSelection(doc.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                            checked
                              ? 'bg-indigo-50 text-indigo-900 font-medium'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate">
                            {doc.originalName} (v{doc.version})
                          </span>
                          {checked && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {loadingInit ? (
              <div className="flex items-center justify-center py-20 text-sm text-slate-500 gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                Loading chat workspace...
              </div>
            ) : documents.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  No indexed documents ready yet
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Upload a PDF on your dashboard and wait until its status becomes Ready.
                </p>
                <Link
                  href="/dashboard"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Go to Dashboard
                </Link>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-8 space-y-6">
                <div className="text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Ask anything about your uploaded PDFs
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Answers are grounded strictly in retrieved document chunks with clickable page
                    citations.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendQuestion(q)}
                      className="rounded-2xl border border-slate-200 bg-white p-4 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl bg-indigo-600 px-4 py-3 text-sm text-white shadow-xs whitespace-pre-wrap">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                      {msg.insufficientContext && (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          No grounded match found in uploaded documents
                        </div>
                      )}

                      <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </div>

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="border-t border-slate-100 pt-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            Source Citations (Click to inspect excerpt &amp; PDF page)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {msg.citations.map((cit, citIdx) => {
                              const isActiveCit =
                                activeCitation?.documentId === cit.documentId &&
                                activeCitation?.pageNumber === cit.pageNumber &&
                                activeCitation?.chunkIndex === cit.chunkIndex;

                              return (
                                <button
                                  key={`${cit.documentId}-${cit.pageNumber}-${cit.chunkIndex}-${citIdx}`}
                                  type="button"
                                  onClick={() => setActiveCitation(cit)}
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                    isActiveCit
                                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50'
                                  }`}
                                >
                                  <BookOpen className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                                  <span className="truncate max-w-[180px]">
                                    {cit.documentName}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="font-semibold">p. {cit.pageNumber}</span>
                                  <span className="text-[10px] text-slate-400">
                                    ({Math.round(cit.score * 100)}%)
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 w-fit">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Searching vector chunks and generating grounded answer...
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Question Input Footer */}
        <div className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendQuestion();
            }}
            className="mx-auto max-w-3xl flex items-end gap-2.5"
          >
            <textarea
              rows={1}
              value={question}
              disabled={documents.length === 0 || sending}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendQuestion();
                }
              }}
              placeholder={
                documents.length === 0
                  ? 'Upload a PDF on your dashboard first...'
                  : 'Ask a question about your documents (Enter to send)...'
              }
              className="flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={documents.length === 0 || sending || !question.trim()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* Right Source Excerpt & PDF Preview Drawer */}
      {activeCitation && (
        <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] lg:static lg:w-[420px] shrink-0 flex flex-col border-l border-slate-200 bg-white shadow-xl lg:shadow-none">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">
                {activeCitation.documentName}
              </h3>
              <p className="text-xs text-slate-500">
                Page {activeCitation.pageNumber} · Version v{activeCitation.version} · Relevance{' '}
                {Math.round(activeCitation.score * 100)}%
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {pagedPdfUrl && (
                <a
                  href={pagedPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  title="Open PDF page in new tab"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveCitation(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close source panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-4 border-b border-slate-200 bg-slate-50/70 max-h-52 overflow-y-auto">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Retrieved Excerpt (Chunk #{activeCitation.chunkIndex + 1})
            </p>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {activeCitation.excerpt}
            </p>
          </div>

          <div className="flex-1 bg-slate-100 relative">
            {loadingPdf && (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Opening PDF at page {activeCitation.pageNumber}...
              </div>
            )}
            {pdfError && (
              <div className="flex h-full items-center justify-center p-6 text-center text-xs text-rose-700">
                {pdfError}
              </div>
            )}
            {pagedPdfUrl && !loadingPdf && !pdfError && (
              <iframe
                key={pagedPdfUrl}
                src={pagedPdfUrl}
                title={`${activeCitation.documentName} page ${activeCitation.pageNumber}`}
                className="h-full w-full border-0"
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}

