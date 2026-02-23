import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, query, onSnapshot, 
  doc, updateDoc, signInAnonymously, getAuth, onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/firestore';
import { 
  Book, MessageSquare, Users, Wand2, ChevronRight, 
  ArrowLeft, Send, Plus, UserCircle, Clock, Sparkles, LogOut 
} from 'lucide-react';

// --- Конфигурация Firebase ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'hl-forum-default';

const HOUSES = {
  Gryffindor: { name: 'Гриффиндор', color: 'text-red-500', border: 'border-red-800', bg: 'bg-red-900/20' },
  Slytherin: { name: 'Слизерин', color: 'text-emerald-500', border: 'border-emerald-800', bg: 'bg-emerald-900/20' },
  Ravenclaw: { name: 'Когтевран', color: 'text-blue-500', border: 'border-blue-800', bg: 'bg-blue-900/20' },
  Hufflepuff: { name: 'Пуффендуй', color: 'text-amber-500', border: 'border-amber-800', bg: 'bg-amber-900/20' },
};

const CATEGORIES = [
  { id: 'general', title: 'Большой зал', description: 'Общие вопросы и новости Хогвартса.', icon: Users },
  { id: 'houses', title: 'Гостиные факультетов', description: 'Общение внутри факультетов.', icon: Wand2 },
  { id: 'guides', title: 'Выручай-комната', description: 'Гайды, карты и секреты.', icon: Book },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [localProfile, setLocalProfile] = useState(() => JSON.parse(localStorage.getItem('hl_profile')) || null);
  const [threads, setThreads] = useState([]);
  const [posts, setPosts] = useState([]);
  const [view, setView] = useState({ type: 'home' });
  const [loading, setLoading] = useState(true);

  // 1. Аутентификация
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Загрузка данных (Real-time)
  useEffect(() => {
    if (!user) return;

    const threadsRef = collection(db, 'artifacts', appId, 'public', 'data', 'threads');
    const postsRef = collection(db, 'artifacts', appId, 'public', 'data', 'posts');

    const unsubThreads = onSnapshot(threadsRef, (snap) => {
      setThreads(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error("Threads sub error", err));

    const unsubPosts = onSnapshot(postsRef, (snap) => {
      setPosts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error("Posts sub error", err));

    return () => { unsubThreads(); unsubPosts(); };
  }, [user]);

  // --- Функции ---
  const handleRegister = (e) => {
    e.preventDefault();
    const profile = { 
      name: e.target.username.value, 
      house: e.target.house.value,
      uid: user.uid 
    };
    setLocalProfile(profile);
    localStorage.setItem('hl_profile', JSON.stringify(profile));
  };

  const createThread = async (categoryId, title, content) => {
    if (!localProfile) return;
    const threadData = {
      categoryId,
      title,
      author: localProfile.name,
      house: localProfile.house,
      authorId: user.uid,
      createdAt: new Date().toISOString(),
      views: 0
    };

    const threadDoc = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'threads'), threadData);
    
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'posts'), {
      threadId: threadDoc.id,
      author: localProfile.name,
      house: localProfile.house,
      authorId: user.uid,
      content,
      createdAt: new Date().toISOString()
    });

    setView({ type: 'thread', threadId: threadDoc.id });
  };

  const createReply = async (threadId, content) => {
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'posts'), {
      threadId,
      author: localProfile.name,
      house: localProfile.house,
      authorId: user.uid,
      content,
      createdAt: new Date().toISOString()
    });
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-amber-500 italic">Загрузка магии...</div>;

  if (!localProfile) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form onSubmit={handleRegister} className="bg-slate-900 border border-amber-900/50 p-8 rounded-lg max-w-md w-full shadow-2xl space-y-6">
          <div className="text-center">
            <Wand2 className="w-12 h-12 text-amber-500 mx-auto mb-2" />
            <h1 className="text-2xl font-serif text-amber-500 uppercase tracking-widest">Вход в замок</h1>
          </div>
          <input name="username" required placeholder="Имя волшебника" className="w-full bg-slate-800 border border-slate-700 p-3 rounded text-amber-100 outline-none focus:border-amber-500" />
          <select name="house" className="w-full bg-slate-800 border border-slate-700 p-3 rounded text-amber-100 outline-none">
            {Object.entries(HOUSES).map(([id, h]) => <option key={id} value={id}>{h.name}</option>)}
          </select>
          <button className="w-full bg-amber-600 hover:bg-amber-500 text-slate-900 font-bold py-3 rounded shadow-lg transition-transform active:scale-95">Начать приключение</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="bg-slate-900 border-b border-amber-900/30 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div onClick={() => setView({type: 'home'})} className="flex items-center gap-2 cursor-pointer group">
            <Sparkles className="text-amber-500 group-hover:rotate-12 transition-transform" />
            <span className="font-serif font-bold text-lg text-amber-500 tracking-tight">HOGWARTS LIVE</span>
          </div>
          <div className="flex items-center gap-4">
            <div className={`hidden sm:block px-3 py-1 rounded border text-xs font-bold ${HOUSES[localProfile.house].border} ${HOUSES[localProfile.house].bg} ${HOUSES[localProfile.house].color}`}>
              {localProfile.name}
            </div>
            <button onClick={() => {localStorage.clear(); setLocalProfile(null);}} className="text-slate-500 hover:text-red-400">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {view.type === 'home' && (
          <div className="grid gap-4">
            {CATEGORIES.map(cat => (
              <div key={cat.id} onClick={() => setView({type: 'category', categoryId: cat.id})} className="bg-slate-900/50 border border-slate-800 p-6 rounded-lg hover:border-amber-500/50 cursor-pointer transition-all flex items-center gap-4 group">
                <div className="p-3 bg-slate-800 rounded-full group-hover:bg-amber-950 transition-colors">
                  <cat.icon className="text-amber-500 w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-serif text-slate-100">{cat.title}</h2>
                  <p className="text-slate-500 text-sm">{cat.description}</p>
                </div>
                <ChevronRight className="ml-auto text-slate-700" />
              </div>
            ))}
          </div>
        )}

        {view.type === 'category' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-6">
              <button onClick={() => setView({type: 'home'})} className="flex items-center gap-2 text-slate-400 hover:text-amber-500">
                <ArrowLeft className="w-4 h-4"/> Назад
              </button>
              <button onClick={() => setView({type: 'new_thread', categoryId: view.categoryId})} className="bg-amber-600 px-4 py-2 rounded text-slate-900 font-bold text-sm shadow-lg">Новая тема</button>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-800">
              {threads.filter(t => t.categoryId === view.categoryId).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(t => (
                <div key={t.id} onClick={() => setView({type: 'thread', threadId: t.id})} className="p-4 hover:bg-slate-800/50 cursor-pointer flex justify-between items-center group">
                  <div>
                    <h3 className="text-slate-200 font-medium group-hover:text-amber-400 transition-colors">{t.title}</h3>
                    <div className="flex gap-3 text-[10px] mt-1 uppercase tracking-wider">
                      <span className={HOUSES[t.house]?.color || 'text-amber-500'}>{t.author}</span>
                      <span className="text-slate-600 italic">{new Date(t.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <MessageSquare className="w-4 h-4 text-slate-700" />
                </div>
              ))}
            </div>
          </div>
        )}

        {view.type === 'new_thread' && (
          <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 p-8 rounded-lg shadow-2xl">
            <h2 className="text-2xl font-serif text-amber-500 mb-6">Создать свиток</h2>
            <form onSubmit={(e) => { e.preventDefault(); createThread(view.categoryId, e.target.title.value, e.target.content.value); }} className="space-y-4">
              <input name="title" required placeholder="Заголовок темы" className="w-full bg-slate-950 border border-slate-800 p-3 rounded text-slate-200 outline-none focus:border-amber-500" />
              <textarea name="content" required placeholder="Текст послания..." className="w-full bg-slate-950 border border-slate-800 p-3 rounded h-40 text-slate-200 outline-none focus:border-amber-500 resize-none" />
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setView({type: 'category', categoryId: view.categoryId})} className="flex-1 bg-slate-800 py-3 rounded hover:bg-slate-700 transition-colors">Отмена</button>
                <button className="flex-1 bg-amber-600 text-slate-900 font-bold py-3 rounded hover:bg-amber-500 transition-colors">Отправить сову</button>
              </div>
            </form>
          </div>
        )}

        {view.type === 'thread' && (
          <div className="space-y-6">
             <button onClick={() => setView({type: 'category', categoryId: threads.find(t => t.id === view.threadId)?.categoryId})} className="flex items-center gap-2 text-slate-400 hover:text-amber-500">
                <ArrowLeft className="w-4 h-4"/> К списку тем
              </button>
              <h1 className="text-3xl font-serif text-slate-100">{threads.find(t => t.id === view.threadId)?.title}</h1>
              
              <div className="space-y-4">
                {posts.filter(p => p.threadId === view.threadId).sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt)).map((post, idx) => (
                  <div key={post.id} className="bg-slate-900 border border-slate-800 rounded flex flex-col md:flex-row shadow-lg overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className={`md:w-40 p-4 border-b md:border-b-0 md:border-r border-slate-800 ${HOUSES[post.house]?.bg || ''} flex flex-col items-center`}>
                      <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mb-2 border border-amber-900/20 shadow-inner">
                        <UserCircle className={HOUSES[post.house]?.color || 'text-slate-400'} />
                      </div>
                      <span className={`text-sm font-bold truncate w-full text-center ${HOUSES[post.house]?.color || 'text-slate-300'}`}>{post.author}</span>
                      <span className="text-[9px] text-slate-500 uppercase mt-1 tracking-widest">{HOUSES[post.house]?.name || 'Ученик'}</span>
                    </div>
                    <div className="p-6 flex-1 text-slate-300 leading-relaxed whitespace-pre-wrap relative">
                      {post.content}
                      <div className="mt-8 pt-2 border-t border-slate-800/50 text-[9px] text-slate-600 flex justify-between items-center italic">
                        <span># {idx + 1}</span>
                        <span>{new Date(post.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-10 bg-slate-900 p-6 rounded-lg border border-amber-900/20 shadow-xl">
                <h4 className="text-amber-500 font-serif mb-4 flex items-center gap-2"><Send className="w-4 h-4"/> Написать ответ</h4>
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if(!e.target.reply.value.trim()) return;
                  createReply(view.threadId, e.target.reply.value);
                  e.target.reset();
                }}>
                  <textarea name="reply" required className="w-full bg-slate-950 border border-slate-800 p-4 rounded h-32 outline-none focus:border-amber-600 text-slate-200 resize-none transition-all" placeholder="Ваше сообщение..." />
                  <div className="flex justify-end mt-4">
                    <button className="bg-amber-600 hover:bg-amber-500 text-slate-900 font-bold px-10 py-2 rounded transition-all shadow-lg active:scale-95">Ответить</button>
                  </div>
                </form>
              </div>
          </div>
        )}
      </main>
    </div>
  );
}
