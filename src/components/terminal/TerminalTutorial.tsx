'use client';

/**
 * @fileOverview Redesigned Feature Spotlight Tutorial for the Terminal.
 * Highlights high-speed execution modules with natural English tooltips.
 * Fixed viewport logic to prevent clipping.
 */

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/app/lib/utils';
import { X } from 'lucide-react';

interface Step {
  title: string;
  description: string;
  selector: string;
}

export default function TerminalTutorial() {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [tooltipPlacement, setTooltipPlacement] = useState<'top' | 'bottom'>('bottom');

  const steps: Step[] = [
    {
      selector: "#tour-market-select",
      title: "Pick Your Market",
      description: "Switch between currency pairs, crypto, and indices quickly using this selector."
    },
    {
      selector: "#tour-chart",
      title: "Real-time Prices",
      description: "Watch the market movement live. You can change the chart style or add helpful indicators."
    },
    {
      selector: "#tour-settings",
      title: "Set Your Trade",
      description: "Choose your amount and direction (Buy or Sell). We calculate your potential profit before you trade."
    },
    {
      selector: "#tour-mode",
      title: "Practice Mode",
      description: "Test your skills with a Demo account before using real money. Switch back anytime."
    }
  ];

  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem('varban_terminal_tutorial_complete');
    if (!hasSeenTutorial) {
      const timer = setTimeout(() => setIsVisible(true), 2000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (isVisible) {
      const updateRect = () => {
        const el = document.querySelector(steps[currentStep].selector);
        if (el) {
          const rect = el.getBoundingClientRect();
          setTargetRect(rect);
          
          // Determine placement based on viewport height
          const tooltipHeight = 220;
          if (rect.bottom + tooltipHeight > window.innerHeight && rect.top > tooltipHeight) {
            setTooltipPlacement('top');
          } else {
            setTooltipPlacement('bottom');
          }
        } else {
          setTargetRect(null);
        }
      };
      
      updateRect();
      window.addEventListener('resize', updateRect);
      window.addEventListener('scroll', updateRect);
      return () => {
        window.removeEventListener('resize', updateRect);
        window.removeEventListener('scroll', updateRect);
      };
    }
  }, [isVisible, currentStep]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem('varban_terminal_tutorial_complete', 'true');
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[1000] pointer-events-none p-3 sm:p-5">
      <div className="absolute inset-0 bg-[#101828]/45 backdrop-blur-[2px] pointer-events-auto" onClick={handleDismiss} />

      {targetRect && (
        <div 
          className="absolute border-2 border-white/50 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)] transition-all duration-300 ease-in-out"
          style={{
            top: targetRect.top - 8,
            left: targetRect.left - 8,
            width: targetRect.width + 16,
            height: targetRect.height + 16
          }}
        />
      )}

      {targetRect && (
        <div 
          className="absolute z-[1100] w-[min(360px,calc(100vw-24px))] pointer-events-auto transition-all duration-300 ease-in-out"
          style={{
            top: tooltipPlacement === 'bottom' 
              ? Math.min(window.innerHeight - 220, targetRect.bottom + 20) 
              : Math.max(20, targetRect.top - 200),
            left: Math.max(16, Math.min(window.innerWidth - 304, targetRect.left + (targetRect.width / 2) - 144))
          }}
        >
          <Card className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_20px_70px_rgba(15,23,42,0.18)] animate-in zoom-in-95 duration-200">
            <div className="h-1.5 w-full bg-[#F3F4F6]">
              <div 
                className="h-full bg-[#0055FF] transition-all duration-300"
                style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
              />
            </div>
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex justify-between items-start">
                <span className="text-[10px] font-bold text-[#0055FF] uppercase tracking-widest">
                  Tool {currentStep + 1} of {steps.length}
                </span>
                <button onClick={handleDismiss} className="text-[#6B7280] hover:text-[#0A0A0A]">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-[#111827]">
                {steps[currentStep].title}
              </h3>
              <p className="text-sm leading-6 text-[#4B5563]">
                {steps[currentStep].description}
              </p>
              <div className="pt-2 flex justify-between items-center">
                <button 
                  onClick={handleDismiss}
                  className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280] hover:text-[#0A0A0A]"
                >
                  Skip
                </button>
                <button 
                  onClick={handleNext}
                  className="min-h-10 rounded-lg bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#273449]"
                >
                  {currentStep === steps.length - 1 ? "Start Trading" : "Next"}
                </button>
              </div>
            </div>
          </Card>
          <div 
            className={cn(
              "absolute w-4 h-4 bg-white rotate-45 -z-10",
              tooltipPlacement === 'top' ? "-bottom-2 left-1/2 -translate-x-1/2" : "-top-2 left-1/2 -translate-x-1/2"
            )}
          />
        </div>
      )}
    </div>
  );
}