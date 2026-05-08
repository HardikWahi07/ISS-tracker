export interface ISSPosition {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export interface ISSDataResponse {
  timestamp: number;
  iss_position: {
    latitude: string;
    longitude: string;
  };
  message: string;
}

export interface Astronaut {
  name: string;
  craft: string;
}

export interface AstrosResponse {
  number: number;
  people: Astronaut[];
  message: string;
}

export interface NewsArticle {
  article_id: string;
  title: string;
  link: string;
  creator: string[] | null;
  description: string;
  pubDate: string;
  image_url: string | null;
  source_id: string;
}

export interface NewsResponse {
  status: string;
  totalResults: number;
  results: NewsArticle[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}
