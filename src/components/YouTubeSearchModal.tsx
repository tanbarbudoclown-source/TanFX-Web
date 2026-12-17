import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Search, Wifi, X } from 'lucide-react';

interface YouTubeSearchModalProps {
  onClose: () => void;
}

export const YouTubeSearchModal: React.FC<YouTubeSearchModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const searchTerm = query.trim();
    if (!searchTerm) {
      setError('Escribe el nombre de una canción o artista.');
      inputRef.current?.focus();
      return;
    }

    const searchUrl = new URL('https://www.youtube.com/results');
    searchUrl.searchParams.set('search_query', searchTerm);
    window.open(searchUrl.toString(), '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="youtube-search-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-red-500/30 bg-[#111622] text-slate-100 shadow-2xl"
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/30 bg-red-950/40 text-red-300">
              <Search className="h-5 w-5" />
            </span>
            <div>
              <h2 id="youtube-search-title" className="font-['Chakra_Petch',sans-serif] text-base font-bold tracking-wide text-white sm:text-lg">
                Buscar música en YouTube
              </h2>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                <Wifi className="h-3 w-3 text-cyan-300" />
                Requiere conexión a internet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar búsqueda de YouTube"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-sm leading-relaxed text-slate-300">
            Busca una canción y elige el video directamente en YouTube. La reproducción queda fuera de TAN FX: no pasa por los pads ni los decks y no se descarga ni se guarda en la aplicación.
          </p>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label htmlFor="youtube-search-query" className="block text-xs font-bold uppercase tracking-wide text-slate-300">
              Canción o artista
            </label>
            <input
              ref={inputRef}
              id="youtube-search-query"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (error) setError('');
              }}
              maxLength={120}
              autoComplete="off"
              placeholder="Ej.: música de entrada para payasos"
              className="min-h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-4 text-base text-white placeholder:text-slate-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/20"
            />
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button
              type="submit"
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-red-400/60 bg-red-600 px-4 font-bold text-white shadow-lg transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200"
            >
              <Search className="h-4 w-4" />
              Buscar en YouTube
              <ExternalLink className="h-4 w-4" />
            </button>
          </form>

          <p className="text-xs leading-relaxed text-slate-500">
            YouTube se abrirá en otra pestaña o en su aplicación, según el dispositivo. Cuando regreses, TAN FX seguirá abierto.
          </p>
        </div>
      </section>
    </div>
  );
};
