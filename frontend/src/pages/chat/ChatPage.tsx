import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  MessageCircle, Search, Send, Paperclip, Mic, MicOff, X, Download,
  FileText, Image as ImageIcon, Play, Pause, Reply, Trash2, ChevronDown,
  Volume2, Phone, MoreVertical, ArrowLeft, Smile, Users, Shield, GraduationCap,
} from 'lucide-react';
import { api, getApiError, getDownloadUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { ChatMessage, ChatUser, Conversation } from '../../types';

// ─────────────────────────────────────
// Helpers
// ─────────────────────────────────────
function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}
function formatFileSize(bytes?: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function getInitials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}
function getRoleColor(role: string) {
  if (role === 'ADMIN') return 'bg-violet-100 text-violet-700';
  if (role === 'INSTRUCTOR') return 'bg-sky-100 text-sky-700';
  return 'bg-emerald-100 text-emerald-700';
}
function getRoleIcon(role: string) {
  if (role === 'ADMIN') return <Shield className="w-3 h-3" />;
  if (role === 'INSTRUCTOR') return <GraduationCap className="w-3 h-3" />;
  return <Users className="w-3 h-3" />;
}

// ─────────────────────────────────────
// Avatar
// ─────────────────────────────────────
const Avatar: React.FC<{ user: { full_name: string; avatar_url?: string | null; role: string }; size?: 'sm' | 'md' | 'lg' }> = ({ user, size = 'md' }) => {
  const sz = size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';
  const bg = user.role === 'ADMIN' ? 'from-violet-500 to-indigo-600' : user.role === 'INSTRUCTOR' ? 'from-sky-500 to-blue-600' : 'from-emerald-400 to-teal-600';
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.full_name} className={`${sz} rounded-full object-cover shrink-0`} />;
  }
  return (
    <div className={`${sz} rounded-full bg-gradient-to-br ${bg} text-white font-bold flex items-center justify-center shrink-0`}>
      {getInitials(user.full_name)}
    </div>
  );
};

// ─────────────────────────────────────
// Voice Recorder hook
// ─────────────────────────────────────
function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [duration, setDuration] = useState(0);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const b = new Blob(chunksRef.current, { type: 'audio/webm' });
        setBlob(b);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
      setDuration(0);
      timerRef.current = window.setInterval(() => setDuration((d) => d + 1), 1000);
    } catch {
      alert('Microphone access denied. Please allow microphone access in your browser settings.');
    }
  };

  const stop = () => {
    mediaRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const cancel = () => {
    mediaRef.current?.stop();
    setRecording(false);
    setBlob(null);
    setDuration(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  return { recording, blob, duration, start, stop, cancel, setBlob };
}

// ─────────────────────────────────────
// Audio Player component
// ─────────────────────────────────────
const AudioPlayer: React.FC<{ url: string; duration?: number }> = ({ url }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dur, setDur] = useState(0);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play(); setPlaying(true); }
  };

  return (
    <div className="flex items-center gap-2 min-w-[180px]">
      <audio ref={audioRef}
        src={getDownloadUrl(url.replace('/api', ''))}
        onTimeUpdate={(e) => { const a = e.currentTarget; setProgress(a.currentTime / (a.duration || 1) * 100); }}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        onEnded={() => { setPlaying(false); setProgress(0); }} />
      <button onClick={toggle} className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex-1 space-y-0.5">
        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-[10px] text-slate-400">{dur ? `${Math.floor(dur)}s` : '—'}</p>
      </div>
      <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
    </div>
  );
};

