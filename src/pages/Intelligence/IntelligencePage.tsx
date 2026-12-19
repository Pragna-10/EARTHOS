import { Cpu, Send } from 'lucide-react';
import { useState } from 'react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

export function IntelligencePage() {
  const markers = useEarthOSStore((s) => s.markers);
  const stats = useEarthOSStore((s) => s.planetaryStats);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      role: 'assistant',
      text: `EARTHOS Intelligence Console online (DEMO DATA mode). Currently monitoring ${markers.length} geographic nodes, ${stats.monitoredSeismicEvents} seismic events, and ${stats.activeWeatherSystems} weather systems. Ask for a planetary briefing, elevated alerts, or node summary.`,
    },
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const q = trimmed.toLowerCase();

    let replyText = '';
    if (q.includes('alert') || q.includes('elevated') || q.includes('disaster') || q.includes('quake')) {
      const elevated = markers.filter((m) => m.severity === 'elevated' || m.severity === 'critical');
      replyText = `[DEMO DATA] ${elevated.length} elevated nodes active: ${elevated
        .map((m) => `${m.name} (${m.category}, ${m.region})`)
        .join('; ')}.`;
    } else if (q.includes('climate') || q.includes('co2') || q.includes('temp')) {
      replyText = `[DEMO DATA] Global mean surface temperature: ${stats.globalMeanTempC.toFixed(
        2
      )} °C. Atmospheric CO2 baseline: ${stats.co2Ppm.toFixed(1)} ppm.`;
    } else {
      replyText = `[DEMO DATA] Planetary summary: ${stats.activeWeatherSystems} weather systems, ${stats.monitoredSeismicEvents} seismic events, ${stats.activeWildfireClusters} thermal clusters, and ${stats.oceanBuoysOnline} ocean buoys online. Connect an LLM provider in Phase 2 for open-ended reasoning.`;
    }

    const aiMsg: ChatMessage = { id: `a-${Date.now() + 1}`, role: 'assistant', text: replyText };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
  };

  return (
    <div className="earthos-grid-bg flex h-full flex-col p-4 md:p-6">
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col rounded border border-sky-400/20 bg-[#070d19]/90">
        <div className="flex items-center justify-between border-b border-sky-400/15 px-4 py-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-semibold tracking-wider text-white uppercase">
              Earth Intelligence AI
            </span>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-2xl rounded border p-3 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-auto border-cyan-500/35 bg-cyan-500/10 text-cyan-100'
                  : 'border-sky-400/15 bg-[#040811]/85 text-slate-200'
              }`}
            >
              <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                {msg.role === 'user' ? 'OPERATOR' : 'EARTHOS AI'}
              </div>
              {msg.text}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-sky-400/15 p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about elevated alerts, climate baseline, or monitored nodes..."
            className="flex-1 rounded border border-sky-400/20 bg-[#040811] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/50"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 font-mono text-xs text-cyan-200 hover:bg-cyan-500/25"
          >
            <Send className="h-3.5 w-3.5" />
            Query
          </button>
        </form>
      </div>
    </div>
  );
}
