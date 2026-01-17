import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

type Card = {
  id: string;
  title: string;
  duration: number; 
  chip?: string; 
  resetText?: string;
  completed?: boolean; 
};


export default function StackedLoader() {
  const SPEED_FACTOR = 0.35; 
  const COMPLETE_DELAY = 100; 
  const REMOVAL_ANIM = 100; 
  const NAV_DELAY = 320; 

  const [cards, setCards] = useState<Card[]>([
    { id: 'c1', title: 'Incident Tools', duration: 3500 },
    { id: 'c2', title: 'Monitoring Tools', duration: 3800, chip: '81.9%' },
    { id: 'c3', title: 'Cloud Services', duration: 3000, chip: '81.9%' },
  ].map(c => ({ ...c, duration: Math.max(150, Math.floor(c.duration * SPEED_FACTOR)) })));

  const navigate = useNavigate();
  const [topProgress, setTopProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const activeRef = useRef<boolean>(false);
  const completingRef = useRef(false);
  const lastPctRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; };
  }, []);

  useEffect(() => {
    const topIndex = cards.findIndex(c => !c.completed);
    if (topIndex === -1) {
     
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      navTimerRef.current = window.setTimeout(() => {
        navigate('/authentication');
      }, NAV_DELAY);
      return; 
    }

    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }

    setTopProgress(0);
    lastPctRef.current = null;
    startRef.current = null;

    const top = cards[topIndex];
    const duration = Math.max(80, top.duration);

    function step(ts: number) {
      if (!startRef.current) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const t = Math.min(1, elapsed / duration);
      const pct = Math.floor(t * 100);

    
      if (lastPctRef.current !== pct) {
        lastPctRef.current = pct;
        setTopProgress(pct);
      }

      if (t < 1 && activeRef.current) {
        rafRef.current = requestAnimationFrame(step);
      } else {

        if (lastPctRef.current !== 100) setTopProgress(100);

        setTimeout(() => {
          completingRef.current = true;

          setCards(prev => {
            const arr = [...prev];
            const [card] = arr.splice(topIndex, 1);
            const completedCard = { ...card, completed: true };
            return [...arr, completedCard];
          });

          setTimeout(() => {
            completingRef.current = false;
          }, REMOVAL_ANIM);
        }, COMPLETE_DELAY);
      }
    }

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };

  }, [cards, navigate]);

  useEffect(() => {
    return () => { 
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0f0818] flex items-start py-10">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="rounded-xl bg-gradient-to-b from-[#261844] to-[#120a18] p-5 shadow-[0_20px_40px_rgba(0,0,0,0.7)] ">

          <div className="flex flex-col gap-4 min-h-[14rem]">
            {(() => {
              const activeIndex = cards.findIndex(c => !c.completed);
              return cards.map((card, idx) => {
                const isTop = idx === activeIndex;

                let fillWidth = '0%';
                if (card.completed) fillWidth = '100%';
                else if (isTop) fillWidth = `${topProgress}%`;
                else if (card.chip) {
                  const parsed = parseFloat(card.chip.replace('%', '')) || 0;
                  fillWidth = `${Math.min(100, Math.max(0, parsed))}%`;
                }

                const chipText = card.completed ? '100%' : (isTop ? `${topProgress}%` : (card.chip ?? card.resetText ?? '0%'));

                const completing = isTop && completingRef.current;
                const baseClasses = 'flex items-center gap-4 p-4 rounded-lg transition-all duration-300';
                const inactiveVisual = 'opacity-70 translate-y-1 scale-[0.98] px-4';
                const activeVisual = 'scale-[1.03] -mx-1 px-5 border border-[#4a3750]';

                return (
                  <div
                    key={card.id}
                    className={
                      `${baseClasses} ` +
                      (isTop ? `bg-[#261844] shadow-[0_10px_30px_rgba(25,12,30,0.6)] ${activeVisual}` : `bg-[#1b121d]/80 shadow-inner ${inactiveVisual}`) +
                      ` ${completing ? '-translate-y-6 opacity-0 scale-95' : ''}`
                    }
                    style={{ backdropFilter: 'saturate(120%) blur(6px)' }}
                  >
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-[#e6e6ee] truncate">{card.title}</h4>

                      <div className="mt-2 h-2 rounded-full overflow-hidden" style={{ background: isTop ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: fillWidth,
                            background: card.completed
                              ? 'linear-gradient(90deg,#16a34a44,#16a34a33)'
                              : isTop
                                ? 'linear-gradient(90deg, rgba(255,255,255,0.9), rgba(125,211,252,0.18))'
                                : 'linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.06))',
                            boxShadow: isTop ? '0 6px 18px rgba(0,0,0,0.45) inset' : 'none'
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex-shrink-0">
                      <div
                        className="min-w-[56px] text-center px-3 py-1 rounded-full text-xs font-medium"
                        style={{
                          background: card.completed ? 'rgba(10,50,20,0.6)' : 'rgba(20,16,24,0.6)',
                          color: card.completed ? '#c6f6d5' : '#cfeffd'
                        }}
                      >
                        {chipText}
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>

          <div className="mt-8 text-slate-200">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-white">Trailblazing your dashboard...</h3>
              <span className="text-sm">🔒</span>
            </div>
            <p className="mt-1 text-sm text-[#cbd7f0]">We're securely connecting your tools and setting up your incident assistant.</p>
          </div>

        </div>
      </div>
    </div>
  );
}
