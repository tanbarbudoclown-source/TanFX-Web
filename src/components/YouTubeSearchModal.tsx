import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, Search, Wifi, X, Youtube } from 'lucide-react';

interface YouTubeSearchModalProps {
  onClose: () => void;
}

interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
}

interface YouTubeApiItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: {
      default?: { url?: string };
      medium?: { url?: string };
      high?: { url?: string };
    };
  };
}

interface YouTubeApiResponse {
  items?: YouTubeApiItem[];
  error?: {
    message?: string;
    errors?: Array<{ reason?: string }>;
  };
}

const YOUTUBE_API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY?.trim() ?? '';

export const YouTubeSearchModal: React.FC<YouTubeSearchModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideo | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const playerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (selectedVideo) {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedVideo]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const searchTerm = query.trim();

    if (!searchTerm) {
      setError('Escribe el nombre de una canción o artista.');
      inputRef.current?.focus();
      return;
    }

    if (!YOUTUBE_API_KEY) {
      setError('El buscador todavía necesita la clave de YouTube Data API para activarse.');
      return;
    }

    setError('');
    setVideos([]);
    setSelectedVideo(null);
    setIsLoading(true);

    try {
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        q: searchTerm,
        maxResults: '10',
        videoEmbeddable: 'true',
        safeSearch: 'moderate',
        regionCode: 'AR',
        relevanceLanguage: 'es',
        key: YOUTUBE_API_KEY,
      });

      const response = await fetch(`https://youtube.googleapis.com/youtube/v3/search?${params.toString()}`);
      const data = (await response.json()) as YouTubeApiResponse;

      if (!response.ok) {
        const reason = data.error?.errors?.[0]?.reason;
        if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
          throw new Error('Se alcanzó el límite diario de búsquedas de YouTube. Intenta nuevamente mañana.');
        }
        if (reason === 'keyInvalid' || reason === 'accessNotConfigured') {
          throw new Error('La clave de YouTube no está activa o la API no está habilitada en Google Cloud.');
        }
        throw new Error(data.error?.message || 'No se pudo realizar la búsqueda. Intenta nuevamente.');
      }

      const foundVideos = (data.items ?? []).flatMap((item): YouTubeVideo[] => {
        const videoId = item.id?.videoId;
        const snippet = item.snippet;
        const thumbnail = snippet?.thumbnails?.medium?.url
          ?? snippet?.thumbnails?.default?.url;

        if (!videoId || !snippet?.title || !thumbnail) return [];

        return [{
          id: videoId,
          title: snippet.title,
          channel: snippet.channelTitle || 'Canal de YouTube',
          thumbnail,
        }];
      });

      setVideos(foundVideos);
      if (foundVideos.length === 0) {
        setError('No encontramos resultados que se puedan reproducir dentro de TAN FX.');
      }
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Ocurrió un error al buscar en YouTube.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="youtube-search-title"
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-red-500/30 bg-[#111622] text-slate-100 shadow-2xl"
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/30 bg-red-950/40 text-red-300">
              <Youtube className="h-5 w-5" />
            </span>
            <div>
              <h2 id="youtube-search-title" className="font-['Chakra_Petch',sans-serif] text-base font-bold tracking-wide text-white sm:text-lg">
                Buscar y reproducir en YouTube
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

        <div className="min-h-0 space-y-4 overflow-y-auto p-3 sm:space-y-5 sm:p-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)]">
            <div className="space-y-4">
              <form onSubmit={handleSubmit} className="space-y-2">
                <label htmlFor="youtube-search-query" className="block text-xs font-bold uppercase tracking-wide text-slate-300">
                  Canción o artista
                </label>
                <div className="flex gap-2">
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
                    className="min-h-12 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-base text-white placeholder:text-slate-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/20 sm:px-4"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg border border-red-400/60 bg-red-600 px-3 font-bold text-white shadow-lg transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 sm:px-4"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    <span className="hidden sm:inline">{isLoading ? 'Buscando' : 'Buscar'}</span>
                  </button>
                </div>
              </form>

              {error && (
                <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">Resultados de YouTube</h3>
                  {videos.length > 0 && <span className="text-xs text-slate-500">{videos.length} videos</span>}
                </div>
                {videos.length > 0 ? (
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {videos.map((video) => (
                      <button
                        key={video.id}
                        type="button"
                        onClick={() => setSelectedVideo(video)}
                        aria-pressed={selectedVideo?.id === video.id}
                        className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 ${
                          selectedVideo?.id === video.id
                            ? 'border-red-400/70 bg-red-950/35'
                            : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                        }`}
                      >
                        <img
                          src={video.thumbnail}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-16 w-28 shrink-0 rounded-lg bg-black object-cover sm:h-[4.5rem] sm:w-32"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block text-sm font-semibold leading-snug text-white">{video.title}</span>
                          <span className="mt-1 block truncate text-xs text-slate-400">{video.channel}</span>
                        </span>
                        <span className="shrink-0 text-red-300" aria-hidden="true"><Youtube className="h-5 w-5" /></span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-4 text-sm text-slate-500">
                    Escribe una canción o artista y los resultados aparecerán aquí.
                  </p>
                )}
              </div>
            </div>

            <section ref={playerRef} aria-label="Reproductor de YouTube" className="min-w-0 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">
                {selectedVideo ? 'Reproduciendo dentro de TAN FX' : 'Reproductor'}
              </h3>
              {selectedVideo ? (
                <>
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-black">
                    <iframe
                      title={`Reproductor de YouTube: ${selectedVideo.title}`}
                      src={`https://www.youtube.com/embed/${encodeURIComponent(selectedVideo.id)}?playsinline=1&rel=0`}
                      className="aspect-video min-h-[200px] w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold text-white">{selectedVideo.title}</p>
                  <p className="text-xs text-slate-400">{selectedVideo.channel} · Reproductor oficial de YouTube</p>
                  <a
                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(selectedVideo.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 underline-offset-2 hover:underline"
                  >
                    Abrir este video en YouTube
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </>
              ) : (
                <div className="flex min-h-[200px] aspect-video items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-5 text-center text-sm text-slate-500">
                  Elige un resultado para cargar el reproductor oficial de YouTube aquí.
                </div>
              )}
            </section>
          </div>

          <p className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-400">
            La búsqueda envía tu consulta a YouTube. TAN FX no descarga ni guarda videos o búsquedas. El reproductor y sus controles de YouTube permanecen visibles; el audio no pasa por los pads ni los decks.
            {' '}<a href={`${import.meta.env.BASE_URL}privacy-policy.html`} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline-offset-2 hover:underline">Aviso de privacidad</a>
            {' '}·{' '}<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline-offset-2 hover:underline">Términos de YouTube</a>
          </p>
        </div>
      </section>
    </div>
  );
};
