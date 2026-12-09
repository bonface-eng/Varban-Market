'use client';

import React from 'react';
import { CheckCircle2, XCircle, AlertCircle, Info, X, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/app/lib/utils';

export type DialogStatus = 'success' | 'error' | 'warning' | 'info' | 'loading' | null;

interface StatusDialogProps {
  status: DialogStatus;
  title: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export default function StatusDialog({ 
  status, 
  title, 
  message, 
  onClose, 
  actionLabel, 
  onAction 
}: StatusDialogProps) {
  if (!status) return null;

  const icons = {
    success: <CheckCircle2 className="w-10 h-10 text-[#35B83A]" />,
    error: <XCircle className="w-10 h-10 text-[#DC2626]" />,
    warning: <AlertCircle className="w-10 h-10 text-[#F59E0B]" />,
    info: <Info className="w-10 h-10 text-[#35B83A]" />,
    loading: <Loader2 className="w-10 h-10 text-[#35B83A] animate-spin" />
  };

  const borderColors = {
    success: "border-t-[#35B83A]",
    error: "border-t-[#DC2626]",
    warning: "border-t-[#F59E0B]",
    info: "border-t-[#35B83A]",
    loading: "border-t-[#35B83A]"
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-[#172B45]/45 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <Card className={cn(
        "relative w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-[#DDE8DF] border-t-4 bg-white shadow-2xl animate-in zoom-in-95 duration-200 dark:border-[#1E3044] dark:bg-[#101B28]",
        borderColors[status]
      )}>
        {status !== 'loading' && (
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-[#788596] hover:text-[#172B45] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="p-7 text-center space-y-5">
          <div className="flex justify-center">
            {icons[status]}
          </div>
          
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold tracking-tight text-[#172B45]">{title}</h3>
            <p className="text-xs text-[#788596] leading-relaxed px-2">
              {message}
            </p>
          </div>

          <div className="pt-1">
            {onAction && actionLabel ? (
              <button 
                onClick={onAction}
                className="w-full btn-institutional-primary h-10"
              >
                {actionLabel}
              </button>
            ) : status !== 'loading' ? (
              <button 
                onClick={onClose}
                className="w-full btn-institutional-secondary h-10"
              >
                Dismiss
              </button>
            ) : null}
          </div>
        </div>
      </Card>
    </div>
  );
}
