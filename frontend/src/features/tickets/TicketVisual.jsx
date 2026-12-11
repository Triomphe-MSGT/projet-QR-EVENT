import { Download, Loader2, Share2, Video } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { resolveMediaUrl } from "@/utils/mediaUrl";
import { formatEventLongDate } from "../events/utils/eventFormat";
import { isOnlineOnly } from "../events/utils/eventTime";
import { t } from "@/i18n";

export const DEFAULT_TICKET_COLOR = "#FF4D3D";
export const TICKET_COLORS = ["#FF4D3D", "#E5246B", "#7C3AED", "#2563EB", "#0F766E", "#15803D", "#B45309", "#111827"];

/** Données d'affichage d'un billet à partir d'un événement (champs du serveur). */
export const ticketDesignOf = (event = {}) => ({
  background: resolveMediaUrl(event.ticketImageUrl || event.imageUrl) || null,
  color: /^#[0-9a-f]{6}$/i.test(event.ticketColor || "") ? event.ticketColor : DEFAULT_TICKET_COLOR,
  note: event.ticketNote || "",
});

const placeOf = (event) =>
  isOnlineOnly(event) ? t("En ligne") : [event.neighborhood, event.city].filter(Boolean).join(", ") || "";

const whenOf = (event) => `${formatEventLongDate(event)}${event.time ? ` · ${event.time}` : ""}`;

/**
 * Billet visuel : image choisie par l'organisateur (ou affiche), couleur, mention,
 * QR code, nom du porteur. Le même dessin sert à l'écran et au fichier PNG téléchargé.
 * @param {object} props.event      événement (name, startDate, time, city, ticketImageUrl, ticketColor, ticketNote…)
 * @param {string} props.qrImage    QR code (data URL) ; absent pour un événement en ligne
 * @param {string} props.holder     nom du porteur
 * @param {string} props.label      « Invité », « Accompagnant de Marie », « Participant »…
 * @param {object} [props.design]   remplace l'apparence (aperçu dans le formulaire)
 */
