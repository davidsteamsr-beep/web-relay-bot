import { useReducedMotion } from "framer-motion";
import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, formatNumber } from "../lib/format";
import type { DailyPoint } from "../lib/types";

type PointKey = "actions" | "registrations" | "publications" | "earnings";

interface TooltipPayloadItem {
  value?: number | string;
  name?: string;
  dataKey?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  money?: boolean;
}

function ChartTooltip({ active, payload, label, money }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#2e2e2e] px-3 py-2 shadow-xl">
      <p className="mb-1 text-[11px] text-chrome-500">{label}</p>
      {payload.map((entry, index) => (
        <p key={index} className="text-[12px] font-medium text-white">
          <span className="text-chrome-500">{entry.name}: </span>
          {money ? formatMoney(Number(entry.value ?? 0)) : formatNumber(Number(entry.value ?? 0))}
        </p>
      ))}
    </div>
  );
}

export function SilverChart({
  data,
  primaryKey,
  primaryLabel,
  secondaryKey,
  secondaryLabel,
  type = "area",
  height = 176,
  money = false,
}: {
  data: DailyPoint[];
  primaryKey: PointKey;
  primaryLabel: string;
  secondaryKey?: PointKey;
  secondaryLabel?: string;
  type?: "area" | "bar";
  height?: number;
  money?: boolean;
}) {
  const reduced = useReducedMotion();
  const gradientId = useId().replace(/:/g, "");
  const secondaryGradientId = `${gradientId}-secondary`;
  const empty = !data.length || data.every((point) => !point[primaryKey] && !(secondaryKey && point[secondaryKey]));

  if (empty) {
    return (
      <div className="flex items-center justify-center py-6">
        <span className="rounded-full bg-[#1e1e1e] px-3 py-1.5 text-[12px] text-chrome-500">
          Пока нет данных
        </span>
      </div>
    );
  }

  const commonAxes = (
    <>
      <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" />
      <XAxis
        dataKey="label"
        axisLine={false}
        tickLine={false}
        tickMargin={10}
        interval="preserveStartEnd"
      />
      <YAxis hide domain={[0, "auto"]} />
      <Tooltip
        cursor={{ stroke: "rgba(255,255,255,0.12)", strokeWidth: 1 }}
        content={<ChartTooltip money={money} />}
      />
    </>
  );

  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {type === "area" ? (
          <AreaChart data={data} margin={{ top: 8, right: 2, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e1e1e1" stopOpacity={0.34} />
                <stop offset="55%" stopColor="#d4d4d4" stopOpacity={0.1} />
                <stop offset="100%" stopColor="#e1e1e1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id={secondaryGradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8c8c8c" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#8c8c8c" stopOpacity={0} />
              </linearGradient>
            </defs>
            {commonAxes}
            {secondaryKey ? (
              <Area isAnimationActive={!reduced} animationBegin={0} animationDuration={420} animationEasing="ease-out"
                type="monotone"
                dataKey={secondaryKey}
                name={secondaryLabel}
                stroke="#6f6f6f"
                strokeWidth={1}
                strokeDasharray="4 4"
                fill={`url(#${secondaryGradientId})`}
                activeDot={{ r: 3, fill: "#9c9c9c", stroke: "none" }}
              />
            ) : null}
            <Area isAnimationActive={!reduced} animationBegin={0} animationDuration={420} animationEasing="ease-out"
              type="monotone"
              dataKey={primaryKey}
              name={primaryLabel}
              stroke="#e1e1e1"
              strokeWidth={1.6}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 3.5, fill: "#fff", stroke: "rgba(255,255,255,0.25)", strokeWidth: 4 }}
            />
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ top: 8, right: 2, bottom: 0, left: 0 }} barCategoryGap="38%">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e1e1e1" stopOpacity={0.85} />
                <stop offset="60%" stopColor="#bdbdbd" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#e1e1e1" stopOpacity={0.06} />
              </linearGradient>
            </defs>
            {commonAxes}
            <Bar isAnimationActive={!reduced} animationBegin={0} animationDuration={420} animationEasing="ease-out"
              dataKey={primaryKey}
              name={primaryLabel}
              fill={`url(#${gradientId})`}
              radius={[5, 5, 2, 2]}
              maxBarSize={26}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
