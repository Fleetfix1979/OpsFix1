import { cn } from "@/lib/utils";

type ParsedVideo = { kind: "youtube" | "vimeo" | "file"; src: string };

// Recognizes common video URLs and returns an embeddable source. Returns null
// for anything that is not a playable video so callers can fall back to a link.
export function parseVideoUrl(url: string): ParsedVideo | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = u.searchParams.get("v");
    if (id) return { kind: "youtube", src: `https://www.youtube.com/embed/${id}` };
    const m = u.pathname.match(/\/(embed|shorts|v)\/([\w-]+)/);
    if (m) return { kind: "youtube", src: `https://www.youtube.com/embed/${m[2]}` };
  }
  if (host === "youtu.be") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    if (id) return { kind: "youtube", src: `https://www.youtube.com/embed/${id}` };
  }
  if (host === "vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    if (id && /^\d+$/.test(id)) {
      return { kind: "vimeo", src: `https://player.vimeo.com/video/${id}` };
    }
  }
  if (host === "player.vimeo.com") {
    return { kind: "vimeo", src: u.toString() };
  }
  if (/\.(mp4|webm|ogg|ogv|mov)$/i.test(u.pathname)) {
    return { kind: "file", src: u.toString() };
  }
  return null;
}

export function isVideoUrl(url: string): boolean {
  return parseVideoUrl(url) !== null;
}

// Renders a playable video for known providers (YouTube, Vimeo) and direct
// video files. Uses span-based wrappers so it is valid inside markdown
// paragraphs. Falls back to a plain link when the URL is not a video.
export function VideoEmbed({
  url,
  title,
  className,
}: {
  url: string;
  title?: string;
  className?: string;
}) {
  const video = parseVideoUrl(url);

  if (!video) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline"
      >
        {title ?? url}
      </a>
    );
  }

  if (video.kind === "file") {
    return (
      <span
        className={cn(
          "my-4 block overflow-hidden rounded-xl border bg-black",
          className,
        )}
      >
        <video
          src={video.src}
          controls
          className="aspect-video w-full"
          preload="metadata"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "my-4 block overflow-hidden rounded-xl border bg-black",
        className,
      )}
    >
      <span className="relative block aspect-video w-full">
        <iframe
          src={video.src}
          title={title ?? "Video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </span>
    </span>
  );
}