const TicketVisual = ({ event, qrImage, holder, label, design: override, className = "" }) => {
  const design = { ...ticketDesignOf(event), ...(override || {}) };
  return (
    <div className={`w-full max-w-[340px] overflow-hidden rounded-[1.75rem] bg-surface text-left shadow-lift ${className}`}>
      <div className="relative aspect-[4/3] overflow-hidden" style={{ backgroundColor: design.color }}>
        {design.background && <img src={design.background} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 25%, ${design.color}F2 100%)` }} />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="font-display text-2xl font-extrabold leading-tight drop-shadow">{event.name}</p>
          <p className="mt-1 text-sm text-white/90">{whenOf(event)}</p>
          {placeOf(event) && <p className="text-sm text-white/80">{placeOf(event)}</p>}
        </div>
      </div>
      <div className="relative flex items-center">
        <span className="-ml-3 h-6 w-6 rounded-full bg-page" />
        <span className="flex-1 border-t-2 border-dashed border-ink-200" />
        <span className="-mr-3 h-6 w-6 rounded-full bg-page" />
      </div>
      <div className="flex flex-col items-center px-5 pb-5 pt-2 text-center">
        {qrImage ? (
          <img src={qrImage} alt={t("QR code du billet")} className="h-44 w-44" />
        ) : (
          <div className="flex h-24 w-full items-center justify-center gap-2 rounded-2xl bg-ink-50 text-sm text-ink-600">
            <Video className="h-5 w-5" />{" "}{t("Accès en ligne : bouton « Rejoindre »")}
          </div>
        )}
        {holder && <p className="mt-2 font-semibold">{holder}</p>}
        {label && <p className="text-xs text-ink-500">{label}</p>}
        {design.note && (
          <p className="mt-3 rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ backgroundColor: design.color }}>{design.note}</p>
        )}
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-ink-300">qrevent</p>
      </div>
    </div>
  );
};

// --- Image PNG du billet (à télécharger ou envoyer sur WhatsApp) --------------------

const loadImage = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
    return undefined;
  });

const wrap = (ctx, text, maxWidth) => {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach((w) => {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  });
  if (line) lines.push(line);
  return lines;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/** Dessine le billet en PNG (1080 px de large, hauteur selon le contenu). */
export const renderTicketPng = async ({ event, qrImage, holder, label, design: override }) => {
  const design = { ...ticketDesignOf(event), ...(override || {}) };
  const qr = await loadImage(qrImage);
  const W = 1080;
  const TOP = 810;
  const H = TOP + (qr ? 640 : 330) + (design.note ? 110 : 0) + 130;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const font = (size, weight = 700) => `${weight} ${size}px "Bricolage Grotesque Variable", "Inter Variable", Arial, sans-serif`;

  ctx.fillStyle = "#FAFAFB";
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  roundRect(ctx, 0, 0, W, H, 64);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Haut : image + dégradé de couleur
  ctx.fillStyle = design.color;
  ctx.fillRect(0, 0, W, TOP);
  const bg = await loadImage(design.background);
  if (bg) {
    const scale = Math.max(W / bg.width, TOP / bg.height);
    const w = bg.width * scale;
    const h = bg.height * scale;
    try {
      ctx.drawImage(bg, (W - w) / 2, (TOP - h) / 2, w, h);
    } catch {
      /* image non autorisée : on garde la couleur */
    }
  }
  const grad = ctx.createLinearGradient(0, TOP * 0.25, 0, TOP);
  grad.addColorStop(0, `${design.color}00`);
  grad.addColorStop(1, design.color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, TOP);

  ctx.fillStyle = "#ffffff";
  ctx.font = font(76, 800);
  const titleLines = wrap(ctx, event.name, W - 120).slice(0, 3);
  const place = placeOf(event);
  // Bloc titre + date + lieu, aligné en bas de l'image
  const blockHeight = titleLines.length * 84 + 56 + (place ? 52 : 0);
  let y = TOP - 60 - blockHeight + 70;
  titleLines.forEach((l) => {
    ctx.fillText(l, 60, y);
    y += 84;
  });
  ctx.font = font(40, 500);
  ctx.fillText(whenOf(event), 60, y - 20);
  if (place) ctx.fillText(place, 60, y + 32);

  // Perforation
  ctx.fillStyle = "#FAFAFB";
  [0, W].forEach((x) => {
    ctx.beginPath();
    ctx.arc(x, TOP + 40, 36, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = "#E4E4E7";
  ctx.setLineDash([20, 16]);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(60, TOP + 40);
  ctx.lineTo(W - 60, TOP + 40);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bas : QR, nom, mention
  ctx.textAlign = "center";
  let by = TOP + 100;
  if (qr) {
    ctx.imageSmoothingEnabled = false; // QR net, sans flou
    ctx.drawImage(qr, (W - 480) / 2, by, 480, 480);
    ctx.imageSmoothingEnabled = true;
    by += 520;
  } else {
    ctx.fillStyle = "#3F3F46";
    ctx.font = font(40, 600);
    ctx.fillText(t("Accès en ligne : bouton « Rejoindre »"), W / 2, by + 60);
    by += 130;
  }
  ctx.fillStyle = "#111827";
  ctx.font = font(52, 700);
  if (holder) ctx.fillText(holder, W / 2, by + 20);
  ctx.fillStyle = "#71717A";
  ctx.font = font(34, 500);
  if (label) ctx.fillText(label, W / 2, by + 72);
  if (design.note) {
    ctx.font = font(34, 700);
    const w = ctx.measureText(design.note).width + 70;
    ctx.fillStyle = design.color;
    roundRect(ctx, (W - w) / 2, by + 110, w, 70, 35);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(design.note, W / 2, by + 157);
  }
  ctx.fillStyle = "#D4D4D8";
  ctx.font = font(26, 700);
  ctx.fillText("QREVENT", W / 2, H - 45);
  ctx.restore();

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
};

const fileName = (event, holder) => `billet-${String(holder || event.name).replace(/[^\w-]+/g, "-").replace(/-+/g, "-").toLowerCase()}.png`;

/** Télécharge le billet en image. */
export const downloadTicket = async (props) => {
  const blob = await renderTicketPng(props);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(props.event, props.holder);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Partage le billet (WhatsApp…) via le menu du téléphone ; sinon le télécharge. */
export const shareTicket = async (props) => {
  const blob = await renderTicketPng(props);
  const file = new File([blob], fileName(props.event, props.holder), { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: props.event.name, text: t("Billet : {0}", props.event.name) });
      return;
    } catch {
      /* partage annulé : on télécharge */
    }
  }
  await downloadTicket(props);
};

/** Boutons « Enregistrer l'image » et « Envoyer ». */
export const TicketActions = ({ ticket, shareLabel = t("Envoyer") }) => {
  const [busy, setBusy] = useState(null);
  const run = (kind, fn) => async () => {
    setBusy(kind);
    try {
      await fn(ticket);
    } finally {
      setBusy(null);
    }
  };
  const canShareFiles = typeof navigator !== "undefined" && !!navigator.canShare;
  return (
    <div className="mt-3 flex w-full max-w-[340px] gap-2">
      <Button type="button" variant="outline" className="flex-1" onClick={run("dl", downloadTicket)} disabled={!!busy}>
        {busy === "dl" ? <Loader2 className="animate-spin" /> : <Download />}{" "}{t("Image")}
      </Button>
      {canShareFiles && (
        <Button type="button" className="flex-1" onClick={run("share", shareTicket)} disabled={!!busy}>
          {busy === "share" ? <Loader2 className="animate-spin" /> : <Share2 />} {shareLabel}
        </Button>
      )}
    </div>
  );
};

export default TicketVisual;
