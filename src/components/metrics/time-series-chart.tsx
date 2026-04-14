"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsOption } from "echarts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Register only what we need (tree-shaking)
echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  CanvasRenderer,
]);

export interface TimeSeriesData {
  name: string;
  values: [number, string][]; // [timestamp, value]
  color?: string;
}

interface TimeSeriesChartProps {
  title: string;
  subtitle?: string;
  series: TimeSeriesData[];
  yAxisLabel?: string;
  yAxisMax?: number;
  height?: number;
  formatValue?: (value: number) => string;
}

export function TimeSeriesChart({
  title,
  subtitle,
  series,
  yAxisLabel = "%",
  yAxisMax,
  height = 280,
  formatValue,
}: TimeSeriesChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    if (!instanceRef.current) {
      instanceRef.current = echarts.init(chartRef.current, "dark");
    }

    const chart = instanceRef.current;

    const option: EChartsOption = {
      backgroundColor: "transparent",
      grid: {
        left: 50,
        right: 20,
        top: 10,
        bottom: 60,
        containLabel: false,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "hsl(var(--card))",
        borderColor: "hsl(var(--border))",
        textStyle: {
          color: "hsl(var(--foreground))",
          fontSize: 12,
        },
        formatter: (params: unknown) => {
          const items = params as { seriesName: string; value: [number, number]; color: string }[];
          if (!Array.isArray(items) || items.length === 0) return "";

          const time = new Date(items[0].value[0]).toLocaleTimeString("pt-BR");
          let html = `<div style="font-weight:600;margin-bottom:4px">${time}</div>`;

          for (const item of items) {
            const val = formatValue
              ? formatValue(item.value[1])
              : `${item.value[1].toFixed(1)}${yAxisLabel}`;
            html += `<div style="display:flex;align-items:center;gap:6px">
              <span style="width:8px;height:8px;border-radius:50%;background:${item.color}"></span>
              <span>${item.seriesName}: <strong>${val}</strong></span>
            </div>`;
          }

          return html;
        },
      },
      xAxis: {
        type: "time",
        axisLabel: {
          color: "#888",
          fontSize: 10,
          formatter: (value: number) =>
            new Date(value).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            }),
        },
        axisLine: { lineStyle: { color: "#333" } },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        max: yAxisMax,
        axisLabel: {
          color: "#888",
          fontSize: 10,
          formatter: (value: number) =>
            formatValue ? formatValue(value) : `${value}${yAxisLabel}`,
        },
        axisLine: { show: false },
        splitLine: { lineStyle: { color: "#222" } },
      },
      dataZoom: [
        {
          type: "inside",
          start: 0,
          end: 100,
        },
      ],
      series: series.map((s) => ({
        name: s.name,
        type: "line" as const,
        smooth: true,
        symbol: "none",
        lineStyle: { width: 2, color: s.color },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: (s.color || "#3b82f6") + "40" },
            { offset: 1, color: (s.color || "#3b82f6") + "05" },
          ]),
        },
        data: s.values.map(([ts, val]) => [ts * 1000, parseFloat(val)]),
      })),
    };

    chart.setOption(option, true);

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [series, yAxisLabel, yAxisMax, formatValue]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, []);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">
          {title}
          {subtitle && (
            <span className="ml-2 font-normal text-muted-foreground">
              {subtitle}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-2">
        <div ref={chartRef} style={{ width: "100%", height }} />
      </CardContent>
    </Card>
  );
}
