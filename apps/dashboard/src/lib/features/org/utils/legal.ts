/**
 * The two legal documents the public site serves.
 *
 * The copy lives in the translations, like every other user-facing string; only
 * the shape lives here, so a section can be added or reordered in one place and
 * both locales stay in step. `paragraphs: 2` means the section reads `p1` and
 * `p2` under its key; `bullets: 4` means `li1`…`li4` follow them.
 *
 * Google's OAuth verification requires a production app to publish both of
 * these on the authorized domain, and to link the privacy policy from the home
 * page — see the landing page footer.
 */
export type LegalSection = {
  id: string;
  paragraphs: number;
  bullets?: number;
};

export type LegalDocument = {
  /** Root translation key, e.g. `legal.privacy`. */
  key: string;
  sections: LegalSection[];
};

export const privacyPolicyDocument: LegalDocument = {
  key: 'legal.privacy',
  sections: [
    { id: 'controller', paragraphs: 1 },
    { id: 'collected', paragraphs: 2, bullets: 4 },
    { id: 'google', paragraphs: 2 },
    { id: 'never', paragraphs: 1 },
    { id: 'hosting', paragraphs: 2 },
    { id: 'retention', paragraphs: 0, bullets: 3 },
    { id: 'rights', paragraphs: 2 },
    { id: 'changes', paragraphs: 1 }
  ]
};

export const termsOfServiceDocument: LegalDocument = {
  key: 'legal.terms',
  sections: [
    { id: 'purpose', paragraphs: 1 },
    { id: 'account', paragraphs: 1 },
    { id: 'content', paragraphs: 2 },
    { id: 'conduct', paragraphs: 1 },
    { id: 'availability', paragraphs: 1 },
    { id: 'suspension', paragraphs: 1 },
    { id: 'changes', paragraphs: 1 },
    { id: 'law', paragraphs: 1 }
  ]
};
