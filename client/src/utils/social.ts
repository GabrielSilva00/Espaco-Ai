import type { SocialLinks, SocialNetwork } from '@/types'

/** Redes suportadas no rodapé, na ordem de exibição, com rótulo e placeholder de URL. */
export const SOCIAL_NETWORKS: { key: SocialNetwork; label: string; placeholder: string }[] = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/suaconta' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/suapagina' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/suaempresa' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@seucanal' },
  { key: 'twitter', label: 'X (Twitter)', placeholder: 'https://x.com/suaconta' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@suaconta' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/5511999999999' },
]

/** Todas as redes desabilitadas e sem URL — base para mesclar valores parciais. */
export const DEFAULT_SOCIAL_LINKS: SocialLinks = {
  instagram: { enabled: false, url: '' },
  facebook: { enabled: false, url: '' },
  linkedin: { enabled: false, url: '' },
  youtube: { enabled: false, url: '' },
  twitter: { enabled: false, url: '' },
  tiktok: { enabled: false, url: '' },
  whatsapp: { enabled: false, url: '' },
}

/** Garante todas as chaves presentes, mesclando um objeto parcial vindo do banco. */
export function normalizeSocialLinks(partial?: Partial<SocialLinks> | null): SocialLinks {
  return SOCIAL_NETWORKS.reduce((acc, { key }) => {
    acc[key] = { ...DEFAULT_SOCIAL_LINKS[key], ...(partial?.[key] ?? {}) }
    return acc
  }, {} as SocialLinks)
}
