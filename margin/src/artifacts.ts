import type { ChartResult, ComputedArtifact, DiagramResult, DocumentAsset, WidgetResult } from "./types";

const PALETTE = ["#56746f", "#9a704f", "#6f788e", "#9a5961", "#7f8053", "#477388"];

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function slug(value: string) {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 56) || "computed-block";
}

function signature(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 6);
}

function wrapText(value: string, maxCharacters: number, maxLines = 2) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxCharacters || !line) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  const included = lines.join(" ").length;
  if (included < value.trim().length && lines.length > 0) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[.,;:]?$/, "")}…`;
  }
  return lines;
}

function frame(title: string, body: string, footer = "") {
  const titleSize = title.length > 52 ? 21 : title.length > 40 ? 22 : 24;
  const footerLines = footer ? wrapText(footer, 98, 2) : [];
  const footerStart = footerLines.length > 1 ? 478 : 492;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520" role="img" aria-label="${escapeXml(title)}">
  <rect width="900" height="520" rx="18" fill="#f8f8f4"/>
  <text x="52" y="56" fill="#29373c" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="${titleSize}" font-weight="650">${escapeXml(title)}</text>
  ${body}
  ${footerLines.map((line, index) => `<text x="52" y="${footerStart + index * 17}" fill="#7a8383" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="13">${escapeXml(line)}</text>`).join("")}
</svg>`;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat("en", { notation: Math.abs(value) >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}

export function chartToSvg(result: ChartResult) {
  const left = 92;
  const top = 146;
  const width = 750;
  const height = 264;
  const values = result.series.flatMap((series) => series.values).filter(Number.isFinite);
  const max = Math.max(...values, 1);
  const min = Math.min(0, ...values);
  const domainMax = max + Math.max((max - min) * .06, Math.abs(max) * .02, 1);
  const range = domainMax - min || 1;
  const x = (index: number) => left + (result.categories.length === 1 ? width / 2 : index * width / (result.categories.length - 1));
  const y = (value: number) => top + height - ((value - min) / range) * height;
  const grid = Array.from({ length: 5 }, (_, index) => {
    const value = min + (range * index / 4);
    const py = y(value);
    return `<line x1="${left}" y1="${py}" x2="${left + width}" y2="${py}" stroke="#dfe2de"/><text x="${left - 14}" y="${py + 4}" text-anchor="end" fill="#818988" font-family="-apple-system,sans-serif" font-size="12">${escapeXml(compactNumber(value))}</text>`;
  }).join("");
  const labels = result.categories.map((label, index) => `<text x="${x(index)}" y="${top + height + 30}" text-anchor="middle" fill="#667174" font-family="-apple-system,sans-serif" font-size="12">${escapeXml(label.slice(0, 18))}</text>`).join("");
  let marks = "";
  if (result.chartType === "bar") {
    const groupWidth = Math.min(86, width / Math.max(result.categories.length, 1) * .72);
    const barWidth = groupWidth / result.series.length;
    marks = result.series.map((series, seriesIndex) => series.values.map((value, index) => {
      const px = x(index) - groupWidth / 2 + seriesIndex * barWidth;
      const py = y(value);
      const zero = y(0);
      return `<rect x="${px}" y="${Math.min(py, zero)}" width="${Math.max(barWidth - 3, 3)}" height="${Math.max(Math.abs(zero - py), 1)}" rx="3" fill="${PALETTE[seriesIndex % PALETTE.length]}"/>`;
    }).join("")).join("");
  } else {
    marks = result.series.map((series, seriesIndex) => {
      const color = PALETTE[seriesIndex % PALETTE.length];
      const points = series.values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
      const line = result.chartType === "line" ? `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>` : "";
      const dots = series.values.map((value, index) => `<circle cx="${x(index)}" cy="${y(value)}" r="${result.chartType === "dot" ? 7 : 5}" fill="${color}" stroke="#f8f8f4" stroke-width="2"/>`).join("");
      return `${line}${dots}`;
    }).join("");
  }
  const legendColumns = Math.min(3, Math.max(result.series.length, 1));
  const legendColumnWidth = 750 / legendColumns;
  const legend = result.series.map((series, index) => {
    const column = index % legendColumns;
    const row = Math.floor(index / legendColumns);
    const cx = left + column * legendColumnWidth;
    const cy = 88 + row * 24;
    return `<circle cx="${cx}" cy="${cy}" r="5" fill="${PALETTE[index % PALETTE.length]}"/><text x="${cx + 12}" y="${cy + 4}" fill="#687476" font-family="-apple-system,sans-serif" font-size="12">${escapeXml(series.name.slice(0, 30))}</text>`;
  }).join("");
  return frame(result.title, `${legend}${grid}${labels}${marks}`, `${result.unit} · ${result.note}`);
}

export function diagramToSvg(result: DiagramResult) {
  const horizontal = result.direction === "horizontal";
  const count = result.nodes.length;
  const horizontalGap = count <= 4 ? 38 : 24;
  const horizontalWidth = (772 - horizontalGap * Math.max(count - 1, 0)) / Math.max(count, 1);
  const verticalGap = count <= 4 ? 26 : 16;
  const verticalHeight = Math.min(76, (330 - verticalGap * Math.max(count - 1, 0)) / Math.max(count, 1));
  const positions = new Map(result.nodes.map((node, index) => [node.id, horizontal
    ? { x: 64 + index * (horizontalWidth + horizontalGap), y: 148, w: horizontalWidth, h: 138 }
    : { x: 136, y: 92 + index * (verticalHeight + verticalGap), w: 628, h: verticalHeight }]));
  const nodeIndexes = new Map(result.nodes.map((node, index) => [node.id, index]));
  const edges = result.edges.map((edge) => {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) return "";
    const fromIndex = nodeIndexes.get(edge.from) ?? 0;
    const toIndex = nodeIndexes.get(edge.to) ?? 0;
    if (horizontal) {
      if (toIndex > fromIndex && toIndex === fromIndex + 1) {
        const x1 = from.x + from.w;
        const x2 = to.x;
        const cy = from.y + from.h / 2;
        return `<path d="M${x1} ${cy} L${x2 - 5} ${cy}" fill="none" stroke="#82938f" stroke-width="2" marker-end="url(#arrow)"/><text x="${(x1 + x2) / 2}" y="${from.y - 14}" text-anchor="middle" fill="#788381" font-family="-apple-system,sans-serif" font-size="11">${escapeXml(edge.label)}</text>`;
      }
      const x1 = from.x + from.w / 2;
      const x2 = to.x + to.w / 2;
      const startY = from.y + from.h;
      const loopY = 362;
      return `<path d="M${x1} ${startY} C${x1} ${loopY},${x2} ${loopY},${x2} ${startY + 5}" fill="none" stroke="#82938f" stroke-width="2" marker-end="url(#arrow)"/><text x="${(x1 + x2) / 2}" y="${loopY + 20}" text-anchor="middle" fill="#788381" font-family="-apple-system,sans-serif" font-size="11">${escapeXml(edge.label)}</text>`;
    }
    if (toIndex > fromIndex && toIndex === fromIndex + 1) {
      const cx = from.x + from.w / 2;
      const y1 = from.y + from.h;
      const y2 = to.y;
      return `<path d="M${cx} ${y1} L${cx} ${y2 - 5}" fill="none" stroke="#82938f" stroke-width="2" marker-end="url(#arrow)"/><text x="${cx + 14}" y="${(y1 + y2) / 2 + 4}" fill="#788381" font-family="-apple-system,sans-serif" font-size="11">${escapeXml(edge.label)}</text>`;
    }
    const startY = from.y + from.h / 2;
    const endY = to.y + to.h / 2;
    const routeX = 104;
    return `<path d="M${from.x} ${startY} C${routeX} ${startY},${routeX} ${endY},${to.x - 5} ${endY}" fill="none" stroke="#82938f" stroke-width="2" marker-end="url(#arrow)"/><text x="${routeX - 8}" y="${(startY + endY) / 2}" text-anchor="end" fill="#788381" font-family="-apple-system,sans-serif" font-size="11">${escapeXml(edge.label)}</text>`;
  }).join("");
  const nodes = result.nodes.map((node) => {
    const position = positions.get(node.id)!;
    return `<rect x="${position.x}" y="${position.y}" width="${position.w}" height="${position.h}" rx="12" fill="#eef2ef" stroke="#bfccc7"/><foreignObject x="${position.x + 16}" y="${position.y + 18}" width="${position.w - 32}" height="${position.h - 32}"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#304249"><div style="font-size:16px;line-height:1.18;font-weight:650;margin-bottom:12px">${escapeXml(node.label)}</div><div style="font-size:12.5px;line-height:1.42;color:#687477">${escapeXml(node.detail)}</div></div></foreignObject>`;
  }).join("");
  return frame(result.title, `<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#82938f"/></marker></defs>${edges}${nodes}`, result.note);
}

