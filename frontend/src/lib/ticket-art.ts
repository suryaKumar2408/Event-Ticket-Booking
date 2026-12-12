const artworkByCategory: Record<string, string> = {
  CONCERT: '/events/concert.svg',
  CONFERENCE: '/events/conference.svg',
  SPORTS: '/events/sports.svg',
  THEATER: '/events/theater.svg',
  THEATRE: '/events/theater.svg',
}

export function ticketArtworkPath(category?: string): string {
  return artworkByCategory[category ?? ''] ?? artworkByCategory.CONCERT
}

export function ticketArtworkSlug(category?: string): string {
  return ticketArtworkPath(category).replace('/events/', '').replace('.svg', '')
}