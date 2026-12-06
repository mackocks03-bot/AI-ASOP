export interface CinemaPass {
  id: string;
  name: string;
  tier: string;
  category: "starter" | "pro" | "vip";
  investAmount: number;
  dailyPct: number;
  maxMultiplier: number;
  moviesUnlocked: number;
  quality: string;
  accent: string;
  gradient: string;
}

export interface CinemaMovie {
  id: string;
  title: string;
  year: number;
  rating: number;
  duration: string;
  genre: string;
  quality: string;
  tagline: string;
  desc: string;
  img: string;
  trailerId: string;
}

export const CINEMA_PASSES: CinemaPass[] = [
  { id: "nano",    name: "Bronze Ticket",     tier: "Starter",  category: "starter", investAmount: 4,     dailyPct: 10, maxMultiplier: 2,   moviesUnlocked: 3,  quality: "HD",      accent: "#d97706", gradient: "linear-gradient(135deg, #27272a 0%, #451a03 100%)" },
  { id: "mini",    name: "Silver Screen",     tier: "Starter+", category: "starter", investAmount: 10,    dailyPct: 10, maxMultiplier: 2.5, moviesUnlocked: 4,  quality: "HD",      accent: "#94a3b8", gradient: "linear-gradient(135deg, #1e293b 0%, #334155 100%)" },
  { id: "micro",   name: "Action Pass",       tier: "Basic",    category: "starter", investAmount: 15,    dailyPct: 10, maxMultiplier: 3,   moviesUnlocked: 5,  quality: "Full HD", accent: "#f59e0b", gradient: "linear-gradient(135deg, #292524 0%, #78350f 100%)" },
  { id: "delta",   name: "Premiere Pass",     tier: "Bronze",   category: "starter", investAmount: 30,    dailyPct: 10, maxMultiplier: 3,   moviesUnlocked: 6,  quality: "Full HD", accent: "#fb923c", gradient: "linear-gradient(135deg, #27272a 0%, #7c2d12 100%)" },
  { id: "sigma",   name: "Gold Premiere",     tier: "Bronze+",  category: "starter", investAmount: 50,    dailyPct: 10, maxMultiplier: 3,   moviesUnlocked: 8,  quality: "4K UHD",  accent: "#fbbf24", gradient: "linear-gradient(135deg, #18181b 0%, #854d0e 100%)" },
  { id: "apex",    name: "Studio Pass",       tier: "Silver",   category: "pro",     investAmount: 80,    dailyPct: 10, maxMultiplier: 4,   moviesUnlocked: 8,  quality: "4K UHD",  accent: "#e2e8f0", gradient: "linear-gradient(135deg, #0f172a 0%, #334155 100%)" },
  { id: "titan",   name: "IMAX Access",       tier: "Silver+",  category: "pro",     investAmount: 100,   dailyPct: 10, maxMultiplier: 4,   moviesUnlocked: 8,  quality: "4K IMAX", accent: "#38bdf8", gradient: "linear-gradient(135deg, #0f172a 0%, #0c4a6e 100%)" },
  { id: "quantum", name: "Director's Cut",    tier: "Gold",     category: "pro",     investAmount: 200,   dailyPct: 10, maxMultiplier: 4,   moviesUnlocked: 8,  quality: "4K HDR",  accent: "#facc15", gradient: "linear-gradient(135deg, #18181b 0%, #713f12 100%)" },
  { id: "nebula",  name: "Red Carpet VIP",    tier: "Gold+",    category: "pro",     investAmount: 350,   dailyPct: 10, maxMultiplier: 5,   moviesUnlocked: 8,  quality: "4K HDR",  accent: "#fb7185", gradient: "linear-gradient(135deg, #18181b 0%, #881337 100%)" },
  { id: "solar",   name: "Platinum Theater",  tier: "Platinum", category: "pro",     investAmount: 500,   dailyPct: 10, maxMultiplier: 5,   moviesUnlocked: 8,  quality: "4K HDR",  accent: "#f59e0b", gradient: "linear-gradient(135deg, #1c1917 0%, #9a3412 100%)" },
  { id: "orion",   name: "Executive Lounge",  tier: "Plat+",    category: "vip",     investAmount: 1000,  dailyPct: 10, maxMultiplier: 5,   moviesUnlocked: 8,  quality: "Dolby 4K",accent: "#34d399", gradient: "linear-gradient(135deg, #09090b 0%, #064e3b 100%)" },
  { id: "galaxy",  name: "Diamond Box",       tier: "Diamond",  category: "vip",     investAmount: 2000,  dailyPct: 10, maxMultiplier: 6,   moviesUnlocked: 8,  quality: "Dolby 4K",accent: "#c084fc", gradient: "linear-gradient(135deg, #09090b 0%, #4c1d95 100%)" },
  { id: "legend",  name: "Royal Screening",   tier: "Elite",    category: "vip",     investAmount: 5000,  dailyPct: 10, maxMultiplier: 6,   moviesUnlocked: 8,  quality: "Dolby 4K",accent: "#fde047", gradient: "linear-gradient(135deg, #18181b 0%, #854d0e 100%)" },
  { id: "supreme", name: "Crown Cinema",      tier: "Supreme",  category: "vip",     investAmount: 10000, dailyPct: 10, maxMultiplier: 6,   moviesUnlocked: 8,  quality: "8K Master",accent: "#fbbf24", gradient: "linear-gradient(135deg, #09090b 0%, #451a03 100%)" },
];

