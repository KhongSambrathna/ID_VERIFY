import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";

const BOX = 280;

export default function PhotoCropInput({ value, onChange, label, accept = "image/*", currentImageUrl = "" }) {
  const { language } = useLanguage();
  const km = language === "km";
  const [source, setSource] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState(null);
  const [error, setError] = useState("");
  const [loadingCurrent, setLoadingCurrent] = useState(false);
  const srcUrl = useMemo(() => (source ? URL.createObjectURL(source.file) : ""), [source]);
  const scale = source ? Math.max(BOX / source.width, BOX / source.height) : 1;

  useEffect(() => () => { if (srcUrl) URL.revokeObjectURL(srcUrl); }, [srcUrl]);
  useEffect(() => {
    if (!source) return;
    const maxX = Math.max(0, (source.width * scale * zoom - BOX) / 2);
    const maxY = Math.max(0, (source.height * scale * zoom - BOX) / 2);
    setOffset((prev) => ({ x: Math.max(-maxX, Math.min(maxX, prev.x)), y: Math.max(-maxY, Math.min(maxY, prev.y)) }));
  }, [source, scale, zoom]);

  const choose = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    const img = new Image();
    const tempUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(tempUrl);
      setError("");
      setSource({ file, width: img.naturalWidth, height: img.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      setError("Could not open this image.");
    };
    img.src = tempUrl;
  };

  const cropCurrent = async () => {
    if (!currentImageUrl) return;
    setLoadingCurrent(true);
    setError("");
    try {
      const response = await fetch(currentImageUrl, { mode: "cors" });
      if (!response.ok) throw new Error("Could not download current image.");
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) throw new Error("Current file is not an image.");
      const file = new File([blob], "current-profile.jpg", { type: blob.type });
      const tempUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(tempUrl);
        setSource({ file, width: img.naturalWidth, height: img.naturalHeight });
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setLoadingCurrent(false);
      };
      img.onerror = () => {
        URL.revokeObjectURL(tempUrl);
        setError("Could not open this image.");
        setLoadingCurrent(false);
      };
      img.src = tempUrl;
    } catch (err) {
      setError(err.message || "Could not open this image.");
      setLoadingCurrent(false);
    }
  };

  const applyCrop = () => {
    const image = new Image();
    image.onload = () => {
      const factor = scale * zoom;
      const size = BOX / factor;
      const sx = Math.max(0, Math.min(image.naturalWidth - size, image.naturalWidth / 2 - (BOX / 2 + offset.x) / factor));
      const sy = Math.max(0, Math.min(image.naturalHeight - size, image.naturalHeight / 2 - (BOX / 2 + offset.y) / factor));
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 640;
      canvas.getContext("2d").drawImage(image, sx, sy, size, size, 0, 0, 640, 640);
      canvas.toBlob((blob) => {
        if (!blob) {
          setError("Could not crop this image.");
          return;
        }
        onChange(new File([blob], source.file.name.replace(/\.[^.]+$/, "") + "-profile.jpg", { type: "image/jpeg" }));
        setSource(null);
      }, "image/jpeg", 0.9);
    };
    image.onerror = () => setError("Could not open this image.");
    image.src = srcUrl;
  };

  const move = (event) => {
    if (!drag) return;
    const maxX = Math.max(0, (source.width * scale * zoom - BOX) / 2);
    const maxY = Math.max(0, (source.height * scale * zoom - BOX) / 2);
    const next = {
      x: Math.max(-maxX, Math.min(maxX, drag.x + event.clientX - drag.clientX)),
      y: Math.max(-maxY, Math.min(maxY, drag.y + event.clientY - drag.clientY)),
    };
    setOffset(next);
  };

  const previewUrl = useMemo(() => (value ? URL.createObjectURL(value) : ""), [value]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  return <div className="photo-crop-field">
    {label && <label>{label}</label>}
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      {(previewUrl || currentImageUrl) && <img src={previewUrl || currentImageUrl} alt={previewUrl ? "Cropped profile preview" : "Current profile photo"} style={{ width: 68, height: 68, objectFit: "cover", borderRadius: "50%", border: "1px solid #ccd2dc" }} />}
      <input type="file" accept={accept} onChange={choose} />
      {currentImageUrl && !value && <button type="button" className="btn btn-outline btn-sm" onClick={cropCurrent} disabled={loadingCurrent}>{loadingCurrent ? (km ? "កំពុងបើករូប…" : "Loading image…") : (km ? "កាត់រូបបច្ចុប្បន្ន" : "Crop current photo")}</button>}
    </div>
    {error && <small role="alert" style={{ color: "#b42318" }}>{km ? "មិនអាចបើក ឬកាត់រូបភាពនេះបានទេ។" : error}</small>}
    {source && <div role="dialog" aria-modal="true" aria-label={km ? "កាត់រូបភាពកីឡាករ" : "Crop profile photo"} className="photo-crop-backdrop">
      <div className="photo-crop-dialog">
        <h3 style={{ marginTop: 0 }}>{km ? "កាត់រូបភាពកីឡាករ" : "Crop profile photo"}</h3>
        <p>{km ? "អូសដើម្បីដាក់មុខឲ្យត្រូវទីតាំង រួចកែ Zoom។" : "Drag to position the face, then adjust the zoom."}</p>
        <div
          className="photo-crop-window"
          style={{ width: BOX, height: BOX }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ clientX: e.clientX, clientY: e.clientY, x: offset.x, y: offset.y }); }}
          onPointerMove={move}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          <img src={srcUrl} alt="Crop preview" draggable="false" style={{ width: source.width * scale, height: source.height * scale, maxWidth: "none", position: "absolute", left: "50%", top: "50%", transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`, transformOrigin: "center", userSelect: "none", pointerEvents: "none" }} />
          <div className="photo-crop-circle" />
        </div>
        <label className="photo-crop-zoom">Zoom <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={() => setSource(null)}>{km ? "បោះបង់" : "Cancel"}</button>
          <button type="button" className="btn btn-primary" onClick={applyCrop}>{km ? "ប្រើរូបដែលបានកាត់" : "Use cropped photo"}</button>
        </div>
      </div>
    </div>}
  </div>;
}
