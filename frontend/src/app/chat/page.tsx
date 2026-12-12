'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Filter,
  FolderOpen,
  History,
  LayoutDashboard,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CitationChip } from '@/components/CitationChip';
import { FormattedMessage } from '@/components/FormattedMessage';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { chatService, documentService, extractErrorMessage } from '@/services/api';
import type { ChatMessage, ChatSummary, Citation, DocumentItem } from '@/types';

const PdfViewer = dynamic(() => import('@/components/PdfViewer'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center gap-2 text-xs text-zinc-400">
      <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
      Opening PDF...
    </div>
  ),
});

const SUGGESTED_PROMPTS = [
  'Summarize my document.',
  'What are the important points?',
  'Find key dates and deadlines.',
  'Compare information across my documents.',
];

function ChatWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [question, setQuestion] = useState('');
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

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
      setErrorMsg(extractErrorMessage(err, 'Could not load your chat workspace.'));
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
              'Could not open PDF preview (the file may have been replaced or deleted).',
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
    setLastFailedQuestion(null);
    setActiveCitation(null);
    setMobileHistoryOpen(false);
    try {
      const detail = await chatService.getById(chatId);
      setActiveChatId(detail.id);
      setMessages(detail.messages);
      setSelectedDocIds(detail.selectedDocumentIds);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load conversation.'), 'error');
    }
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setActiveCitation(null);
    setErrorMsg(null);
    setLastFailedQuestion(null);
    setMobileHistoryOpen(false);
  };

  const handleDeleteChat = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    try {
      await chatService.remove(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        handleNewChat();
      }
      showToast('Conversation deleted.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete conversation.'), 'error');
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  };

  const handleCopyAnswer = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      showToast('Answer copied to clipboard.', 'success');
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      showToast('Could not copy answer.', 'error');
    }
  };

  const handleSendQuestion = async (promptText?: string) => {
    const text = (promptText ?? question).trim();
    if (!text || sending) return;

    setErrorMsg(null);
    setLastFailedQuestion(null);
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
      setErrorMsg(extractErrorMessage(err, 'Could not generate an answer. Please try again.'));
      setLastFailedQuestion(text);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setSending(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const pagedPdfUrl =
    pdfBlobUrl && activeCitation ? `${pdfBlobUrl}#page=${activeCitation.pageNumber}` : null;

  const sidebarBody = (
    <div className="flex h-full w-72 flex-col justify-between border-r border-slate-200/90 bg-white dark:border-zinc-800 dark:bg-[#111115]">
      <div className="flex flex-col min-h-0 flex-1">
        <div className="p-4 border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between">
          <Logo href="/dashboard" size="sm" />
          <div className="flex items-center gap-1">
            <ThemeToggle className="h-8 w-8" />
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(false)}
              className="md:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              aria-label="Close chat sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-3 space-y-2">
          <Button onClick={handleNewChat} className="w-full">
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </Button>
          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/dashboard"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <Link
              href="/documents"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Documents
            </Link>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Recent Conversations
          </p>
          {chats.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-400 dark:text-zinc-500">
              No conversations yet.
            </p>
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
                      ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="truncate">{chat.title}</span>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteChat(e, chat.id)}
                    className="opacity-0 group-hover:opacity-100 rounded-md p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-opacity"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* User profile */}
      <div className="border-t border-slate-200/80 p-3 dark:border-zinc-800">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2 border border-slate-200/70 dark:bg-zinc-900 dark:border-zinc-800">
          <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-xs flex items-center justify-center shrink-0 dark:bg-indigo-950 dark:text-indigo-300">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
              {user.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
              {user.email}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#09090b]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex shrink-0">{sidebarBody}</aside>

      {/* Mobile Left Sidebar Drawer */}
      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}

      {/* Center Chat Area */}
      <div className="flex flex-1 flex-col min-w-0 bg-slate-50/70 dark:bg-[#09090b]">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3 dark:border-zinc-800 dark:bg-[#111115]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="md:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300"
              aria-label="Open chat history"
            >
              <History className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                AI Document Assistant
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {selectedDocIds.length === 0
                  ? `Searching across ${documents.length} ready ${
                      documents.length === 1 ? 'document' : 'documents'
                    }`
                  : `Filtered to ${selectedDocIds.length} selected ${
                      selectedDocIds.length === 1 ? 'document' : 'documents'
                    }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                {selectedDocIds.length === 0
                  ? 'All documents'
                  : `${selectedDocIds.length} selected`}
              </button>

              {filterOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-30 dark:border-zinc-800 dark:bg-[#111115]">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 dark:border-zinc-800 mb-1">
                    <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      Choose documents
                    </span>
                    {selectedDocIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDocIds([])}
                        className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {documents.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-slate-500 dark:text-zinc-400">
                      No ready documents yet.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {documents.map((doc) => {
                        const checked = selectedDocIds.includes(doc.id);
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => toggleDocSelection(doc.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                              checked
                                ? 'bg-indigo-50 text-indigo-900 font-medium dark:bg-indigo-950/60 dark:text-indigo-200'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="truncate">
                              {doc.originalName}
                              {doc.version > 1 ? ` (v${doc.version})` : ''}
                            </span>
                            {checked && (
                              <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Thread */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {loadingInit ? (
              <div className="space-y-4 py-8">
                <Skeleton className="h-16 w-2/3 ml-auto rounded-2xl" />
                <Skeleton className="h-32 w-full rounded-2xl" />
              </div>
            ) : documents.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#111115]">
                <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-zinc-600" />
                <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-zinc-100">
                  No ready documents yet
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                  Upload a PDF on your dashboard or documents page to start chatting.
                </p>
                <Link
                  href="/documents"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Upload a PDF
                </Link>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-10 space-y-7">
                <div className="text-center max-w-lg mx-auto">
                  <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Ask anything about your documents.
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
                    Your AI assistant is ready to help you find information across your uploaded
                    PDFs.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {SUGGESTED_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendQuestion(q)}
                      className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-indigo-500/40 cursor-pointer"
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
                    <div className="w-full rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs dark:border-zinc-800 dark:bg-[#111115]">
                      <div className="flex items-center justify-between gap-2">
                        {msg.insufficientContext ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-300">
                            <AlertCircle className="h-3 w-3" />
                            Not found in your uploaded documents
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                            ViralLens Answer
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleCopyAnswer(msg.content, idx)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                          title="Copy answer"
                        >
                          {copiedIndex === idx ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>

                      <FormattedMessage content={msg.content} />

                      {msg.citations &&
                        msg.citations.length > 0 &&
                        (() => {
                          const uniqueCitations = msg.citations.filter(
                            (cit, index, arr) =>
                              arr.findIndex(
                                (other) =>
                                  other.documentId === cit.documentId &&
                                  other.pageNumber === cit.pageNumber,
                              ) === index,
                          );
                          return (
                            <div className="border-t border-slate-100 pt-3 dark:border-zinc-800">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">
                                Sources
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {uniqueCitations.map((cit, citIdx) => (
                                  <CitationChip
                                    key={`${cit.documentId}-${cit.pageNumber}-${citIdx}`}
                                    citation={cit}
                                    active={
                                      activeCitation?.documentId === cit.documentId &&
                                      activeCitation?.pageNumber === cit.pageNumber
                                    }
                                    onClick={() => setActiveCitation(cit)}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 dark:border-zinc-800 dark:bg-[#111115]">
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finding relevant passages and preparing your answer...
                </div>
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <span>{errorMsg}</span>
                {lastFailedQuestion && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSendQuestion(lastFailedQuestion)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5 dark:border-zinc-800 dark:bg-[#111115]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendQuestion();
            }}
            className="mx-auto max-w-3xl flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 transition-colors focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-indigo-400 dark:focus-within:bg-zinc-900"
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
              aria-label="Ask a question about your documents"
              placeholder={
                documents.length === 0
                  ? 'Upload a PDF first to ask questions...'
                  : 'Ask a question (Enter to send, Shift + Enter for new line)...'
              }
              className="flex-1 resize-none bg-transparent px-1.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 dark:text-zinc-100 dark:placeholder:text-zinc-500 max-h-32 leading-5"
            />
            <Button
              type="submit"
              size="sm"
              disabled={documents.length === 0 || sending || !question.trim()}
              className="h-9 px-3.5 shrink-0 rounded-xl"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
        </div>
      </div>

      {/* Right Source & PDF Preview Panel */}
      {activeCitation && (
        <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] lg:static lg:w-[420px] shrink-0 flex flex-col border-l border-slate-200 bg-white shadow-xl lg:shadow-none dark:border-zinc-800 dark:bg-[#111115]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-zinc-800">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {activeCitation.documentName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Page {activeCitation.pageNumber}
                {activeCitation.version > 1 ? ` · Version ${activeCitation.version}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {pagedPdfUrl && (
                <a
                  href={pagedPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  title="Open PDF page in new tab"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveCitation(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                aria-label="Close source panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-4 border-b border-slate-200 bg-slate-50/70 max-h-52 overflow-y-auto dark:border-zinc-800 dark:bg-zinc-900/60">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1.5">
              Source Excerpt
            </p>
            <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {activeCitation.excerpt}
            </p>
          </div>

          <div className="flex-1 bg-slate-100 dark:bg-zinc-950 relative">
            {loadingPdf && (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                Opening page {activeCitation.pageNumber}...
              </div>
            )}
            {pdfError && (
              <div className="flex h-full items-center justify-center p-6 text-center text-xs text-rose-700 dark:text-rose-400">
                {pdfError}
              </div>
            )}
            {pdfBlobUrl && !loadingPdf && !pdfError && activeCitation && (
              <PdfViewer
                key={pdfBlobUrl}
                src={pdfBlobUrl}
                title={`${activeCitation.documentName} page ${activeCitation.pageNumber}`}
                fileName={activeCitation.documentName}
                pageNumber={activeCitation.pageNumber}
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
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}