export function widgetValue(result: WidgetResult, values: Record<string, number>) {
  const scope: Record<string, number> = { ...values };
  for (const step of result.steps) {
    const left = scope[step.left] ?? 0;
    const right = scope[step.right] ?? 0;
    const value = step.operation === "constant" ? step.value
      : step.operation === "add" ? left + right
        : step.operation === "subtract" ? left - right
          : step.operation === "multiply" ? left * right
            : step.operation === "divide" ? (right === 0 ? 0 : left / right)
              : Math.pow(left, right);
    scope[step.id] = Number.isFinite(value) ? value : 0;
  }
  return scope[result.outputStepId] ?? 0;
}

export function widgetToSvg(result: WidgetResult) {
  const defaults = Object.fromEntries(result.inputs.map((input) => [input.id, input.defaultValue]));
  const output = widgetValue(result, defaults);
  const controls = result.inputs.map((input, index) => {
    const y = 166 + index * 70;
    const ratio = (input.defaultValue - input.min) / Math.max(input.max - input.min, 1);
    return `<text x="70" y="${y}" fill="#45565b" font-family="-apple-system,sans-serif" font-size="14">${escapeXml(input.label)}</text><text x="820" y="${y}" text-anchor="end" fill="#45565b" font-family="-apple-system,sans-serif" font-size="14" font-weight="650">${compactNumber(input.defaultValue)}${input.unit.trim() ? ` ${escapeXml(input.unit.trim())}` : ""}</text><line x1="70" y1="${y + 24}" x2="820" y2="${y + 24}" stroke="#ccd3cf" stroke-width="6" stroke-linecap="round"/><line x1="70" y1="${y + 24}" x2="${70 + 750 * ratio}" y2="${y + 24}" stroke="#66827b" stroke-width="6" stroke-linecap="round"/><circle cx="${70 + 750 * ratio}" cy="${y + 24}" r="9" fill="#f8f8f4" stroke="#526e68" stroke-width="3"/>`;
  }).join("");
  return frame(result.title, `<rect x="52" y="83" width="796" height="64" rx="12" fill="#e9efec"/><text x="72" y="107" fill="#70807c" font-family="-apple-system,sans-serif" font-size="12">${escapeXml(result.outputLabel.toLocaleUpperCase())}</text><text x="72" y="134" fill="#2d4446" font-family="-apple-system,sans-serif" font-size="25" font-weight="680">${escapeXml(compactNumber(output))} ${escapeXml(result.outputUnit)}</text>${controls}`, result.note);
}

