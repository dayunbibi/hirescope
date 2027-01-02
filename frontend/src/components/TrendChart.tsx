"use client";
import { useEffect, useState, type PointerEvent } from "react";
import type { TrendPoint } from "@/data/trends";
import { getTrends } from "@/lib/api";
const ALL_JOBS = "All jobs";
// Drawing size; the SVG scales to the width of the card
const WIDTH = 800;
const HEIGHT = 240;
const LEFT = 62;
const RIGHT = 20;
const TOP = 16;
const BOTTOM = 32;
const formatDay = (day: string) =>
  
new Date(`${day}T00:00:00Z`).toLocaleDateString("en-CA", {
    
month: "short",
    
day: "numeric",
    
timeZone: "UTC",
  
});
// Rounds the top of the axis up to 4 equal whole-number steps
function axisStep(max: number) {
  
const rough = Math.max(max, 1) / 4;
  
const size = 10 ** Math.floor(Math.log10(rough));
  
const step = [1, 2, 2.5, 5, 10].find((n) => n * size >= rough) ?? 10;
  
return Math.max(1, Math.ceil(step * size));
}
export default function TrendChart() {
  
const [points, setPoints] = useState<TrendPoint[] | null>(null);
  
const [hasError, setHasError] = useState(false);
  
const [selected, setSelected] = useState(ALL_JOBS);
  
const [activeIndex, setActiveIndex] = useState<number | null>(null);
  
useEffect(() => {
    
getTrends()
      
.then(setPoints)
      
.catch(() => setHasError(true));
  
}, []);
  
const latest = points?.at(-1);
  
const topSkills = Object.entries(latest?.skills ?? {})
    
.sort((a, b) => b[1] - a[1])
    
.slice(0, 5)
    
.map(([name]) => name);
  
const rows = (points ?? []).map((point) => ({
    
day: point.day,
    
time: Date.parse(point.day),
    
count: selected === ALL_JOBS ? point.total : (point.skills[selected] ?? 0),
  
}));
  
const first = rows[0];
  
const last = rows.at(-1);
  
let message = "";
  
if (hasError) message = "The hiring trend couldn’t be loaded. The other charts still work.";
  
else if (points === null) message = "Loading the hiring trend…";
  
else if (!first) message = "No daily counts yet. The first one is saved by the next daily update.";
  
else if (rows.length === 1)
    
message = `Counting started on ${formatDay(first.day)} with ${first.count} open jobs. The line appears after the second day.`;
  
const step = axisStep(Math.max(...rows.map((row) => row.count), 0));
  
const top = step * 4;
  
const x = (time: number) =>
    
first && last && last.time > first.time
      
? LEFT + ((time - first.time) / (last.time - first.time)) * (WIDTH - LEFT - RIGHT)
      
: LEFT;
  
const y = (count: number) => TOP + (1 - count / top) * (HEIGHT - TOP - BOTTOM);
  
const active = activeIndex === null ? last : rows[activeIndex];
  
const change = first && active ? active.count - first.count : 0;
  
// Picks the day closest to the pointer
  
const handlePointer = (event: PointerEvent<SVGSVGElement>) => {
    
const box = event.currentTarget.getBoundingClientRect();
    
const pointerX = ((event.clientX - box.left) / box.width) * WIDTH;
    
let closest = 0;
    
rows.forEach((row, index) => {
      
if (Math.abs(x(row.time) - pointerX) < Math.abs(x(rows[closest].time) - pointerX)) {
        
closest = index;
      
}
    
});
    
setActiveIndex(closest);
  
};
  
return (
    
<section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-hairline bg-card p-[18px] md:p-6">
      
<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        
<div>
          
<h2 className="text-lg font-extrabold md:text-[21px]">Hiring trend</h2>
          
<p className="mt-1 text-sm leading-normal text-muted">
            
Open jobs per day. Not affected by the filters above.
          
</p>
        
</div>
        
{rows.length > 1 && (
          
<select
            
aria-label="Show trend for"
            
value={selected}
            
onChange={(event) => setSelected(event.target.value)}
            
className="h-10 self-start rounded-full border-[1.5px] border-ink bg-card px-4 text-sm font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          
>
            
{[ALL_JOBS, ...topSkills].map((name) => (
              
<option key={name}>{name}</option>
            
))}
          
</select>
        
)}
      
</div>
      
{message || !first || !last || !active ? (
        
<p className="text-sm text-muted">{message}</p>
      
) : (
        
<>
          
<p className="text-[15px]">
            
<b className="font-mono">{active.count}</b> open on {formatDay(active.day)}
            
<span className="text-muted">
              
{` · ${change > 0 ? "+" : ""}${change} since ${formatDay(first.day)}`}
            
</span>
          
</p>
          
<svg
            
viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            
role="img"
            
aria-label={`${selected}: ${first.count} open on ${formatDay(first.day)}, ${last.count} on ${formatDay(last.day)}`}
            
className="w-full touch-pan-y"
            
onPointerMove={handlePointer}
            
onPointerDown={handlePointer}
            
onPointerLeave={() => setActiveIndex(null)}
          
>
            
{[0, 1, 2, 3, 4].map((line) => (
              
<g key={line}>
                
<line
                  
x1={LEFT}
                  
x2={WIDTH - RIGHT}
                  
y1={y(line * step)}
                  
y2={y(line * step)}
                  
stroke="var(--color-hairline-soft)"
                
/>
                
<text
                  
x={LEFT - 10}
                  
y={y(line * step) + 4}
                  
textAnchor="end"
                  
className="fill-muted-2 font-mono text-[27px] sm:text-[13px]"
                
>
                  
{line * step}
                
</text>
              
</g>
            
))}
            
<text x={LEFT} y={HEIGHT - 6} className="fill-muted-2 font-mono text-[27px] sm:text-[13px]">
              
{formatDay(first.day)}
            
</text>
            
<text
              
x={WIDTH - RIGHT}
              
y={HEIGHT - 6}
              
textAnchor="end"
              
className="fill-muted-2 font-mono text-[27px] sm:text-[13px]"
            
>
              
{formatDay(last.day)}
            
</text>
            
{activeIndex !== null && (
              
<line
                
x1={x(active.time)}
                
x2={x(active.time)}
                
y1={TOP}
                
y2={HEIGHT - BOTTOM}
                
stroke="var(--color-hairline-strong)"
              
/>
            
)}
            
<polyline
              
points={rows.map((row) => `${x(row.time)},${y(row.count)}`).join(" ")}
              
fill="none"
              
stroke="var(--color-line-remote)"
              
strokeWidth={2.5}
              
strokeLinejoin="round"
              
strokeLinecap="round"
            
/>
            
<circle
              
cx={x(active.time)}
              
cy={y(active.count)}
              
r={6}
              
fill="var(--color-card)"
              
stroke="var(--color-ink)"
              
strokeWidth={3}
            
/>
          
</svg>
          
<details className="text-sm">
            
<summary className="cursor-pointer font-bold">Show daily numbers</summary>
            
<ul className="mt-2 grid max-h-60 gap-x-8 overflow-y-auto sm:grid-cols-2">
              
{[...rows].reverse().map((row) => (
                
<li key={row.day} className="flex justify-between border-b border-hairline-soft py-1.5">
                  
<span>{formatDay(row.day)}</span>
                  
<span className="font-mono font-bold">{row.count}</span>
                
</li>
              
))}
            
</ul>
          
</details>
        
</>
      
)}
    
</section>
  
);
}
