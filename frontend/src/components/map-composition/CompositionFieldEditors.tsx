import { InputNumber } from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { MapBounds } from "../../map-composition/layout";

export function BoundsEditor({
  value,
  onChange,
}: {
  value: MapBounds;
  onChange: (bounds: MapBounds) => void;
}) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  const labels = english
    ? (["West", "South", "East", "North"] as const)
    : (["西", "南", "东", "北"] as const);
  return (
    <div className="composition-field-grid composition-bounds-grid">
      {labels.map((label, index) => (
        <Field key={label} label={label}>
          <InputNumber
            value={value[index]}
            step={0.01}
            onChange={(next) => {
              if (typeof next !== "number") return;
              const bounds = [...value] as MapBounds;
              bounds[index] = next;
              onChange(bounds);
            }}
          />
        </Field>
      ))}
    </div>
  );
}

export function BoxEditor({
  value,
  onChange,
}: {
  value: { xMm: number; yMm: number; widthMm: number; heightMm: number };
  onChange: (values: Partial<typeof value>) => void;
}) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  const labels = {
    xMm: "X(mm)",
    yMm: "Y(mm)",
    widthMm: english ? "Width (mm)" : "宽(mm)",
    heightMm: english ? "Height (mm)" : "高(mm)",
  };
  return (
    <div className="composition-field-grid">
      {(["xMm", "yMm", "widthMm", "heightMm"] as const).map((key) => (
        <Field key={key} label={labels[key]}>
          <InputNumber
            min={0}
            value={value[key]}
            onChange={(next) =>
              typeof next === "number" && onChange({ [key]: next })
            }
          />
        </Field>
      ))}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="composition-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
