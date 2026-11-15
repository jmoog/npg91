// Données structurées schema.org (JSON-LD) — entité entreprise commune à toutes les pages.
// Les coordonnées viennent de src/config.ts (adresse de Montlhéry).
import { SITE } from '../config';
import { SERVICES } from '../data/services';

export const ID = {
  org: `${SITE.url}/#organization`,
  site: `${SITE.url}/#website`,
};

const tel = SITE.tel.replace(/\s/g, '').replace(/^0/, '+33');

export const essonne = {
  '@type': 'AdministrativeArea',
  name: 'Essonne',
  sameAs: 'https://fr.wikipedia.org/wiki/Essonne_(d%C3%A9partement)',
  containedInPlace: { '@type': 'AdministrativeArea', name: 'Île-de-France' },
};

export function entreprise() {
  return {
    '@type': 'LocalBusiness',
    '@id': ID.org,
    name: SITE.nom,
    alternateName: 'NPG Nettoyage',
    description: "Entreprise de nettoyage professionnel dans l'Essonne (91) : bureaux, locaux professionnels, parties communes de copropriété, surfaces vitrées, sols, moquettes, espaces verts et nettoyage haute pression.",
    url: `${SITE.url}/`,
    logo: { '@type': 'ImageObject', url: `${SITE.url}${SITE.logo}`, width: 512, height: 512 },
    image: [`${SITE.url}/assets/img/hero/hero.webp`, `${SITE.url}${SITE.logo}`],
    telephone: tel,
    email: SITE.email,
    founder: { '@type': 'Person', name: SITE.artisan },
    foundingDate: '2009-01-26',
    identifier: [
      { '@type': 'PropertyValue', propertyID: 'SIRET', value: SITE.siret.replace(/\s/g, '') },
      { '@type': 'PropertyValue', propertyID: 'SIREN', value: SITE.siren.replace(/\s/g, '') },
    ],
    vatID: SITE.tva.replace(/\s/g, ''),
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.streetAddress,
      postalCode: SITE.cp,
      addressLocality: SITE.ville,
      addressRegion: 'Essonne',
      addressCountry: 'FR',
    },
    geo: { '@type': 'GeoCoordinates', latitude: SITE.geo.lat, longitude: SITE.geo.lng },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '07:00',
      closes: '21:00',
    },
    areaServed: essonne,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: tel,
      email: SITE.email,
      availableLanguage: 'French',
    },
    knowsAbout: [
      'Nettoyage de bureaux', 'Nettoyage de locaux professionnels', 'Nettoyage de parties communes',
      'Nettoyage de copropriétés', 'Nettoyage de surfaces vitrées', 'Nettoyage des sols',
      'Shampooing de moquettes', 'Entretien des espaces verts', 'Nettoyage haute pression',
      'Nettoyage de fin de chantier', 'Remise en état de locaux',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: "Prestations de nettoyage NPG dans l'Essonne (91)",
      itemListElement: SERVICES.map((s) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          '@id': `${SITE.url}/services/${s.slug}/#service`,
          name: s.serviceType ?? s.nom,
          url: `${SITE.url}/services/${s.slug}/`,
        },
      })),
    },
    priceRange: '€€',
    paymentAccepted: ['Espèces', 'Chèque', 'Virement bancaire'],
    currenciesAccepted: 'EUR',
    sameAs: ['https://s-npg-92.fr/'],
  };
}

export function website() {
  return {
    '@type': 'WebSite',
    '@id': ID.site,
    name: `${SITE.nom} — Entreprise de nettoyage Essonne (91)`,
    url: `${SITE.url}/`,
    inLanguage: 'fr-FR',
    publisher: { '@id': ID.org },
  };
}

// Pages fixes sans schéma propre : libellé du fil d'Ariane
const STATIC: Record<string, string> = {
  '/a-propos/': 'À propos',
  '/contact/': 'Contact',
  '/galerie/': 'Galerie',
  '/plan-du-site/': 'Plan du site',
  '/mentions-legales/': 'Mentions légales',
  '/politique-de-cookies-ue/': 'Politique de cookies',
};

const PAGE_TYPES = ['WebPage', 'AboutPage', 'ContactPage', 'CollectionPage'];

/**
 * Assemble un @graph unique : entreprise + site + page + entités propres à la page.
 * `extra` = ce que la page passe en prop `schema` (objet, tableau ou @graph).
 */
export function buildGraph(canonical: string, title: string, description: string, extra?: object | string) {
  let nodes: any[] = [];
  if (extra) {
    const raw: any = typeof extra === 'string' ? JSON.parse(extra) : extra;
    const list = Array.isArray(raw) ? raw : [raw];
    for (const n of list) nodes.push(...(n['@graph'] ?? [n]));
  }
  nodes = nodes
    .map(({ '@context': _c, ...n }) => n)
    .filter((n) => n['@id'] !== ID.org && n['@id'] !== ID.site);

  const pathname = new URL(canonical).pathname;
  const declared = nodes.find((n) => PAGE_TYPES.includes(n['@type']));
  nodes = nodes.filter((n) => n !== declared);

  const page: Record<string, unknown> = {
    ...(declared ?? {}),
    '@type': declared?.['@type'] ?? 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: title,
    description,
    inLanguage: 'fr-FR',
    isPartOf: { '@id': ID.site },
    about: { '@id': ID.org },
  };

  let crumbs = nodes.find((n) => n['@type'] === 'BreadcrumbList');
  if (!crumbs && STATIC[pathname]) {
    crumbs = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: `${SITE.url}/` },
        { '@type': 'ListItem', position: 2, name: STATIC[pathname], item: canonical },
      ],
    };
    nodes.push(crumbs);
  }
  if (crumbs) {
    crumbs['@id'] = `${canonical}#breadcrumb`;
    page.breadcrumb = { '@id': crumbs['@id'] };
  }

  const faq = nodes.find((n) => n['@type'] === 'FAQPage');
  if (faq) faq['@id'] = `${canonical}#faq`;

  const service = nodes.find((n) => n['@type'] === 'Service');
  if (service) page.mainEntity = { '@id': service['@id'] };

  return { '@context': 'https://schema.org', '@graph': [entreprise(), website(), page, ...nodes] };
}
