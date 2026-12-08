/**
 * Téléchargement d'une adresse fournie de l'extérieur (annonce d'un événement relayé).
 *
 * Protection contre la falsification de requêtes côté serveur (SSRF) : seules les adresses
 * http(s) publiques sont lues. Chaque redirection est revérifiée, et les adresses qui
 * mènent au réseau interne (localhost, 10.x, 192.168.x, 169.254.x…) sont refusées.
 */
const dns = require("dns").promises;
const net = require("net");
const axios = require("axios");

const MAX_REDIRECTS = 3;

const isPrivateIp = (ip) => {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
};

/** Lève une erreur si l'adresse n'est pas une adresse http(s) publique. */
const assertPublicUrl = async (raw) => {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("adresse invalide");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("adresse non http(s)");
  if (url.username || url.password) throw new Error("adresse avec identifiants refusée");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(isPrivateIp)) throw new Error("adresse interne refusée");
  return url;
};

/**
 * GET d'une adresse publique, redirections revérifiées une par une.
 * @returns {Promise<{ data, headers, url }>} url : adresse finale
 */
const safeGet = async (raw, { timeout = 10000, maxBytes = 2 * 1024 * 1024, responseType = "text", headers = {} } = {}) => {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const url = await assertPublicUrl(current);
    const res = await axios.get(url.href, {
      timeout,
      maxContentLength: maxBytes,
      maxRedirects: 0,
      responseType,
      validateStatus: (s) => s < 400,
      headers: { "User-Agent": "QR-Event-Agenda/1.0", ...headers },
    });
    if (res.status >= 300 && res.headers.location) {
      current = new URL(res.headers.location, url).href;
      continue;
    }
    return { data: res.data, headers: res.headers, url: url.href };
  }
  throw new Error("trop de redirections");
};

module.exports = { isPrivateIp, assertPublicUrl, safeGet };
