// ────────────────────────────────────────────────────────────────────────
// Filtre anti-spam du formulaire de devis (societe-npg.fr)
//
// Le spam reçu est saisi à la main (il passe Turnstile et le honeypot) :
// vendeurs d'avis Google / SEO, numéros étrangers (+880…), liens WhatsApp.
// On filtre donc sur le CONTENU de la demande, côté serveur.
// ────────────────────────────────────────────────────────────────────────

/** Numéro français : 0X XX XX XX XX, +33 X…, 0033 X…, +33 (0)X… */
export function isFrenchPhone(tel: string): boolean {
  const t = String(tel || '').replace(/[\s.\-() ]/g, '');
  return /^0[1-9]\d{8}$/.test(t) || /^(?:\+33|0033)0?[1-9]\d{8}$/.test(t);
}

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Signaux sans ambiguïté : aucun client de NPG n'écrit cela dans une demande de devis.
const SPAM_PATTERNS: Array<[string, RegExp]> = [
  ['messagerie', /whats\s?app|telegram|\bwa\.me\b|\bt\.me\//],
  ['vente-avis', /\breviews?\b|avis\s+(positifs?|negatifs?)|(fourni[srt]\w*|vend[srt]?\w*|propos\w+|publi\w+|achet\w+|suppr\w+)\s+(des?\s+|les\s+|d')?(faux\s+)?avis|professionnel(le)?\s+de\s+(la\s+)?(d')?avis/],
  ['seo', /\bseo\b|backlinks?|netlinking|referencement\s+(naturel|google|de\s+votre\s+site)|premiere\s+page\s+(de|sur)\s+google|trafic\s+(qualifie|web|organique)|\bguest\s+post/],
  ['demarchage', /creation\s+de\s+sites?\s+(web|internet)|agence\s+(web|digitale|marketing)|lead\s+generation|generation\s+de\s+leads|crypto|bitcoin|casino/],
];

// Démarchage d'entreprise à entreprise : quelqu'un qui VEND au lieu de demander un devis.
// Un seul indice ne suffit pas (un vrai client peut écrire « devis gratuit ») :
// il faut atteindre PITCH_THRESHOLD points en cumulant plusieurs indices différents.
const PITCH_THRESHOLD = 3;
const PITCH_SIGNALS: Array<[RegExp, number]> = [
  [/\b(notre|nos|ma|une)\s+(plaquettes?|brochures?|catalogues?)\b/, 2],
  [/\bne\s+(souhaitez|voulez|desirez)\s+(pas|plus)\s+(etre\s+(re)?contacte|recevoir)|\bne\s+(reviendrons|reviendrai|recontacterons|recontacterai)\s+(plus|pas)|\bdesinscri/, 2],
  [/\b(on|nous)\s+(vous\s+)?propos(e|ons)\b/, 1],
  [/\bchez\s+[^.,\n]{2,40},\s*(on|nous)\s/, 1],
  [/\bc'est\s+la\s+(qu'on|que\s+(nous|j))|\bje\s+vous\s+accompagne|\bnous\s+vous\s+accompagnons/, 1],
  [/\ble\s+devis\s+est\s+gratuit\b/, 1],
  [/\b(responsable|directeur|directrice|attachee?|ingenieure?|technico)[\s-]+commerciale?\b/, 1],
  [/\bvous\s+(manquez\s+de|avez\s+(une?|des)\s+[^.?\n]{0,60}\ba\s+chiffrer)/, 1],
  [/\b(etudier|repondre\s+a|selon)\s+vos\s+besoins\b/, 1],
];

export function pitchScore(text: string): number {
  const t = normalize(text).replace(/[’‘`]/g, "'");
  return PITCH_SIGNALS.reduce((n, [re, pts]) => n + (re.test(t) ? pts : 0), 0);
}

// Liste noire : démarcheurs déjà vus (domaine de l'e-mail ou téléphone au format 0XXXXXXXXX).
const BLOCKED_DOMAINS = ['beletanche.fr', 'agenceinsight.fr', 'trois-six.com', 'strategieweb.site', 'prodmail.online'];
const BLOCKED_PHONES = ['0627483333', '0756866647', '0646748248', '0752942735', '0660826732'];

export function isBlocklisted(email: string, tel: string): boolean {
  const dom = String(email || '').trim().toLowerCase().split('@')[1] || '';
  const t = String(tel || '').replace(/[\s.\-()\u00a0]/g, '').replace(/^(?:\+33|0033)0?/, '0');
  return BLOCKED_DOMAINS.some((d) => dom === d || dom.endsWith('.' + d)) || BLOCKED_PHONES.includes(t);
}

// Écritures non latines (bengali, hindi, thaï, arabe, cyrillique, chinois, japonais, coréen)
const NON_LATIN = /[Ѐ-ӿ֐-ۿऀ-෿฀-๿぀-ヿ一-鿿가-힯]/;

/**
 * Renvoie le motif de blocage si la demande est du spam, sinon null.
 * `fields` : tous les champs texte libres (nom, société, commune, surface, message…).
 */
export function spamReason(fields: Array<string | undefined>): string | null {
  const raw = fields.filter(Boolean).join(' \n ');
  if (!raw) return null;
  if (NON_LATIN.test(raw)) return 'ecriture-non-latine';
  const text = normalize(raw);
  for (const [name, re] of SPAM_PATTERNS) if (re.test(text)) return name;
  if (pitchScore(raw) >= PITCH_THRESHOLD) return 'demarchage-commercial';
  // Numéro international non français glissé dans le texte (+880…, +92…, +66…)
  if (/\+(?!33)\d{9,}/.test(raw.replace(/[\s.\-() ]/g, ''))) return 'numero-etranger';
  return null;
}

/** Lien dans un champ libre (une demande de devis n'en a pas besoin). */
export function hasLink(fields: Array<string | undefined>): boolean {
  return /https?:\/\/|\bwww\./i.test(fields.filter(Boolean).join(' '));
}

// ── Limite de débit par adresse IP (en mémoire, par instance) ─────────────
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const hits = new Map<string, number[]>();

export function rateLimited(ip: string, now = Date.now()): boolean {
  if (!ip) return false;
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}
