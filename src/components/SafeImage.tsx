import { ImageOff } from 'lucide-react';
import { useState } from 'react';

interface SafeImageProps {
  src?: string;
  alt: string;
  caption?: string;
  className?: string;
}

export function SafeImage({ src, alt, caption, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 rounded-lg text-slate-500 p-4 ${className}`}
      >
        <ImageOff className="w-5 h-5 mb-1.5 text-slate-400" aria-hidden="true" />
        <span className="text-xs font-medium text-center">{caption || alt}</span>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full object-cover ${className}`}
      />
      {caption && (
        <div className="px-3 py-1.5 text-xs text-slate-600 bg-white border-t border-slate-200">
          {caption}
        </div>
      )}
    </div>
  );
}
