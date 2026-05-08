import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');
  const apiKey = process.env.NEXT_PUBLIC_NEWS_API_KEY;

  let url = `https://newsdata.io/api/1/latest?apikey=${apiKey}&language=en`;
  if (q) {
    url += `&q=${encodeURIComponent(q)}`;
  }

  try {
    const res = await fetch(url);
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ status: 'error', message: 'Failed to fetch news' }, { status: 500 });
  }
}
