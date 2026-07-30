import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, Clapperboard, FileImage, FileText, Film, GitBranch, ImagePlus, Layers, ListVideo, Menu, Settings, Upload, Users, X } from "lucide-react";
import { studioApi } from "../../shared/api";
import { getCurrentNovel, saveCurrentNovel, useCurrentNovel } from "../../shared/currentNovel";
import type { CurrentNovel } from "../../shared/types";

const navGroups = [
  {
    label: "项目资料",
    items: [
      { to: "/import", label: "小说导入", icon: Upload },
      { to: "/characters", label: "角色管理", icon: Users },
      { to: "/character-images", label: "角色图片", icon: ImagePlus },
      { to: "/relationships", label: "人物关系图", icon: GitBranch },
      { to: "/timeline", label: "事件时间线", icon: BookOpen }
    ]
  },
  {
    label: "剧本制作",
    items: [
      { to: "/scenes", label: "场景拆分板", icon: Layers },
      { to: "/screenplay", label: "剧本生成", icon: Clapperboard },
      { to: "/screenplay-overview", label: "剧本总览", icon: FileText }
    ]
  },
  {
    label: "视听素材",
    items: [
      { to: "/storyboard-image-generation", label: "分镜生图", icon: ImagePlus },
      { to: "/storyboard-images", label: "分镜管理", icon: FileImage },
      { to: "/video-generation", label: "视频生成", icon: Film },
      { to: "/video-management", label: "视频管理", icon: ListVideo }
    ]
  },
  {
    label: "系统",
    items: [{ to: "/settings", label: "系统设置", icon: Settings }]
  }
];

const routeLabels = new Map(navGroups.flatMap((group) => group.items.map((item) => [item.to, item.label])));

