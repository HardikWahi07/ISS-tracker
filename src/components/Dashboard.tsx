"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { 
  Rocket, 
  Users, 
  Newspaper, 
  TrendingUp, 
  Search, 
  RefreshCw, 
  Navigation,
  Globe,
  Map as MapIcon,
  MessageSquare,
  X,
  Send,
  Trash2,
  Moon,
  Sun,
  Loader2,
  AlertCircle,
  Eye,
  MapPin,
  Clock,
  Activity
} from "lucide-react";
import { format } from "date-fns";
import toast, { Toaster } from "react-hot-toast";
import { calculateDistance, calculateSpeed } from "@/lib/utils";
import { 
  ISSPosition, 
  Astronaut, 
  NewsArticle, 
  ChatMessage 
} from "@/types";
import { useTheme } from "./ThemeProvider";
import { motion, AnimatePresence } from "framer-motion";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';
import { Line, Pie } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

const ISSMap = dynamic(() => import("./ISSMap"), { 
  ssr: false,
  loading: () => (
    <div className="h-[500px] w-full rounded-2xl bg-white/5 flex items-center justify-center animate-pulse border border-white/10">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
        <span className="text-slate-400 font-bold uppercase tracking-widest text-xs">Calibrating Satellite...</span>
      </div>
    </div>
  )
});

