import {
  Alert,
  Button,
  Input,
  InputNumber,
  Select,
  Space,
  Typography,
} from "antd";
import { useTranslation } from "react-i18next";
import type { CompositionIssue } from "../../map-composition/render";
import { Field } from "./CompositionFieldEditors";

interface Props {
  issues: CompositionIssue[];
  format: "png" | "jpg" | "pdf";
  note: string;
  dpi: number;
  widthPx: number;
  heightPx: number;
  canExport: boolean;
  exporting: boolean;
  disabled: boolean;
  waitingForSource: boolean;
  onDpiChange: (dpi: number) => void;
  onFormatChange: (format: "png" | "jpg" | "pdf") => void;
  onNoteChange: (note: string) => void;
  onGenerate: () => void;
}

export default function CompositionOutputPanel({
  issues,
  format,
  note,
  dpi,
  widthPx,
  heightPx,
  canExport,
  exporting,
  disabled,
  waitingForSource,
  onDpiChange,
  onFormatChange,
  onNoteChange,
  onGenerate,
}: Props) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  return (
    <div className="map-composition-output-pane">
      <Typography.Title level={5}>
        {english ? "Output checks" : "出图检查"}
      </Typography.Title>
      <div className="composition-issues">
        {issues.length === 0 ? (
          <Alert
            type="success"
            showIcon
            title={english ? "Layout checks passed" : "版式检查通过"}
          />
        ) : (
          issues.map((issue) => (
            <Alert
              key={issue.message}
              type={issue.level}
              showIcon
              title={issue.message}
            />
          ))
        )}
      </div>
      <Typography.Title level={5}>
        {english ? "Generate thematic result" : "生成专题成果"}
      </Typography.Title>
      <Space orientation="vertical" style={{ width: "100%" }}>
        <div className="composition-field-grid">
          <Field label={english ? "Format" : "文件格式"}>
            <Select
              aria-label={english ? "Format" : "文件格式"}
              value={format}
              style={{ width: "100%" }}
              options={[
                {
                  label: english ? "PDF for print" : "PDF 正式打印",
                  value: "pdf",
                },
                {
                  label: english ? "PNG lossless image" : "PNG 无损图片",
                  value: "png",
                },
                {
                  label: english ? "JPG compressed image" : "JPG 压缩图片",
                  value: "jpg",
                },
              ]}
              onChange={onFormatChange}
            />
          </Field>
          <Field label="DPI">
            <InputNumber
              min={72}
              max={600}
              step={10}
              value={dpi}
              onChange={(value) =>
                typeof value === "number" && onDpiChange(value)
              }
            />
          </Field>
        </div>
        <Typography.Text type="secondary">
          {widthPx} × {heightPx} px
        </Typography.Text>
        <Input.TextArea
          rows={3}
          value={note}
          placeholder={english ? "Version note (optional)" : "版本说明（可选）"}
          onChange={(event) => onNoteChange(event.target.value)}
        />
        {(!canExport || waitingForSource) && (
          <Alert
            type="info"
            showIcon
            title={
              !canExport
                ? english
                  ? "Result export is unavailable for this account"
                  : "当前账户没有成果导出权限"
                : english
                  ? "Load the source layers before exporting"
                  : "专题图层加载完成后可出图"
            }
          />
        )}
        <Button
          block
          type="primary"
          disabled={!canExport || disabled}
          loading={exporting}
          onClick={onGenerate}
        >
          {english ? "Generate and download" : "生成并下载"}{" "}
          {format.toUpperCase()}
        </Button>
      </Space>
    </div>
  );
}