export function widgetToHtml(result: WidgetResult) {
  const safe = JSON.stringify(result).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeXml(result.title)}</title><style>body{margin:0;padding:48px;background:#f8f8f4;color:#29373c;font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:720px;margin:auto}h1{font-size:28px}output{display:block;margin:28px 0;padding:20px;border-radius:12px;background:#e9efec;font-size:30px;font-weight:650}.control{margin:24px 0}.row{display:flex;justify-content:space-between}input{width:100%;accent-color:#5f7d76}</style><main><h1>${escapeXml(result.title)}</h1><p>${escapeXml(result.description)}</p><output id="out"></output><div id="controls"></div><p><small>${escapeXml(result.note)}</small></p></main><script>const spec=${safe};const values=Object.fromEntries(spec.inputs.map(i=>[i.id,i.defaultValue]));const out=document.querySelector('#out');const controls=document.querySelector('#controls');function calculate(){const scope={...values};for(const step of spec.steps){const left=scope[step.left]||0;const right=scope[step.right]||0;let value=step.value;if(step.operation==='add')value=left+right;if(step.operation==='subtract')value=left-right;if(step.operation==='multiply')value=left*right;if(step.operation==='divide')value=right===0?0:left/right;if(step.operation==='power')value=Math.pow(left,right);scope[step.id]=Number.isFinite(value)?value:0}return scope[spec.outputStepId]||0}function render(){out.textContent=new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(calculate())+' '+spec.outputUnit}spec.inputs.forEach(i=>{const wrap=document.createElement('div');wrap.className='control';wrap.innerHTML='<div class="row"><label></label><span></span></div><input type="range">';wrap.querySelector('label').textContent=i.label;const value=wrap.querySelector('span');const input=wrap.querySelector('input');Object.assign(input,{min:i.min,max:i.max,step:i.step,value:i.defaultValue});function update(){values[i.id]=Number(input.value);value.textContent=input.value+(i.unit?' '+i.unit.trim():'');render()}input.addEventListener('input',update);update();controls.append(wrap)});render()</script></html>`;
}

