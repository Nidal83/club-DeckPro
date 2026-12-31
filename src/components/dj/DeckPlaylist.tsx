import { useEffect, useState } from "react";
import { ListPlus, SkipBack, SkipForward } from "lucide-react";
import { addVideosToLibrary } from "../../services/library";
import { fetchYouTubeTitles } from "../../services/youtubeService";
import type { DeckId, DeckList } from "../../types/dj";

interface DeckPlaylistProps {
  deckId: DeckId;
  list: DeckList;
  title: string;
  onPlay: (index: number) => void;
}

export function DeckPlaylist({ deckId, list, title, onPlay }: DeckPlaylistProps) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState("");
  const key = list.ids.join();

  useEffect(() => {
    const controller = new AbortController();
    setTitles({});
    setSaved("");
    void fetchYouTubeTitles(key.split(","), (id, name) => setTitles((all) => ({ ...all, [id]: name })), controller.signal);
    return () => controller.abort();
  }, [key]);

  const saveAll = async () => {
    setSaved("Adding");
    const count = await addVideosToLibrary(list.ids);
    setSaved(count ? `Added ${count}` : "In library");
  };

  return (
    <div className="list-row" role="group" aria-label={`Deck ${deckId} playlist`}>
      <button type="button" aria-label={`Previous track deck ${deckId}`} title="Previous track" disabled={list.index === 0} onClick={() => onPlay(list.index - 1)}>
        <SkipBack size={15} />
      </button>
      <strong>{list.index + 1} / {list.ids.length}</strong>
      <button type="button" aria-label={`Next track deck ${deckId}`} title="Next track" disabled={list.index >= list.ids.length - 1} onClick={() => onPlay(list.index + 1)}>
        <SkipForward size={15} />
      </button>
      <select aria-label={`Choose track deck ${deckId}`} value={list.index} onChange={(event) => onPlay(Number(event.target.value))}>
        {list.ids.map((id, index) => (
          <option key={`${id}-${index}`} value={index}>
            {index + 1}. {index === list.index ? title : titles[id] ?? "..."}
          </option>
        ))}
      </select>
      <button type="button" aria-label={`Add deck ${deckId} playlist to library`} title="Add all tracks to the library" onClick={() => void saveAll()} disabled={saved === "Adding"}>
        <ListPlus size={15} /> {saved || "Library"}
      </button>
    </div>
  );
}
