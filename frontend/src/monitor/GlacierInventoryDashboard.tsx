import {
  AimOutlined,
  CloseOutlined,
  GlobalOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  ZoomInOutlined,
} from "@ant-design/icons";
import { Alert, Button, Select, Skeleton } from "antd";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getActiveProject } from "../projects/session";
import { requestJson } from "../api/client";
import type {
  GlacierInventory,
  ProjectMonitorConfig,
} from "../api/generated/types.gen";
import GlacierInventoryMap, {
  evidenceColors,
  glacierRegionName,
  type GlacierProperties,
} from "./GlacierInventoryMap";
import MonitorDashboardFrame from "./MonitorDashboardFrame";
import "./glacier-inventory.css";

const number = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });
const allRegions = "all";

export default function GlacierInventoryDashboard({
  config,
  navigation,
}: {
  config: ProjectMonitorConfig;
  navigation: ReactNode;
}) {
  const [inventory, setInventory] = useState<GlacierInventory>();
  const [selectedRegion, setSelectedRegion] = useState<number>();
  const [surge, setSurge] = useState<number>();
  const [selected, setSelected] = useState<GlacierProperties>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [camera, setCamera] = useState({ view: "global", revision: 0 });

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setInventory(undefined);
    void requestJson<GlacierInventory>(
      "/api/ecology/monitoring/glacier-inventory/",
      { signal: controller.signal },
    ).then(
      (value) => {
        if (!controller.signal.aborted) setInventory(value);
      },
      (failure: unknown) => {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error ? failure.message : "暂时无法读取冰川编目",
          );
      },
    );
    return () => controller.abort();
  }, [revision]);

  const regions = inventory?.regions;
  const region = regions?.find((item) => item.resourceId === selectedRegion);
  const scope = region ? [region] : (regions ?? []);
  const outlineCount = scope.reduce(
    (total, item) => total + item.outlineCount,
    0,
  );
  const counts = inventory?.evidenceLabels.map((_, index) =>
    scope.reduce((total, item) => total + (item.evidenceCounts[index] ?? 0), 0),
  );
  const move = (view: string) =>
    setCamera((previous) => ({ view, revision: previous.revision + 1 }));
  const choose = useCallback((id?: number) => {
    setSelectedRegion(id);
    setSelected(undefined);
    setCamera((previous) => ({
      view: id === undefined ? "global" : "detail",
      revision: previous.revision + 1,
    }));
  }, []);
  const refresh = () => {
    choose();
    setSurge(undefined);
    setRevision((value) => value + 1);
  };

  return (
    <MonitorDashboardFrame
      config={{ ...config, title: "冰川遥感监测" }}
      scene="glacier"
      displayOnly
      navigation={navigation}
      actions={
        <Button size="small" icon={<ReloadOutlined />} onClick={refresh}>
          刷新编目
        </Button>
      }
      status={() => "RGI 7.0 全球冰川编目"}
      footerNote="跃动证据来自 RGI 编目记录"
      sourceLabel={inventory ? `DOI ${inventory.doi}` : "RGI 7.0"}
    >
      {({ animated }) => (
        <main className="monitor-layout glacier-inventory">
          <section className="glacier-inventory-map" aria-label="冰川编目地图">
            {regions && regions.length > 0 && (
              <GlacierInventoryMap
                regions={regions}
                region={region}
                surge={surge}
                animated={animated}
                camera={camera}
                onRegion={choose}
                onOutline={setSelected}
                selectedId={selected?.rgi_id}
              />
            )}
            <div className="glacier-map-tools">
              <div>
                <h2>{region ? glacierRegionName(region) : "全球冰川分区"}</h2>
                <span>
                  {region ? `RGI 一级分区 ${region.code}` : "RGI 7.0"}
                </span>
              </div>
              {region && (
                <div className="glacier-map-actions">
                  <Button
                    size="small"
                    icon={<GlobalOutlined />}
                    onClick={() => choose()}
                  >
                    全球
                  </Button>
                  <Button
                    size="small"
                    icon={<AimOutlined />}
                    onClick={() => move("region")}
                  >
                    分区范围
                  </Button>
                  <Button
                    size="small"
                    icon={<ZoomInOutlined />}
                    onClick={() => move("detail")}
                  >
                    轮廓定位
                  </Button>
                </div>
              )}
            </div>
          </section>
          <aside
            className="glacier-inventory-insights"
            aria-label="冰川编目统计"
          >
            <header className="glacier-inventory-heading">
              <h2>冰川编目</h2>
              <span>RGI 7.0</span>
            </header>
            {error ? (
              <Alert type="error" showIcon title={error} />
            ) : !inventory ? (
              <Skeleton active paragraph={{ rows: 6 }} />
            ) : !regions?.length ? (
              <Alert
                type="info"
                showIcon
                title="当前项目没有可展示的 RGI 7.0 分区"
              />
            ) : (
              <>
                <section className="glacier-inventory-section">
                  <label htmlFor="glacier-region">统计范围</label>
                  <Select
                    id="glacier-region"
                    aria-label="统计范围"
                    showSearch={{ optionFilterProp: "label" }}
                    value={region?.resourceId ?? allRegions}
                    onChange={(value) =>
                      choose(value === allRegions ? undefined : Number(value))
                    }
                    options={[
                      { value: allRegions, label: "全球分区" },
                      ...regions.map((item) => ({
                        value: item.resourceId,
                        label: `${item.code} · ${glacierRegionName(item)}`,
                      })),
                    ]}
                  />
                  <div className="glacier-inventory-totals">
                    <div>
                      <span>冰川轮廓</span>
                      <strong>{number.format(outlineCount)}</strong>
                    </div>
                    <div>
                      <span>{region ? "已观测到跃动" : "一级分区"}</span>
                      <strong>
                        {number.format(
                          region ? (counts?.[3] ?? 0) : regions.length,
                        )}
                      </strong>
                    </div>
                  </div>
                  {region && (
                    <Link
                      className="glacier-catalog-link"
                      to={`/resources/catalog?resourceId=${region.resourceId}&projectTagId=${getActiveProject()}`}
                    >
                      <FolderOpenOutlined /> 查看登记数据
                    </Link>
                  )}
                </section>
                <section className="glacier-inventory-section">
                  <header className="glacier-section-title">
                    <h3>跃动证据等级</h3>
                    {surge !== undefined && (
                      <Button
                        size="small"
                        type="text"
                        onClick={() => {
                          setSurge(undefined);
                          setSelected(undefined);
                        }}
                      >
                        显示全部
                      </Button>
                    )}
                  </header>
                  <div
                    className="glacier-evidence-list"
                    role="group"
                    aria-label="按跃动证据筛选"
                  >
                    {inventory.evidenceLabels.map((label, index) => (
                      <Button
                        key={label}
                        type="text"
                        aria-pressed={surge === index}
                        onClick={() => {
                          setSurge(surge === index ? undefined : index);
                          setSelected(undefined);
                        }}
                      >
                        <span
                          className="glacier-evidence-dot"
                          style={{ background: evidenceColors[index] }}
                        />
                        <span>{label}</span>
                        <strong>{number.format(counts?.[index] ?? 0)}</strong>
                      </Button>
                    ))}
                  </div>
                </section>
                {selected ? (
                  <section
                    className="glacier-inventory-section glacier-outline-detail"
                    aria-label="冰川详情"
                  >
                    <header className="glacier-section-title">
                      <h3>{selected.glac_name?.trim() || "未命名冰川"}</h3>
                      <Button
                        size="small"
                        type="text"
                        icon={<CloseOutlined />}
                        aria-label="关闭冰川详情"
                        onClick={() => setSelected(undefined)}
                      />
                    </header>
                    <code>{selected.rgi_id}</code>
                    <dl>
                      <div>
                        <dt>编目面积</dt>
                        <dd>
                          {selected.area_km2 == null
                            ? "—"
                            : `${number.format(selected.area_km2)} km²`}
                        </dd>
                      </div>
                      <div>
                        <dt>源影像日期</dt>
                        <dd>{selected.src_date?.slice(0, 10) || "未登记"}</dd>
                      </div>
                      <div>
                        <dt>跃动证据</dt>
                        <dd>
                          {inventory.evidenceLabels[selected.surge_type] ??
                            "未登记"}
                        </dd>
                      </div>
                    </dl>
                  </section>
                ) : (
                  <section className="glacier-inventory-section glacier-region-list">
                    <header className="glacier-section-title">
                      <h3>分区一览</h3>
                      <small>
                        {surge === undefined ? "轮廓数" : "筛选命中数"}
                      </small>
                    </header>
                    <div className="glacier-region-scroll">
                      {regions.map((item) => (
                        <Button
                          key={item.resourceId}
                          type="text"
                          aria-pressed={item.resourceId === region?.resourceId}
                          onClick={() => choose(item.resourceId)}
                        >
                          <span className="glacier-region-code">
                            {item.code}
                          </span>
                          <span>{glacierRegionName(item)}</span>
                          <strong>
                            {number.format(
                              surge === undefined
                                ? item.outlineCount
                                : (item.evidenceCounts[surge] ?? 0),
                            )}
                          </strong>
                        </Button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </aside>
        </main>
      )}
    </MonitorDashboardFrame>
  );
}
