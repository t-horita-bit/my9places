"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Download, RotateCcw, Share2 } from "lucide-react";
import { CardModal } from "@/components/CardModal";
import { ExportPreview } from "@/components/ExportPreview";
import { PlaceCard } from "@/components/PlaceCard";
import { createEmptyProject } from "@/lib/project";
import {
  MAX_SHARE_URL_LENGTH,
  MY9PLACES_PENDING_SHARE_STORAGE_KEY,
  buildHostedShareUrl,
  buildShareUrl,
  canShareProject,
  decodeShareHash,
  parseShareHashFromLocation,
  projectToSharePayload,
} from "@/lib/share";
import { clearProject, loadProject, saveProject } from "@/lib/storage";
import type { My9PlacesProject, MyPlace } from "@/lib/types";

export type My9PlacesAppProps = {
  mode?: "home" | "hosted-share";
  /** `hosted-share` のとき SSR から渡す */
  serverProject?: My9PlacesProject;
  hostedSlug?: string;
};

export function My9PlacesApp({
  mode = "home",
  serverProject,
  hostedSlug,
}: My9PlacesAppProps) {
  const [project, setProject] = useState<My9PlacesProject>(() =>
    mode === "hosted-share" && serverProject
      ? serverProject
      : createEmptyProject()
  );
  const [shareView, setShareView] = useState(mode === "hosted-share");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [shareModalUrl, setShareModalUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareSubmitting, setShareSubmitting] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const shareReady = useMemo(() => canShareProject(project), [project]);

  useLayoutEffect(() => {
    if (mode === "hosted-share" && serverProject) {
      setProject(serverProject);
      setShareView(true);
      return;
    }

    const fromHash = parseShareHashFromLocation();
    let shareEncoded: string | null = fromHash;
    let fromPendingSession = false;

    if (!shareEncoded) {
      try {
        const pending = sessionStorage.getItem(
          MY9PLACES_PENDING_SHARE_STORAGE_KEY
        );
        if (pending) {
          shareEncoded = pending;
          fromPendingSession = true;
        }
      } catch {
        /* sessionStorage 不可 */
      }
    }

    if (shareEncoded) {
      const imported = decodeShareHash(shareEncoded);
      if (imported) {
        if (fromHash) {
          try {
            sessionStorage.setItem(
              MY9PLACES_PENDING_SHARE_STORAGE_KEY,
              shareEncoded
            );
          } catch {
            /* 容量超過など */
          }
        }
        if (fromPendingSession) {
          try {
            sessionStorage.removeItem(MY9PLACES_PENDING_SHARE_STORAGE_KEY);
          } catch {
            /* */
          }
        }
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
        setProject(imported);
        setShareView(true);
        if (fromHash && !fromPendingSession) {
          queueMicrotask(() => {
            try {
              sessionStorage.removeItem(MY9PLACES_PENDING_SHARE_STORAGE_KEY);
            } catch {
              /* */
            }
          });
        }
        return;
      }
      if (fromPendingSession) {
        try {
          sessionStorage.removeItem(MY9PLACES_PENDING_SHARE_STORAGE_KEY);
        } catch {
          /* */
        }
      }
    }

    try {
      const stored = loadProject();
      if (stored) setProject(stored);
    } catch (e) {
      console.warn("[my9places] localStorage 読み込み失敗:", e);
    }
  }, [mode, serverProject]);

  useEffect(() => {
    if (shareView) return;
    const handle = window.setTimeout(() => {
      saveProject({ ...project, updatedAt: new Date().toISOString() });
    }, 300);
    return () => window.clearTimeout(handle);
  }, [project, shareView]);

  const openPlace = useMemo<MyPlace | null>(() => {
    if (openIndex === null) return null;
    return project.places[openIndex] ?? null;
  }, [project, openIndex]);

  const handleSavePlace = useCallback((next: MyPlace) => {
    setProject((prev) => {
      const places = prev.places.map((p) =>
        p.index === next.index ? next : p
      );
      return { ...prev, places };
    });
    setOpenIndex(null);
  }, []);

  const resetProject = () => {
    if (!confirm("9枚のカードをすべてリセットしますか？")) return;
    clearProject();
    setProject(createEmptyProject());
    setOpenIndex(null);
  };

  const showShareOptions = useCallback((url: string, hint?: string) => {
    setShareModalUrl(url);
    setShareCopied(false);
    if (hint) setShareHint(hint);
  }, []);

  const copyShareUrl = useCallback(async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  }, []);

  const openXPost = useCallback((url: string) => {
    const text = "私を作った9つの場所、選んでみた。 #my9places";
    const xUrl =
      "https://twitter.com/intent/tweet?text=" +
      encodeURIComponent(text) +
      "&url=" +
      encodeURIComponent(url);

    window.open(xUrl, "_blank", "noopener,noreferrer");
  }, []);

  const handleExport = async () => {
    if (!exportRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(exportRef.current, {
        cacheBust: true,
        pixelRatio: 1,
        width: 1080,
        height: 1350,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `my9places-${new Date()
        .toISOString()
        .slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error(err);
      setExportError(
        "画像の書き出しに失敗しました。画像を読み込み直すか、別のブラウザでお試しください。"
      );
    } finally {
      setExporting(false);
    }
  };

  const handleShare = useCallback(async () => {
    if (!canShareProject(project) || shareSubmitting) return;

    setShareHint(null);
    setShareCopied(false);
    setShareModalUrl(null);
    setShareSubmitting(true);

    if (mode === "hosted-share" && hostedSlug) {
      const url = buildHostedShareUrl(hostedSlug);
      showShareOptions(url, "共有方法を選んでください。");
      setShareSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: projectToSharePayload(project),
          sourceKey: project.id,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        slug?: string;
      };

      if (res.status === 503) {
        const url = buildShareUrl(project);
        if (url.length > MAX_SHARE_URL_LENGTH) {
          setShareHint(
            data.error ??
              "データベースが未設定で、ハッシュ共有URLも長すぎます。"
          );
          setShareSubmitting(false);
          return;
        }

        showShareOptions(
          url,
          "DB が未設定のため、従来の共有URL（#以降が長い形式）を作成しました。"
        );
        setShareSubmitting(false);
        return;
      }

      if (!res.ok) {
        setShareHint(data.error ?? "共有の保存に失敗しました。");
        setShareSubmitting(false);
        return;
      }

      const slug = data.slug;
      if (!slug) {
        setShareHint("サーバー応答が不正です。");
        setShareSubmitting(false);
        return;
      }

      const url = buildHostedShareUrl(slug);
      showShareOptions(
        url,
        "共有URLを作成しました。同じ作品を再度「共有URL」すると同じリンクが更新されます。（※アップロード写真は含まれません）"
      );
    } catch (e) {
      console.warn(e);
      try {
        const url = buildShareUrl(project);
        if (url.length <= MAX_SHARE_URL_LENGTH) {
          showShareOptions(
            url,
            "サーバーに届きませんでした。オフライン用の共有URL（ハッシュ）を作成しました。"
          );
        } else {
          setShareHint(
            "ネットワークエラーです。接続を確認するか、しばらく後にお試しください。"
          );
        }
      } catch {
        setShareHint(
          "ネットワークエラーです。接続を確認するか、しばらく後にお試しください。"
        );
      }
    } finally {
      setShareSubmitting(false);
    }
  }, [project, mode, hostedSlug, showShareOptions, shareSubmitting]);

  return (
    <main className="h-dvh max-h-dvh min-h-0 flex flex-col overflow-hidden">
      <header className="hairline-b shrink-0 z-20 bg-ink-950/95 backdrop-blur">
        <div
          className={[
            "mx-auto max-w-5xl px-3 md:px-6 py-2 flex gap-3",
            shareView
              ? "flex-row flex-wrap items-center justify-center sm:justify-end"
              : "items-center justify-between",
          ].join(" ")}
        >
          {!shareView && (
            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-mono text-[11px] tracking-ultra-wide text-ink-100">
                MY9PLACES
              </span>
              <span className="font-serif text-[11px] text-ink-400 truncate">
                あなたを作った9つの場所
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!shareView && (
              <button
                className="btn-ghost"
                onClick={resetProject}
                title="リセット"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                RESET
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void handleShare()}
              disabled={!shareReady || shareSubmitting}
              title={
                shareReady
                  ? shareView
                    ? "同じ内容をシェア"
                    : "共有用URLを作成（DB に保存）"
                  : "9枚すべてに場所名と地図のピン（緯度経度）が入ると使えます"
              }
            >
              <Share2 className="w-3.5 h-3.5" />
              {shareSubmitting ? "作成中…" : shareView ? "シェア" : "共有URL"}
            </button>
            <button
              className="btn-solid"
              onClick={handleExport}
              disabled={exporting}
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? "書き出し中…" : "画像として保存"}
            </button>
          </div>
        </div>
      </header>

      <section className="flex-1 min-h-0 flex flex-col mx-auto w-full max-w-5xl px-3 md:px-6 pt-1.5 pb-2 gap-1">
        <div className="hairline flex-1 min-h-0 flex flex-col p-1.5 sm:p-2 bg-ink-900/40">
          <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-3 gap-1.5 sm:gap-2">
            {project.places.map((place, i) => (
              <PlaceCard
                key={place.id}
                place={place}
                mapsLinkOnClick={shareView}
                onClick={() => setOpenIndex(i)}
              />
            ))}
          </div>
        </div>

        {exportError && (
          <p className="shrink-0 text-xs text-red-500 px-0.5">{exportError}</p>
        )}
        {shareHint && (
          <p className="shrink-0 text-[11px] text-ink-400 leading-snug line-clamp-2 px-0.5">
            {shareHint}
          </p>
        )}

        <p className="shrink-0 text-[9px] text-ink-400 font-mono tracking-ultra-wide text-center leading-tight py-0.5">
          {shareView
            ? "タイルをタップで Google Maps"
            : "タイルをタップで編集 · 自動保存（この端末のみ）"}
        </p>
      </section>

      {!shareView && (
        <CardModal
          open={openIndex !== null}
          place={openPlace}
          onClose={() => setOpenIndex(null)}
          onSave={handleSavePlace}
        />
      )}

      {(shareSubmitting || shareModalUrl) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4">
          <div className="w-full max-w-md hairline bg-ink-950 p-5 shadow-2xl">
            {shareSubmitting && !shareModalUrl ? (
              <div className="py-6 text-center">
                <p className="label-en mb-3">SHARE</p>
                <h2 className="text-lg font-semibold text-ink-50">
                  共有URLを作成中…
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-300">
                  9つの場所を保存しています。少しだけお待ちください。
                </p>
                <div className="mx-auto mt-5 h-8 w-8 animate-spin rounded-full border border-ink-500 border-t-ink-50" />
              </div>
            ) : shareModalUrl ? (
              <>
                <div className="mb-4">
                  <p className="label-en mb-2">SHARE</p>
                  <h2 className="text-lg font-semibold text-ink-50">
                    共有URLを作成しました
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-300">
                    Xで投稿するか、URLをコピーして共有できます。
                  </p>
                </div>

                <div className="mb-4 break-all border border-ink-500/60 bg-ink-900/60 p-3 text-xs leading-relaxed text-ink-200">
                  {shareModalUrl}
                </div>

                <div className="grid gap-3">
                  <button
                    type="button"
                    className="btn-solid w-full"
                    onClick={() => openXPost(shareModalUrl)}
                  >
                    Xで投稿する
                  </button>

                  <button
                    type="button"
                    className="btn-ghost w-full"
                    onClick={() => void copyShareUrl(shareModalUrl)}
                  >
                    {shareCopied ? "コピーしました" : "URLをコピー"}
                  </button>

                  <button
                    type="button"
                    className="w-full px-4 py-2 text-xs tracking-ultra-wide text-ink-300 transition-colors hover:text-ink-50"
                    onClick={() => setShareModalUrl(null)}
                  >
                    閉じる
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      <div
        aria-hidden
        style={{
          position: "fixed",
          left: -99999,
          top: 0,
          pointerEvents: "none",
        }}
      >
        <ExportPreview ref={exportRef} project={project} />
      </div>
    </main>
  );
}