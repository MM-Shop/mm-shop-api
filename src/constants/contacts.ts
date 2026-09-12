export const CONTACT_KINDS = ['phone', 'email', 'instagram', 'facebook'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];
