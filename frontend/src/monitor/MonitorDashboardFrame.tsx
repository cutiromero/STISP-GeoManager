import {
  ArrowLeftOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
} from "@ant-design/icons";
import { App, Button } from "antd";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { ProjectMonitorConfig } from "../api/generated/types.gen";
import { currentLocale } from "../i18n";
import {
  MonitorLayerStatusProvider,
  MonitorLayerStatusBar,
} from "./MonitorLayerStatus";
import MonitorSpaceBackground from "./MonitorSpaceBackground";
import { useMonitorActivity } from "./useMonitor";

export interface MonitorFrameState {
  animated: boolean;
  visible: boolean;
}

export default function MonitorDashboardFrame({
  config,
  navigation,
  actions,
  updatedAt,
  sourceLabel,
  status,
  footerNote,
  scene,
  displayOnly = false,
  children,
}: {
  config: ProjectMonitorConfig;
  navigation?: ReactNode;
  actions?: ReactNode;
  updatedAt?: string;
  sourceLabel: ReactNode;
  status: (state: MonitorFrameState) => ReactNode;
  footerNote?: ReactNode;
  scene?: string;
  displayOnly?: boolean;
  children: (state: MonitorFrameState) => ReactNode;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const { visible, reducedMotion, animated } = useMonitorActivity();
  const [now, setNow] = useState(Date.now);
  const [fullscreen, setFullscreen] = useState(false);
  const locale = currentLocale();
  useEffect(() => {
    if (!visible) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [visible]);
  useEffect(() => {
    const update = () =>
      setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen)
        await root.current.requestFullscreen();
      else message.info(t("monitor.fullscreenUnavailable"));
    } catch {
      message.info(t("monitor.fullscreenUnavailable"));
    }
  };
  const state = { animated, visible };
  const fullscreenLabel = t(
    fullscreen ? "monitor.exitFullscreen" : "monitor.fullscreen",
  );
  return (
    <MonitorLayerStatusProvider>
      <div
        ref={root}
        className={`ecology-monitor${scene ? " monitor-remote" : ""}${displayOnly ? " monitor-showcase" : ""}`}
        data-scene={scene}
        data-motion={animated ? "running" : "paused"}
        data-reduced-motion={reducedMotion}
      >
        <MonitorSpaceBackground />
        <header className="monitor-topbar">
          <div
            className="monitor-title"
            title={t(
              scene ? `remoteMonitor.${scene}Subtitle` : "monitor.subtitle",
            )}
          >
            <div className="monitor-title-mark" aria-hidden="true">
              ◎
            </div>
            <div>
              <h1>{config.title}</h1>
            </div>
          </div>
          {navigation}
          <div className="monitor-topbar-meta">
            <time
              title={`${new Date(now).toLocaleString(locale, { hour12: false })}${updatedAt ? ` · ${t("monitor.updatedAt", { time: new Date(updatedAt).toLocaleString(locale, { hour12: false }) })}` : ""}`}
            >
              {new Date(now).toLocaleTimeString(locale, { hour12: false })}
            </time>
          </div>
          <div className="monitor-topbar-actions">
            {actions}
            <Button
              size="small"
              aria-label={fullscreenLabel}
              icon={
                fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />
              }
              onClick={() => void toggleFullscreen()}
            >
              {fullscreenLabel}
            </Button>
            <Button
              size="small"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate("/results")}
            >
              {t("monitor.back")}
            </Button>
          </div>
        </header>
        <MonitorLayerStatusBar />
        {children(state)}
        <footer className="monitor-footer">
          <span>
            <i />
            {status(state)}
          </span>
          <span>
            {footerNote ??
              (displayOnly
                ? scene === "glacier"
                  ? locale === "en-US"
                    ? "Reference maps show the registration period. Manas Glacier imagery shows the observation period."
                    : "标准图标注登记期，玛纳斯冰川影像标注观测期"
                  : "以登记的实际观测期与统计口径为准"
                : t(
                    reducedMotion
                      ? "monitor.motionReduced"
                      : "monitor.rotationHint",
                  ))}
          </span>
          <span>{sourceLabel}</span>
        </footer>
      </div>
    </MonitorLayerStatusProvider>
  );
}
