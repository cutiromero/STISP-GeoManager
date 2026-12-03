import { Input, InputNumber, Switch } from "antd";
import { useTranslation } from "react-i18next";
import type { MapCompositionLayout } from "../../map-composition/layout";
import { Field } from "./CompositionFieldEditors";

type Legend = MapCompositionLayout["legend"];

export default function CompositionLegendSettings({
  legend,
  disabled,
  onChange,
}: {
  legend: Legend;
  disabled: boolean;
  onChange: (patch: Partial<Legend>) => void;
}) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  const title = english ? "Legend title" : "图例标题";
  const columns = english ? "Legend columns" : "图例列数";
  const spacing = english ? "Item spacing (mm)" : "条目间距 (mm)";
  const fontSize = english ? "Label size (pt)" : "字号 (pt)";
  const wrap = english ? "Wrap legend labels" : "图例文字换行";
  return (
    <>
      <Field label={title}>
        <Input
          aria-label={title}
          value={legend.title}
          disabled={disabled}
          maxLength={100}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>
      <div className="composition-field-grid">
        <Field label={columns}>
          <InputNumber
            aria-label={columns}
            min={1}
            max={8}
            precision={0}
            value={legend.columns}
            disabled={disabled}
            onChange={(value) =>
              typeof value === "number" &&
              onChange({ columns: Math.round(value) })
            }
          />
        </Field>
        <Field label={spacing}>
          <InputNumber
            aria-label={spacing}
            min={0}
            max={8}
            step={0.2}
            value={legend.itemGapMm}
            disabled={disabled}
            onChange={(value) =>
              typeof value === "number" && onChange({ itemGapMm: value })
            }
          />
        </Field>
        <Field label={fontSize}>
          <InputNumber
            aria-label={fontSize}
            min={4}
            max={32}
            step={0.5}
            value={legend.fontSizePt}
            disabled={disabled}
            onChange={(value) =>
              typeof value === "number" && onChange({ fontSizePt: value })
            }
          />
        </Field>
      </div>
      <label className="composition-toggle">
        <span>{wrap}</span>
        <Switch
          size="small"
          aria-label={wrap}
          checked={legend.wrapLabels}
          disabled={disabled}
          onChange={(wrapLabels) => onChange({ wrapLabels })}
        />
      </label>
    </>
  );
}
