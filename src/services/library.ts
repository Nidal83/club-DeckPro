import { analyzeYouTubeTempo } from "../bpm/bpmAnalyzer";
import { useDjStore } from "../store/djStore";
import { fetchYouTubeTitles, getYouTubeWatchUrl } from "./youtubeService";

/** Appends videos to the library in playlist order, skipping those already there. Returns how many were added. */
export async function addVideosToLibrary(ids: string[], onProgress?: (done: number, total: number) => void) {
  const queued = new Set(useDjStore.getState().playlist.map((track) => track.videoId));
  const fresh = [...new Set(ids)].filter((id) => !queued.has(id));
  const titles = new Map<string, string>();
  await fetchYouTubeTitles(fresh, (id, title) => {
    titles.set(id, title);
    onProgress?.(titles.size, fresh.length);
  });
  useDjStore.getState().addPlaylistTracks(
    fresh.map((videoId) => {
      const title = titles.get(videoId) ?? `YouTube ${videoId}`;
      return {
        id: crypto.randomUUID(),
        url: getYouTubeWatchUrl(videoId),
        videoId,
        title,
        bpm: analyzeYouTubeTempo(videoId, title).bpm,
        queuedDeck: null,
        createdAt: new Date().toISOString()
      };
    })
  );
  return fresh.length;
}
