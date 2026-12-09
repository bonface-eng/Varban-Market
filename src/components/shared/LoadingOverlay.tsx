'use client';

import Image from 'next/image';

interface LoadingOverlayProps {
  message?: string;
  fullScreen?: boolean;
}

export default function LoadingOverlay({ message = "", fullScreen = true }: LoadingOverlayProps) {
  return (
    <div className={`${fullScreen ? 'fixed inset-0 z-[1000]' : 'w-full h-full py-20'} flex flex-col items-center justify-center bg-[#F0F8F2]`}>
      <div className="animate-in fade-in zoom-in-95 duration-700 flex flex-col items-center space-y-12">
        <Image
          src="/assets/logo2.png"
          alt="Varban Markets"
          width={280}
          height={60}
          className="w-auto h-10 md:h-12 object-contain opacity-80"
          priority
        />
        <div className="flex flex-col items-center space-y-4">
          <div className="w-9 h-9 border-[3px] border-[#DDE8DF] border-t-[#35B83A] rounded-full animate-spin"></div>
          {message && (
            <div className="text-center">
              <span className="text-xs font-medium text-[#788596]">
                {message}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