// ─────────────────────────────────────
// Message bubble
// ─────────────────────────────────────
const MessageBubble: React.FC<{
  msg: ChatMessage;
  onReply: (m: ChatMessage) => void;
  onDelete: (id: number) => void;
  showAvatar: boolean;
}> = ({ msg, onReply, onDelete, showAvatar }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgOpen, setImgOpen] = useState(false);

  const isMine = msg.is_mine;
  const bubbleBase = `relative max-w-[75%] rounded-2xl px-3.5 py-2.5 shadow-sm text-sm break-words`;
  const mineBubble = `${bubbleBase} bg-indigo-600 text-white rounded-br-sm ml-auto`;
  const theirBubble = `${bubbleBase} bg-white text-slate-800 rounded-bl-sm border border-slate-100`;

  const renderContent = () => {
    if (msg.is_deleted) {
      return <span className="italic text-xs opacity-60">Message deleted</span>;
    }
    if (msg.message_type === 'TEXT') {
      return <p className="whitespace-pre-wrap">{msg.message_text}</p>;
    }
    if (msg.message_type === 'IMAGE') {
      return (
        <div>
          <img
            src={getDownloadUrl(msg.attachment_url!.replace('/api', ''))}
            alt={msg.attachment_name || 'image'}
            className="rounded-xl max-w-[220px] max-h-[220px] object-cover cursor-pointer"
            onClick={() => setImgOpen(true)}
          />
          {msg.message_text && <p className="mt-1 text-xs opacity-80">{msg.message_text}</p>}
          {imgOpen && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setImgOpen(false)}>
              <img src={getDownloadUrl(msg.attachment_url!.replace('/api', ''))} className="max-w-full max-h-full rounded-xl" onClick={(e) => e.stopPropagation()} />
              <button className="absolute top-4 right-4 text-white" onClick={() => setImgOpen(false)}><X className="w-6 h-6" /></button>
            </div>
          )}
        </div>
      );
    }
    if (msg.message_type === 'VOICE') {
      return <AudioPlayer url={msg.attachment_url!} />;
    }
    if (msg.message_type === 'DOCUMENT') {
      return (
        <div className="flex items-center gap-2.5 min-w-[160px]">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate">{msg.attachment_name}</p>
            <p className="text-[10px] opacity-70">{formatFileSize(msg.attachment_size)}</p>
          </div>
          <a href={getDownloadUrl(msg.attachment_url!.replace('/api', ''))} download={msg.attachment_name}
            className="shrink-0 opacity-80 hover:opacity-100">
            <Download className="w-4 h-4" />
          </a>
        </div>
      );
    }
    return null;
  };

  return (
    <div className={`flex items-end gap-2 group ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar (theirs only) */}
      {!isMine && showAvatar ? (
        <Avatar user={{ full_name: msg.sender_name, avatar_url: msg.sender_avatar, role: msg.sender_role }} size="sm" />
      ) : !isMine ? <div className="w-8" /> : null}

      <div className="flex flex-col max-w-[75%]">
        {/* Sender name (theirs, first in group) */}
        {!isMine && showAvatar && (
          <span className="text-[11px] font-semibold text-slate-500 mb-0.5 ml-1">{msg.sender_name}</span>
        )}

        {/* Reply preview */}
        {msg.reply_to && !msg.is_deleted && (
          <div className={`text-xs rounded-lg px-2.5 py-1.5 mb-1 opacity-80 border-l-2 ${isMine ? 'bg-white/20 border-white/50' : 'bg-slate-100 border-indigo-400'}`}>
            <p className="font-semibold">{msg.reply_to.sender_name}</p>
            <p className="truncate">{msg.reply_to.text || '📎 Attachment'}</p>
          </div>
        )}

        <div className={isMine ? mineBubble : theirBubble}>
          {renderContent()}
          <div className={`flex items-center justify-end gap-1 mt-1 ${isMine ? 'opacity-70' : 'opacity-50'}`}>
            <span className="text-[10px]">{formatTime(msg.created_at)}</span>
          </div>

          {/* Context menu trigger — always visible on touch, hover on desktop */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className={`absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5 rounded ${isMine ? 'text-white/70 hover:text-white' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <div className={`absolute z-20 top-7 ${isMine ? 'right-0' : 'left-0'} bg-white rounded-xl shadow-xl border border-slate-100 py-1 min-w-[130px]`}
              onMouseLeave={() => setMenuOpen(false)}>
              <button onClick={() => { onReply(msg); setMenuOpen(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Reply className="w-3.5 h-3.5" /> Reply
              </button>
              {!msg.is_deleted && (
                <button onClick={() => { onDelete(msg.id); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────
// MAIN ChatPage
// ─────────────────────────────────────
export const ChatPage: React.FC = () => {
  const { user } = useAuth();
  const { socket, setChatUnread } = useSocket();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<ChatUser[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [convLoading, setConvLoading] = useState(true);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showContacts, setShowContacts] = useState(false);
  const [search, setSearch] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [showEmoji, setShowEmoji] = useState(false);
  const [typing, setTyping] = useState<{ name: string } | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; convId: number } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeout = useRef<number | null>(null);

  const voice = useVoiceRecorder();

  // Active conversation details
  const activeConv = conversations.find((c) => c.conversation_id === activeConvId);

  // ── Load conversations ──
  const loadConversations = useCallback(async () => {
    try {
      const r = await api.get('/chat/conversations');
      setConversations(r.data.conversations);
    } catch { /* silent */ }
  }, []);

  // ── Load contacts ──
  const loadContacts = useCallback(async () => {
    try {
      const r = await api.get('/chat/contacts');
      setContacts(r.data.contacts);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    setConvLoading(true);
    Promise.all([loadConversations(), loadContacts()]).finally(() => setConvLoading(false));
  }, [loadConversations, loadContacts]);

  // ── Load messages when conversation selected ──
  useEffect(() => {
    if (!activeConvId) return;
    setLoading(true);
    setMessages([]);
    api.get(`/chat/conversations/${activeConvId}/messages`)
      .then((r) => {
        setMessages(r.data.messages);
        setHasMore(r.data.messages.length >= 50);
      })
      .catch(() => showToast('Could not load messages.', 'error'))
      .finally(() => setLoading(false));

    // Join socket room
    socket?.emit('join:conversation', activeConvId);

    // Mark unread in sidebar
    setConversations((prev) =>
      prev.map((c) => c.conversation_id === activeConvId ? { ...c, unread_count: 0 } : c)
    );

    return () => {
      socket?.emit('leave:conversation', activeConvId);
    };
  }, [activeConvId, socket, showToast]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Socket events ──
  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg: ChatMessage) => {
      if (msg.conversation_id === activeConvId) {
        setMessages((prev) => {
          if (prev.find((m) => m.id === msg.id)) return prev;
          return [...prev, { ...msg, is_mine: msg.sender_id === user!.id }];
        });
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.conversation_id === msg.conversation_id
              ? { ...c, unread_count: c.unread_count + 1, last_message: { text: msg.message_text, type: msg.message_type, attachment_name: msg.attachment_name, created_at: msg.created_at, is_mine: false } }
              : c
          )
        );
      }
    };

    const onMsgDeleted = ({ id, conversation_id }: { id: number; conversation_id: number }) => {
      if (conversation_id === activeConvId) {
        setMessages((prev) => prev.map((m) => m.id === id ? { ...m, is_deleted: true } : m));
      }
    };

    const onConvUpdate = (data: any) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === data.conversation_id
            ? { ...c, last_message: data.last_message, updated_at: data.last_message?.created_at || c.updated_at }
            : c
        )
      );
    };

    const onTypingStart = ({ userId: tid, name }: any) => {
      if (tid !== user!.id) setTyping({ name });
    };
    const onTypingStop = () => setTyping(null);

    socket.on('message:new', onNewMessage);
    socket.on('message:deleted', onMsgDeleted);
    socket.on('conversation:update', onConvUpdate);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);

    return () => {
      socket.off('message:new', onNewMessage);
      socket.off('message:deleted', onMsgDeleted);
      socket.off('conversation:update', onConvUpdate);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
    };
  }, [socket, activeConvId, user]);

  // Update global unread badge
  useEffect(() => {
    const total = conversations.reduce((s, c) => s + c.unread_count, 0);
    setChatUnread(total);
  }, [conversations, setChatUnread]);

  // ── Send text ──
  const sendText = async () => {
    if (!text.trim() || !activeConvId || sending) return;
    setSending(true);
    const payload = { message_text: text.trim(), reply_to_id: replyTo?.id };
    setText('');
    setReplyTo(null);
    try {
      const r = await api.post(`/chat/conversations/${activeConvId}/messages`, payload);
      setMessages((prev) => [...prev, r.data.message]);
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  // ── Send file ──
  const sendFile = async (file: File) => {
    if (!activeConvId) return;
    const fd = new FormData();
    fd.append('file', file);
    if (replyTo) fd.append('reply_to_id', String(replyTo.id));
    setReplyTo(null);
    setSending(true);
    try {
      const r = await api.post(`/chat/conversations/${activeConvId}/upload`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessages((prev) => [...prev, r.data.message]);
    } catch (err) {
      showToast(getApiError(err, 'File upload failed.'), 'error');
    } finally {
      setSending(false);
    }
  };

  // ── Send voice ──
  const sendVoice = async () => {
    if (!voice.blob || !activeConvId) return;
    const file = new File([voice.blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
    voice.cancel();
    await sendFile(file);
  };

  // ── Delete message ──
  const deleteMessage = async (id: number) => {
    try {
      await api.delete(`/chat/messages/${id}`);
      setMessages((prev) => prev.map((m) => m.id === id ? { ...m, is_deleted: true } : m));
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  // ── Delete conversation ──
  const deleteConversation = async (convId: number) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
    try {
      await api.delete(`/chat/conversations/${convId}`);
      setConversations((prev) => prev.filter((c) => c.conversation_id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
        setMobileView('list');
      }
      showToast('Conversation deleted.', 'success');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
    setContextMenu(null);
  };

  // ── Close context menu on outside click ──
  useEffect(() => {
    const close = () => setContextMenu(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  // ── Open / start conversation ──
  const openConversation = async (targetId: number) => {
    try {
      const r = await api.post('/chat/conversations', { target_user_id: targetId });
      const convId = r.data.conversation_id;
      await loadConversations();
      setActiveConvId(convId);
      setShowContacts(false);
      setMobileView('chat');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  // ── Typing indicator ──
  const handleTyping = () => {
    if (!activeConvId) return;
    socket?.emit('typing:start', activeConvId);
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = window.setTimeout(() => {
      socket?.emit('typing:stop', activeConvId);
    }, 1500);
  };

  // ── Keyboard send ──
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendText();
    }
  };

  // ── Date separator logic ──
  const withDateSeparators = (msgs: ChatMessage[]) => {
    const result: Array<{ type: 'separator'; label: string } | { type: 'message'; msg: ChatMessage; showAvatar: boolean }> = [];
    let lastDate = '';
    let lastSenderId = -1;
    for (const msg of msgs) {
      const dateLabel = formatDate(msg.created_at);
      if (dateLabel !== lastDate) {
        result.push({ type: 'separator', label: dateLabel });
        lastDate = dateLabel;
        lastSenderId = -1;
      }
      result.push({ type: 'message', msg, showAvatar: msg.sender_id !== lastSenderId });
      lastSenderId = msg.sender_id;
    }
    return result;
  };

  const filteredConvs = conversations.filter((c) =>
    c.other_user.full_name.toLowerCase().includes(search.toLowerCase())
  );
  const filteredContacts = contacts.filter((c) =>
    c.full_name.toLowerCase().includes(contactSearch.toLowerCase())
  );

  // ═══════════════════════════════════
  // RENDER
  // ═══════════════════════════════════
  return (
    <div className="flex h-[calc(100vh-56px)] bg-[#f2f6fb] overflow-hidden rounded-2xl border border-slate-200/80 shadow-sm">

      {/* ── LEFT SIDEBAR ── */}
      <div className={`${mobileView === 'chat' ? 'hidden lg:flex' : 'flex'} flex-col w-full lg:w-80 xl:w-96 bg-white border-r border-slate-100 shrink-0`}>
        {/* Header */}
        <div className="px-4 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-indigo-600" /> Messages
            </h2>
            <button
              onClick={() => { setShowContacts(!showContacts); setContactSearch(''); }}
              className="p-2 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
              title="New conversation"
            >
              <Users className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-indigo-400 bg-slate-50"
            />
          </div>
        </div>

        {/* Contacts panel */}
        {showContacts && (
          <div className="border-b border-slate-100 p-3 space-y-2 max-h-64 overflow-y-auto">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">New Conversation</p>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
              <input value={contactSearch} onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search contacts…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-indigo-400" />
            </div>
            {filteredContacts.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-2">No contacts available</p>
            )}
            {filteredContacts.map((c) => (
              <button key={c.id} onClick={() => openConversation(c.id)}
                className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-indigo-50 text-left transition-colors">
                <Avatar user={c} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{c.full_name}</p>
                  <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${getRoleColor(c.role)}`}>
                    {getRoleIcon(c.role)} {c.role}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
          {convLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredConvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-6 gap-3">
              <MessageCircle className="w-10 h-10 text-slate-200" />
              <p className="text-xs text-slate-400">No conversations yet. Click the contacts icon to start one.</p>
            </div>
          ) : (
            filteredConvs.map((conv) => (
              <div
                key={conv.conversation_id}
                className="relative"
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({ x: e.clientX, y: e.clientY, convId: conv.conversation_id });
                }}
              >
                <button
                  onClick={() => { setActiveConvId(conv.conversation_id); setMobileView('chat'); }}
                  className={`w-full flex items-start gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors ${activeConvId === conv.conversation_id ? 'bg-indigo-50/70' : ''}`}
                >
                <div className="relative shrink-0">
                  <Avatar user={conv.other_user} />
                  {conv.other_user.is_online && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-white rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-sm font-semibold text-slate-900 truncate">{conv.other_user.full_name}</p>
                    <span className="text-[10px] text-slate-400 shrink-0 ml-1">
                      {conv.last_message ? formatTime(conv.last_message.created_at) : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500 truncate">
                      {conv.last_message
                        ? (conv.last_message.is_mine ? 'You: ' : '') +
                          (conv.last_message.text || conv.last_message.attachment_name || `📎 ${conv.last_message.type}`)
                        : 'No messages yet'}
                    </p>
                    {conv.unread_count > 0 && (
                      <span className="shrink-0 ml-1 w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {conv.unread_count > 9 ? '9+' : conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Global Right-click Context Menu ── */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-white rounded-xl shadow-2xl border border-slate-100 py-1 min-w-[180px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => deleteConversation(contextMenu.convId)}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete Chat
          </button>
        </div>
      )}

      {/* ── RIGHT CHAT WINDOW ── */}
      <div className={`${mobileView === 'list' ? 'hidden lg:flex' : 'flex'} flex-col flex-1 min-w-0`}>
        {!activeConvId ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
            <div className="w-20 h-20 rounded-3xl bg-indigo-50 flex items-center justify-center">
              <MessageCircle className="w-10 h-10 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-700">Select a conversation</h3>
              <p className="text-sm text-slate-400 mt-1">Choose a conversation from the list or start a new one.</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-slate-100 shadow-sm">
              <button onClick={() => setMobileView('list')} className="lg:hidden p-1 text-slate-500">
                <ArrowLeft className="w-5 h-5" />
              </button>
              {activeConv && (
                <>
                  <div className="relative">
                    <Avatar user={activeConv.other_user} />
                    {activeConv.other_user.is_online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 border-2 border-white rounded-full" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-slate-900 text-sm">{activeConv.other_user.full_name}</p>
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${getRoleColor(activeConv.other_user.role)}`}>
                        {getRoleIcon(activeConv.other_user.role)} {activeConv.other_user.role}
                      </span>
                      {activeConv.other_user.is_online
                        ? <span className="text-[10px] text-emerald-500 font-medium">● Online</span>
                        : <span className="text-[10px] text-slate-400">Offline</span>}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 bg-[#f4f7fb]">
              {loading && (
                <div className="flex justify-center py-8">
                  <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              {withDateSeparators(messages).map((item, i) => {
                if (item.type === 'separator') {
                  return (
                    <div key={`sep-${i}`} className="flex items-center gap-3 py-2">
                      <div className="flex-1 h-px bg-slate-200" />
                      <span className="text-[10px] font-semibold text-slate-400 bg-[#f4f7fb] px-2">{item.label}</span>
                      <div className="flex-1 h-px bg-slate-200" />
                    </div>
                  );
                }
                return (
                  <MessageBubble
                    key={item.msg.id}
                    msg={item.msg}
                    onReply={setReplyTo}
                    onDelete={deleteMessage}
                    showAvatar={item.showAvatar}
                  />
                );
              })}
              {typing && (
                <div className="flex items-center gap-2 text-xs text-slate-400 pl-2">
                  <div className="flex gap-0.5">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  {typing.name} is typing…
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="bg-white border-t border-slate-100 px-4 py-3 space-y-2">
              {/* Reply banner */}
              {replyTo && (
                <div className="flex items-center gap-2 bg-indigo-50 rounded-xl px-3 py-2 text-xs">
                  <Reply className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-indigo-700">{replyTo.sender_name}</p>
                    <p className="text-slate-500 truncate">{replyTo.message_text || replyTo.attachment_name || '📎 Attachment'}</p>
                  </div>
                  <button onClick={() => setReplyTo(null)} className="text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>
                </div>
              )}

              {/* Voice preview */}
              {voice.blob && !voice.recording && (
                <div className="flex items-center gap-3 bg-emerald-50 rounded-xl px-3 py-2">
                  <AudioPlayer url={URL.createObjectURL(voice.blob)} />
                  <button onClick={() => voice.setBlob(null)} className="text-slate-400 hover:text-rose-500"><X className="w-4 h-4" /></button>
                  <button onClick={sendVoice} disabled={sending}
                    className="ml-auto px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60">
                    Send
                  </button>
                </div>
              )}

              {/* Recording indicator */}
              {voice.recording && (
                <div className="flex items-center gap-3 bg-rose-50 rounded-xl px-3 py-2">
                  <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse" />
                  <span className="text-xs font-semibold text-rose-600">Recording… {voice.duration}s</span>
                  <button onClick={voice.cancel} className="ml-auto text-slate-400 hover:text-rose-500"><X className="w-4 h-4" /></button>
                  <button onClick={voice.stop}
                    className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600">
                    Stop
                  </button>
                </div>
              )}

              {/* Text input row */}
              {!voice.recording && !voice.blob && (
                <div className="flex items-end gap-2">
                  {/* Attachment */}
                  <button onClick={() => fileInputRef.current?.click()}
                    className="p-2.5 rounded-xl text-slate-500 hover:bg-slate-100 shrink-0" title="Attach file">
                    <Paperclip className="w-4.5 h-4.5" />
                  </button>
                  <input ref={fileInputRef} type="file" className="hidden"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp,.gif"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) sendFile(f); e.target.value = ''; }} />

                  {/* Text input */}
                  <textarea
                    ref={textRef}
                    rows={1}
                    value={text}
                    onChange={(e) => { setText(e.target.value); handleTyping(); }}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message…"
                    className="flex-1 resize-none rounded-2xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15 max-h-28 overflow-y-auto"
                    style={{ minHeight: '44px' }}
                  />

                  {/* Voice or Send */}
                  {text.trim() ? (
                    <button onClick={sendText} disabled={sending}
                      className="p-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 shrink-0">
                      <Send className="w-4.5 h-4.5" />
                    </button>
                  ) : (
                    <button onClick={voice.start}
                      className="p-2.5 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-500 shrink-0" title="Record voice message">
                      <Mic className="w-4.5 h-4.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
