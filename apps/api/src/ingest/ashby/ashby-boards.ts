export interface AshbyBoard {
  company: string;
  // The board name in jobs.ashbyhq.com/<slug>
  slug: string;
}

// The enabled Ashby companies from career-ops portals.yml, copied Nov 6.
// Andela is left out because it's disabled there.
export const ASHBY_BOARDS: readonly AshbyBoard[] = [
  { company: 'ElevenLabs', slug: 'elevenlabs' },
  { company: 'n8n', slug: 'n8n' },
  { company: 'Zapier', slug: 'zapier' },
  { company: 'LangChain', slug: 'langchain' },
  { company: 'WorkOS', slug: 'workos' },
  { company: 'Supabase', slug: 'supabase' },
  { company: 'Resend', slug: 'resend' },
  { company: 'Clerk', slug: 'clerk' },
  { company: 'Inngest', slug: 'inngest' },
];