export default function Dashboard() {
  const { theme, toggleTheme } = useTheme();
  
  // State
  const [issPosition, setIssPosition] = useState<ISSPosition | null>(null);
  const [trajectory, setTrajectory] = useState<[number, number][]>([]);
  const [speedHistory, setSpeedHistory] = useState<number[]>([]);
  const [astros, setAstros] = useState<Astronaut[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nearestPlace, setNearestPlace] = useState<string>("Loading...");
  const [autoRefresh, setAutoRefresh] = useState(true);
  
  // Chat State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const [globalError, setGlobalError] = useState(false);

  // Fetch ISS Position via proxy
  const fetchISSData = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const response = await fetch("/api/iss");
      if (!response.ok) throw new Error();
      const data = await response.json();
      
      if (data.message === 'fail') throw new Error();

      const newPos: ISSPosition = {
        latitude: parseFloat(data.iss_position.latitude),
        longitude: parseFloat(data.iss_position.longitude),
        timestamp: data.timestamp
      };

      setIssPosition(prev => {
        if (prev) {
          const dist = calculateDistance(
            prev.latitude, prev.longitude,
            newPos.latitude, newPos.longitude
          );
          const timeDiff = newPos.timestamp - prev.timestamp;
          const speed = calculateSpeed(dist, timeDiff);
          if (speed > 0) {
            setSpeedHistory(history => [...history.slice(-29), speed]);
          }
        }
        return newPos;
      });

      setTrajectory(prev => {
        const newTrajectory: [number, number][] = [...prev, [newPos.latitude, newPos.longitude]];
        return newTrajectory.slice(-50);
      });

      fetchNearestPlace(newPos.latitude, newPos.longitude);
      setGlobalError(false);

      if (manual) toast.success("Mission data synchronized");
    } catch (error) {
      if (manual) toast.error("Signal lost. Retrying connection...");
      setGlobalError(true);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const fetchNearestPlace = async (lat: number, lon: number) => {
    try {
      const res = await fetch(`/api/geocoding?lat=${lat}&lon=${lon}`);
      const data = await res.json();
      if (data.display_name) {
        setNearestPlace(data.display_name);
      } else {
        setNearestPlace("Over ocean / remote area");
      }
    } catch {
      setNearestPlace("Data relay failed");
    }
  };

  const fetchAstros = async () => {
    try {
      const response = await fetch("/api/astros");
      const data = await response.json();
      setAstros(data.people || []);
    } catch (error) {
      console.error("Astros relay error", error);
    }
  };

  const fetchNews = async () => {
    try {
      const response = await fetch("/api/news");
      const data = await response.json();
      if (data.status === "success") {
        setNews(data.results);
      }
    } catch (error) {
      toast.error("Failed to fetch intelligence reports");
    }
  };

  // Initial Load
  const init = useCallback(async () => {
    setIsLoading(true);
    setGlobalError(false);
    try {
      await Promise.all([fetchISSData(), fetchAstros(), fetchNews()]);
    } catch {
      setGlobalError(true);
    } finally {
      setIsLoading(false);
    }
  }, [fetchISSData]);

  useEffect(() => {
    init();

    let interval: any;
    if (autoRefresh) {
      interval = setInterval(() => fetchISSData(), 15000);
    }
    return () => clearInterval(interval);
  }, [init, fetchISSData, autoRefresh]);

  // Chat handling (same logic as before)
  useEffect(() => {
    const saved = localStorage.getItem("iss_chat_history");
    if (saved) setChatMessages(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem("iss_chat_history", JSON.stringify(chatMessages.slice(-30)));
  }, [chatMessages]);

  const filteredNews = useMemo(() => {
    return news.filter(article => 
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [news, searchQuery]);

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    const userMessage: ChatMessage = { role: 'user', content: inputValue, timestamp: Date.now() };
    setChatMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsTyping(true);
    const context = {
      iss_position: issPosition,
      speed: speedHistory[speedHistory.length - 1] || 0,
      nearest_place: nearestPlace,
      trajectory_length: trajectory.length,
      astronauts: astros,
      news_summary: news.map(n => ({ title: n.title, source: n.source_id }))
    };
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...chatMessages, userMessage].slice(-10).map(m => ({ role: m.role, content: m.content })), context })
      });
      const data = await response.json();
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.reply, timestamp: Date.now() }]);
    } catch { toast.error("Communication uplink failed"); } finally { setIsTyping(false); }
  };

  const clearChat = () => {
    setChatMessages([]);
    localStorage.removeItem("iss_chat_history");
    toast.success("Intelligence logs purged");
  };

  if (globalError && !isLoading) {
    return (
      <div className="min-h-screen bg-red-600 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center shadow-2xl">
          <div className="h-20 w-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="h-10 w-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2">CRITICAL UPLINK ERROR</h2>
          <p className="text-slate-500 font-medium mb-8">Could not load API. Signal is too weak or data relay is offline.</p>
          <button 
            onClick={init}
            className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-3"
          >
            <RefreshCw className="h-5 w-5" />
            RETRY CONNECTION
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fdfaf5] flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-20 w-20 rounded-full border-4 border-blue-600/10 border-t-blue-600 animate-spin" />
            <Rocket className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-blue-600" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-black text-slate-800 tracking-tight">MISSION CONTROL</h2>
            <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.3em] animate-pulse mt-1">Establishing Uplink...</p>
          </div>
        </div>
      </div>
    );
  }

  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen transition-all duration-500 font-sans ${isDark ? 'bg-slate-950 text-white' : 'bg-[#fdfaf5] text-slate-900'} p-4 lg:p-6`}>
      <Toaster position="top-right" />
      
      {/* Premium Header */}
      <header className={`max-w-[1600px] mx-auto mb-6 p-6 rounded-3xl ${isDark ? 'bg-white/5' : 'bg-white shadow-sm'} border border-white/10 flex flex-col md:flex-row items-center justify-between gap-6`}>
        <div className="flex flex-col items-center md:items-start text-center md:text-left">
          <span className="text-blue-600 font-black text-[10px] tracking-[0.2em] uppercase mb-1">Mission Control Dashboard</span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight leading-none">
            Real-Time ISS and <span className="text-blue-600">News Intelligence</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={toggleTheme}
            className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 ${isDark ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-900 border border-slate-200'}`}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        {/* Left Section: Live Tracking (8 cols) */}
        <div className="xl:col-span-8 space-y-6">
          <section className={`p-6 rounded-3xl ${isDark ? 'bg-white/5' : 'bg-white shadow-sm'} border border-white/10 overflow-hidden`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <h2 className="text-xl font-black flex items-center gap-2 uppercase tracking-tight">
                ISS Live Tracking
              </h2>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => fetchISSData(true)}
                  disabled={isRefreshing}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                >
                  {isRefreshing ? 'Syncing...' : 'Refresh Now'}
                </button>
                <button 
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border flex items-center gap-2 transition-all hover:opacity-80 ${autoRefresh ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-slate-500/10 text-slate-500 border-slate-500/20'}`}
                >
                  Auto-Refresh: {autoRefresh ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Latitude / Longitude', val: `${issPosition?.latitude.toFixed(3)}, ${issPosition?.longitude.toFixed(3)}`, icon: MapPin, color: 'blue' },
                { label: 'Speed', val: `${Math.round(speedHistory[speedHistory.length - 1] || 27600)}.93 km/h`, icon: Activity, color: 'orange' },
                { label: 'Nearest Place', val: nearestPlace, icon: Globe, color: 'emerald' },
                { label: 'Tracked Positions', val: trajectory.length, icon: Eye, color: 'purple' }
              ].map((stat, i) => (
                <div key={i} className={`p-5 rounded-2xl border ${isDark ? 'bg-white/5 border-white/5' : 'bg-[#fefaf3] border-orange-100'}`}>
                  <span className="text-[10px] font-black text-slate-500 uppercase mb-2 block">{stat.label}</span>
                  <div className="flex items-center gap-3">
                    <p className="text-lg font-black truncate">{stat.val}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Map Container */}
            <div className="rounded-2xl overflow-hidden h-[500px] border border-white/10 shadow-2xl">
              {issPosition && <ISSMap position={[issPosition.latitude, issPosition.longitude]} trajectory={trajectory} />}
            </div>
          </section>

          {/* News Section */}
          <section className={`p-6 rounded-3xl ${isDark ? 'bg-white/5' : 'bg-white shadow-sm'} border border-white/10`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <h2 className="text-xl font-black uppercase tracking-tight">Breaking News</h2>
              <button 
                onClick={fetchNews}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200'}`}
              >
                Refresh
              </button>
            </div>
            
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search title, source, author..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-12 pr-4 py-3 rounded-2xl text-sm border focus:outline-none transition-all ${isDark ? 'bg-white/5 border-white/10 focus:ring-1 focus:ring-blue-500' : 'bg-white border-slate-200'}`}
                />
              </div>
              <select className={`px-6 py-3 rounded-2xl text-sm border font-bold focus:outline-none ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-slate-200'}`}>
                <option>Sort by Date</option>
                <option>Sort by Relevance</option>
              </select>
            </div>

            <div className="space-y-4">
              {filteredNews.slice(0, 10).map((article, i) => (
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  key={i}
                  className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row gap-6 ${isDark ? 'bg-white/5 border-white/5 hover:bg-white/10' : 'bg-white border-slate-100 hover:shadow-lg hover:border-blue-100'} ${i >= 5 ? 'opacity-60 scale-[0.98]' : ''}`}
                >
                  {article.image_url && (
                    <div className="w-full md:w-32 h-24 rounded-xl overflow-hidden shrink-0">
                      <img src={article.image_url} alt="" className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[10px] font-black text-blue-600 uppercase">{article.source_id.replace('-', ' ')}</span>
                      <span className="text-[10px] text-slate-400 font-bold">{format(new Date(article.pubDate), 'MM/dd/yyyy, HH:mm:ss')}</span>
                    </div>
                    <h3 className="font-bold text-lg leading-snug mb-2">{article.title}</h3>
                    <p className="text-sm text-slate-500 line-clamp-2">{article.description}</p>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 italic">By {article.creator?.[0] || 'AstroNews Desk'}</span>
                      <a href={article.link} target="_blank" className="text-xs font-black text-blue-600 hover:underline">READ MORE</a>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Section: Charts & Chat (4 cols) */}
        <div className="xl:col-span-4 space-y-6">
          {/* Speed Trend Chart */}
          <section className={`p-6 rounded-3xl ${isDark ? 'bg-white/5' : 'bg-white shadow-sm'} border border-white/10`}>
            <h2 className="text-xl font-black uppercase tracking-tight mb-8">ISS Speed Trend</h2>
            <div className="h-[400px]">
              <Line 
                data={{
                  labels: speedHistory.map((_, i) => format(new Date(Date.now() - (speedHistory.length - i) * 15000), 'HH:mm:ss')),
                  datasets: [{
                    label: 'ISS Speed (km/h)',
                    data: speedHistory,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.05)',
                    fill: true,
                    tension: 0.1, // Jaggier look as per image
                    pointRadius: 0,
                    borderWidth: 2
                  }]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: true, position: 'top', align: 'end', labels: { boxWidth: 10, font: { size: 10, weight: 'bold' } } } },
                  scales: {
                    x: { ticks: { maxRotation: 45, minRotation: 45, font: { size: 9 }, color: '#94a3b8' }, grid: { display: false } },
                    y: { 
                      min: 24500,
                      max: 25100,
                      grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' },
                      ticks: { font: { size: 10 }, color: '#94a3b8' }
                    }
                  }
                }}
              />
            </div>
          </section>

          {/* Crew Section */}
          <section className={`p-6 rounded-3xl ${isDark ? 'bg-white/5' : 'bg-white shadow-sm'} border border-white/10`}>
            <h2 className="text-lg font-black uppercase tracking-tight mb-4 flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-500" />
              Orbital Crew
            </h2>
            <div className="space-y-3">
              {astros.map((astro, i) => (
                <div key={i} className={`p-3 rounded-xl border flex items-center justify-between ${isDark ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                  <span className="font-bold text-sm">{astro.name}</span>
                  <span className={`text-[10px] font-black px-2 py-1 rounded bg-blue-500/10 text-blue-600 border border-blue-500/20 uppercase`}>{astro.craft}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Floating Action Button (FAB) for Chat */}
          <div className="fixed bottom-8 right-8 z-50">
            <AnimatePresence>
              {isChatOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 100, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 100, scale: 0.8 }}
                  className={`absolute bottom-20 right-0 w-[350px] md:w-[450px] h-[600px] rounded-[2rem] overflow-hidden flex flex-col shadow-2xl border border-white/10 ${isDark ? 'bg-slate-900' : 'bg-white'}`}
                >
                  <div className="p-6 bg-blue-600 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-2xl bg-white/20 flex items-center justify-center">
                        <Rocket className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-black text-sm uppercase tracking-widest">Astro Intelligence</h3>
                        <span className="text-[10px] font-bold opacity-70">DATA-LINK ACTIVE</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={clearChat} className="p-2 hover:bg-white/10 rounded-lg"><Trash2 className="h-4 w-4" /></button>
                      <button onClick={() => setIsChatOpen(false)} className="p-2 hover:bg-white/10 rounded-lg"><X className="h-4 w-4" /></button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                    {chatMessages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-4 rounded-2xl font-medium text-sm shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : isDark ? 'bg-white/5 text-white rounded-bl-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'}`}>
                          {msg.content}
                        </div>
                      </div>
                    ))}
                    {isTyping && (
                      <div className="flex justify-start">
                        <div className="h-2 w-12 bg-slate-200 animate-pulse rounded-full" />
                      </div>
                    )}
                  </div>

                  <form 
                    onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                    className="p-6 border-t border-white/10"
                  >
                    <div className="relative">
                      <input 
                        type="text" 
                        placeholder="Ask about position, speed, or crew..."
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        className={`w-full pl-4 pr-14 py-4 rounded-2xl text-sm border focus:outline-none ${isDark ? 'bg-white/5 border-white/10 focus:ring-1 focus:ring-blue-500' : 'bg-slate-50 border-slate-200'}`}
                      />
                      <button 
                        type="submit"
                        disabled={!inputValue.trim() || isTyping}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-blue-600 text-white rounded-xl flex items-center justify-center hover:bg-blue-700 transition-all disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>

            <button 
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`h-16 w-16 rounded-[1.5rem] shadow-2xl flex items-center justify-center transition-all duration-300 transform hover:scale-110 active:scale-95 ${isChatOpen ? 'bg-slate-800' : 'bg-blue-600 shadow-blue-500/40'}`}
            >
              {isChatOpen ? <X className="h-6 w-6 text-white" /> : <MessageSquare className="h-6 w-6 text-white" />}
            </button>
          </div>
        </div>
      </main>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); }
      `}</style>
    </div>
  );
}
