import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Leaf, Send, FileText, CloudSun } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { apiFetch } from '../lib/api.js';

const QUICK_PROMPTS = [
  'Summarize active faults vs weather events',
  'Which stations need calibration soon?',
  'Explain Ludhiana neighbor consensus'
];

export default function GeminiCopilot() {
  const { copilotOpen, setCopilotOpen, selectedStationId } = useSkyguardStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! Ask me about station telemetry, regional weather fronts, calibration schedules, or request a shift handover brief.'
    }
  ]);

  const sendMessage = async (text) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!text) setInput('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: q, stationId: selectedStationId })
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.text }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const handleBriefing = async () => {
    if (loading) return;
    setLoading(true);
    setMessages((prev) => [...prev, { role: 'user', text: 'Generate Shift Handover Briefing' }]);
    try {
      const res = await apiFetch('/api/ai/briefing');
      setMessages((prev) => [...prev, { role: 'assistant', text: res.text }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Soothing Leaf Floating Dock Button (Bottom Right) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05, y: -2 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setCopilotOpen(!copilotOpen)}
        aria-label="Toggle Weather Assistant"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl border border-emerald-400/40 transition"
      >
        <Leaf className="w-4 h-4 text-emerald-100" />
        <span className="text-xs font-semibold hidden sm:inline">Weather Assistant</span>
      </motion.button>

      {/* Soothing Soft Pop-Up Menu Docked Above the Leaf Button */}
      <AnimatePresence>
        {copilotOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-20 right-3 left-3 sm:left-auto sm:right-5 z-50 sm:w-[400px] h-[68vh] sm:h-[500px] glass-panel rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-emerald-500/25"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-emerald-500/15 bg-emerald-500/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center">
                  <CloudSun className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-emerald-950 dark:text-white">
                    Weather Assistant
                  </div>
                  <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                    Telemetry & Station Briefing Desk
                  </div>
                </div>
              </div>
              <button
                onClick={() => setCopilotOpen(false)}
                className="p-1.5 rounded-lg text-emerald-800 dark:text-slate-400 hover:text-rose-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick prompts */}
            <div className="px-3 py-2 border-b border-emerald-500/15 flex items-center gap-1.5 overflow-x-auto">
              <button
                onClick={handleBriefing}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-medium whitespace-nowrap hover:bg-emerald-500 transition"
              >
                <FileText className="w-3 h-3" />
                <span>Shift Brief</span>
              </button>
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  onClick={() => sendMessage(qp)}
                  className="px-2.5 py-1 rounded-lg glass-card text-[10px] text-emerald-900 dark:text-slate-300 whitespace-nowrap hover:border-emerald-500/40"
                >
                  {qp}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              {messages.map((m, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`p-3 rounded-xl whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-8 bg-emerald-600 text-white'
                      : 'mr-4 glass-card text-emerald-950 dark:text-slate-200'
                  }`}
                >
                  {m.text}
                </motion.div>
              ))}
              {loading && (
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 animate-pulse px-2">
                  Reviewing station telemetry...
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 border-t border-emerald-500/15 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about stations, weather, or maintenance..."
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-space-950 border border-emerald-500/25 text-xs text-emerald-950 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