export function getCinemaPassById(id: string): CinemaPass {
  return CINEMA_PASSES.find((p) => p.id === id) || CINEMA_PASSES[0];
}

export const CINEMA_MOVIES: CinemaMovie[] = [
  {
    id: "john-wick",
    title: "John Wick",
    year: 2014,
    rating: 7.4,
    duration: "1h 41m",
    genre: "Action · Thriller",
    quality: "4K UHD",
    tagline: "Don't set him off.",
    desc: "An ex-hitman comes out of retirement to track down the gangsters who took everything from him.",
    img: "https://upload.wikimedia.org/wikipedia/en/9/98/John_Wick_TeaserPoster.jpg",
    trailerId: "C0BMx-qxsP4",
  },
  {
    id: "mad-max-fury-road",
    title: "Mad Max: Fury Road",
    year: 2015,
    rating: 8.1,
    duration: "2h 00m",
    genre: "Action · Sci-Fi",
    quality: "4K HDR",
    tagline: "What a lovely day.",
    desc: "In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler in a high-octane desert chase.",
    img: "https://upload.wikimedia.org/wikipedia/en/6/6e/Mad_Max_Fury_Road.jpg",
    trailerId: "hEJnMQG9ev8",
  },
  {
    id: "the-dark-knight",
    title: "The Dark Knight",
    year: 2008,
    rating: 9.0,
    duration: "2h 32m",
    genre: "Action · Crime",
    quality: "4K IMAX",
    tagline: "Why so serious?",
    desc: "Batman faces his greatest psychological and physical test when the Joker unleashes chaos on Gotham.",
    img: "https://upload.wikimedia.org/wikipedia/en/1/1c/The_Dark_Knight_%282008_film%29.jpg",
    trailerId: "EXeTwQWrcwY",
  },
  {
    id: "top-gun-maverick",
    title: "Top Gun: Maverick",
    year: 2022,
    rating: 8.2,
    duration: "2h 10m",
    genre: "Action · Drama",
    quality: "4K Dolby",
    tagline: "Feel the need… again.",
    desc: "After thirty years of service, Maverick returns to train a detachment of elite Top Gun graduates.",
    img: "https://upload.wikimedia.org/wikipedia/en/1/13/Top_Gun_Maverick_Poster.jpg",
    trailerId: "giXco2jaZ_4",
  },
  {
    id: "mission-impossible-fallout",
    title: "Mission: Impossible – Fallout",
    year: 2018,
    rating: 7.7,
    duration: "2h 27m",
    genre: "Action · Spy",
    quality: "4K IMAX",
    tagline: "Some missions are not a choice.",
    desc: "Ethan Hunt and his IMF team race against time after a mission goes wrong and plutonium falls into enemy hands.",
    img: "https://upload.wikimedia.org/wikipedia/en/f/ff/MI_%E2%80%93_Fallout.jpg",
    trailerId: "wb49-oV0F78",
  },
  {
    id: "gladiator",
    title: "Gladiator",
    year: 2000,
    rating: 8.5,
    duration: "2h 35m",
    genre: "Action · Adventure",
    quality: "4K UHD",
    tagline: "What we do in life echoes in eternity.",
    desc: "A betrayed Roman general fights his way back through the arena to avenge his family and emperor.",
    img: "https://upload.wikimedia.org/wikipedia/en/f/fb/Gladiator_%282000_film_poster%29.png",
    trailerId: "owK1qxDselE",
  },
  {
    id: "inception",
    title: "Inception",
    year: 2010,
    rating: 8.8,
    duration: "2h 28m",
    genre: "Action · Sci-Fi",
    quality: "4K HDR",
    tagline: "Your mind is the scene of the crime.",
    desc: "A skilled thief who steals secrets from within the subconscious is given a chance to plant an idea.",
    img: "https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg",
    trailerId: "YoHD9XEInc0",
  },
  {
    id: "die-hard",
    title: "Die Hard",
    year: 1988,
    rating: 8.2,
    duration: "2h 12m",
    genre: "Action · Classic",
    quality: "4K Remaster",
    tagline: "40 stories of sheer adventure.",
    desc: "A New York cop battles heavily armed terrorists who take hostages inside a Los Angeles skyscraper.",
    img: "https://upload.wikimedia.org/wikipedia/en/c/ca/Die_Hard_%281988_film%29_poster.jpg",
    trailerId: "jaJuwKCmJbY",
  },
];