export function AppShell() {
  const location = useLocation();
  const currentNovel = useCurrentNovel();
  const currentRoute = routeLabels.get(`/${location.pathname.split("/")[1]}`) ?? "创作工作台";
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileNavOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let lastRefreshKey = "";

    async function refreshStoredAnalysis() {
      const currentNovel = getCurrentNovel();
      if (!currentNovel?.documentId) {
        return;
      }
      const refreshKey = `${currentNovel.documentId}:${currentNovel.analysisStatus ?? "idle"}`;
      if (refreshKey === lastRefreshKey && currentNovel.analysisStatus !== "running") {
        return;
      }
      lastRefreshKey = refreshKey;

      try {
        const documentResult = await getOrRestoreDocument(currentNovel);
        if (cancelled) {
          return;
        }

        const persistedNovel = mergeDocumentResult(currentNovel, documentResult);
        saveCurrentNovel(persistedNovel, { source: "background-sync", preserveLibraryUpdatedAt: true });

        const result = await studioApi.getDocumentAnalysis(currentNovel.documentId);
        if (cancelled) {
          return;
        }

        const updatedNovel = mergeAnalysisResult(persistedNovel, result);
        saveCurrentNovel(updatedNovel, { source: "background-sync", preserveLibraryUpdatedAt: true });

        if (result.status === "running") {
          timer = window.setTimeout(refreshStoredAnalysis, 2000);
        }
      } catch {
        // 后端不可用或内存文档过期时，继续保留浏览器本地快照。
      }
    }

    refreshStoredAnalysis();
    function handleCurrentNovelUpdated(event: Event) {
      const source = event instanceof CustomEvent ? event.detail?.source : undefined;
      if (source === "background-sync") {
        return;
      }
      void refreshStoredAnalysis();
    }

    window.addEventListener("current-novel-updated", handleCurrentNovelUpdated);

    return () => {
      cancelled = true;
      if (timer) {
        window.clearTimeout(timer);
      }
      window.removeEventListener("current-novel-updated", handleCurrentNovelUpdated);
    };
  }, []);

  return (
    <div className="app-shell">
      <aside id="primary-navigation" className={`sidebar${isMobileNavOpen ? " mobile-open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-mark">剧</span>
            <div>
              <strong>小说转剧本</strong>
              <small>改编创作工作台</small>
            </div>
          </div>
          <button className="sidebar-close-button" type="button" aria-label="关闭导航菜单" title="关闭导航菜单" onClick={() => setIsMobileNavOpen(false)}>
            <X size={19} />
          </button>
        </div>
        <nav>
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-label">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} className="nav-link" onClick={() => setIsMobileNavOpen(false)}>
                    <Icon size={17} strokeWidth={1.9} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-project" aria-label="当前项目">
          <span className="sidebar-project-label">当前项目</span>
          <strong title={currentNovel?.filename}>{currentNovel?.filename || "尚未导入小说"}</strong>
          <span>{currentNovel ? `${currentNovel.chapters.length} 章 · ${formatAnalysisStatus(currentNovel.analysisStatus)}` : "从导入小说开始"}</span>
        </div>
      </aside>
      {isMobileNavOpen ? (
        <button className="mobile-nav-backdrop" type="button" aria-label="关闭导航菜单" onClick={() => setIsMobileNavOpen(false)} />
      ) : null}
      <main className="workspace">
        <header className="workspace-topbar">
          <div className="workspace-topbar-leading">
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label="打开导航菜单"
              title="打开导航菜单"
              aria-controls="primary-navigation"
              aria-expanded={isMobileNavOpen}
              onClick={() => setIsMobileNavOpen(true)}
            >
              <Menu size={19} />
            </button>
            <div className="workspace-breadcrumb" aria-label="当前位置">
              <span>创作工作台</span>
              <span aria-hidden="true">/</span>
              <strong>{currentRoute}</strong>
            </div>
          </div>
          <div className="workspace-context">
            <span className={`analysis-badge analysis-${currentNovel?.analysisStatus ?? "idle"}`}>
              <span className="analysis-dot" aria-hidden="true" />
              {formatAnalysisStatus(currentNovel?.analysisStatus)}
            </span>
            <Link className="topbar-action" to="/import">
              <Upload size={15} />
              导入小说
            </Link>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}

function formatAnalysisStatus(status: CurrentNovel["analysisStatus"] | undefined) {
  switch (status) {
    case "running":
      return "分析中";
    case "completed":
      return "已完成分析";
    case "failed":
      return "分析失败";
    default:
      return status === "idle" ? "待分析" : "未导入";
  }
}
async function getOrRestoreDocument(currentNovel: CurrentNovel) {
  try {
    return await studioApi.getDocument(currentNovel.documentId ?? "");
  } catch (error) {
    if (!canRestoreDocument(currentNovel)) {
      throw error;
    }
    return studioApi.restoreDocument(currentNovel);
  }
}

function canRestoreDocument(currentNovel: CurrentNovel): boolean {
  return Boolean(currentNovel.documentId && currentNovel.filename && currentNovel.sourceText && currentNovel.chapters.length > 0);
}

function mergeAnalysisResult(
  currentNovel: CurrentNovel,
  result: Awaited<ReturnType<typeof studioApi.getDocumentAnalysis>>
): CurrentNovel {
  const updatedNovel: CurrentNovel = {
    ...currentNovel,
    documentId: result.documentId,
    analysisStatus: result.status,
    message: result.message || currentNovel.message
  };

  if (result.status !== "completed") {
    return updatedNovel;
  }

  return {
    ...updatedNovel,
    characters: result.characters,
    locations: result.locations,
    environments: result.environments,
    shotPlans: result.shotPlans,
    timeMarkers: result.timeMarkers,
    events: result.events,
    relationships: result.relationships,
    conflicts: result.conflicts,
    dialogues: result.dialogues,
    actions: result.actions,
    motivations: result.motivations,
    causalLinks: result.causalLinks,
    scenes: result.scenes,
    narrativeBlocks: result.narrativeBlocks,
    subScenes: result.subScenes,
    emptyChapterIds: result.emptyChapterIds
  };
}

function mergeDocumentResult(
  currentNovel: CurrentNovel,
  result: Awaited<ReturnType<typeof studioApi.getDocument>>
): CurrentNovel {
  return {
    ...currentNovel,
    documentId: result.documentId,
    filename: result.filename,
    message: result.message || currentNovel.message,
    sourceText: result.sourceText,
    chapters: result.chapters,
    characters: result.characters,
    locations: result.locations,
    environments: result.environments,
    shotPlans: result.shotPlans,
    timeMarkers: result.timeMarkers,
    events: result.events,
    relationships: result.relationships,
    conflicts: result.conflicts,
    dialogues: result.dialogues,
    actions: result.actions,
    motivations: result.motivations,
    causalLinks: result.causalLinks,
    scenes: result.scenes,
    narrativeBlocks: result.narrativeBlocks,
    subScenes: result.subScenes
  };
}
