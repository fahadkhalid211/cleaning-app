// Friendly URLs for each service page: /en/services/regular-cleaning etc.
// Keys are the service ids used by the catalogue and the booking wizard.

export const SERVICE_SLUGS = {
  regular: 'regular-cleaning',
  deep: 'deep-cleaning',
  end_of_tenancy: 'end-of-tenancy-cleaning',
  airbnb: 'airbnb-cleaning',
  after_builders: 'after-builders-cleaning',
} as const;

export type ServiceId = keyof typeof SERVICE_SLUGS;

export function slugForService(id: string): string {
  return (SERVICE_SLUGS as Record<string, string>)[id] ?? id;
}

export function serviceForSlug(slug: string): ServiceId | null {
  const hit = Object.entries(SERVICE_SLUGS).find(([, s]) => s === slug);
  return hit ? (hit[0] as ServiceId) : null;
}

export const servicePath = (id: string) => `/services/${slugForService(id)}`;