export interface MaterializedArtifact {
  primaryPath?: string;
  interactivePath?: string;
  assets: DocumentAsset[];
}

export function materializeArtifact(result: ComputedArtifact): MaterializedArtifact {
  if (result.kind === "table") return { assets: [] };
  const stamp = signature(JSON.stringify(result));
  const stem = `${slug(result.title)}-${stamp}`;
  const now = new Date().toISOString();
  if (result.kind === "image") {
    const match = result.imageUrl.match(/^data:(image\/(?:png|webp)|image\/svg\+xml);base64,(.+)$/);
    if (!match) return { assets: [] };
    const extension = match[1] === "image/png" ? "png" : match[1] === "image/webp" ? "webp" : "svg";
    const path = `assets/${stem}.${extension}`;
    return { primaryPath: path, assets: [{ id: stem, path, mimeType: match[1] as "image/png" | "image/webp" | "image/svg+xml", content: match[2], encoding: "base64", createdAt: now }] };
  }
  const svg = result.kind === "chart" ? chartToSvg(result) : result.kind === "diagram" ? diagramToSvg(result) : widgetToSvg(result);
  const primaryPath = `assets/${stem}.svg`;
  const dataPath = `assets/${stem}.json`;
  const assets: DocumentAsset[] = [
    { id: stem, path: primaryPath, mimeType: "image/svg+xml", content: svg, encoding: "utf8", createdAt: now },
    { id: `${stem}-data`, path: dataPath, mimeType: "application/json", content: JSON.stringify(result, null, 2), encoding: "utf8", createdAt: now },
  ];
  if (result.kind !== "widget") return { primaryPath, assets };
  const interactivePath = `assets/${stem}.html`;
  assets.push({ id: `${stem}-interactive`, path: interactivePath, mimeType: "text/html", content: widgetToHtml(result), encoding: "utf8", createdAt: now });
  return { primaryPath, interactivePath, assets };
}

export function reviseArtifactAssets(assets: DocumentAsset[], primaryPath: string, result: ComputedArtifact) {
  if (result.kind === "table" || result.kind === "image") return assets;
  const stem = primaryPath.replace(/^assets\//, "").replace(/\.svg$/, "");
  const svg = result.kind === "chart" ? chartToSvg(result) : result.kind === "diagram" ? diagramToSvg(result) : widgetToSvg(result);
  return assets.map((asset) => {
    if (asset.path === primaryPath) return { ...asset, content: svg };
    if (asset.path === `assets/${stem}.json`) return { ...asset, content: JSON.stringify(result, null, 2) };
    if (result.kind === "widget" && asset.path === `assets/${stem}.html`) return { ...asset, content: widgetToHtml(result) };
    return asset;
  });
}

export function assetDataUrl(asset: DocumentAsset) {
  if (asset.encoding === "base64") return `data:${asset.mimeType};base64,${asset.content}`;
  return `data:${asset.mimeType};charset=utf-8,${encodeURIComponent(asset.content)}`;
}
